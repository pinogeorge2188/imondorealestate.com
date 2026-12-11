'use strict';
/* FONTURILE BRANDULUI (refăcut 11.12.2026; originalul din 24.10 s-a pierdut): Playfair Display + Poppins găzduite pe site,
   doar fișierele folosite, nimic de la Google Fonts. Static (fișiere) + în browser: ce fonturi se încarcă și de unde. */
const assert = require('assert'), fs = require('fs'), path = require('path'), { porneste, ruleaza, SITE } = require('./_comun');
const PAGINI = fs.readdirSync(SITE).filter(f => /\.html$/.test(f) && !/^fisa-/.test(f)).concat(fs.readdirSync(path.join(SITE, 'zone')).map(f => 'zone/' + f));
const CSS = fs.readFileSync(path.join(SITE, 'assets/fonturi.css'), 'utf8');
const FATA = [...CSS.matchAll(/@font-face\{([^}]*)\}/g)].map(m => ({ fam: /font-family:'([^']+)'/.exec(m[1])[1], st: /font-style:(\w+)/.exec(m[1])[1], w: /font-weight:([\d ]+)/.exec(m[1])[1], src: /url\(([^)]+)\)/.exec(m[1])[1], adj: (/size-adjust:([\d.]+%)/.exec(m[1]) || [])[1] }));

(async () => {
  const S = await porneste(), tests = [], t = (n, f) => tests.push({ n, f });
  t('toate paginile (' + PAGINI.length + '): fonturile din assets/fonturi.css, cu preîncărcare; nimic de la Google Fonts', () => {
    PAGINI.forEach(f => { const s = fs.readFileSync(path.join(SITE, f), 'utf8'), B = f.startsWith('zone/') ? '../' : '';
      assert.ok(s.includes(`href="${B}assets/fonturi.css"`), f + ': lipsește fonturi.css');
      assert.ok(!/fonts\.googleapis|fonts\.gstatic/.test(s), f + ': încă Google Fonts');
      ['Poppins-300-latin', 'PlayfairDisplay-400-latin'].forEach(x => assert.ok(s.includes(`<link rel="preload" href="${B}assets/fonts/${x}.woff2" as="font" type="font/woff2" crossorigin>`), f + ': preîncărcare ' + x)); });
  });
  t('fișele pentru client / colaborare: tot fonturile de pe site, nimic de la Google', () => {
    ['fisa-client.html', 'fisa-colaborare.html'].forEach(f => { const s = fs.readFileSync(path.join(SITE, f), 'utf8'); assert.ok(s.includes('href="assets/fonturi.css"') && !/fonts\.googleapis|fonts\.gstatic/.test(s), f); });
  });
  t('nicio urmă de Cormorant Garamond / Jost în pagini și în stilurile site-ului', () => {
    PAGINI.concat(['assets/shared.css', 'assets/consent.js', 'assets/lightbox.js', 'assets/galerie.js']).forEach(f => assert.ok(!/Cormorant|'Jost'/.test(fs.readFileSync(path.join(SITE, f), 'utf8')), f));
  });
  t('doar ce se folosește: Playfair (2 fișiere variabile, normal + italic), Poppins 300 / 400 / 500 + 300 italic (Despre) + 600 (fișe); latin + latin-ext; fișierele există; sub 170 KB', () => {
    const set = [...new Set(FATA.filter(x => !/^IMONDO/.test(x.fam)).map(x => x.fam + ' ' + x.w + ' ' + x.st))].sort();
    assert.deepStrictEqual(set, ['Playfair Display 400 900 italic', 'Playfair Display 400 900 normal', 'Poppins 300 italic', 'Poppins 300 normal', 'Poppins 400 normal', 'Poppins 500 normal', 'Poppins 600 normal']);
    FATA.forEach(x => assert.ok(fs.existsSync(path.join(SITE, 'assets', x.src)), x.src));
    const fis = fs.readdirSync(path.join(SITE, 'assets/fonts')), w2 = fis.filter(f => f.endsWith('.woff2'));
    assert.strictEqual(w2.length, 14, w2.join(',')); assert.ok(w2.every(f => /-(latin|latin-ext)\.woff2$/.test(f)));
    assert.ok(fis.includes('OFL-PlayfairDisplay.txt') && fis.includes('OFL-Poppins.txt'), 'licențele OFL lângă fișiere');
    const total = w2.reduce((a, f) => a + fs.statSync(path.join(SITE, 'assets/fonts', f)).size, 0); assert.ok(total < 170 * 1024, 'prea mare: ' + total);
  });
  t('două nume pe aceleași fișiere: originalul (pagina proprietății, fișele) și „IMONDO …” ajustat (Playfair 88%, Poppins 90%)', () => {
    const orig = FATA.filter(x => !/^IMONDO/.test(x.fam)), adj = FATA.filter(x => /^IMONDO/.test(x.fam));
    assert.strictEqual(orig.length, adj.length);
    orig.forEach(o => assert.ok(adj.some(a => a.src === o.src && a.w === o.w && a.st === o.st), o.src));
    adj.forEach(a => assert.strictEqual(a.adj, /Playfair/.test(a.fam) ? '88%' : '90%', a.fam + ' ' + a.src)); assert.ok(orig.every(o => !o.adj));
  });
  t('în browser: prima pagină și pagina proprietății încarcă fonturile de pe site (Playfair + Poppins), nicio cerere spre Google', async () => {
    for (const u of ['/index.html', '/proprietate.html?id=pp_1']) {
      const c = await S.context({ proprietari: { o1: { agent_uid: '', proprietati: [{ id: 'pp_1', status: 'Activ', tip_tranzactie: 'Vânzare', tipologie: 'Apartament', zona: 'Floreasca', pret: 1, poze: [] }] } } });
      const google = []; c.on('request', r => { if (/fonts\.(googleapis|gstatic)/.test(r.url())) google.push(r.url()); });
      const pg = await S.deschide(c, u); await pg.evaluate(() => document.fonts.ready);
      const inc = await pg.evaluate(() => [...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/["']/g, '')))]);
      assert.deepStrictEqual(google, [], u); assert.ok(inc.some(f => /Playfair/.test(f)) && inc.some(f => /Poppins/.test(f)), u + ': ' + inc.join(','));
      await c.close();
    }
  });
  t('nicio eroare JavaScript', async () => { assert.deepStrictEqual(S.erori, []); });
  await ruleaza(tests, S.inchide);
})();
