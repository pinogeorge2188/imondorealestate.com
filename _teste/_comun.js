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

/* CE SE VEDE PE ECRAN (nu starea internă a codului): culoarea medie dintr-o captură reală a ecranului, în jurul unui punct.
   Fotografiile de test au fiecare altă culoare (foto(): nuanța = număr × 27°), deci culoarea spune ce poză se vede de fapt. */
const zlib = require('zlib');
function pngPixeli(buf) {
  let o = 8, w = 0, h = 0, tip = 0; const date = [];
  while (o < buf.length) { const len = buf.readUInt32BE(o), t = buf.toString('ascii', o + 4, o + 8), d = buf.subarray(o + 8, o + 8 + len);
    if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); tip = d[9]; if (d[8] !== 8 || d[12] !== 0) throw new Error('PNG nesuportat'); }
    else if (t === 'IDAT') date.push(d); else if (t === 'IEND') break; o += 12 + len; }
  const bpp = tip === 6 ? 4 : tip === 2 ? 3 : 0; if (!bpp) throw new Error('PNG: tip de culoare ' + tip);
  const raw = zlib.inflateSync(Buffer.concat(date)), st = w * bpp, px = Buffer.alloc(h * st);
  for (let y = 0; y < h; y++) { const f = raw[y * (st + 1)], r = raw.subarray(y * (st + 1) + 1, (y + 1) * (st + 1)), cur = px.subarray(y * st, (y + 1) * st), sus = y ? px.subarray((y - 1) * st, y * st) : null;
    for (let i = 0; i < st; i++) { const a = i >= bpp ? cur[i - bpp] : 0, b = sus ? sus[i] : 0, c = sus && i >= bpp ? sus[i - bpp] : 0;
      let v = r[i]; if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1; else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      cur[i] = v & 255; } }
  return { w, h, bpp, px };
}
async function culoareLa(pg, x, y, r) {
  r = r || 3; const png = await pg.screenshot({ clip: { x: Math.round(x - r), y: Math.round(y - r), width: 2 * r, height: 2 * r } });
  const { w, h, bpp, px } = pngPixeli(png); const s = [0, 0, 0];
  for (let i = 0; i < w * h; i++) for (let k = 0; k < 3; k++) s[k] += px[i * bpp + k];
  return s.map(v => Math.round(v / (w * h)));
}
/* culoarea pe care o are foto(u) — aceeași formulă hsl(n×27, 50%, 50%), în RGB */
function culoareFoto(n) {
  const hh = (n * 27) % 360 / 360, l = .5, sat = .5, q = l + sat - l * sat, p = 2 * l - q;
  const f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(hh + 1 / 3), f(hh), f(hh - 1 / 3)].map(v => Math.round(v * 255));
}
/* ce poză (număr) se vede în punctul (x, y): cea a cărei culoare e cea mai apropiată, dacă e destul de aproape */
async function pozaVizibila(pg, x, y, numere) {
  const c = await culoareLa(pg, x, y); let best = null, dmin = 1e9;
  for (const n of numere) { const e = culoareFoto(n), d = Math.hypot(c[0] - e[0], c[1] - e[1], c[2] - e[2]); if (d < dmin) { dmin = d; best = n; } }
  return dmin < 30 ? best : 'nicio poză (culoare ' + c.join(',') + ')';
}

/* rulează lista de teste și iese cu cod 1 dacă pică vreunul */
async function ruleaza(tests, gata) {
  let pass = 0, fail = 0;
  for (const x of tests) { try { await x.f(); pass++; console.log('  ✓ ' + x.n); } catch (e) { fail++; console.log('  ✗ ' + x.n + '\n      ' + String(e && e.message || e).slice(0, 1500)); } }
  console.log('\n' + pass + ' trecute, ' + fail + ' eșuate'); if (gata) await gata(); process.exit(fail ? 1 : 0);
}
module.exports = { SITE, porneste, ruleaza, loadPlaywright, culoareLa, culoareFoto, pozaVizibila };
