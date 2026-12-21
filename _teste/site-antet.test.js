'use strict';
/* ANTETUL PE LAPTOP ȘI TELEFON (17.12.2026).
   Laptop: la 1280, 1366 și 1440 (și cu bara de derulare Windows, ~17 px mai puțin) nimic din antet nu se suprapune
   și niciun text nu trece pe două rânduri: fie meniul complet încape, fie apare meniul compact (☰).
   Peste 1440 meniul complet rămâne cum era.
   Telefon: bara de sus (limbă, telefon, program) nu mai apare, butonul zi / noapte rămâne în antet și funcționează,
   titlul din hero se vede întreg fără derulare (între antet și bara de jos), pagina nu e mai lată decât ecranul,
   numărul de telefon nu se rupe pe două rânduri nicăieri, bula WhatsApp nu apare peste bara de jos,
   butoanele din hero au fundal (nu sunt doar contur pe poză).
   Pică pe codul din 17.12.2026 dimineața. Rulează:  node _teste/site-antet.test.js */
const assert = require('assert'), { porneste, ruleaza, loadPlaywright } = require('./_comun');

const PAGINI = ['/index.html', '/vanzari.html'];

/* rulează în pagină: tot ce trebuie despre antet */
function citeste() {
  const vizibil = e => { if (!e) return false; const s = getComputedStyle(e), b = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && b.width > 0 && b.height > 0; };
  const cutie = e => { const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom }; };
  // un nod de text care trece pe două rânduri dă două dreptunghiuri
  const randuri = e => { let max = 1; const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) { if (!n.textContent.trim()) continue; const r = document.createRange(); r.selectNodeContents(n);
      const k = [...r.getClientRects()].filter(x => x.width > 1).length; if (k > max) max = k; } return max; };
  const nume = e => (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : e.tagName) + ' „' + e.textContent.trim().slice(0, 30) + '”';
  const nav = document.querySelector('#nav');
  const piese = [nav.querySelector('.logo'), ...nav.querySelectorAll('.nav-links > li > a, .nav-r > *, .hbg, .tema-btn')].filter(vizibil);
  const suprapuse = [];
  for (let i = 0; i < piese.length; i++) for (let j = i + 1; j < piese.length; j++) {
    if (piese[i].contains(piese[j]) || piese[j].contains(piese[i])) continue;
    const a = cutie(piese[i]), b = cutie(piese[j]), dx = Math.min(a.r, b.r) - Math.max(a.l, b.l), dy = Math.min(a.b, b.b) - Math.max(a.t, b.t);
    if (dx > -8 && dy > 0) suprapuse.push(nume(piese[i]) + ' × ' + nume(piese[j]) + ' (' + Math.round(dx) + ' px)');
  }
  const linkuri = nav.querySelectorAll('.nav-links > li > a');
  const tel = [...document.querySelectorAll('a[href^="tel:"]')].filter(vizibil);
  const W = document.documentElement.clientWidth;
  const bar = document.querySelector('.lang-bar'), mcta = document.querySelector('.mcta'), wa = document.querySelector('.wa');
  const h1 = document.querySelector('#hero h1, .hero-h');
  return {
    W, latPagina: document.documentElement.scrollWidth, innerW: window.innerWidth, scrollY: window.scrollY,
    complet: vizibil(nav.querySelector('.nav-links')), compact: vizibil(nav.querySelector('.hbg')),
    suprapuse, afara: piese.filter(e => cutie(e).r > W + 0.5 || cutie(e).l < -0.5).map(nume),
    pe2: [...linkuri, ...nav.querySelectorAll('.nav-r > *')].filter(vizibil).filter(e => randuri(e) > 1).map(nume),
    telPe2: tel.filter(e => randuri(e) > 1).map(e => nume(e) + ' ' + Math.round(e.getBoundingClientRect().height) + ' px'),
    navJos: nav.getBoundingClientRect().bottom,
    bara: vizibil(bar) ? Math.round(bar.getBoundingClientRect().height) : 0,
    temaInNav: [...nav.querySelectorAll('.tema-btn')].filter(vizibil).length,
    mctaSus: vizibil(mcta) ? mcta.getBoundingClientRect().top : innerHeight,
    wa: vizibil(wa), mcta: vizibil(mcta),
    h1: h1 && vizibil(h1) ? cutie(h1) : null, vh: innerHeight,
    butoaneHero: [...document.querySelectorAll('.hero-actions a, .hero-actions button')].filter(vizibil)
      .map(e => ({ t: e.textContent.trim().slice(0, 24), bg: getComputedStyle(e).backgroundColor }))
  };
}
const transparent = c => /^rgba\(.*,\s*0\)$/.test(c) || c === 'transparent';

(async () => {
  const S = await porneste(), tests = [], t = (n, f) => tests.push({ n, f }), { devices } = loadPlaywright();

  /* ── LAPTOP ── */
  const LATIMI = [1280, 1366, 1440, 1263, 1349, 1423]; // ultimele trei: aceleași ecrane, cu bara de derulare Windows
  for (const url of PAGINI) for (const w of LATIMI) {
    t(`laptop ${w} px ${url}: antetul nu se suprapune, nimic pe două rânduri, totul în ecran`, async () => {
      const c = await S.context({}, { ecran: { viewport: { width: w, height: 800 } } }), pg = await S.deschide(c, url), r = await pg.evaluate(citeste);
      assert.ok(r.complet !== r.compact, `meniul complet și cel compact: ${r.complet} / ${r.compact}`);
      assert.deepStrictEqual(r.suprapuse, [], 'se suprapun / se ating: ' + r.suprapuse.join('; '));
      assert.deepStrictEqual(r.pe2, [], 'pe două rânduri: ' + r.pe2.join('; '));
      assert.deepStrictEqual(r.telPe2, [], 'telefonul pe două rânduri: ' + r.telPe2.join('; '));
      assert.deepStrictEqual(r.afara, [], 'ies din ecran: ' + r.afara.join('; '));
      assert.ok(r.latPagina <= r.W + 1, `pagina are ${r.latPagina} px pe un ecran de ${r.W}`);
      if (w >= 1280) assert.ok(r.complet, `la ${w} px meniul complet trebuie să rămână`);
      await c.close();
    });
  }
  for (const w of [1920, 1600]) {
    t(`ecran lat ${w} px: meniul complet, ca înainte`, async () => {
      const c = await S.context({}, { ecran: { viewport: { width: w, height: 900 } } }), pg = await S.deschide(c, '/index.html'), r = await pg.evaluate(citeste);
      assert.ok(r.complet && !r.compact && r.bara > 0, JSON.stringify({ complet: r.complet, bara: r.bara }));
      assert.deepStrictEqual(r.suprapuse.concat(r.pe2), []);
      await c.close();
    });
  }

  /* ── TELEFON ── */
  const TELEFOANE = ['iPhone SE', 'iPhone 13', 'Pixel 5', 'Galaxy S8', 'Galaxy S9+'];
  for (const d of TELEFOANE) for (const url of PAGINI) {
    t(`${d} ${url}: fără bara de sus, zi / noapte în antet, nimic mai lat decât ecranul, telefonul pe un rând`, async () => {
      const c = await S.context({}, { ecran: devices[d] }), pg = await S.deschide(c, url), r = await pg.evaluate(citeste);
      assert.strictEqual(r.bara, 0, `bara de sus ocupă ${r.bara} px`);
      assert.ok(r.navJos <= 80, `antetul se termină la ${Math.round(r.navJos)} px`);
      assert.strictEqual(r.temaInNav, 1, 'butonul zi / noapte lipsește din antet');
      assert.ok(r.latPagina <= r.W + 1 && r.innerW === devices[d].viewport.width, `pagina are ${r.latPagina} px (fereastra ${r.innerW}) pe un ecran de ${devices[d].viewport.width}`);
      assert.deepStrictEqual(r.telPe2, [], 'telefonul pe două rânduri: ' + r.telPe2.join('; '));
      assert.deepStrictEqual(r.suprapuse, [], 'antet: ' + r.suprapuse.join('; '));
      assert.ok(r.mcta, 'bara de jos lipsește');
      assert.ok(!r.wa, 'bula WhatsApp apare peste bara de jos');
      // butonul din antet chiar schimbă tema
      const inainte = await pg.evaluate(() => document.documentElement.getAttribute('data-theme'));
      await pg.click('#nav .tema-btn');
      const dupa = await pg.evaluate(() => document.documentElement.getAttribute('data-theme'));
      assert.ok(dupa && dupa !== inainte, `tema: ${inainte} → ${dupa}`);
      await c.close();
    });
  }
  for (const d of TELEFOANE) {
    t(`${d} prima pagină: titlul din hero se vede întreg fără derulare; butoanele din hero au fundal`, async () => {
      const c = await S.context({}, { ecran: devices[d] }), pg = await S.deschide(c, '/index.html'), r = await pg.evaluate(citeste);
      assert.strictEqual(r.scrollY, 0);
      assert.ok(r.h1, 'titlul nu se vede');
      assert.ok(r.h1.t >= r.navJos - 0.5 && r.h1.b <= r.mctaSus + 0.5 && r.h1.l >= 0 && r.h1.r <= r.W + 0.5,
        `titlul ${Math.round(r.h1.t)}–${Math.round(r.h1.b)} px, spațiul liber ${Math.round(r.navJos)}–${Math.round(r.mctaSus)} px`);
      assert.ok(r.butoaneHero.length >= 2, JSON.stringify(r.butoaneHero));
      const fara = r.butoaneHero.filter(b => transparent(b.bg));
      assert.deepStrictEqual(fara, [], 'butoane fără fundal: ' + JSON.stringify(fara));
      await c.close();
    });
  }

  await ruleaza(tests, S.inchide);
})();
