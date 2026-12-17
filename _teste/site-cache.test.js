/* SITE (imondorealestate.com) — încărcarea proprietăților din lista publică (assets/data.js), 13.10.2026.
   Rulează paginile REALE ale site-ului în Chromium, cu Firestore simulat (modulul gstatic e înlocuit),
   și numără citirile. Repo-ul site-ului: variabila IMONDO_SITE (implicit ../imondorealestate.com).
   Rulează:  npm run test:site */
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
  if (!fs.existsSync(path.join(SITE, 'assets', 'data.js'))) throw new Error('Nu găsesc repo-ul site-ului la ' + SITE);
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    if (p === '/__test.html') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<!doctype html><meta charset="utf-8"><body></body>'); }
    const f = path.join(SITE, p);
    if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    const ext = path.extname(f);
    res.writeHead(200, { 'Content-Type': { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css' }[ext] || 'application/octet-stream' });
    res.end(fs.readFileSync(f));
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + srv.address().port;
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch();
  async function open(urlPath, fake) {
    const page = await browser.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(String(e.message || e)));
    await page.route('**/*', route => {
      const u = route.request().url();
      if (u.indexOf('firebase-firestore.js') >= 0) return route.fulfill({ status: 200, contentType: 'application/javascript', body: FAKE_FS });
      if (u.indexOf('firebase-app.js') >= 0) return route.fulfill({ status: 200, contentType: 'application/javascript', body: FAKE_APP });
      if (u.indexOf(BASE) === 0) return route.continue();
      return route.abort();   // fonturi, imagini, analytics: nu contează aici
    });
    await page.addInitScript(f => { window.__FAKE = f; }, fake);
    await page.goto(BASE + urlPath);
    return { page, errors };
  }
  // încărcarea direct prin modul, pe o pagină goală
  async function load(fake) {
    const { page, errors } = await open('/__test.html', fake);
    const t0 = Date.now();
    const r = await page.evaluate(async () => {
      const m = await import('/assets/data.js');
      try {
        const s = await m.incarcaProprietari({ fake: true });
        const ids = []; const den = {}; s.forEach(d => { ids.push(d.id); den[d.id] = (d.data().proprietati || []).map(p => p.denumire).join(); });
        const again = await m.incarcaProprietari({ fake: true });
        return { sursa: s.sursa, ids: ids.sort(), den, reads: window.__FAKE.reads };
      } catch (e) { return { eroare: String(e && e.message || e), reads: window.__FAKE.reads }; }
    });
    r.ms = Date.now() - t0; await page.close(); assert.deepStrictEqual(errors, []);
    return r;
  }
  const tests = []; const t = (n, f) => tests.push({ n, f });

  t('listă proaspătă: o singură citire de colecție (site_cache), NICIO citire din proprietari', async () => {
    const r = await load(scenario());
    assert.ok(r.sursa === 'cache' && r.ids.join() === 'o1,o2,o3', JSON.stringify(r));
    assert.deepStrictEqual(r.reads, ['site_cache:3']);
  });
  t('modificări după regenerare (sub maxim): citește doar fișele acelea, vede imediat schimbarea și ștergerea', async () => {
    const r = await load(scenario(({ prop, cache }) => {
      prop.o2 = owner(2, 'Vânzare', { proprietati: [{ id: 'pp_2', denumire: 'PRET NOU', status: 'Activ', tip_tranzactie: 'Vânzare' }] });
      delete prop.o1;
      cache.meta.modificati = { o1: { __ts: min(-2) }, o2: { __ts: min(-1) } };
      return {};
    }));
    assert.ok(/^cache \+ 2/.test(r.sursa) && r.ids.join() === 'o2,o3' && r.den.o2 === 'PRET NOU', JSON.stringify(r));
    assert.deepStrictEqual(r.reads.sort(), ['doc:proprietari/o1', 'doc:proprietari/o2', 'site_cache:3']);
  });
  t('multe modificări (peste maxim), dar sub toleranța de 15 minute: lista așa cum e, fără citire directă', async () => {
    const r = await load(scenario(({ cache }) => { for (let i = 0; i < 12; i++) cache.meta.modificati['x' + i] = { __ts: min(-5) }; return {}; }));
    assert.ok(/^cache \(fără ultimele 12/.test(r.sursa) && r.reads.join() === 'site_cache:3', JSON.stringify(r));
  });
  t('multe modificări mai vechi decât toleranța: citire directă (corect, ca înainte)', async () => {
    const r = await load(scenario(({ cache }) => { for (let i = 0; i < 12; i++) cache.meta.modificati['x' + i] = { __ts: min(-16) }; return {}; }));
    assert.ok(r.sursa === 'direct' && r.reads.indexOf('proprietari:3') >= 0, JSON.stringify(r));
  });
  t('toleranța vine din Panoul CRM (index): 30 de minute → lista de acum 16 minute încă e folosită', async () => {
    const r = await load(scenario(({ cache }) => { cache.index.toleranta_min = 30; for (let i = 0; i < 12; i++) cache.meta.modificati['x' + i] = { __ts: min(-16) }; return {}; }));
    assert.ok(/^cache/.test(r.sursa), r.sursa);
  });
  t('lista lipsește / bucată lipsă / versiuni amestecate → citire directă', async () => {
    assert.strictEqual((await load(scenario(({ cache }) => { delete cache.index; return {}; }))).sursa, 'direct');
    assert.strictEqual((await load(scenario(({ cache }) => { delete cache.lista_0; return {}; }))).sursa, 'direct');
    assert.strictEqual((await load(scenario(({ cache }) => { cache.lista_0.versiune = 6; return {}; }))).sursa, 'direct');
    assert.strictEqual((await load(scenario(({ cache }) => { cache.index = { versiune: 1, K: 2 }; cache.lista_0.versiune = 1; return {}; }))).sursa, 'direct');
  });
  t('lista dă eroare → citire directă; și citirea directă dă eroare → eroare (pagina își arată mesajul de azi)', async () => {
    assert.strictEqual((await load(scenario(() => ({ fail: { site_cache: true } })))).sursa, 'direct');
    const r = await load(scenario(() => ({ fail: { site_cache: true, proprietari: true } })));
    assert.ok(r.eroare, JSON.stringify(r));
  });
  t('lista răspunde greu (3 s), citirea directă repede → rezultat direct în ~2 secunde, nu 3', async () => {
    const r = await load(scenario(() => ({ delay: { site_cache: 3000, proprietari: 100 } })));
    assert.ok(r.sursa === 'direct' && r.ms < 2900, JSON.stringify({ s: r.sursa, ms: r.ms }));
  });
  t('lista întârzie 2,5 s, dar directa e și mai lentă (6 s) → se folosește lista, imediat ce vine', async () => {
    const r = await load(scenario(() => ({ delay: { site_cache: 2500, proprietari: 6000 } })));
    assert.ok(r.sursa === 'cache' && r.ms < 4500, JSON.stringify({ s: r.sursa, ms: r.ms }));
  });
  t('ceas greșit la vizitator / moment „din viitor” în meta: nu blochează lista', async () => {
    const r = await load(scenario(({ cache }) => { cache.meta.modificati.o2 = { __ts: min(60 * 24) }; return {}; }));
    assert.ok(/^cache/.test(r.sursa), r.sursa);
  });

  // ── paginile reale ──
  async function pageText(urlPath, fake, waitFor) {
    const { page, errors } = await open(urlPath, fake);
    await page.waitForFunction(w => document.body.innerText.indexOf(w) >= 0, waitFor, { timeout: 8000 }).catch(() => {});
    const out = { text: await page.evaluate(() => document.body.innerText), reads: await page.evaluate(() => window.__FAKE.reads), errors };
    await page.close(); return out;
  }
  t('vanzari.html: proprietățile de vânzare din listă; închirierea NU apare la vânzări', async () => {
    const r = await pageText('/vanzari.html', scenario(), 'Proprietate 1');
    assert.ok(/Proprietate 1/.test(r.text) && /Proprietate 2/.test(r.text) && !/Vila de inchiriat/.test(r.text), r.text.slice(0, 300));
    assert.deepStrictEqual(r.reads, ['site_cache:3']); assert.deepStrictEqual(r.errors, []);
  });
  t('inchirieri.html: doar închirierea', async () => {
    const r = await pageText('/inchirieri.html', scenario(), 'Vila de inchiriat');
    assert.ok(/Vila de inchiriat/.test(r.text) && !/Proprietate 1/.test(r.text), r.text.slice(0, 300)); assert.deepStrictEqual(r.errors, []);
  });
  t('proprietate.html?id=pp_2: pagina anunțului, din listă', async () => {
    const r = await pageText('/proprietate.html?id=pp_2', scenario(), 'Proprietate 2');
    // + setările calculatorului de rată (un document public, citit doar de pagina proprietății)
    assert.ok(/Proprietate 2/.test(r.text), r.text.slice(0, 300)); assert.deepStrictEqual(r.reads.slice().sort(), ['site_cache:3'], 'calculatorul NU face citire separată (cifrele sunt în index)'); assert.deepStrictEqual(r.errors, []);
  });
  t('pagina principală: UNA singură încărcare pentru ambele secțiuni (înainte erau două citiri complete)', async () => {
    const r = await pageText('/index.html', scenario(), 'Proprietate 1');
    assert.deepStrictEqual(r.reads, ['site_cache:3']); assert.deepStrictEqual(r.errors, []);
  });
  t('pagina de zonă (Floreasca) și fișa client: din listă', async () => {
    const z = await pageText('/zone/floreasca.html', scenario(), 'Proprietate 1');
    assert.ok(/Proprietate 1/.test(z.text) && z.reads.join() === 'site_cache:3', z.reads.join()); assert.deepStrictEqual(z.errors, []);
    const f = await pageText('/fisa-client.html?id=pp_1', scenario(), 'Proprietate 1');
    // pasul A (17.12.2026): fișa încearcă întâi fise/pp_1 (aici lipsește) și abia apoi rezerva = lista
    assert.ok(/Proprietate 1/.test(f.text) && f.reads.join() === 'doc:fise/pp_1,site_cache:3', f.reads.join()); assert.deepStrictEqual(f.errors, []);
  });
  t('fișa client fără poze, cu imaginea de rezervă indisponibilă: o singură cerere, pagina se încarcă (fără buclă onerror)', async () => {
    let n = 0; const page = await browser.newPage();
    await page.route('**/*', route => {
      const u = route.request().url();
      if (u.indexOf('firebase-firestore.js') >= 0) return route.fulfill({ status: 200, contentType: 'application/javascript', body: FAKE_FS });
      if (u.indexOf('firebase-app.js') >= 0) return route.fulfill({ status: 200, contentType: 'application/javascript', body: FAKE_APP });
      if (u.indexOf(BASE) === 0) return route.continue();
      if (/images\.unsplash\.com/.test(u)) n++;
      return route.abort();
    });
    await page.addInitScript(f => { window.__FAKE = f; }, scenario());
    await page.goto(BASE + '/fisa-client.html?id=pp_1', { timeout: 10000 });
    await page.waitForTimeout(1500); await page.close();
    assert.ok(n <= 2, 'imaginea de rezervă cerută de ' + n + ' ori');
  });
  t('lista lipsește complet (înainte de prima generare): paginile merg exact ca azi, citind direct', async () => {
    const r = await pageText('/vanzari.html', scenario(({ cache }) => { delete cache.index; return {}; }), 'Proprietate 1');
    assert.ok(/Proprietate 1/.test(r.text) && r.reads.indexOf('proprietari:3') >= 0, r.reads.join()); assert.deepStrictEqual(r.errors, []);
  });

  let ok = 0, fail = 0;
  for (const x of tests) { try { await x.f(); ok++; console.log('  ✓ ' + x.n); } catch (e) { fail++; console.log('  ✗ ' + x.n + '\n      ' + String(e && e.message).slice(0, 600)); } }
  console.log('\n' + ok + ' trecute, ' + fail + ' eșuate');
  await browser.close(); srv.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
