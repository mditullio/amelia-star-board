// ─────────────────────────────────────────────
//  Niveaux et tirage des nombres
//  L'identifiant (id) sert à la sauvegarde : on peut donc
//  ajouter un niveau au milieu sans perdre les progrès.
// ─────────────────────────────────────────────
const Niveaux = (() => {
  const estPair = n => n % 2 === 0;
  const suite = (min, max) => Array.from({ length: max - min + 1 }, (_, i) => min + i);

  function melanger(t) {
    const r = [...t];
    for (let i = r.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [r[i], r[j]] = [r[j], r[i]];
    }
    return r;
  }

  // Nombres « pièges » : le premier chiffre fait penser à la mauvaise réponse (34, 72…)
  const estPiege = n => n >= 10 && estPair(Math.floor(n / 10)) !== estPair(n);

  const LISTE = [
    { id: 'copains', jeu: 'copains', nom: 'Les copains', exemple: '🐰🐰 🐰🐰 🐰', nombres: suite(1, 10) },
    { id: 'reconnaitre', jeu: 'nombre', nom: 'Je reconnais les nombres', exemple: '7', nombres: suite(1, 10) },
    { id: 'dernier-chiffre', jeu: 'secret', nom: 'Le secret du dernier chiffre', exemple: '34', nombres: suite(10, 99) },
  ];

  // Prend k nombres ; pour les grands nombres, au moins deux tiers de pièges
  function piocher(candidats, k) {
    const melange = melanger(candidats);
    const pieges = melange.filter(estPiege), autres = melange.filter(n => !estPiege(n));
    const p = Math.min(pieges.length, Math.ceil(k * 2 / 3));
    return [...pieges.slice(0, p), ...autres, ...pieges.slice(p)].slice(0, k);
  }

  // Série de n nombres différents, à peu près autant de pairs que d'impairs
  function serie(niveau, n) {
    const pairs = niveau.nombres.filter(estPair), impairs = niveau.nombres.filter(x => !estPair(x));
    let k = Math.floor(n / 2) + Math.floor(Math.random() * 3) - 1;   // pas toujours exactement la moitié
    k = Math.min(pairs.length, Math.max(n - impairs.length, k));
    const choix = [...piocher(pairs, k), ...piocher(impairs, n - k)];

    // jamais plus de 3 réponses identiques de suite
    for (let essai = 0; essai < 200; essai++) {
      const s = melanger(choix);
      const longue = s.some((x, i) => i >= 3 && [1, 2, 3].every(j => estPair(s[i - j]) === estPair(x)));
      if (!longue) return s;
    }
    return melanger(choix);
  }

  const trouver = id => LISTE.find(n => n.id === id) || LISTE[0];
  const rang = id => LISTE.indexOf(trouver(id));

  return { LISTE, serie, trouver, rang, estPair };
})();
