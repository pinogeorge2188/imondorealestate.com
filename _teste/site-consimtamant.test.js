/* SITE — consimțământul pentru cookie-uri și formularele (14.10.2026):
   Google Analytics NU se încarcă înainte de „Accept toate”, pe nicio pagină; „Refuz opționalele” îl ține oprit;
   bannerul apare pe orice pagină până la alegere; politica e pagină separată, legată din subsol;
   cele cinci formulare Formspree nu se trimit fără bifa de acord.
   Mutat din imondo-crm (ramura claude/teste-site) în repo-ul site-ului, 10.12.2026. Rulează:  node _teste/site-consimtamant.test.js */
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
const FAKE_FS = `
export function getFirestore() { return {}; } export function collection(d, n) { return { col: n }; } export function doc(d, c, i) { return { col: c, id: i }; }
export async function getDocs(ref) { const c = (window.__FAKE || {})[ref.col] || {}; const docs = Object.keys(c).map(id => ({ id, data: () => c[id] })); return { size: docs.length, forEach: cb => docs.forEach(cb) }; }
export async function getDoc(ref) { return { exists: () => false, data: () => undefined }; } export const query = x => x, where = () => null;`;
const FAKE_APP = `export function initializeApp(c, n) { return { name: n }; } export function getApps() { return []; }`;
const PAGES = ['/index.html', '/vanzari.html', '/inchirieri.html', '/contact.html', '/servicii.html', '/zone/floreasca.html', '/proprietate.html?id=pp_1', '/fisa-client.html?id=pp_1', '/confidentialitate.html', '/despre.html'];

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
  const ctx = await browser.newContext();
  const tracker = [], forms = [];
  await ctx.route('**/*', route => {
    const u = route.request().url();
    if (u.indexOf('firebase-firestore.js') >= 0) return route.fulfill({ status: 200, contentType: 'application/javascript', body: FAKE_FS });
    if (u.indexOf('firebase-app.js') >= 0) return route.fulfill({ status: 200, contentType: 'application/javascript', body: FAKE_APP });
    if (/googletagmanager|google-analytics|connect\.facebook\.net|doubleclick/.test(u)) { tracker.push(u); return route.fulfill({ status: 200, contentType: 'application/javascript', body: '' }); }
    if (/formspree\.io/.test(u)) { forms.push(route.request().postData() || ''); return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); }
    if (u.indexOf(BASE) === 0) return route.continue();
    return route.abort();
  });
  const errors = [];
  async function open(p) {
    const page = await ctx.newPage(); page.on('pageerror', e => errors.push(p + ': ' + (e.message || e)));
    await page.goto(BASE + p); await page.waitForTimeout(500); return page;
  }
  const bannerVisible = page => page.evaluate(() => { const b = document.querySelector('.imck'); return !!b && getComputedStyle(b).display !== 'none'; });
  const tests = []; const t = (n, f) => tests.push({ n, f });

  t('FĂRĂ alegere: pe toate cele ' + PAGES.length + ' pagini, ZERO cereri spre Google Analytics / Meta; bannerul apare peste tot', async () => {
    for (const p of PAGES) {
      tracker.length = 0; const page = await open(p);
      assert.deepStrictEqual(tracker, [], p + ' a încărcat: ' + tracker.join());
      assert.ok(await bannerVisible(page), 'fără banner pe ' + p);
      await page.close();
    }
  });
  t('„Refuz opționalele”: bannerul dispare, nimic nu se încarcă, nici pe paginile următoare', async () => {
    const page = await open('/index.html'); tracker.length = 0;
    await page.click('.imck button[data-v="essential"]'); await page.waitForTimeout(200);
    assert.ok(!(await bannerVisible(page))); await page.close();
    for (const p of ['/vanzari.html', '/proprietate.html?id=pp_1', '/fisa-client.html?id=pp_1']) { const pg = await open(p); assert.ok(!(await bannerVisible(pg)), p); await pg.close(); }
    assert.deepStrictEqual(tracker, []);
  });
  t('„Accept toate” (din „Setări cookie-uri” din subsol): Google Analytics se încarcă; la paginile următoare, fără banner', async () => {
    const page = await open('/vanzari.html'); tracker.length = 0;
    await page.click('a:text("Setări cookie-uri")'); await page.waitForTimeout(100);
    assert.ok(await bannerVisible(page));
    await page.click('.imck button[data-v="all"]'); await page.waitForTimeout(300);
    assert.ok(tracker.some(u => /googletagmanager\.com\/gtag\/js\?id=G-49RFGB91ZH/.test(u)), tracker.join());
    assert.ok(!tracker.some(u => /facebook/.test(u)), 'Meta Pixel nu are ID real → nu se încarcă');
    await page.close();
    tracker.length = 0; const p2 = await open('/contact.html');
    assert.ok(!(await bannerVisible(p2)) && tracker.length === 1, tracker.join()); await p2.close();
  });
  t('răzgândire: din „Accept” în „Refuz” → cookie-urile _ga se șterg, pagina se reîncarcă și nu mai încarcă nimic', async () => {
    const page = await open('/confidentialitate.html');
    await page.evaluate(() => { document.cookie = '_ga=GA1.1.123; path=/'; document.cookie = '_gid=GA1.1.9; path=/'; });
    await page.click('.ckbtn'); await page.waitForTimeout(100);
    tracker.length = 0;
    await Promise.all([page.waitForNavigation(), page.click('.imck button[data-v="essential"]')]);
    await page.waitForTimeout(400);
    assert.deepStrictEqual(tracker, [], tracker.join());
    assert.ok(!/_ga=|_gid=/.test(await page.evaluate(() => document.cookie)), await page.evaluate(() => document.cookie));
    await page.close();
  });
  t('politica: pagină separată, legată din subsolul tuturor paginilor; are și secțiunea de cookie-uri', async () => {
    for (const p of ['/index.html', '/vanzari.html', '/zone/floreasca.html', '/contact.html']) {
      const page = await open(p);
      const hrefs = await page.$$eval('footer a, .flegal a', a => a.map(x => x.getAttribute('href')));
      assert.ok(hrefs.some(h => /confidentialitate\.html$/.test(h || '')) && hrefs.some(h => /confidentialitate\.html#cookies$/.test(h || '')), p + ': ' + hrefs.join());
      await page.close();
    }
    const page = await open('/confidentialitate.html');
    const txt = await page.evaluate(() => document.body.innerText);
    assert.ok(/Operatorul de date/.test(txt) && /Politica de cookie-uri/.test(txt) && await page.$('#cookies'), txt.slice(0, 200));
    await page.close();
  });
  for (const p of ['/contact.html', '/index.html', '/vanzari.html', '/inchirieri.html', '/servicii.html']) {
    t('formular ' + p + ': fără bifă NU se trimite; cu bifă se trimite, cu acordul și versiunea politicii', async () => {
      const page = await open(p); forms.length = 0;
      const form = page.locator('form.cform').first();
      await form.scrollIntoViewIfNeeded();
      const fill = async (name, v) => { const el = form.locator('[name="' + name + '"]'); if (await el.count()) await el.first().fill(v); };
      await fill('nume', 'Test'); await fill('prenume', 'Ion'); await fill('email', 'test@example.com'); await fill('telefon', '0700000000'); await fill('mesaj', 'Salut');
      await form.locator('button[type=submit]').click(); await page.waitForTimeout(300);
      assert.strictEqual(forms.length, 0, 'trimis fără acord');
      const policy = await form.locator('.fconsent a').getAttribute('href'); assert.strictEqual(policy, 'confidentialitate.html');
      await form.locator('input[name="acord_confidentialitate"]').check();
      await form.locator('button[type=submit]').click(); await page.waitForTimeout(500);
      assert.strictEqual(forms.length, 1, 'nu s-a trimis cu acord');
      assert.ok(/acord_confidentialitate/.test(forms[0]) && /politica_versiune/.test(forms[0]), forms[0].slice(0, 300));
      await page.close();
    });
  }
  t('nicio eroare JavaScript pe pagini', async () => { assert.deepStrictEqual(errors, []); });

  let ok = 0, fail = 0;
  for (const x of tests) { try { await x.f(); ok++; console.log('  ✓ ' + x.n); } catch (e) { fail++; console.log('  ✗ ' + x.n + '\n      ' + String(e && e.message).slice(0, 500)); } }
  console.log('\n' + ok + ' trecute, ' + fail + ' eșuate');
  await browser.close(); srv.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
