'use strict';
/* COD EXTERN (11.12.2026). Site-ul nu încarcă scripturi, stiluri sau fonturi de pe alte domenii, cu excepțiile de mai jos.
   1) În fișiere: <script src>, <link rel=stylesheet|preload|modulepreload> și import()/src în JS care duc în afara site-ului.
   2) În browser, pe pagina proprietății și pe cea de proiect (paginile cu formularul): ce scripturi, stiluri și fonturi se cer efectiv.
   EXCEPȚII ACCEPTATE ACUM (de revăzut separat):
   • Firebase SDK 10.7.1 de pe www.gstatic.com — citirea proprietăților din Firestore, pe paginile cu liste și pe pagina proprietății;
   • Google Analytics și Meta Pixel — doar în assets/consent.js, doar după acordul vizitatorului pentru cookie-uri de analiză. */
const assert = require('assert'), fs = require('fs'), path = require('path'), { porneste, ruleaza } = require('./_comun');
const SITE = path.join(__dirname, '..');
const PERMIS = [/^https:\/\/www\.gstatic\.com\/firebasejs\/10\.7\.1\/firebase-(app|firestore)\.js$/];
const PERMIS_CONSIMTAMANT = [/^https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=$/, /^https:\/\/connect\.facebook\.net\//];
const fisiere = () => [...fs.readdirSync(SITE).filter(f => f.endsWith('.html')), ...fs.readdirSync(path.join(SITE, 'zone')).filter(f => f.endsWith('.html')).map(f => 'zone/' + f),
  ...fs.readdirSync(path.join(SITE, 'assets')).filter(f => f.endsWith('.js')).map(f => 'assets/' + f)];

(async () => {
  const tests = [], t = (n, f) => tests.push({ n, f });
  t('în fișiere: niciun script / stil / font de pe alt domeniu, în afară de Firebase (și GA / Meta în consent.js, după acord)', async () => {
    const gasit = [];
    for (const f of fisiere()) {
      const s = fs.readFileSync(path.join(SITE, f), 'utf8'), url = [];
      for (const m of s.matchAll(/<script\b[^>]*\bsrc\s*=\s*["'](https?:)?\/\/([^"']+)["']/gi)) url.push('https://' + m[2]);
      for (const m of s.matchAll(/<link\b[^>]*>/gi)) if (/rel\s*=\s*["'](stylesheet|preload|modulepreload)["']/i.test(m[0])) { const h = /href\s*=\s*["'](https?:)?\/\/([^"']+)["']/i.exec(m[0]); if (h) url.push('https://' + h[2]); }
      for (const m of s.matchAll(/import\(\s*['"](https?:\/\/[^'"]+)['"]/g)) url.push(m[1]);
      for (const m of s.matchAll(/FS_URL\s*=\s*['"](https?:\/\/[^'"]+)['"]/g)) url.push(m[1]);
      for (const m of s.matchAll(/createElement\(\s*['"]script['"]\s*\)[^]{0,200}?\.src\s*=\s*['"](https?:\/\/[^'"]+)['"]/g)) url.push(m[1]);   // script creat din JS (imaginile nu contează aici)
      for (const u of url) {
        if (PERMIS.some(r => r.test(u))) continue;
        if (f === 'assets/consent.js' && PERMIS_CONSIMTAMANT.some(r => r.test(u))) continue;
        gasit.push(f + ': ' + u);
      }
    }
    assert.deepStrictEqual(gasit, []);
  });
  const S = await porneste();
  const PROP = { id: 'pp_1', status: 'Activ', tip_tranzactie: 'Vânzare', tipologie: 'Apartament', zona: 'Floreasca', pret: 300000, latitudine: 44.47, longitudine: 26.11, poze: ['https://img.test/p1.jpg'] };
  const DATA = { proprietari: { o1: { agent_uid: '', proprietati: [PROP] } }, proiecte: { a: { status: 'Activ', slug: 'obor', nume_ansamblu: 'Obor', zona: 'Obor', latitudine: 44.45, longitudine: 26.13, poze: ['https://img.test/p1.jpg'] } } };
  for (const url of ['/proprietate.html?id=pp_1', '/proiect.html?slug=obor']) t('în browser, ' + url.split('?')[0] + ': harta pornește, iar scripturile / stilurile / fonturile vin doar de pe site (+ Firebase)', async () => {
    const c = await S.context(DATA), cerute = [];
    c.on('request', r => { if (['script', 'stylesheet', 'font'].includes(r.resourceType()) && !r.url().startsWith(S.BASE)) cerute.push(r.url()); });
    const pg = await S.deschide(c, url);
    assert.ok(await pg.evaluate(() => typeof window.L === 'object' && !!document.querySelector('.leaflet-container')), 'harta Leaflet nu s-a creat');
    assert.deepStrictEqual(cerute.filter(u => !PERMIS.some(r => r.test(u))), []); await c.close();
  });
  await ruleaza(tests, S.inchide);
})();
