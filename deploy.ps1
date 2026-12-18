#Requires -Version 7

<#
.SYNOPSIS
    Publishes Amelia's pages in /amelia on Altervista, over FTP with TLS.

.DESCRIPTION
    There is no build: the files of this folder are uploaded as they are.
    Published: index.html and every app folder (calcul-en-colonnes, pair-impair, ...).
    Not published: files and folders starting with '.', deploy.ps1, *.md and the
    folders in -Exclude (none by default).

    The FTP user and password are read from Windows Credential Manager, the same
    credential used by marcoditullio.com/deploy.ps1. Save it once with
    (the password is asked, not shown):

        cmdkey /generic:altervista-ftp /user:ALTERVISTA_USER /pass

    TLS is mandatory: without it curl stops before sending the password.

    After the upload, /amelia (or /amelia-test) is cleaned: whatever is not part of
    the published files is deleted. Nothing is ever deleted outside that folder.

.EXAMPLE
    ./deploy.ps1 -List     Only connects and lists the remote folder
.EXAMPLE
    ./deploy.ps1 -Test     Publishes a copy in /amelia-test, without touching /amelia
.EXAMPLE
    ./deploy.ps1           Publishes the pages in /amelia
#>
param(
    [switch] $List,
    [switch] $Test,
    [string[]] $Exclude = @(),
    [string] $CredentialName = 'altervista-ftp',
    [string] $FtpHost,              # default: ftp.<user>.altervista.org
    [string] $RemotePath = '/',     # web root on the FTP server
    [string] $SiteUrl = 'https://www.marcoditullio.com'
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
$OutputEncoding = [Text.UTF8Encoding]::new($false)

if (-not ('CredentialStore' -as [type])) {
    Add-Type -TypeDefinition @'
using System;
using System.Net;
using System.Runtime.InteropServices;

public static class CredentialStore
{
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct CREDENTIAL
    {
        public uint Flags, Type;
        public string TargetName, Comment;
        public long LastWritten;
        public uint BlobSize;
        public IntPtr Blob;
        public uint Persist, AttributeCount;
        public IntPtr Attributes;
        public string TargetAlias, UserName;
    }

    [DllImport("advapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool CredReadW(string target, uint type, uint flags, out IntPtr credential);

    [DllImport("advapi32.dll")]
    static extern void CredFree(IntPtr credential);

    // Returns null when the credential does not exist
    public static NetworkCredential Read(string target)
    {
        IntPtr pointer;
        if (!CredReadW(target, 1 /* generic */, 0, out pointer)) return null;
        try
        {
            var c = Marshal.PtrToStructure<CREDENTIAL>(pointer);
            return new NetworkCredential(c.UserName, Marshal.PtrToStringUni(c.Blob, (int)c.BlobSize / 2));
        }
        finally { CredFree(pointer); }
    }
}
'@
}

# Quotes a value for a curl config file
function Format-CurlValue([string] $Value) {
    '"' + $Value.Replace('\', '\\').Replace('"', '\"') + '"'
}

# Escapes each segment of a relative path for an FTP URL (accents, spaces, ...)
function ConvertTo-UrlPath([string] $Path) {
    ($Path -split '/' | ForEach-Object { [uri]::EscapeDataString($_) }) -join '/'
}

# The config goes through stdin, so the password never appears in the process list
function Invoke-Ftp([string[]] $Config) {
    $common = @(
        "user = $(Format-CurlValue "$($credential.UserName):$($credential.Password)")"
        'ssl-reqd'
        'connect-timeout = 20'
        'silent'
        'show-error'
        'fail-early'
    )
    ($common + $connectTo + $Config) -join "`n" | curl.exe --config -
    if ($LASTEXITCODE -ne 0) {
        throw "FTP failed (curl exit code $LASTEXITCODE). 64 = no TLS on the server, 60 = certificate not valid for this host, 67 = wrong user or password, or country not allowed in the Altervista control panel."
    }
}

# Files and folders below a remote folder, as paths relative to it (folders end with /)
function Get-RemoteItem([string] $Folder = '') {
    $url = $remoteRoot + (ConvertTo-UrlPath $Folder)
    foreach ($line in Invoke-Ftp "url = $(Format-CurlValue $url)", 'request = "MLSD"') {
        if (-not $line) { continue }
        if ($line -notmatch '^\S*?type=([^;]+);\S* ([^/]+)$') { throw "Cannot read the remote folder, nothing was deleted: $line" }
        $type, $path = $Matches[1], "$Folder$($Matches[2])"
        switch ($type) {
            'file' { $path }
            'dir' { Get-RemoteItem "$path/"; "$path/" }    # children first
            { $_ -in 'cdir', 'pdir' } { }
            default { Write-Warning "Left on the server ($type): $path" }
        }
    }
}

$credential = [CredentialStore]::Read($CredentialName)
if (-not $credential) {
    throw "Credential '$CredentialName' not found. Save it with: cmdkey /generic:$CredentialName /user:ALTERVISTA_USER /pass"
}

# Altervista's certificate covers *.altervista.org, so not ftp.<user>.altervista.org:
# connect to that server, but verify the certificate as <user>.altervista.org
$connectTo = @()
if (-not $FtpHost) {
    $FtpHost = "$($credential.UserName).altervista.org"
    $connectTo = @("connect-to = $(Format-CurlValue "${FtpHost}:21:ftp.${FtpHost}:21")")
}
$basePath = $Test ? '/amelia-test' : '/amelia'
$SiteUrl += $basePath
$remotePath = "$($RemotePath.TrimEnd('/'))$basePath".Trim('/')
$remoteRoot = "ftp://$FtpHost/$remotePath/"

if ($List) {
    Write-Host "Content of ${remoteRoot}:"
    Invoke-Ftp "url = $(Format-CurlValue $remoteRoot)"
    return
}

# What to publish: index.html and the app folders, without hidden files and tooling
$source = $PSScriptRoot
$skip = { param($name) $name.StartsWith('.') -or $name -in $Exclude }
$files = @(
    Get-ChildItem $source -File -Filter '*.html'
    Get-ChildItem $source -Directory | Where-Object { -not (& $skip $_.Name) } |
        Get-ChildItem -Recurse -File
) | ForEach-Object { [IO.Path]::GetRelativePath($source, $_.FullName).Replace('\', '/') } |
    Where-Object { -not ($_ -split '/' | Where-Object { & $skip $_ }) -and $_ -notlike '*.md' } |
    # Assets first, then the pages that use them, the home page last
    Sort-Object { if ($_ -eq 'index.html') { 2 } elseif ($_ -like '*.html') { 1 } else { 0 } }, { $_ }

if (-not ($files -ceq 'index.html')) { throw 'index.html is missing, nothing was uploaded.' }

Write-Host "Uploading $($files.Count) files to $remoteRoot"
$config = @('ftp-create-dirs')
foreach ($file in $files) {
    $config += "upload-file = $(Format-CurlValue "$source/$file")"
    $config += "url = $(Format-CurlValue "$remoteRoot$(ConvertTo-UrlPath $file)")"
}
Invoke-Ftp $config
$files | ForEach-Object { Write-Host "  $_" }

# Clean after the upload, so that the pages are never offline.
# Folders are kept if they contain a published file.
$stale = @(Get-RemoteItem | Where-Object {
        $item = $_
        $item.EndsWith('/') ? -not ($files | Where-Object { $_.StartsWith($item, [StringComparison]::Ordinal) }) : $item -cnotin $files
    })
if ($stale) {
    Write-Host "Deleting $($stale.Count) old items from $remoteRoot"
    $stale | ForEach-Object { Write-Host "  $_" }
    $config = @("url = $(Format-CurlValue $remoteRoot)")
    $config += $stale | ForEach-Object {
        $command = $_.EndsWith('/') ? 'RMD' : 'DELE'
        "quote = $(Format-CurlValue "$command $remotePath/$($_.TrimEnd('/'))")"
    }
    Invoke-Ftp $config | Out-Null
}

# Every published page must be the one just uploaded
Write-Host "Checking $SiteUrl"
$failed = $false
foreach ($file in $files | Where-Object { $_ -like '*.html' }) {
    $url = "$SiteUrl/" + (ConvertTo-UrlPath ($file -replace '(^|/)index\.html$', '$1'))
    $expected = (Get-Content "$source/$file" -Raw).Trim()
    try {
        $actual = (Invoke-WebRequest $url -TimeoutSec 20).Content.Trim()
        $result = if ($actual -ceq $expected) { 'OK' } else { 'DIFFERENT from the local file' }
    }
    catch { $result = "ERROR: $($_.Exception.Message)" }
    if ($result -ne 'OK') { $failed = $true }
    Write-Host "  $url  $result"
}
if ($failed) { throw 'Files uploaded, but the live pages do not match: see the checks above.' }
Write-Host 'Done.'
