// ─────────────────────────────────────────────
//  Application : écrans, sessions, coin des parents
// ─────────────────────────────────────────────
const App = (() => {
  const $ = id => document.getElementById(id);
  const d = Stockage.charger();
  let session = null;
  let ex = null;   // { n, niveau, emoji, faute, aide, phase: 'ranger' | 'question' | 'attente' | 'fini' }

  Son.activer(d.son);

  function sauver() { Stockage.sauver(d); }

  function montrer(nom) {
    document.querySelectorAll('.ecran').forEach(e => e.classList.toggle('actif', e.id === 'ecran-' + nom));
  }
  const ecranActif = nom => $('ecran-' + nom).classList.contains('actif');

  // ── Accueil ───────────────────────────────────
  function majAccueil() {
    const ici = Niveaux.rang(d.niveau), niv = Niveaux.LISTE[ici];
    $('acc-etoiles').textContent = d.etoiles;
    $('acc-niveau-num').textContent = `Niveau ${ici + 1}`;
    $('acc-niveau-nom').textContent = niv.nom;
    $('acc-niveau-ex').textContent = niv.exemple;
    $('chemin').innerHTML = Niveaux.LISTE.map((n, i) => {
      const etat = i < ici ? 'passe' : i === ici ? 'ici' : 'futur';
      return `<div class="pas ${etat}" title="${n.nom}"><span class="pas-num">${i < ici ? '✓' : i + 1}</span></div>`;
    }).join('<div class="trait"></div>');
    montrer('accueil');
  }

  function quitter() {
    Demo.arreter();
    Voix.taire();
    ex = null;
    majAccueil();
  }

  // ── Session ───────────────────────────────────
  function demarrerSession() {
    const niveau = Niveaux.trouver(d.niveau);
    session = { niveau, liste: Niveaux.serie(niveau, d.nbEx), idx: 0, erreurs: 0 };
    $('jeu-niveau').textContent = `Niveau ${Niveaux.rang(niveau.id) + 1} · ${niveau.nom}`;
    montrer('jeu');
    lancerExercice();
  }

  function majProgression() {
    $('progression').innerHTML = session.liste.map((_, i) => {
      const cls = i < session.idx ? 'fait' : i === session.idx ? 'encours' : '';
      return `<span class="point ${cls}">${i < session.idx ? '⭐' : ''}</span>`;
    }).join('');
  }

  // ── Exercice ──────────────────────────────────
  const maisons = () => [$('maison-pair'), $('maison-impair')];

  function dire(html) {
    $('bulle-texte').innerHTML = html;
    if (d.voix) Voix.dire($('bulle-texte').textContent);
  }

  function phase(p) {
    ex.phase = p;
    maisons().forEach(m => { m.disabled = p !== 'question'; });
    $('btn-aide').classList.toggle('cache', p === 'fini');
    $('btn-aide').disabled = p === 'attente';
    $('btn-suivant').classList.toggle('cache', p !== 'fini');
  }

  function lancerExercice() {
    const niveau = session.niveau, n = session.liste[session.idx];
    Demo.arreter();
    ex = { n, niveau, emoji: Copains.animal(), faute: false, aide: false };
    maisons().forEach(m => m.classList.remove('choisie', 'non', 'survol'));
    majProgression();
    if (niveau.jeu === 'copains') lancerCopains();
    else lancerNombre();
  }

  function lancerCopains() {
    phase('ranger');
    if (ex.n > 1) dire('Mets les copains deux par deux !');
    Copains.demarrer($('scene'), ex.n, ex.emoji, () => {
      phase('question');
      dire('Est-ce que quelqu\'un est tout seul ?');
    });
  }

  function lancerNombre() {
    const { n, niveau } = ex;
    const chiffres = n >= 10
      ? `<span class="dizaine">${Math.floor(n / 10)}</span><span class="unite">${n % 10}</span>` : n;
    $('scene').innerHTML = `<div id="nombre" class="nombre">${chiffres}</div><div id="demo"></div>`;

    const dessus = (el, x, y) => {
      const r = el.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    };
    Glisser.brancher($('nombre'), {
      actif: () => ex !== null && ex.phase === 'question',
      bouger: (x, y) => maisons().forEach(m => m.classList.toggle('survol', dessus(m, x, y))),
      lacher: (x, y) => {
        const choix = maisons().find(m => dessus(m, x, y));
        maisons().forEach(m => m.classList.remove('survol'));
        if (choix) repondre(choix.id === 'maison-pair');
        return false;   // le nombre revient toujours à sa place
      },
    });

    phase('question');
    // Première session du niveau « secret » : on découvre l'idée sur les 2 premiers nombres
    if (niveau.jeu === 'secret' && d.stats[niveau.id].sessions === 0 && session.idx < 2) montrerDemo();
    else dire(`<b>${n}</b> est pair ou impair ?`);
  }

  function lancerDemo(anime) {
    return Demo.lancer({
      jeu: ex.niveau.jeu, zone: $('demo'), nombre: $('nombre'),
      n: ex.n, emoji: ex.emoji, anime, dire, voix: d.voix,
    });
  }

  async function montrerDemo() {
    if (!await lancerDemo(true)) return;
    phase('question');
    dire(ex.niveau.jeu === 'secret'
      ? `Et <b>${ex.n % 10}</b>, c'est pair ou impair ?`
      : 'Est-ce que quelqu\'un est tout seul ?');
  }

  function aide() {
    if (!ex || ex.phase === 'fini' || ex.phase === 'attente') return;
    ex.aide = true;
    if (ex.niveau.jeu === 'copains') Copains.indice();
    else montrerDemo();
  }

  function explication() {
    const { n, niveau } = ex, pair = Niveaux.estPair(n);
    const mot = pair ? '<span class="mot-pair">pair</span>' : '<span class="mot-impair">impair</span>';
    const raison = niveau.jeu === 'secret' ? `il finit par ${n % 10}`
      : pair ? 'tout le monde a un copain' : 'quelqu\'un est tout seul';
    return `Bravo ! <b>${n}</b> est ${mot} : ${raison}.`;
  }

  function repondre(pair) {
    if (!ex || ex.phase !== 'question') return;
    const maison = $(pair ? 'maison-pair' : 'maison-impair');
    Demo.arreter();
    if (pair === Niveaux.estPair(ex.n)) reussi(maison);
    else rate(maison);
  }

  // Erreur : on montre les paires, puis Amelia réessaie
  function rate(maison) {
    ex.faute = true;
    Son.faux();
    maison.classList.remove('non');
    void maison.offsetWidth;
    maison.classList.add('non');
    if (ex.niveau.jeu === 'copains') {
      dire('Regarde bien : est-ce qu\'il reste un copain dans le pré ?');
      Copains.montrerSeul();
    } else {
      phase('attente');
      montrerDemo();
    }
  }

  function reussi(maison) {
    maison.classList.add('choisie');
    phase('fini');
    if (ex.niveau.jeu !== 'copains') {
      $('nombre').classList.add('fixe');
      lancerDemo(false);
    }
    dire(explication());
    Son.bravo();

    const st = d.stats[ex.niveau.id];
    const nb = d.nombres[ex.n] = d.nombres[ex.n] || { vus: 0, rates: 0 };
    d.etoiles++;
    st.exercices++;
    nb.vus++;
    if (ex.aide) st.aides++;
    if (ex.faute) { st.erreurs++; nb.rates++; session.erreurs++; }
    sauver();

    const point = $('progression').children[session.idx];
    point.classList.add('fait', 'pop');
    point.textContent = '⭐';
  }

  function suivant() {
    if (!ex || ex.phase !== 'fini') return;
    session.idx++;
    if (session.idx >= session.liste.length) finSession();
    else lancerExercice();
  }

  function finSession() {
    const n = session.liste.length, id = session.niveau.id;
    // Avec seulement deux réponses possibles, on peut deviner : il faut presque tout réussir
    const bonne = session.erreurs <= Math.floor(n / 8);
    d.stats[id].sessions++;
    d.bonnesSuite = bonne ? d.bonnesSuite + 1 : 0;

    const prochain = Niveaux.LISTE[Niveaux.rang(id) + 1];
    let message;
    if (d.auto && d.bonnesSuite >= 2 && prochain) {
      d.niveau = prochain.id;
      d.bonnesSuite = 0;
      message = `🚀 Nouveau niveau débloqué :<br><b>${prochain.nom}</b> !`;
    } else if (session.erreurs === 0) message = 'Aucune erreur, incroyable ! 🌟';
    else if (bonne) message = 'Super, presque aucune erreur !';
    else message = 'Bien travaillé ! On continue à s\'entraîner 💪';

    d.historique.unshift({ date: new Date().toISOString(), niveau: id, exercices: n, erreurs: session.erreurs });
    d.historique = d.historique.slice(0, 15);
    sauver();

    ex = null;
    Voix.taire();
    $('fin-etoiles').innerHTML = Array.from({ length: n }, (_, i) =>
      `<span style="animation-delay:${i * 0.12}s">⭐</span>`).join('');
    $('fin-message').innerHTML = message;
    lancerConfettis();
    Son.fanfare();
    montrer('fin');
  }

  function lancerConfettis() {
    const couleurs = ['#ff7eb6', '#ffd23f', '#7ad3ff', '#9b5de5', '#4cd38a', '#ff9f43'];
    $('confettis').innerHTML = Array.from({ length: 70 }, () => {
      const c = couleurs[Math.floor(Math.random() * couleurs.length)];
      return `<i style="left:${Math.random() * 100}%;background:${c};
                animation-delay:${(Math.random() * 1.5).toFixed(2)}s;
                animation-duration:${(2.5 + Math.random() * 2).toFixed(2)}s;
                transform:rotate(${Math.floor(Math.random() * 360)}deg)"></i>`;
    }).join('');
  }

  // ── Coin des parents ──────────────────────────
  function ouvrirParents() {
    $('p-niveau').innerHTML = Niveaux.LISTE.map((n, i) =>
      `<option value="${n.id}" ${n.id === d.niveau ? 'selected' : ''}>${i + 1}. ${n.nom}</option>`).join('');
    $('p-nbex').value = String(d.nbEx);
    $('p-auto').checked = d.auto;
    $('p-voix').checked = d.voix;
    $('p-son').checked = d.son;

    $('p-stats').innerHTML =
      '<tr><th>Niveau</th><th>Sessions</th><th>Nombres</th><th>Erreurs</th><th>Avec aide</th></tr>' +
      Niveaux.LISTE.map((n, i) => {
        const s = d.stats[n.id];
        return `<tr class="${n.id === d.niveau ? 'actuel' : ''}"><td>${i + 1}. ${n.nom}</td>
                <td>${s.sessions}</td><td>${s.exercices}</td><td>${s.erreurs}</td><td>${s.aides}</td></tr>`;
      }).join('');

    const rates = Object.entries(d.nombres).filter(([, v]) => v.rates > 0)
      .sort(([, a], [, b]) => b.rates - a.rates || b.rates / b.vus - a.rates / a.vus).slice(0, 12);
    $('p-revoir').innerHTML = rates.length
      ? rates.map(([n, v]) => `<li><b>${n}</b> raté ${v.rates} fois sur ${v.vus}</li>`).join('')
      : '<li>Aucun pour le moment.</li>';

    $('p-historique').innerHTML = d.historique.length
      ? d.historique.map(h => {
          const date = new Date(h.date).toLocaleString('fr-CH', { dateStyle: 'short', timeStyle: 'short' });
          return `<li><span>${date}</span><span>Niveau ${Niveaux.rang(h.niveau) + 1}</span>
                  <span>${h.exercices} nombres</span><span>${h.erreurs} erreur${h.erreurs > 1 ? 's' : ''}</span></li>`;
        }).join('')
      : '<li class="vide">Aucune session pour le moment.</li>';

    $('parents').classList.remove('cache');
  }

  function fermerParents() {
    $('parents').classList.add('cache');
    majAccueil();
  }

  function brancherParents() {
    const btn = $('btn-parents');
    let minuteur = null;
    const annuler = () => { clearTimeout(minuteur); btn.classList.remove('appui'); };
    btn.addEventListener('pointerdown', e => {
      e.preventDefault();
      btn.classList.add('appui');
      minuteur = setTimeout(() => { annuler(); ouvrirParents(); }, 1200);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => btn.addEventListener(t, annuler));
    btn.addEventListener('contextmenu', e => e.preventDefault());

    $('btn-fermer-parents').addEventListener('click', fermerParents);
    $('parents').addEventListener('click', e => { if (e.target.id === 'parents') fermerParents(); });

    $('p-niveau').addEventListener('change', e => { d.niveau = e.target.value; d.bonnesSuite = 0; sauver(); });
    $('p-nbex').addEventListener('change', e => { d.nbEx = Number(e.target.value); sauver(); });
    $('p-auto').addEventListener('change', e => { d.auto = e.target.checked; sauver(); });
    $('p-voix').addEventListener('change', e => { d.voix = e.target.checked; sauver(); });
    $('p-son').addEventListener('change', e => { d.son = e.target.checked; Son.activer(d.son); sauver(); });
    $('p-reset').addEventListener('click', () => {
      if (!confirm('Effacer toutes les étoiles et les progrès d\'Amelia ?')) return;
      Object.assign(d, Stockage.defaut());
      Son.activer(d.son);
      sauver();
      ouvrirParents();
    });
  }

  // ── Clavier ───────────────────────────────────
  function clavier(e) {
    if (!$('parents').classList.contains('cache')) {
      if (e.key === 'Escape') fermerParents();
      return;
    }
    if (e.repeat) return;
    const t = e.key.toLowerCase();
    if (ecranActif('jeu')) {
      if (t === 'p' || t === 'arrowleft') repondre(true);
      else if (t === 'i' || t === 'arrowright') repondre(false);
      else if (t === 'enter' && ex && ex.phase === 'fini') { e.preventDefault(); suivant(); }
    } else if (t === 'enter') {
      e.preventDefault();
      demarrerSession();
    }
  }

  // ── Démarrage ─────────────────────────────────
  function init() {
    brancherParents();
    $('btn-jouer').addEventListener('click', demarrerSession);
    $('btn-encore').addEventListener('click', demarrerSession);
    $('btn-fin-maison').addEventListener('click', majAccueil);
    $('btn-maison').addEventListener('click', quitter);
    $('btn-suivant').addEventListener('click', suivant);
    $('btn-aide').addEventListener('click', aide);
    $('maison-pair').addEventListener('click', () => repondre(true));
    $('maison-impair').addEventListener('click', () => repondre(false));
    $('btn-voix').addEventListener('click', () => Voix.dire($('bulle-texte').textContent));
    if (!Voix.dispo) $('btn-voix').classList.add('cache');
    document.addEventListener('keydown', clavier);
    majAccueil();
  }

  init();
})();
