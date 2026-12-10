/* SITE — confidențialitatea adresei (14.10.2026): adresa și coordonatele proprietății nu apar NICĂIERI pe site
   (text, linkuri, atribute, date structurate, meta), pe nicio pagină. Doar zona.
   Repo-ul site-ului: IMONDO_SITE (implicit ../imondorealestate.com). Rulează:  npm run test:site */
'use strict';
const assert = require('assert');
const http = require('http');
const fs = require('fs');
const path = require('path');
const SITE = path.resolve(process.env.IMONDO_SITE || path.join(__dirname, '..'));
function loadPlaywright() {
  const roots = [process.cwd(), path.join(__dirname, '..', 'ui')];
  try { roots.push(require('child_process').execSync('npm root -g').toString().trim()); } catch (e) { }
  for (const n of ['playwright', 'playwright-core']) for (const r of roots) { try { return require(require.resolve(n, { paths: [r] })); } catch (e) { } }
  throw new Error('playwright lipsește');
}
// Firestore simulat: datele, întârzierile și erorile vin din window.__FAKE (pus de test înainte de încărcarea paginii)
const FAKE_FS = `
const F = () => window.__FAKE;
const wait = ms => new Promise(r => setTimeout(r, ms || 0));
const ts = v => (v && v.__ts) ? { toMillis: () => v.__ts } : v;
const clone = o => { const c = JSON.parse(JSON.stringify(o)); if (c && c.modificati) Object.keys(c.modificati).forEach(k => { c.modificati[k] = ts(c.modificati[k]); }); return c; };
const DB = { fake: true }; export function getFirestore() { return DB; }
export function collection(db, name) { return { col: name }; }
export function doc(db, col, id) { return { col, id }; }
export async function getDocs(ref) {
  const f = F(); await wait((f.delay || {})[ref.col]);
  if ((f.fail || {})[ref.col]) throw new Error('rețea (' + ref.col + ')');
  const docs = Object.keys(f.cols[ref.col] || {}).map(id => ({ id, data: () => clone(f.cols[ref.col][id]) }));
  f.reads.push(ref.col + ':' + docs.length);
  return { size: docs.length, forEach: cb => docs.forEach(cb) };
}
export async function getDoc(ref) {
  const f = F(); await wait((f.delay || {}).getDoc);
  f.reads.push('doc:' + ref.col + '/' + ref.id);
  const d = (f.cols[ref.col] || {})[ref.id];
  return { id: ref.id, exists: () => !!d, data: () => d ? clone(d) : undefined };
}
export const query = (x) => x, where = () => null;`;
const FAKE_APP = `export function initializeApp(c, n) { return { name: n }; } export function getApps() { return []; }`;

const NOW = Date.now(), min = m => NOW + m * 60000;
const owner = (n, tip, extra) => Object.assign({ agent_uid: 'ag1', agent_nume: 'Pino George', proprietati: [{ id: 'pp_' + n, denumire: 'Proprietate ' + n, status: 'Activ', tip_tranzactie: tip || 'Vânzare', tipologie: 'Apartament', zona: 'Floreasca', pret: 300000 + n, camere: 3, suprafata: 90, poze: [] }] }, extra || {});
function scenario(o) {
  const prop = { o1: owner(1), o2: owner(2), o3: owner(3, 'Închiriere', { proprietati: [{ id: 'pp_3', denumire: 'Vila de inchiriat Kiseleff', status: 'Activ', tip_tranzactie: 'Închiriere', tipologie: 'Casa/Vila', zona: 'Kiseleff', pret: 4500, poze: [] }] }) };
  const cache = {
    index: { versiune: 7, K: 1, inclus_pana_la: new Date(min(-60)).toISOString(), toleranta_min: 15, patch_max: 10 },
    lista_0: { versiune: 7, proprietari: JSON.parse(JSON.stringify(prop)) },
    meta: { modificati: { o1: { __ts: min(-90) } }, modificat_la: { __ts: min(-90) } }
  };
  return Object.assign({ cols: { proprietari: prop, site_cache: cache }, delay: {}, fail: {}, reads: [] }, o ? o({ prop, cache }) : {});
}

(async () => {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(SITE, p);
    if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream' });
    res.end(fs.readFileSync(f));
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + srv.address().port;
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch();
  // 21.10: coordonatele apar pe site DOAR cu „Afișează pinul exact pe site” (pozitie_exacta); adresa nu apare niciodată
  const SECRET = ['Traian Vuia', 'et 3, ap 7', '44.5512', '26.0678'];
  const prop = {
    o1: { agent_nume: 'Pino', proprietati: [{ id: 'pp_ot', denumire: '3 Camere Otopeni', status: 'Activ', tip_tranzactie: 'Vânzare', tipologie: 'Apartament', zona: 'Otopeni', pret: 140000, camere: 3, suprafata: 78,
      adresa: 'Traian Vuia 3, et 3, ap 7', latitudine: '44.5512', longitudine: '26.0678', poze: [] }] },
    o2: { agent_nume: 'Pino', proprietati: [{ id: 'pp_ki', denumire: 'Vila Kiseleff', status: 'Activ', tip_tranzactie: 'Închiriere', tipologie: 'Casa/Vila', zona: 'Kiseleff', pret: 4500,
      latitudine: '44.4614', longitudine: '26.0778', pozitie_exacta: true, poze: [] }] },
    o3: { agent_nume: 'Pino', proprietati: [{ id: 'pp_fl', denumire: 'Ap Floreasca', status: 'Activ', tip_tranzactie: 'Vânzare', tipologie: 'Apartament', zona: 'Floreasca', pret: 500000, adresa: 'Str. Secretă 9', poze: [] }] }
  };
  async function check(urlPath, waitFor) {
    const page = await browser.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(String(e.message || e)));
    const external = [];
    await page.route('**/*', route => {
      const u = route.request().url();
      if (u.indexOf('firebase-firestore.js') >= 0) return route.fulfill({ status: 200, contentType: 'application/javascript', body: FAKE_FS });
      if (u.indexOf('firebase-app.js') >= 0) return route.fulfill({ status: 200, contentType: 'application/javascript', body: FAKE_APP });
      if (u.indexOf(BASE) === 0) return route.continue();
      external.push(u); return route.abort();
    });
    await page.addInitScript(p => { window.__FAKE = { cols: { proprietari: p, site_cache: {} }, delay: {}, fail: {}, reads: [] }; }, prop);
    await page.goto(BASE + urlPath);
    await page.waitForFunction(w => document.body.innerText.indexOf(w) >= 0, waitFor, { timeout: 8000 });
    await page.waitForTimeout(300);
    const html = await page.content();
    const leaks = SECRET.concat(['Str. Secretă']).filter(s => html.indexOf(s) >= 0 || html.indexOf(encodeURIComponent(s)) >= 0 || html.indexOf(encodeURIComponent(s).replace(/%20/g, '+')) >= 0);
    const out = { html, leaks, errors, external, page };
    return out;
  }
  const tests = []; const t = (n, f) => tests.push({ n, f });
  t('pagina anunțului din Otopeni (pin exact nebifat): nici adresa, nici coordonatele — în text, linkuri, JSON-LD, meta', async () => {
    const r = await check('/proprietate.html?id=pp_ot', '3 Camere Otopeni');
    assert.deepStrictEqual(r.leaks, [], 'scurgeri: ' + r.leaks.join(', '));
    assert.ok(/📍 Otopeni/.test(await r.page.evaluate(() => document.getElementById('pvLoc').textContent)));
    const href = await r.page.evaluate(() => document.getElementById('pdMap').href);
    assert.strictEqual(decodeURIComponent(href.split('query=')[1]), 'Otopeni, Ilfov');
    assert.deepStrictEqual(r.errors, []); await r.page.close();
  });
  t('vila din Kiseleff (pin exact bifat): adresa nu apare; linkul hărții merge pe pin', async () => {
    const r = await check('/proprietate.html?id=pp_ki', 'Vila Kiseleff');
    assert.deepStrictEqual(r.leaks, []);
    assert.strictEqual(decodeURIComponent((await r.page.evaluate(() => document.getElementById('pdMap').href)).split('query=')[1]), '44.4614,26.0778');
    assert.deepStrictEqual(r.errors, []); await r.page.close();
  });
  for (const [u, w] of [['/vanzari.html', '3 Camere Otopeni'], ['/inchirieri.html', 'Vila Kiseleff'], ['/index.html', '3 Camere Otopeni'], ['/zone/floreasca.html', 'Ap Floreasca'], ['/fisa-client.html?id=pp_ot', '3 Camere Otopeni'], ['/fisa-colaborare.html?id=pp_fl', 'Floreasca']]) {
    t(u + ': fără adresă', async () => { const r = await check(u, w); assert.deepStrictEqual(r.leaks, [], r.leaks.join()); assert.deepStrictEqual(r.errors, []); await r.page.close(); });
  }
  let ok = 0, fail = 0;
  for (const x of tests) { try { await x.f(); ok++; console.log('  ✓ ' + x.n); } catch (e) { fail++; console.log('  ✗ ' + x.n + '\n      ' + String(e && e.message).slice(0, 400)); } }
  console.log('\n' + ok + ' trecute, ' + fail + ' eșuate');
  await browser.close(); srv.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
