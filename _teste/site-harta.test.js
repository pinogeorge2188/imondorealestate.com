'use strict';
const assert = require('assert'), http = require('http'), fs = require('fs'), path = require('path');
const SITE = path.resolve(process.env.IMONDO_SITE || path.join(__dirname, '..'));
function loadPlaywright() { for (const n of ['playwright', 'playwright-core']) for (const r of [process.cwd(), require('child_process').execSync('npm root -g').toString().trim()]) { try { return require(require.resolve(n, { paths: [r] })); } catch (e) { } } throw new Error('playwright lipsește'); }
const FAKE_FS = `export function getFirestore(){return{}} export function collection(d,n){return{col:n}} export function doc(d,c,i){return{col:c,id:i}}
export async function getDocs(ref){const c=(window.__FAKE||{})[ref.col]||{};const docs=Object.keys(c).map(id=>({id,data:()=>c[id]}));return{size:docs.length,forEach:cb=>docs.forEach(cb)}}
export async function getDoc(ref){return{exists:()=>false,data:()=>undefined}} export const query=x=>x,where=()=>null,orderBy=()=>null;`;
const FAKE_APP = `export function initializeApp(c,n){return{name:n}} export function getApps(){return[]}`;
// Leaflet fals: înregistrează ce desenează pagina
const FAKE_L = `window.__L=[];window.L={map:(id,o)=>{const m={setView:(c,z)=>{__L.push(['view',c,z]);return m},invalidateSize:()=>{}};return m},
tileLayer:()=>({addTo:()=>{}}),divIcon:o=>o,marker:(c,o)=>({addTo:()=>__L.push(['marker',c])}),circle:(c,o)=>({addTo:()=>__L.push(['circle',c,o.radius])})};`;
const base = { status: 'Activ', tip_tranzactie: 'Vânzare', pret: 100000, tipologie: 'Apartament', poze: [] };
const PROPS = [
  { ...base, id: 'pp_pin', zona: 'Floreasca', latitudine: 44.47, longitudine: 26.11, pozitie_exacta: true },
  { ...base, id: 'pp_disc', zona: 'Floreasca', latitudine: 44.47, longitudine: 26.11 },
  { ...base, id: 'pp_zona', zona: 'Floreasca' },
  { ...base, id: 'pp_necun', zona: 'Zonă inexistentă' },
  { ...base, id: 'pp_fara', zona: '' },
  { ...base, id: 'pp_oto', zona: 'Otopeni' }, { ...base, id: 'pp_ian', zona: 'Iancu Nicolae' }, { ...base, id: 'pp_vic', zona: 'P-ta Victoriei' },
  { ...base, id: 'pp_a' }, { ...base, id: 'pp_b' }, { ...base, id: 'pp_c' },
];
(async () => {
  const srv = http.createServer((req, res) => { const f = path.join(SITE, decodeURIComponent(req.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const BASE = 'http://127.0.0.1:' + srv.address().port;
  const { chromium } = loadPlaywright(); const browser = await chromium.launch(); const errors = [];
  async function pagina(url, { props = PROPS, leaflet = true, selectie = null } = {}) {
    const c = await browser.newContext();
    await c.addInitScript(d => { window.__FAKE = d; try { localStorage.setItem('imondo_cookie', 'essential'); } catch (e) {} }, { proprietari: { o1: { agent_uid: '', proprietati: props } } });
    await c.route('**/*', route => { const u = route.request().url();
      if (u.includes('firebase-firestore.js')) return route.fulfill({ status: 200, contentType: 'application/javascript', body: FAKE_FS });
      if (u.includes('firebase-app.js')) return route.fulfill({ status: 200, contentType: 'application/javascript', body: FAKE_APP });
      if (u.includes('unpkg.com/leaflet') && u.endsWith('.js')) return leaflet ? route.fulfill({ status: 200, contentType: 'application/javascript', body: FAKE_L }) : route.abort();
      if (u.includes('unpkg.com/leaflet')) return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
      if (selectie && u.endsWith('/assets/selectie-homepage.js')) return route.fulfill({ status: 200, contentType: 'application/javascript', body: 'window.IMONDO_SELECTIE_HOMEPAGE=' + JSON.stringify(selectie) + ';' });
      if (u.startsWith(BASE)) return route.continue(); return route.abort(); });
    const pg = await c.newPage(); pg.on('pageerror', e => errors.push(url + ': ' + e.message));
    await pg.goto(BASE + url, { waitUntil: 'load' }); await pg.waitForTimeout(700); pg._c = c; return pg;
  }
  const stare = pg => pg.evaluate(() => ({ h: window.__pdHarta || null, L: window.__L || [], real: getComputedStyle(document.getElementById('pdMapReal')).display,
    sec: getComputedStyle(document.getElementById('pdLocSec')).display, link: document.getElementById('pdMap').href, nota: document.getElementById('pdMapNote').textContent }));
  const tests = []; const t = (n, f) => tests.push({ n, f });
  t('bifat „Afișează pinul exact pe site” + coordonate: pin exact pe poziția proprietății, zoom 16, link Google pe lat,lng', async () => {
    const pg = await pagina('/proprietate.html?id=pp_pin'); const s = await stare(pg);
    assert.strictEqual(s.h.mod, 'pin'); assert.deepStrictEqual(s.L.find(x => x[0] === 'marker')[1], [44.47, 26.11]);
    assert.deepStrictEqual(s.L.find(x => x[0] === 'view').slice(1), [[44.47, 26.11], 16]); assert.ok(!s.L.some(x => x[0] === 'circle'));
    assert.ok(s.link.includes('query=44.47,26.11'), s.link); assert.notStrictEqual(s.real, 'none'); await pg._c.close();
  });
  t('IMPLICIT (21.10): are coordonate, dar pinul exact nu e bifat → cercul de 450 m pe zonă; coordonatele nu apar nicăieri în pagină', async () => {
    const pg = await pagina('/proprietate.html?id=pp_disc'); const s = await stare(pg);
    assert.strictEqual(s.h.mod, 'zona'); assert.ok(!s.L.some(x => x[0] === 'marker'));
    const cerc = s.L.find(x => x[0] === 'circle'); assert.deepStrictEqual(cerc[1], [44.466, 26.102]); assert.strictEqual(cerc[2], 450);
    assert.ok(!s.link.includes('44.47') && !s.link.includes('26.11'), s.link); assert.ok(s.nota.includes('450 m'));
    const html = await pg.content(); assert.ok(!html.includes('44.47') && !html.includes('26.11'), 'coordonatele apar în pagină'); await pg._c.close();
  });
  t('bifa veche locatie_discreta:false NU mai aduce pinul; doar pozitie_exacta === true', async () => {
    const props = [{ ...base, id: 'pp_v', zona: 'Floreasca', latitudine: 44.47, longitudine: 26.11, locatie_discreta: false }, { ...base, id: 'pp_s', zona: 'Floreasca', latitudine: 44.47, longitudine: 26.11, pozitie_exacta: 'true' }];
    for (const id of ['pp_v', 'pp_s']) { const pg = await pagina('/proprietate.html?id=' + id, { props }); const s = await stare(pg); assert.strictEqual(s.h.mod, 'zona', id); await pg._c.close(); }
  });
  t('fără coordonate, zonă cunoscută: cerc pe zonă', async () => {
    const pg = await pagina('/proprietate.html?id=pp_zona'); const s = await stare(pg); assert.strictEqual(s.h.mod, 'zona'); assert.ok(s.L.some(x => x[0] === 'circle')); await pg._c.close();
  });
  t('fără coordonate, zonă necunoscută: nicio hartă, rămâne doar linkul spre zonă', async () => {
    const pg = await pagina('/proprietate.html?id=pp_necun'); const s = await stare(pg);
    assert.strictEqual(s.h, null); assert.strictEqual(s.L.length, 0); assert.strictEqual(s.real, 'none'); assert.notStrictEqual(s.sec, 'none'); await pg._c.close();
  });
  t('fără coordonate și fără zonă: secțiunea Localizare dispare complet', async () => {
    const pg = await pagina('/proprietate.html?id=pp_fara'); const s = await stare(pg); assert.strictEqual(s.sec, 'none'); await pg._c.close();
  });
  t('Leaflet indisponibil (unpkg căzut): pagina nu se strică, rămâne linkul', async () => {
    const pg = await pagina('/proprietate.html?id=pp_pin', { leaflet: false }); const s = await stare(pg);
    assert.strictEqual(s.real, 'none'); assert.ok(s.link.includes('query=44.47,26.11')); assert.ok((await pg.textContent('#pdMapText')).includes('Floreasca')); await pg._c.close();
  });
  const ld = pg => pg.evaluate(() => JSON.parse([...document.querySelectorAll('script[type="application/ld+json"]')].map(x => x.textContent).find(t => t.includes('PostalAddress'))).address);
  t('Otopeni e localitate din Ilfov: „Otopeni, Ilfov” pe pagină, în linkul hărții și în schema pentru Google; cerc pe centrul nou', async () => {
    const pg = await pagina('/proprietate.html?id=pp_oto'); const s = await stare(pg);
    assert.strictEqual(await pg.textContent('#pvLoc'), '📍 Otopeni, Ilfov'); assert.strictEqual(decodeURIComponent(s.link.split('query=')[1]), 'Otopeni, Ilfov');
    const a = await ld(pg); assert.strictEqual(a.addressLocality, 'Otopeni'); assert.strictEqual(a.addressRegion, 'Ilfov');
    assert.deepStrictEqual(s.h.centru, [44.55, 26.069]); await pg._c.close();
  });
  t('Iancu Nicolae: „Iancu Nicolae, Voluntari, Ilfov”; schema: Voluntari, Ilfov', async () => {
    const pg = await pagina('/proprietate.html?id=pp_ian'); const s = await stare(pg);
    assert.strictEqual(await pg.textContent('#pvLoc'), '📍 Iancu Nicolae, Voluntari, Ilfov'); assert.strictEqual(decodeURIComponent(s.link.split('query=')[1]), 'Iancu Nicolae, Voluntari, Ilfov');
    const a = await ld(pg); assert.strictEqual(a.addressLocality, 'Voluntari'); assert.strictEqual(a.addressRegion, 'Ilfov'); assert.deepStrictEqual(s.h.centru, [44.511, 26.129]); await pg._c.close();
  });
  t('zonă din București rămâne București; „P-ta Victoriei” prinde centrul zonei Victoriei', async () => {
    const pg = await pagina('/proprietate.html?id=pp_vic'); const s = await stare(pg);
    assert.strictEqual(await pg.textContent('#pvLoc'), '📍 P-ta Victoriei'); assert.strictEqual(decodeURIComponent(s.link.split('query=')[1]), 'P-ta Victoriei, București');
    const a = await ld(pg); assert.strictEqual(a.addressRegion, 'București'); assert.deepStrictEqual(s.h.centru, [44.4522, 26.0858]); await pg._c.close();
  });
  t('lista de zone: cele 11 + Polonă + Kiseleff, Aviației; fiecare centru în zona București–Ilfov', async () => {
    const pg = await pagina('/proprietate.html?id=pp_pin'); const z = await pg.evaluate(() => window.IMONDO_ZONE_CENTRE);
    assert.deepStrictEqual(z.map(r => r[0]), ['Floreasca', 'Herăstrău', 'Primăverii', 'Dorobanți', 'Pipera', 'Cotroceni', 'Victoriei', 'Otopeni', 'Iancu Nicolae', 'Domenii', 'Băneasa', 'Polonă', 'Kiseleff', 'Aviației']);
    z.forEach(r => assert.ok(r[1] > 44.3 && r[1] < 44.6 && r[2] > 25.9 && r[2] < 26.3, r[0])); await pg._c.close();
  });
  t('o singură hartă: sub harta Leaflet, linkul Google Maps e un rând discret, nu caseta veche', async () => {
    for (const id of ['pp_pin', 'pp_zona']) {
      const pg = await pagina('/proprietate.html?id=' + id);
      const r = await pg.evaluate(() => { const a = document.getElementById('pdMap'), b = a.getBoundingClientRect(), m = document.getElementById('pdMapCanvas').getBoundingClientRect();
        return { h: b.height, txt: a.textContent.trim(), sub: b.top >= m.bottom, emoji: a.textContent.includes('🗺'), cutii: document.querySelectorAll('#pdLocSec .pd-mapbox, #pdLocSec [style*="height:200px"]').length }; });
      assert.ok(r.h < 40, id + ': înălțime ' + r.h); assert.strictEqual(r.txt, 'Deschide în Google Maps ↗'); assert.ok(r.sub, id + ': linkul nu e sub hartă');
      assert.ok(!r.emoji); assert.strictEqual(r.cutii, 1); await pg._c.close();
    }
  });
  t('fără hartă (zonă necunoscută): rândul spune zona', async () => {
    const pg = await pagina('/proprietate.html?id=pp_necun'); assert.strictEqual(await pg.textContent('#pdMapText'), 'Zonă inexistentă — deschide în Google Maps ↗'); await pg._c.close();
  });
  const cardIds = pg => pg.evaluate(() => [...document.querySelectorAll('#propsGrid .pcard, .pcard')].map(c => (c.getAttribute('href') || (c.querySelector('a[href*="id="]') || {}).getAttribute?.('href') || c.outerHTML).match(/id=(pp_[a-z]+)/)?.[1]).filter(Boolean));
  t('prima pagină: bifa din CRM decide ordinea (prima_pagina_ordine), fișierul de rezervă e ignorat', async () => {
    const props = PROPS.map(p => p.id === 'pp_c' ? { ...p, prima_pagina: true, prima_pagina_ordine: 1 } : p.id === 'pp_b' ? { ...p, prima_pagina: true, prima_pagina_ordine: 2 } : p);
    const pg = await pagina('/index.html', { props, selectie: ['pp_a', 'pp_zona'] }); const ids = await cardIds(pg);
    assert.deepStrictEqual(ids.slice(0, 2), ['pp_c', 'pp_b'], ids.join(',')); assert.strictEqual(ids.length, 6); await pg._c.close();
  });
  t('prima pagină: fără nicio bifă, rămâne activ fișierul assets/selectie-homepage.js', async () => {
    const pg = await pagina('/index.html', { selectie: ['pp_a', 'pp_zona'] }); const ids = await cardIds(pg);
    assert.deepStrictEqual(ids.slice(0, 2), ['pp_a', 'pp_zona'], ids.join(',')); await pg._c.close();
  });
  let pass = 0, fail = 0; for (const x of tests) { try { await x.f(); pass++; console.log('  ✓ ' + x.n); } catch (e) { fail++; console.log('  ✗ ' + x.n + '\n      ' + String(e.message).slice(0, 300)); } }
  if (errors.length) { console.log('ERORI JS:', errors.slice(0, 5)); fail++; }
  console.log('\n' + pass + ' trecute, ' + fail + ' eșuate'); await browser.close(); srv.close(); process.exit(fail ? 1 : 0);
})();
