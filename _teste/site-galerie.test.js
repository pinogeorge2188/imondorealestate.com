/* SITE — galeria pe pagina proprietății și în fișe (14.10.2026): imaginea ÎNTREAGĂ (fără tăiere), fundal crem,
   ecran complet cu zoom, schițele separat, după fotografii; cardurile din liste nu folosesc schița drept copertă.
   Imagini de test de toate formele (SVG generate local, cu text „SUS” / „JOS” la margini).
   Repo-ul site-ului: IMONDO_SITE (implicit ../imondorealestate.com). Rulează:  npm run test:site */
'use strict';
const assert = require('assert');
const http = require('http');
const fs = require('fs');
const path = require('path');
const SITE = path.resolve(process.env.IMONDO_SITE || path.join(__dirname, '..'));
const SHOTS = process.env.IMONDO_SHOTS || '';
function loadPlaywright() {
  const roots = [process.cwd(), path.join(__dirname, '..', 'ui')];
  try { roots.push(require('child_process').execSync('npm root -g').toString().trim()); } catch (e) { }
  for (const n of ['playwright', 'playwright-core']) for (const r of roots) { try { return require(require.resolve(n, { paths: [r] })); } catch (e) { } }
  throw new Error('playwright lipsește');
}
const svg = (w, h, fill, label) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${fill}" stroke="#c00" stroke-width="${Math.max(6, w / 90)}"/><text x="${w * 0.05}" y="${h * 0.06}" font-size="${w / 16}" font-family="sans-serif">SUS ${label}</text><text x="${w * 0.05}" y="${h * 0.97}" font-size="${w / 16}" font-family="sans-serif">JOS Total 34 mp</text></svg>`;
const IMGS = { 'vertical.svg': svg(900, 1600, '#aac8e6', 'vertical'), 'patrat.svg': svg(1200, 1200, '#c8e6be', 'pătrat'), 'orizontal.svg': svg(1600, 1067, '#e6d2aa', 'orizontal'), 'schita.svg': svg(1100, 1500, '#ffffff', 'SCHIȚĂ') };
const FAKE_FS = `
const F = () => window.__FAKE;
export function getFirestore() { return { fake: true }; }
export function collection(db, name) { return { col: name }; }
export function doc(db, col, id) { return { col, id }; }
export async function getDocs(ref) { const c = F().cols[ref.col] || {}; const docs = Object.keys(c).map(id => ({ id, data: () => JSON.parse(JSON.stringify(c[id])) })); return { size: docs.length, forEach: cb => docs.forEach(cb) }; }
export async function getDoc(ref) { const d = (F().cols[ref.col] || {})[ref.id]; return { id: ref.id, exists: () => !!d, data: () => d }; }
export const query = x => x, where = () => null;`;
const FAKE_APP = `export function initializeApp(c, n) { return { name: n }; } export function getApps() { return []; }`;

(async () => {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    if (p.indexOf('/__img/') === 0) { res.writeHead(200, { 'Content-Type': 'image/svg+xml' }); return res.end(IMGS[p.slice(7)] || ''); }
    const f = path.join(SITE, p);
    if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream' });
    res.end(fs.readFileSync(f));
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  // pozele: pe https (ca în producție — Cloudinary); site-ul acceptă doar https: în src (assets/siguranta.js, 17.12.2026)
  const BASE = 'http://127.0.0.1:' + srv.address().port, IMG = 'https://img.test/__img/', I = n => IMG + n;
  const prop = { o1: { agent_nume: 'Pino', proprietati: [
    { id: 'pp_7ymntey2', denumire: 'STUDIO cu gradina 34mp | PIPERA', status: 'Activ', tip_tranzactie: 'Vânzare', tipologie: 'Apartament', zona: 'Pipera', pret: 90000,
      poze: [I('schita.svg'), I('vertical.svg'), I('patrat.svg'), I('orizontal.svg')], poze_schite: [I('schita.svg')] },
    { id: 'pp_b', denumire: 'Fara schite', status: 'Activ', tip_tranzactie: 'Vânzare', tipologie: 'Apartament', zona: 'Pipera', pret: 95000, poze: [I('orizontal.svg')] }] } };
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch();
  async function open(urlPath, vp, atingere) {
    const page = await browser.newPage(Object.assign({ viewport: vp || { width: 1366, height: 900 } }, atingere ? { hasTouch: true, isMobile: true } : {})); const errors = [];
    page.on('pageerror', e => errors.push(String(e.message || e)));
    await page.route('**/*', route => {
      const u = route.request().url();
      if (u.indexOf('firebase-firestore.js') >= 0) return route.fulfill({ status: 200, contentType: 'application/javascript', body: FAKE_FS });
      if (u.indexOf('firebase-app.js') >= 0) return route.fulfill({ status: 200, contentType: 'application/javascript', body: FAKE_APP });
      if (u.indexOf(IMG) === 0) return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: IMGS[u.slice(IMG.length).split('?')[0]] || '' });
      if (u.indexOf(BASE) === 0) return route.continue();
      return route.abort();
    });
    await page.addInitScript(p => { window.__FAKE = { cols: { proprietari: p, site_cache: {} }, reads: [] }; }, prop);
    await page.goto(BASE + urlPath);
    return { page, errors };
  }
  // cât din imaginea afișată se vede efectiv (1 = întreagă), după object-fit și caseta reală
  const visible = (page, sel) => page.evaluate(sel => {
    const el = document.querySelector(sel); const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
    const iw = el.naturalWidth, ih = el.naturalHeight, br = r.width / r.height, ir = iw / ih;
    if (cs.objectFit === 'contain') return 1;
    return ir > br ? br / ir : ir / br;   // cover: fracția păstrată pe latura tăiată
  }, sel);
  /* CE SE VEDE (11.12.2026): culoarea reală de pe ecran, dintr-o captură, nu starea internă. Fiecare imagine de test are altă culoare. */
  const { culoareLa } = require('./_comun');
  const CUL = { vertical: [170, 200, 230], patrat: [200, 230, 190], orizontal: [230, 210, 170], schita: [255, 255, 255], 'fundal crem': [249, 245, 238] };
  async function seVede(page, x, y) {
    const c = await culoareLa(page, x, y); let best = null, dmin = 1e9;
    for (const k in CUL) { const e = CUL[k], d = Math.hypot(c[0] - e[0], c[1] - e[1], c[2] - e[2]); if (d < dmin) { dmin = d; best = k; } }
    return dmin < 10 ? best : 'altceva (' + c.join(',') + ')';
  }
  const centru = (page, sel) => page.$eval(sel, e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const peEcran = async page => { const m = await centru(page, '.imlb-stage'); return seVede(page, m.x, m.y); };   // poza afișată în ecranul complet
  const tests = []; const t = (n, f) => tests.push({ n, f });

  t('pagina anunțului (desktop, din 23.10.2026): mozaic — o fotografie mare + celelalte, doar fotografiile; schița NU e în galerie', async () => {
    const { page, errors } = await open('/proprietate.html?id=pp_7ymntey2');
    await page.waitForSelector('#pvGal img'); await page.waitForTimeout(400);
    const srcs = await page.$$eval('#pvGal img', a => a.map(i => i.getAttribute('src').split('/').pop()));
    assert.deepStrictEqual(srcs, ['vertical.svg', 'patrat.svg', 'orizontal.svg'], 'galeria: doar fotografiile, schița separat');
    assert.strictEqual(await page.$$eval('#pvGal .big', a => a.length), 1);
    // ce se vede efectiv în fiecare căsuță a mozaicului, în ordine
    const vazut = []; for (let i = 0; i < 3; i++) { const m = await centru(page, '#pvGal button >> nth=' + i); vazut.push(await seVede(page, m.x, m.y)); }
    assert.deepStrictEqual(vazut, ['vertical', 'patrat', 'orizontal'], 'pe ecran, în mozaic');
    if (SHOTS) await page.locator('#pvGal').screenshot({ path: path.join(SHOTS, 'galerie-desktop-verticala.png') });
    assert.deepStrictEqual(errors, []); await page.close();
  });
  t('schițele: secțiune separată „Schițe și planuri”, după fotografii; click → ecran complet, eticheta „Schiță”', async () => {
    const { page, errors } = await open('/proprietate.html?id=pp_7ymntey2');
    await page.waitForSelector('#pdSchiteSec', { state: 'visible' });
    assert.strictEqual(await page.$$eval('#pdSchite img', a => a.length), 1);
    await page.click('#pdSchite button'); await page.waitForTimeout(150);
    const st = await page.evaluate(() => IMONDO_lightbox._state());
    assert.ok(st.open && /schita\.svg$/.test(st.src), JSON.stringify(st));
    assert.strictEqual(await peEcran(page), 'schita', 'pe ecran se vede schița');
    assert.strictEqual(await page.$eval('.imlb-lbl', e => e.textContent), 'Schiță');
    assert.strictEqual(await page.$eval('.imlb', e => getComputedStyle(e).backgroundColor), 'rgb(249, 245, 238)');
    assert.strictEqual(await page.$eval('.imlb-stage img', e => getComputedStyle(e).objectFit), 'contain');
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'ecran-complet-schita.png') });
    assert.deepStrictEqual(errors, []); await page.close();
  });
  t('ecran complet: click pe poză (imaginea întreagă, pe crem), dublu-click = zoom 2,5×, butonul + mai mărește, tasta → următoarea (zoom resetat), Esc închide', async () => {
    const { page, errors } = await open('/proprietate.html?id=pp_7ymntey2');
    await page.waitForSelector('#pvGal .big'); await page.click('#pvGal .big'); await page.waitForTimeout(150);
    let st = await page.evaluate(() => IMONDO_lightbox._state()); assert.ok(st.open && st.idx === 0 && /vertical/.test(st.src));
    assert.strictEqual(await peEcran(page), 'vertical', 'pe ecran, la deschidere');
    assert.strictEqual(await page.$eval('.imlb-stage img', e => getComputedStyle(e).objectFit), 'contain', 'pe tot ecranul imaginea e întreagă');
    const box = await page.$eval('.imlb-stage', e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 3 }; });
    await page.mouse.dblclick(box.x, box.y); st = await page.evaluate(() => IMONDO_lightbox._state()); assert.ok(Math.abs(st.z - 2.5) < 0.01, 'zoom ' + st.z);
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'ecran-complet-zoom.png') });
    await page.click('.imlb [data-a="in"]'); st = await page.evaluate(() => IMONDO_lightbox._state()); assert.ok(st.z > 3.9 && st.z <= 5, 'zoom ' + st.z);
    assert.strictEqual(await peEcran(page), 'vertical', 'pe ecran, mărită');
    await page.keyboard.press('ArrowRight'); st = await page.evaluate(() => IMONDO_lightbox._state()); assert.ok(st.idx === 1 && st.z === 1 && /patrat/.test(st.src));
    await page.waitForTimeout(150); assert.strictEqual(await peEcran(page), 'patrat', 'pe ecran, după tasta →');
    await page.click('.imlb-next'); await page.waitForTimeout(150); assert.strictEqual(await peEcran(page), 'orizontal', 'pe ecran, după click pe ›');
    await page.click('.imlb-prev'); await page.waitForTimeout(150); assert.strictEqual(await peEcran(page), 'patrat', 'pe ecran, după click pe ‹');
    await page.keyboard.press('Escape'); st = await page.evaluate(() => IMONDO_lightbox._state()); assert.ok(!st.open);
    assert.strictEqual(await page.evaluate(() => document.body.style.overflow), '', 'derularea paginii revine');
    assert.deepStrictEqual(errors, []); await page.close();
  });
  t('click pe o fotografie mică → ecranul complet pornește de la ea', async () => {
    const { page } = await open('/proprietate.html?id=pp_7ymntey2');
    await page.waitForSelector('#pvGal .sm'); await page.click('#pvGal .sm >> nth=0'); await page.waitForTimeout(100);
    const st = await page.evaluate(() => IMONDO_lightbox._state()); assert.ok(st.open && st.idx === 1, JSON.stringify(st));
    await page.waitForTimeout(150); assert.strictEqual(await peEcran(page), 'patrat', 'pe ecran se vede poza apăsată'); await page.close();
  });
  t('mobil (390 px, atingere): mozaicul pe o coloană, fără derulare orizontală; atingere → ecran complet; dublu-tap REAL face zoom, al doilea îl anulează', async () => {
    const { page, errors } = await open('/proprietate.html?id=pp_7ymntey2', { width: 390, height: 844 }, true);
    await page.waitForSelector('#pvGal .big'); await page.waitForTimeout(300);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390));
    if (SHOTS) await page.locator('#pvGal').screenshot({ path: path.join(SHOTS, 'galerie-mobil-verticala.png') });
    await page.tap('#pvGal .big'); await page.waitForTimeout(150);
    const st = await page.evaluate(() => IMONDO_lightbox._state()); assert.ok(st.open);
    assert.strictEqual(await peEcran(page), 'vertical', 'pe ecran, pe telefon');
    // dublu-tap prin evenimente de atingere reale (touchStart / touchEnd), nu prin apeluri de funcții
    const c = await page.context().newCDPSession(page), m = await page.$eval('.imlb-stage', e => { const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
    const tap = async () => { await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [m] }); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
    await tap(); await page.waitForTimeout(80); await tap(); await page.waitForTimeout(150);
    assert.ok(Math.abs((await page.evaluate(() => IMONDO_lightbox._state().z)) - 2.5) < 0.01, 'dublu-tap → zoom 2,5×');
    await page.waitForTimeout(400); await tap(); await page.waitForTimeout(80); await tap(); await page.waitForTimeout(150);
    assert.strictEqual(await page.evaluate(() => IMONDO_lightbox._state().z), 1, 'al doilea dublu-tap → înapoi la 1×');
    assert.deepStrictEqual(errors, []); await page.close();
  });
  t('cardul din listă: coperta e prima FOTOGRAFIE, nu schița (chiar dacă schița e prima în CRM); tăierea pe card rămâne', async () => {
    const { page, errors } = await open('/vanzari.html');
    await page.waitForSelector('.pcard img'); await page.waitForTimeout(200);
    const covers = await page.$$eval('.pcard img', a => a.map(i => i.getAttribute('src').split('/').pop()));
    assert.ok(covers.indexOf('vertical.svg') >= 0 && covers.indexOf('schita.svg') < 0, covers.join());
    assert.deepStrictEqual(errors, []); await page.close();
  });
  t('fișa client: imaginea întreagă, crem, fotografii apoi schițe; click → ecran complet', async () => {
    const { page, errors } = await open('/fisa-client.html?id=pp_7ymntey2');
    await page.waitForSelector('#fMainImg'); await page.waitForTimeout(300);
    assert.strictEqual(await page.$eval('#fMainImg', e => getComputedStyle(e).objectFit), 'contain');
    const th = await page.$$eval('#fThumbs img', a => a.map(i => i.getAttribute('src').split('/').pop()));
    assert.deepStrictEqual(th, ['vertical.svg', 'patrat.svg', 'orizontal.svg', 'schita.svg']);
    await page.click('#fMainImg'); await page.waitForTimeout(100);
    assert.ok((await page.evaluate(() => IMONDO_lightbox._state())).open);
    assert.deepStrictEqual(errors, []); await page.close();
  });
  t('anunț fără poze: imaginea de rezervă nu deschide ecranul complet', async () => {
    prop.o1.proprietati.push({ id: 'pp_np', denumire: 'Fara poze', status: 'Activ', tip_tranzactie: 'Vânzare', zona: 'Pipera', pret: 1, poze: [] });
    const { page, errors } = await open('/proprietate.html?id=pp_np');
    await page.waitForSelector('#pvGal img');
    assert.strictEqual(await page.$$eval('#pvGal > button', a => a.length), 1);
    await page.click('#pvGal > button'); await page.waitForTimeout(100);
    assert.ok(!(await page.evaluate(() => IMONDO_lightbox._state().open)));
    assert.deepStrictEqual(errors, []); await page.close();
  });

  let ok = 0, fail = 0;
  for (const x of tests) { try { await x.f(); ok++; console.log('  ✓ ' + x.n); } catch (e) { fail++; console.log('  ✗ ' + x.n + '\n      ' + String(e && e.message).slice(0, 500)); } }
  console.log('\n' + ok + ' trecute, ' + fail + ' eșuate');
  await browser.close(); srv.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
