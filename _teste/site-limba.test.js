'use strict';
/* 23.10.2026 — singular („1 cameră”), schițele în afara mozaicului, întrebarea fără vizionare,
   calculatorul fără citire separată, doar RO + EN, interfața tradusă pe EN, limba ținută minte între pagini. */
const assert = require('assert'), http = require('http'), fs = require('fs'), path = require('path');
const SITE = path.resolve(process.env.IMONDO_SITE || path.join(__dirname, '..'));
function loadPlaywright() { for (const n of ['playwright', 'playwright-core']) for (const r of [process.cwd(), require('child_process').execSync('npm root -g').toString().trim()]) { try { return require(require.resolve(n, { paths: [r] })); } catch (e) { } } throw new Error('playwright lipsește'); }
const FAKE_FS = `export function getFirestore(){return{}} export function collection(d,n){return{col:n}} export function doc(d,c,i){return{col:c,id:i}}
export async function getDocs(ref){window.__reads=(window.__reads||[]).concat(ref.col);if(ref.col==='site_cache'&&window.__DELAY)await new Promise(r=>setTimeout(r,window.__DELAY));const c=(window.__FAKE||{})[ref.col]||{};const docs=Object.keys(c).map(id=>({id,data:()=>c[id]}));return{size:docs.length,forEach:cb=>docs.forEach(cb)}}
export async function getDoc(ref){window.__reads=(window.__reads||[]).concat('doc:'+ref.col+'/'+ref.id);const d=((window.__FAKE||{})[ref.col]||{})[ref.id];return{exists:()=>!!d,data:()=>d}} export const query=x=>x,where=()=>null,orderBy=()=>null,limit=()=>null;`;
const FAKE_APP = `export function initializeApp(c,n){return{name:n}} export function getApps(){return[]}`;
const AG = { denumire: 'TITLU_AGENT', descriere: 'DESCRIERE_AGENT' };
const P1 = Object.assign({ id: 'pp_1', status: 'Activ', tip_tranzactie: 'Vânzare', tipologie: 'Apartament', zona: 'Floreasca', pret: 300000, camere: 1, bai: 1, suprafata: 52, etaj: '2', total_etaje: 5,
  bucatarii: 1, balcoane: 1, balcoane_inchise: 1, garaje: 1, compartimentare: 'Decomandat', stare_finisaj: 'Renovat', mobilat: 'Complet',
  dotari_imo: { heating: ['central-heating'], real_estate_facilities: ['elevator'] }, poze: ['https://img.test/f1.jpg', 'https://img.test/s1.jpg', 'https://img.test/f2.jpg'], poze_schite: ['https://img.test/s1.jpg'] }, AG);
const P2 = Object.assign({}, P1, { id: 'pp_2', denumire: '', tip_tranzactie: 'Închiriere', pret: 1500, camere: 3, bai: 2, bucatarii: 2, balcoane: 2, balcoane_inchise: 2 });
const P3 = Object.assign({}, P1, { id: 'pp_3', poze: ['https://img.test/s1.jpg', 'https://img.test/s2.jpg'], poze_schite: ['https://img.test/s1.jpg', 'https://img.test/s2.jpg'] });   // doar schițe
const P4 = Object.assign({}, P1, { id: 'pp_4', tipologie: 'Spațiu birouri', camere: '', bai: '', locuri_parcare: 1, suprafata_utila_totala: 300 });
const CREDIT = { ircc: 5.58, marja: 2, avans: 20, perioada: 25, valabil_la: '2026-10-22' };
const DATA = { proprietari: { o1: { agent_uid: '', proprietati: [P1, P2, P3, P4] } }, site_cache: { index: { credit: CREDIT } }, proiecte: { pj1: { status: 'activ', nume_ansamblu: 'PROIECT_X', zona: 'Pipera', descriere: 'DESC_PROIECT' } } };
/* nume proprii care pot rămâne cu diacritice și în engleză */
const NUME = /Floreasca|Herăstrău|Dorobanți|Aviației|Aviatorilor|Primăverii|Băneasa|Cișmigiu|Cotroceni|Unirii|Pipera|Otopeni|Tunari|Iancu Nicolae|Voluntari|George Țigăneșteanu|Țigăneșteanu|Camelia Anton|Stefan Stoiciu/g;
const RO = /[ăâîșțşţĂÂÎȘȚ]|\b(și|pentru|vezi|camere|cameră|băi|baie|vânzare|închiriat|proprietăți|preț|suprafață|etaj|zonă|trimite|solicită|programează|acasă|toate|lună|mesaj|telefon|detaliu|despre|sună|caut)\b/i;

(async () => {
  const srv = http.createServer((req, res) => { const f = path.join(SITE, decodeURIComponent(req.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json' }[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const BASE = 'http://127.0.0.1:' + srv.address().port;
  const { chromium } = loadPlaywright(); const browser = await chromium.launch(); const errors = [];
  async function ctx(lang) {
    const c = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    await c.addInitScript(([d, l]) => { window.__FAKE = d; try { localStorage.setItem('imondo_cookie', 'essential'); if (l && !sessionStorage.getItem('__l')) { localStorage.setItem('imondo_lang', l); sessionStorage.setItem('__l', 1); } } catch (e) {} }, [DATA, lang || '']);
    await c.route('**/*', route => { const u = route.request().url();
      if (u.includes('firebase-firestore.js')) return route.fulfill({ status: 200, contentType: 'application/javascript', body: FAKE_FS });
      if (u.includes('firebase-app.js')) return route.fulfill({ status: 200, contentType: 'application/javascript', body: FAKE_APP });
      if (u.startsWith('https://img.test/')) return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30"/>' });
      if (u.startsWith(BASE)) return route.continue(); return route.abort(); });
    return c;
  }
  async function deschide(c, url) { const pg = await c.newPage(); pg.on('pageerror', e => errors.push(url + ': ' + e.message)); await pg.goto(BASE + url, { waitUntil: 'load' }); await pg.waitForTimeout(900); return pg; }
  const rows = (pg, id) => pg.$$eval('#' + id + ' .pv-row', r => r.map(x => x.querySelector('dt').innerText.trim() + ': ' + x.querySelector('dd').innerText.trim()));
  const tiles = pg => pg.$$eval('#pvTiles .pv-tile', r => r.map(x => x.innerText.replace(/\s+/g, ' ').trim()));
  const tests = []; const t = (n, f) => tests.push({ n, f });

  t('1. singular: plăcile „1 CAMERĂ”, „1 BAIE”; rândurile „Bucătărie: 1”, „Balcon: 1 (1 închis)”, „Garaj: 1”; la 2+ plural; la fel pe EN', async () => {
    const c = await ctx(); let pg = await deschide(c, '/proprietate.html?id=pp_1');
    assert.deepStrictEqual(await tiles(pg), ['1 CAMERĂ', '52 mp SUPRAFAȚĂ UTILĂ', '1 BAIE']);
    const r = await rows(pg, 'pvCar');
    ['Bucătărie: 1', 'Balcon: 1 (1 închis)', 'Garaj: 1'].forEach(x => assert.ok(r.includes(x), x + ' lipsește: ' + r.join(' | ')));
    pg = await deschide(c, '/proprietate.html?id=pp_2');
    assert.deepStrictEqual(await tiles(pg), ['3 CAMERE', '52 mp SUPRAFAȚĂ UTILĂ', '2 BĂI']);
    const r2 = await rows(pg, 'pvCar'); ['Bucătării: 2', 'Balcoane: 2 (2 închise)'].forEach(x => assert.ok(r2.includes(x), x + ': ' + r2.join(' | ')));
    pg = await deschide(c, '/proprietate.html?id=pp_4');
    assert.ok((await rows(pg, 'pvCar')).includes('Loc de parcare: 1'), (await rows(pg, 'pvCar')).join(' | '));
    await pg.click('.lang-btn:has-text("EN")'); await pg.waitForTimeout(400);
    assert.ok((await rows(pg, 'pvCar')).includes('Parking space: 1'));
    pg = await deschide(c, '/proprietate.html?id=pp_1');
    assert.deepStrictEqual(await tiles(pg), ['1 ROOM', '52 sqm USABLE AREA', '1 BATHROOM']);
    const r3 = await rows(pg, 'pvCar'); ['Kitchen: 1', 'Balcony: 1 (1 enclosed)', 'Garage: 1'].forEach(x => assert.ok(r3.includes(x), x + ': ' + r3.join(' | ')));
    await c.close();
  });
  t('1. singular și în liste (vânzări, închirieri, prima pagină, zone): „1 cameră” / „3 camere”, „1 room” / „3 rooms”; nicăieri „1 camere”', async () => {
    const c = await ctx();
    for (const [u, sel] of [['/vanzari.html', '#listGrid'], ['/inchirieri.html', '#listGrid'], ['/index.html', '#pgrid'], ['/zone/floreasca.html', '#zoneGrid']]) {
      const pg = await deschide(c, u); const txt = await pg.$eval(sel, e => e.innerText);
      assert.ok(!/\b1 camere\b|\b1 băi\b/.test(txt), u + ': ' + txt.slice(0, 300));
      assert.ok(/🛏 (1 cameră|3 camere)/.test(txt), u + ': ' + txt.slice(0, 300));
      await pg.click('.lang-btn:has-text("EN")'); await pg.waitForTimeout(400);
      const en = await pg.$eval(sel, e => e.innerText);
      assert.ok(/🛏 (1 room|3 rooms)\b/.test(en) && !/1 rooms/.test(en), u + ' EN: ' + en.slice(0, 300));
      await pg.click('.lang-btn:has-text("RO")'); await pg.waitForTimeout(300); await pg.close();
    }
    await c.close();
  });
  t('2. schițele NU intră niciodată în mozaic — nici când anunțul are DOAR schițe; ele sunt în „Schițe și planuri”', async () => {
    const c = await ctx(); let pg = await deschide(c, '/proprietate.html?id=pp_1');
    const moz = () => pg.$$eval('#pvGal img', i => i.map(x => x.getAttribute('src')));
    assert.ok(!(await moz()).some(u => /\/s\d/.test(u)), (await moz()).join(','));
    assert.strictEqual(await pg.$$eval('#pdSchite img', i => i.length), 1);
    pg = await deschide(c, '/proprietate.html?id=pp_3');
    assert.ok(!(await moz()).some(u => /img\.test\/s/.test(u)), 'doar schițe → mozaicul nu le arată: ' + (await moz()).join(','));
    assert.strictEqual(await pg.$$eval('#pdSchite img', i => i.length), 2);
    await c.close();
  });
  t('3. întrebare fără vizionare: „Ai o întrebare despre această proprietate?” vizibil fără click; deschide formularul cu telefon opțional, email obligatoriu, tip „intrebare”, subiect [ÎNTREBARE]', async () => {
    const c = await ctx(); const pg = await deschide(c, '/proprietate.html?id=pp_1');
    assert.ok(await pg.isVisible('.pv-intreb'), 'linkul nu e vizibil');
    assert.strictEqual((await pg.innerText('.pv-intreb')).trim(), 'Ai o întrebare despre această proprietate?');
    assert.ok(!(await pg.isVisible('#pdAgForm')), 'formularul e închis până la click');
    await pg.click('.pv-intreb'); await pg.waitForTimeout(200);
    const st = await pg.evaluate(() => ({ titlu: document.getElementById('pdAgFTitle').innerText, tip: document.getElementById('pdAgTip').value, subj: document.getElementById('pdAgSubj').value,
      tel: document.getElementById('pdAgT').required, mail: document.getElementById('pdAgE').required, msg: document.getElementById('pdAgMsg').required, telLab: document.getElementById('pdAgTLab').innerText, focus: document.activeElement.id }));
    assert.deepStrictEqual([st.titlu, st.tip, st.tel, st.mail, st.msg, st.focus], ['Întreabă despre această proprietate', 'intrebare', false, true, true, 'pdAgMsg'], JSON.stringify(st));
    assert.ok(/^\[ÎNTREBARE\] Cerere de pe pagina proprietății — ref\. pp_1$/.test(st.subj), st.subj);
    await pg.check('#pdAgFin'); assert.ok(/^\[ÎNTREBARE\] \[FINANȚARE\]/.test(await pg.inputValue('#pdAgSubj')));
    await pg.click('[data-cerere="vizionare"]'); await pg.waitForTimeout(150);
    assert.deepStrictEqual(await pg.evaluate(() => [document.getElementById('pdAgTip').value, document.getElementById('pdAgT').required, document.getElementById('pdAgE').required]), ['vizionare', true, false]);
    await c.close();
  });
  /* TRIMITEREA formularului din panou (11.12.2026). Cererea către Formspree e INTERCEPTATĂ în browser: nu pleacă nimic
     (planul gratuit are ~50 de trimiteri pe lună); se verifică exact ce s-ar fi trimis. */
  async function formspree(pg) {
    const trimise = [];
    await pg.route('**/formspree.io/**', async route => {
      const r = route.request(), corp = (r.postDataBuffer() || Buffer.from('')).toString('utf8'), f = {};
      for (const m of corp.matchAll(/name="([^"]+)"\r\n\r\n([\s\S]*?)\r\n--/g)) f[m[1]] = m[2];
      trimise.push({ url: r.url(), metoda: r.method(), f });
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
    });
    return trimise;
  }
  t('3b. întrebarea se TRIMITE: fără bifa de acord nu pleacă nimic; cu ea, pleacă o cerere cu tipul, subiectul, referința și datele vizitatorului; telefonul poate lipsi', async () => {
    const c = await ctx(); const pg = await deschide(c, '/proprietate.html?id=pp_1'); const trimise = await formspree(pg);
    await pg.click('.pv-intreb'); await pg.waitForTimeout(150);
    await pg.fill('#pdAgN', 'Ana Test'); await pg.fill('#pdAgE', 'ana@example.com'); await pg.fill('#pdAgMsg', 'Are boxă?');
    await pg.click('#pdAgForm button[type=submit]'); await pg.waitForTimeout(400);
    assert.strictEqual(trimise.length, 0, 'fără bifa de acord nu se trimite nimic');
    await pg.check('#pdAgForm input[name=acord_confidentialitate]');
    await pg.click('#pdAgForm button[type=submit]'); await pg.waitForTimeout(600);
    assert.strictEqual(trimise.length, 1, 'o singură cerere');
    const { url, metoda, f } = trimise[0];
    assert.deepStrictEqual([url, metoda], ['https://formspree.io/f/mwvzagkq', 'POST']);
    assert.deepStrictEqual({ tip: f.tip_cerere, subiect: f._subject, ref: f.proprietate_ref, nume: f.nume, email: f.email, tel: f.telefon, mesaj: f.mesaj, acord: f.acord_confidentialitate, sursa: f.sursa },
      { tip: 'intrebare', subiect: '[ÎNTREBARE] Cerere de pe pagina proprietății — ref. pp_1', ref: 'pp_1', nume: 'Ana Test', email: 'ana@example.com', tel: '', mesaj: 'Are boxă?', acord: 'da', sursa: 'pagina proprietății' });
    assert.ok(f.politica_versiune, 'versiunea politicii se trimite');
    assert.ok(await pg.isVisible('#pvPanel .fok') && !(await pg.isVisible('#pdAgForm')), 'mesajul de mulțumire apare, formularul dispare');
    await c.close();
  });
  t('3c. vizionarea cere telefonul: fără el nu pleacă nimic; cu el, cererea are tipul „vizionare”', async () => {
    const c = await ctx(); const pg = await deschide(c, '/proprietate.html?id=pp_1'); const trimise = await formspree(pg);
    await pg.click('[data-cerere="vizionare"]'); await pg.waitForTimeout(150);
    await pg.fill('#pdAgN', 'Ion Test'); await pg.check('#pdAgForm input[name=acord_confidentialitate]');
    await pg.click('#pdAgForm button[type=submit]'); await pg.waitForTimeout(400);
    assert.strictEqual(trimise.length, 0, 'fără telefon nu se trimite');
    await pg.fill('#pdAgT', '0722 000 000'); await pg.click('#pdAgForm button[type=submit]'); await pg.waitForTimeout(600);
    assert.strictEqual(trimise.length, 1);
    assert.deepStrictEqual([trimise[0].f.tip_cerere, trimise[0].f.telefon, trimise[0].f._subject], ['vizionare', '0722 000 000', 'Cerere de pe pagina proprietății — ref. pp_1']);
    await c.close();
  });
  t('4. calculatorul: cifrele din site_cache/index (citit oricum) — ZERO citiri separate; fără cifre în index → calculatorul nu apare', async () => {
    const c = await ctx(); const pg = await deschide(c, '/proprietate.html?id=pp_1');
    assert.ok(await pg.isVisible('#pvCalcSec')); assert.strictEqual((await pg.innerText('#pvRata')).trim(), '1.786 €');
    const reads = await pg.evaluate(() => window.__reads || []);
    assert.ok(!reads.some(r => /^doc:/.test(r)), 'citire separată: ' + reads.join(','));
    assert.ok(!fs.readFileSync(path.join(SITE, 'proprietate.html'), 'utf8').includes("'site_cache', 'credit'"));
    await c.close();
  });
  t('4. lista întârzie peste 2 secunde (telefon, prima vizită) → câștigă citirea directă, dar calculatorul apare tot, când sosesc cifrele; tot fără citire separată', async () => {
    const c = await ctx(); await c.addInitScript(() => { window.__DELAY = 3000; });
    const pg = await c.newPage(); pg.on('pageerror', e => errors.push('lent: ' + e.message));
    await pg.goto(BASE + '/proprietate.html?id=pp_1'); await pg.waitForTimeout(4500);
    assert.ok(await pg.isVisible('#pvCalcSec'), 'calculatorul lipsește când lista e lentă');
    assert.strictEqual((await pg.innerText('#pvRata')).trim(), '1.786 €');
    const reads = await pg.evaluate(() => window.__reads || []);
    assert.ok(reads.includes('proprietari') && !reads.some(r => /^doc:/.test(r)), reads.join(','));
    await c.close();
  });
  t('5. doar RO și EN: fără butoane / traduceri ES, FR, pe nicio pagină', async () => {
    const files = fs.readdirSync(SITE).filter(f => /\.html$/.test(f)).concat(fs.readdirSync(path.join(SITE, 'zone')).map(f => 'zone/' + f)).concat(['assets/i18n.js', 'assets/include.js']);
    files.forEach(f => { const s = fs.readFileSync(path.join(SITE, f), 'utf8'); assert.ok(!/data-lang="(es|fr)"|setLang\('(es|fr)'|>\s*(ES|FR)\s*<\/button>|\n\s*(es|fr):\{/.test(s), f); });
    const c = await ctx(); const pg = await deschide(c, '/vanzari.html');
    assert.deepStrictEqual(await pg.$$eval('.lang-bar .lang-btn', b => b.map(x => x.innerText.trim())), ['RO', 'EN']);
    await c.close();
  });
  t('6. limba se ține minte: EN pe o pagină → EN pe următoarea; înapoi pe RO → textele românești exacte', async () => {
    const c = await ctx(); let pg = await deschide(c, '/index.html');
    await pg.click('.lang-btn:has-text("EN")'); await pg.waitForTimeout(300);
    pg = await deschide(c, '/proprietate.html?id=pp_1');
    assert.strictEqual(await pg.evaluate(() => document.documentElement.lang), 'en');
    assert.strictEqual((await pg.innerText('.pv-badge')).trim(), 'FOR SALE');
    assert.strictEqual((await pg.innerText('.breadcrumb .current')).trim(), 'DETAILS');
    await pg.click('.lang-btn:has-text("RO")'); await pg.waitForTimeout(400);
    assert.strictEqual((await pg.innerText('.pv-badge')).trim(), 'DE VÂNZARE');
    assert.strictEqual((await pg.innerText('.breadcrumb .current')).trim(), 'DETALIU');
    assert.strictEqual((await pg.innerText('[data-cerere="vizionare"]')).trim(), 'PROGRAMEAZĂ O VIZIONARE');
    await c.close();
  });
  const PAG = ['index.html', 'vanzari.html', 'inchirieri.html', 'proprietate.html?id=pp_1', 'proprietate.html?id=pp_2', 'proiecte.html', 'proiect.html?id=pj1', 'servicii.html', 'contact.html', 'despre.html']
    .concat(fs.readdirSync(path.join(SITE, 'zone')).map(f => 'zone/' + f));
  t('6. interfața pe EN: niciun text românesc rămas (' + PAG.length + ' pagini), în afară de conținutul agenților, articolele de zonă, textul fondatorului și numele proprii', async () => {
    const c = await ctx('en'); const gasit = [];
    for (const u of PAG) {
      const pg = await deschide(c, '/' + u);
      const r = await pg.evaluate(([src, numeSrc]) => { const RO = new RegExp(src, 'i'), N = new RegExp(numeSrc, 'g'), out = [], fara = x => x.replace(N, '');
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
        while ((n = w.nextNode())) { const t = n.nodeValue.replace(/\s+/g, ' ').trim(); const el = n.parentElement;
          if (!t || !RO.test(fara(t)) || !el || el.closest('script,style,[data-fara-traducere],.ff-quote') || !el.getClientRects().length) continue;
          let ascuns = false; for (let e = el; e; e = e.parentElement) if (getComputedStyle(e).display === 'none') { ascuns = true; break; } if (ascuns) continue;
          out.push(t.slice(0, 90)); }
        document.querySelectorAll('[placeholder],[aria-label],[title]').forEach(e => ['placeholder', 'aria-label', 'title'].forEach(a => { const v = e.getAttribute(a); if (v && RO.test(fara(v)) && !e.closest('[data-fara-traducere]')) out.push('@' + a + ': ' + v); }));
        return out; }, [RO.source, NUME.source]);
      r.forEach(x => gasit.push(u + ' → ' + x)); await pg.close();
    }
    assert.deepStrictEqual(gasit, []);
    await c.close();
  });
  t('6. bannerul de cookie-uri (vizitator nou) și galeria pe tot ecranul: în engleză pe EN', async () => {
    const c = await ctx('en'); await c.addInitScript(() => { try { localStorage.removeItem('imondo_cookie'); } catch (e) {} });
    const pg = await deschide(c, '/proprietate.html?id=pp_1'); await pg.waitForTimeout(400);
    const b = (await pg.innerText('.imck')).replace(/\s+/g, ' ');
    assert.ok(/We use Google Analytics only with your consent/.test(b) && /Details/.test(b) && /Accept all/i.test(b) && /Decline optional/i.test(b) && !/Folosim|Accept toate/.test(b), b);
    await pg.click('.imck button[data-v="essential"]');
    await pg.click('#pvGal .big'); await pg.waitForTimeout(300);
    assert.strictEqual(await pg.getAttribute('.imlb [data-a="x"]', 'aria-label'), 'Close');
    assert.ok(/pinch to zoom/i.test(await pg.innerText('.imlb-hint')));
    await c.close();
  });
  t('nicio eroare JavaScript', async () => { assert.deepStrictEqual(errors, []); });

  let pass = 0, fail = 0;
  for (const x of tests) { try { await x.f(); pass++; console.log('  ✓ ' + x.n); } catch (e) { fail++; console.log('  ✗ ' + x.n + '\n      ' + String(e.message).slice(0, 1500)); } }
  console.log('\n' + pass + ' trecute, ' + fail + ' eșuate'); await browser.close(); srv.close(); process.exit(fail ? 1 : 0);
})();
