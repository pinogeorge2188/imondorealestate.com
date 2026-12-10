'use strict';
/* Teste pentru site — infrastructura comună (10.12.2026).
   Folderul începe cu „_”, deci GitHub Pages NU îl publică. Rulează din rădăcina repo-ului:  node _teste/<fișier>.test.js
   Firebase e simulat (datele vin din window.__FAKE); fotografiile externe sunt înlocuite cu imagini generate. */
const http = require('http'), fs = require('fs'), path = require('path');
const SITE = path.resolve(process.env.IMONDO_SITE || path.join(__dirname, '..'));

function loadPlaywright() {
  const roots = [process.cwd(), __dirname];
  try { roots.push(require('child_process').execSync('npm root -g').toString().trim()); } catch (e) {}
  for (const n of ['playwright', 'playwright-core']) for (const r of roots) { try { return require(require.resolve(n, { paths: [r] })); } catch (e) {} }
  throw new Error('Playwright lipsește (npm i -g playwright)');
}
const FAKE_FS = `export function getFirestore(){return{}} export function collection(d,n){return{col:n}} export function doc(d,c,i){return{col:c,id:i}}
export async function getDocs(ref){window.__reads=(window.__reads||[]).concat(ref.col);const c=(window.__FAKE||{})[ref.col]||{};const docs=Object.keys(c).map(id=>({id,data:()=>c[id]}));return{size:docs.length,forEach:cb=>docs.forEach(cb)}}
export async function getDoc(ref){window.__reads=(window.__reads||[]).concat('doc:'+ref.col+'/'+ref.id);const d=((window.__FAKE||{})[ref.col]||{})[ref.id];return{exists:()=>!!d,data:()=>d}}
export const query=x=>x,where=()=>null,orderBy=()=>null,limit=()=>null;`;
const FAKE_APP = `export function initializeApp(c,n){return{name:n}} export function getApps(){return[]}`;
const TIP = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml' };

/* fotografie de test: culoare diferită pe număr, ca schimbarea să se vadă */
const foto = u => { const n = parseInt((u.match(/(\d+)\.\w+$/) || [0, 1])[1], 10); return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="hsl(${n * 27},50%,50%)"/></svg>`; };

async function porneste() {
  const srv = http.createServer((req, res) => {
    const f = path.join(SITE, decodeURIComponent(req.url.split('?')[0]));
    if (!f.startsWith(SITE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TIP[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + srv.address().port, { chromium } = loadPlaywright(), browser = await chromium.launch(), erori = [];
  /* context nou: date simulate, tema (light / dark), mărimea ecranului, atingere */
  async function context(date, o) {
    o = o || {};
    const c = await browser.newContext(Object.assign({ viewport: { width: 1366, height: 900 }, colorScheme: o.tema || 'light' }, o.ecran || {}));
    await c.addInitScript(([d, lang]) => { window.__FAKE = d; try { localStorage.setItem('imondo_cookie', 'essential'); if (lang) localStorage.setItem('imondo_lang', lang); } catch (e) {} }, [date || {}, o.limba || '']);
    await c.route('**/*', route => { const u = route.request().url();
      if (u.includes('firebase-firestore.js')) return route.fulfill({ status: 200, contentType: 'application/javascript', body: FAKE_FS });
      if (u.includes('firebase-app.js')) return route.fulfill({ status: 200, contentType: 'application/javascript', body: FAKE_APP });
      if (/^https:\/\/(img\.test|res\.cloudinary\.com|images\.unsplash\.com)\//.test(u)) return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: foto(u) });
      if (u.startsWith(BASE)) return route.continue(); return route.abort(); });
    return c;
  }
  async function deschide(c, url) { const pg = await c.newPage(); pg.on('pageerror', e => erori.push(url + ': ' + e.message)); await pg.goto(BASE + url, { waitUntil: 'load' }); await pg.waitForTimeout(900); return pg; }
  return { BASE, browser, context, deschide, erori, inchide: async () => { await browser.close(); srv.close(); } };
}

/* rulează lista de teste și iese cu cod 1 dacă pică vreunul */
async function ruleaza(tests, gata) {
  let pass = 0, fail = 0;
  for (const x of tests) { try { await x.f(); pass++; console.log('  ✓ ' + x.n); } catch (e) { fail++; console.log('  ✗ ' + x.n + '\n      ' + String(e && e.message || e).slice(0, 1500)); } }
  console.log('\n' + pass + ' trecute, ' + fail + ' eșuate'); if (gata) await gata(); process.exit(fail ? 1 : 0);
}
module.exports = { SITE, porneste, ruleaza, loadPlaywright };
