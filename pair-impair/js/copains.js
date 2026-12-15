// ─────────────────────────────────────────────
//  Glisser un élément (doigt ou souris) ou simplement le toucher
// ─────────────────────────────────────────────
const Glisser = (() => {
  const SEUIL = 8;   // en dessous, c'est un simple toucher

  // options : actif(), toucher(), bouger(x, y), lacher(x, y) → true si l'élément a trouvé sa place
  function brancher(el, o) {
    let depart = null, loin = false;

    function remettre(anime) {
      const t = el.style.transform;
      el.classList.remove('glisse');
      el.style.transform = '';
      if (anime && t) el.animate([{ transform: t }, { transform: 'none' }], { duration: 200, easing: 'ease-out' });
    }

    el.addEventListener('pointerdown', e => {
      if (depart || e.button !== 0 || !o.actif()) return;
      e.preventDefault();
      depart = { id: e.pointerId, x: e.clientX, y: e.clientY };
      loin = false;
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', e => {
      if (!depart || e.pointerId !== depart.id || !o.actif()) return;
      const dx = e.clientX - depart.x, dy = e.clientY - depart.y;
      if (!loin && Math.hypot(dx, dy) < SEUIL) return;
      loin = true;
      el.classList.add('glisse');
      el.style.transform = `translate(${dx}px, ${dy}px)`;
      if (o.bouger) o.bouger(e.clientX, e.clientY);
    });
    el.addEventListener('pointerup', e => {
      if (!depart || e.pointerId !== depart.id) return;
      depart = null;
      if (!o.actif()) remettre(false);
      else if (!loin) { if (o.toucher) o.toucher(); }
      else remettre(!o.lacher(e.clientX, e.clientY));
    });
    el.addEventListener('pointercancel', () => {
      if (!depart) return;
      depart = null;
      if (o.bouger) o.bouger(-1, -1);
      remettre(true);
    });
  }

  return { brancher };
})();

// ─────────────────────────────────────────────
//  Niveau 1 : mettre les copains deux par deux
// ─────────────────────────────────────────────
const Copains = (() => {
  const ANIMAUX = ['🐰', '🐱', '🐶', '🐻', '🦊', '🐼', '🐸', '🐥', '🦄', '🐨'];
  const animal = () => ANIMAUX[Math.floor(Math.random() * ANIMAUX.length)];

  let pre, duos, choisi, quandFini;

  function creer(emoji) {
    const c = document.createElement('div');
    c.className = 'copain';
    c.textContent = emoji;
    return c;
  }

  const dansPre = () => [...pre.children];
  const milieu = el => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };

  function demarrer(scene, n, emoji, fini) {
    quandFini = fini;
    choisi = null;
    scene.innerHTML = '<div class="pre"></div><div class="duos"></div>';
    pre = scene.querySelector('.pre');
    duos = scene.querySelector('.duos');

    // 10 places (5 × 2) tirées au sort, avec un petit décalage
    const places = Array.from({ length: 10 }, (_, i) => i);
    const alea = v => (Math.random() * 2 - 1) * v;
    for (let i = 0; i < n; i++) {
      const [p] = places.splice(Math.floor(Math.random() * places.length), 1);
      const c = creer(emoji);
      c.style.left = (p % 5) * 20 + 10 + alea(2) + '%';
      c.style.top = Math.floor(p / 5) * 46 + 27 + alea(6) + '%';
      pre.append(c);
      Glisser.brancher(c, {
        actif: () => c.parentElement === pre && dansPre().length > 1,
        toucher: () => toucher(c),
        lacher: () => lacher(c),
      });
    }
    verifier();
  }

  function choisir(c) {
    if (choisi) choisi.classList.remove('choisi');
    choisi = c;
    if (c) c.classList.add('choisi');
  }

  function toucher(c) {
    if (!choisi) choisir(c);
    else if (choisi === c) choisir(null);
    else unir(choisi, c);
  }

  // Lâché près d'un autre copain ? Ils forment une paire.
  function lacher(c) {
    const a = milieu(c);
    let proche = null, min = c.offsetWidth * 1.1;
    for (const autre of dansPre()) {
      if (autre === c) continue;
      const b = milieu(autre), dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (dist < min) { min = dist; proche = autre; }
    }
    if (!proche) return false;
    unir(c, proche);
    return true;
  }

  function unir(a, b) {
    choisir(null);
    const deux = [a, b], avant = deux.map(milieu);
    const duo = document.createElement('div');
    duo.className = 'duo';
    deux.forEach(c => {
      c.classList.remove('glisse', 'indice');
      c.removeAttribute('style');
      duo.append(c);
    });
    duos.append(duo);
    deux.forEach((c, i) => {
      const m = milieu(c);
      c.animate([
        { transform: `translate(${avant[i].x - m.x}px, ${avant[i].y - m.y}px) scale(1.4)` },
        { transform: 'none' },
      ], { duration: 350, easing: 'ease-out' });
    });
    Son.bon();
    verifier();
  }

  function verifier() {
    if (dansPre().length <= 1) quandFini();
  }

  // (re)lance une animation CSS
  function animer(c, classe) {
    c.classList.remove(classe);
    void c.offsetWidth;
    c.classList.add(classe);
  }

  const montrerSeul = () => dansPre().forEach(c => animer(c, 'seul'));

  // Aide : deux copains font signe, ou celui qui est resté seul
  function indice() {
    const deux = dansPre().slice(0, 2);
    if (deux.length < 2) montrerSeul();
    else deux.forEach(c => animer(c, 'indice'));
  }

  return { demarrer, indice, montrerSeul, creer, animal };
})();
