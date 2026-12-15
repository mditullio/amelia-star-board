// ─────────────────────────────────────────────
//  Démonstrations : le nombre rangé deux par deux
// ─────────────────────────────────────────────
const Demo = (() => {
  let jeton = 0;   // change à chaque démonstration pour annuler la précédente
  const pause = ms => new Promise(r => setTimeout(r, ms));
  const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

  function element(balise, cls = '') {
    const e = document.createElement(balise);
    e.className = cls;
    return e;
  }

  // Petits nombres : des duos d'animaux, avec une place vide à côté de celui qui est seul
  async function copains({ zone, n, emoji, anime, dire }, vivant) {
    const duos = element('div', 'duos');
    zone.replaceChildren(duos);
    if (anime) dire('On met les copains deux par deux…');
    for (let i = 0; i < n; i += 2) {
      const duo = element('div', anime ? 'duo apparait' : 'duo');
      const a = Copains.creer(emoji);
      duo.append(a);
      if (i + 1 < n) duo.append(Copains.creer(emoji));
      else {
        a.classList.add('seul');
        duo.append(element('div', 'place'));
      }
      duos.append(duo);
      if (anime) { await pause(600); if (!vivant()) return; }
    }
    if (anime) await pause(500);
  }

  function paquet(n, cls = '') {
    const p = element('div', 'paquet ' + cls);
    for (let i = 0; i < n; i++) p.append(element('i'));
    return p;
  }

  function unites(u) {
    if (u === 0) {
      const z = element('div', 'zero');
      z.textContent = '0 unité';
      return z;
    }
    const p = paquet(u, 'unites');
    if (u % 2) {
      p.lastChild.className = 'seul';
      p.append(element('i', 'vide'));
    }
    return p;
  }

  // Grands nombres : chaque dizaine = 5 paires, donc seules les unités comptent
  async function secret({ zone, nombre, n, anime, dire, voix }, vivant) {
    const d = Math.floor(n / 10), u = n % 10, lent = voix ? 1.6 : 1;
    const cubes = element('div', 'cubes');
    zone.replaceChildren(cubes);
    nombre.classList.remove('secret');
    for (let i = 0; i < d; i++) cubes.append(paquet(10));
    cubes.append(unites(u));
    if (anime) {
      dire(`${n}, c'est ${pluriel(d, 'dizaine')} et ${pluriel(u, 'unité')}.`);
      await pause(2200 * lent); if (!vivant()) return;
      dire(`Dans ${d > 1 ? 'les dizaines' : 'la dizaine'}, tout le monde a un copain. Toujours !`);
      await pause(2800 * lent); if (!vivant()) return;
    }
    cubes.classList.add('secret');
    nombre.classList.add('secret');
    if (anime) {
      dire(`Le secret : on regarde seulement le dernier chiffre, le ${u}.`);
      await pause(2600 * lent);
    }
  }

  // Renvoie true si la démonstration est allée jusqu'au bout
  async function lancer(o) {
    const moi = ++jeton, vivant = () => moi === jeton;
    o.nombre.classList.add('petit');
    await (o.jeu === 'secret' ? secret : copains)(o, vivant);
    return vivant();
  }

  return { lancer, arreter() { jeton++; } };
})();
