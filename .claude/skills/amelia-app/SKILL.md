---
name: amelia-app
description: Convenzioni per creare, modificare, provare e pubblicare i giochi didattici di Amelia in questo repo (HTML/CSS/JS vanilla, solo client, una cartella per app, deploy FTP su marcoditullio.com/amelia). Usare prima di progettare o scrivere una nuova app, cambiarne una esistente, toccare la home o lanciare deploy.ps1.
---

# App di Amelia

Piccoli giochi didattici per una bambina di 5-6 anni, usati soprattutto su PC insieme a un genitore, poi su tablet e telefono.

## Flusso di lavoro

1. **Specifiche prima del codice.** Per un'app nuova proponi obiettivo, livelli con esempi, gestione degli errori, aiuto e contenuto della prima versione. Aspetta l'ok prima di scrivere. Per ritocchi piccoli procedi direttamente.
2. Guarda l'app esistente più vicina (tabella sotto) e parti dai suoi schemi.
3. Costruisci, prova nel browser, aggiorna home e `launch.json`.
4. **Commit solo su richiesta. Deploy solo dopo un sì esplicito**: scrive sul sito pubblico.

## Vincoli tecnici

- **Vanilla JS, solo client**: niente framework, build, npm, backend o librerie da CDN. Unica risorsa esterna: Google Fonts, con font di riserva, così offline funziona lo stesso.
- **Deve aprirsi con doppio clic (`file://`)**. Quindi `<script src>` normali in fondo al body, mai moduli ES (`import`/`export`) né `fetch` di file locali: i dati (parole, livelli) stanno in file `.js`.
- **Ogni app è indipendente**: cartella propria, nessun file condiviso fra app. Il codice comune si copia e si adatta; stelle e progressi sono separati.
- Percorsi sempre relativi: il sito vive sotto `/amelia/`.
- Emoji al posto delle immagini, suoni generati con Web Audio: nessun file multimediale.

## Struttura

Cartella in kebab-case nella radice, con `index.html` dentro.

| Quando | Forma | Modello |
|---|---|---|
| Una meccanica sola, fino a ~500 righe | Tutto in `index.html` | `animal-cache/` (sessioni e livelli), `calcul-simple/` (esercizio libero) |
| Più meccaniche, coin des parents, statistiche | `index.html` + `style.css` + `js/` | `pair-impair/` (il riferimento più completo), `calcul-en-colonnes/` |

File nella forma a più file, caricati in quest'ordine:

1. `js/niveaux.js`: livelli e generatore di esercizi. Livelli con `id` testuale, non numerico, così se ne può inserire uno senza perdere i progressi.
2. `js/outils.js`: `Stockage` (localStorage), `Son` (Web Audio), `Voix` (speechSynthesis)
3. `js/<meccanica>.js`: uno o più file per il gioco
4. `js/app.js`: schermate, sessioni, coin des parents, tastiera, avvio

Ogni file è un modulo IIFE: `const Niveaux = (() => { ...; return { ... }; })();`

**Nomi e commenti** seguono la lingua dell'app: francese in quelle francesi (`charger`, `sauver`, `.cache`, `.ecran.actif`), italiano in `calcul-simple`. In un'app nuova usa una sola lingua. Se copi codice francese in un'app italiana puoi lasciare i nomi interni, ma traduci **tutto** il testo visibile, `title` e `aria-label` compresi.

## Lingua

- Interfaccia in francese per default; in italiano se l'app insegna l'italiano o se viene chiesto. Imposta `<html lang>` di conseguenza.
- In italiano adatta anche: `u.lang = 'it-IT'`, la scelta della voce in `Voix` (oggi cerca `fr`), le date (`it-CH` invece di `fr-CH`).

## Salvataggio

- localStorage con chiave unica e versionata: `amelia-<app>-v1`. Le chiavi esistenti (`qui-se-cache-v1`, `calcul-simple.op`) non si rinominano: si perderebbero i progressi.
- Lettura e scrittura in `try/catch`; al caricamento unisci i dati salvati ai valori di default, così i campi nuovi non rompono i salvataggi vecchi.
- I progressi restano in quel browser. Il doppio clic e il sito online hanno salvataggi separati.

## Schema di gioco

- Schermate: accoglienza (stelle, livelli, Jouer) → gioco (barra con 🏠 e pallini di progresso, consegna, Aide, Suivant) → fine (Bravo Amelia, stelle, Encore).
- Sessioni brevi: 8 esercizi, senza ripetizioni. Nessun cronometro.
- **Errori gentili**: la casella trema, un invito a riprovare, nessuna penalità o faccina triste. Mai lasciarla bloccata: dopo circa 2 errori l'aiuto si apre da solo.
- **L'aiuto fa capire, non dà la risposta**: cose da contare, toccare, vedere muoversi.
- Livelli graduali. Il passaggio automatico, se c'è, richiede 2 buone sessioni di fila; soglia più severa se si può indovinare (con 2 sole scelte: al massimo 1 errore su 8).
- **Voce spenta di default**, attivabile, scelta salvata. Il gioco deve funzionare anche senza: la voce può mancare.
- Coin des parents (app grandi): pressione lunga di 1,2 s su ⚙️; livello, esercizi per sessione, voce, suoni, statistiche, errori frequenti, azzeramento con conferma.
- Testi corti, pulsanti grandi, tono incoraggiante.

## Input e layout

- Sempre tastiera fisica **e** pulsanti a schermo. Invio conferma o passa avanti, Backspace cancella. Niente `<input>` di testo nel gioco: su mobile aprirebbe la tastiera di sistema.
- Se si trascina, usa i pointer events e offri il tocco semplice come alternativa (`Glisser` in `pair-impair/js/copains.js`).
- Da verificare: 1366×768 senza scorrere, tablet, telefono 375 px senza scorrimento orizzontale.

## Stile

- Font: `Baloo 2` per titoli e cifre, `Nunito` per il resto, riserva `'Segoe UI', sans-serif`.
- Colori in variabili `:root`. Palette di famiglia: `--fond #f0e0ff`, `--carte #fff8fd`, `--violet #7a24bb`, `--violet-clair #c9a2ec`, `--rose #e0569b`, `--texte #3b2350`, `--ok #22a35a`, `--faux #e5484d`. Un'app può averne una sua (`animal-cache` è azzurra).
- Colori con significato fisso: unità verdi `#1f9d55`, decine blu `#2f6fd6`. Per categorie neutre evita rosso e verde, che sembrano sbagliato e giusto.
- Sfondo con due gradienti radiali, carte bianche con angoli ampi, pulsanti con ombra piena sotto che si abbassano al clic.

## Collegare l'app

- **Home** (`index.html` nella radice): aggiungi `<li><a href="cartella/">emoji Nome</a></li>` prima di "Test voce".
- **Ritorno alla home**: nelle app nuove metti nell'accoglienza un link `../` (come `calcul-simple`); le app francesi per ora non ce l'hanno.
- **`.claude/launch.json`**: aggiungi una voce `python -m http.server <porta> --directory <cartella>` con la prima porta libera dopo quelle presenti.

## Prove

Non dichiarare pronta un'app senza averla giocata in un browser:

- un esercizio giusto, uno sbagliato fino all'aiuto, una sessione completa, ricarica della pagina con progressi conservati;
- tastiera e clic, dimensioni sopra, console senza errori;
- generatori: qualche migliaio di esercizi per livello controllati via script; liste di dati: ogni voce verificata.

Se il pannello browser integrato non è visibile può bloccare le animazioni: prima di cercare un bug, riprova in un Chrome headless. Audio e voce non si possono sentire da lì: dillo e fai provare l'utente (`test-voce/` elenca le voci del dispositivo).

## Deploy

`deploy.ps1` (PowerShell 7) carica i file così come sono, via FTP con TLS, su Altervista:

```powershell
./deploy.ps1 -List   # solo elenco remoto
./deploy.ps1 -Test   # copia di prova in /amelia-test
./deploy.ps1         # pubblica in https://www.marcoditullio.com/amelia/
```

- Credenziale `altervista-ftp` nella Gestione credenziali di Windows: funziona quindi solo sul PC dell'utente. Non leggerla, stamparla o scriverla in un file. Se manca, l'utente la salva con `cmdkey /generic:altervista-ftp /user:UTENTE /pass`.
- Pubblica gli `.html` della radice e **tutte** le cartelle, comprese quelle non finite o non ancora in git. Esclusi: nomi che iniziano con `.`, `*.md`, i file non `.html` della radice e ciò che passi a `-Exclude`.
- **Dopo il caricamento cancella da `/amelia` tutto ciò che non esiste in locale.** Prima di chiedere conferma controlla `git status`, confronta con `-List` e di' cosa verrà sostituito o cancellato.
- Alla fine confronta ogni pagina `.html` online con quella locale. Se fallisce, riporta l'errore: i file potrebbero essere già stati caricati.
