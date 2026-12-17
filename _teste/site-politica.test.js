'use strict';
/* POLITICA ↔ CODUL (16.12.2026). Pică dacă politica declară un cookie / o cheie care nu există, sau dacă
   codul scrie pe dispozitivul vizitatorului ceva ce politica nu declară.

   DECLARAT  = numele din „Cookie-uri specifice” (<strong>…</strong>, separate prin virgulă), în confidentialitate.html
               ȘI în fereastra „Politica de cookie-uri” de pe prima pagină (cele două trebuie să coincidă).
               „_ga_*” = orice nume care începe cu „_ga_”.
   EXISTENT  = (1) citit din cod: localStorage / sessionStorage .setItem (cheie literală sau constantă KEY = '…'),
                   document.cookie = '…' (fără ștergeri), indexedDB.open('…');
               (2) scripturi terțe cunoscute, după ce setează ele:
                   Google Analytics 4 (gtag.js, GA_ID din consent.js) → _ga, _ga_<ID fără „G-”>   (documentația Google);
                   Meta Pixel (doar dacă META_PIXEL_ID nu e gol) → _fbp;
                   Firebase (firebase-app.js) → IndexedDB „firebase-heartbeat-database”: getFirestore() apelează
                   _getProvider(), care pornește heartbeat-ul (verificat în sursa @firebase/app 0.9.25 = firebase 10.7.1);
                   un script terț NECUNOSCUT → testul pică (nu știm ce scrie);
               (3) verificat în browser: după încărcarea fiecărei pagini, cu consimțământ „toate”, tot ce apare
                   în cookie-uri / localStorage / sessionStorage / IndexedDB trebuie să fie deja în (1)+(2).
   SUBSOL    = fiecare link extern (http/https) din subsolul paginilor trebuie să răspundă (< 400, după redirecționări).
               Fără internet (IMONDO_FARA_RETEA=1) partea asta e marcată NEVERIFICAT, nu „trecută”. */
const assert = require('assert'), fs = require('fs'), path = require('path'), { porneste, ruleaza, SITE } = require('./_comun');

const citeste = f => fs.readFileSync(path.join(SITE, f), 'utf8');
function fisiere(dir) {
  return fs.readdirSync(path.join(SITE, dir), { withFileTypes: true }).flatMap(e => {
    const r = path.join(dir, e.name);
    if (e.isDirectory()) return /^(\.|_|node_modules$|vendor$)/.test(e.name) ? [] : fisiere(r);
    return /\.(html|js)$/.test(e.name) ? [r] : [];
  });
}
const SURSE = fisiere('.');
const PAGINI = SURSE.filter(f => f.endsWith('.html'));

/* ── DECLARAT ── */
function declarate(html, unde) {
  const i = html.search(/Cookie-uri specifice/); assert.ok(i >= 0, unde + ': lipsește secțiunea „Cookie-uri specifice”');
  const ul = html.slice(i).match(/<ul>([\s\S]*?)<\/ul>/); assert.ok(ul, unde + ': lista de cookie-uri nu e găsită');
  return [...ul[1].matchAll(/<strong>([^<]+)<\/strong>/g)].flatMap(m => m[1].split(',').map(x => x.trim()).filter(Boolean));
}
const DECL_POLITICA = declarate(citeste('confidentialitate.html'), 'confidentialitate.html');
const idx = citeste('index.html');
const DECL_INDEX = declarate(idx.slice(idx.indexOf('id="mCookie"')), 'index.html (fereastra cookie-uri)');
const seDeclara = (nume, decl) => decl.some(d => d.endsWith('*') ? nume.startsWith(d.slice(0, -1)) : d === nume);

/* ── EXISTENT, din cod ── */
const EXISTENT = new Map();   // nume → { tip, unde }
const nerezolvate = [], tertiNecunoscuti = [];
const adauga = (nume, tip, unde) => { if (!EXISTENT.has(nume)) EXISTENT.set(nume, { tip, unde }); };
const TERTI_CUNOSCUTI = [/^https:\/\/www\.googletagmanager\.com\//, /^https:\/\/connect\.facebook\.net\//, /^https:\/\/www\.gstatic\.com\/firebasejs\//];
for (const f of SURSE) {
  const s = citeste(f);
  const constante = {}; for (const m of s.matchAll(/\b(?:var|let|const)\s+(\w+)\s*=\s*'([^']+)'/g)) constante[m[1]] = m[2];
  for (const m of s.matchAll(/\b(localStorage|sessionStorage)\.setItem\(\s*([^,]+),/g)) {
    const arg = m[2].trim(), lit = arg.match(/^['"]([^'"]+)['"]$/), nume = lit ? lit[1] : constante[arg];
    if (nume) adauga(nume, m[1], f); else nerezolvate.push(f + ': ' + m[0]);
  }
  for (const m of s.matchAll(/document\.cookie\s*=\s*([^;\n]+(?:;[^\n]*)?)/g)) {
    if (/expires=Thu, 01 Jan 1970/.test(m[1])) continue;   // ștergere (consent.js, la „Refuz”), nu scriere
    const lit = m[1].match(/^['"`]([\w.-]+)=/); if (lit) adauga(lit[1], 'cookie', f); else nerezolvate.push(f + ': ' + m[0].slice(0, 80));
  }
  for (const m of s.matchAll(/indexedDB\.open\(\s*['"]([^'"]+)['"]/g)) adauga(m[1], 'IndexedDB', f);
  for (const m of s.matchAll(/<script[^>]+src="(https?:\/\/[^"]+)"/g)) if (!TERTI_CUNOSCUTI.some(r => r.test(m[1]))) tertiNecunoscuti.push(f + ': ' + m[1]);
  // scripturi injectate din cod (doar adrese de script: .js sau gtag/js — imaginile de rezervă nu intră aici)
  for (const m of s.matchAll(/\.src\s*=\s*'(https?:\/\/[^']+)'/g)) if (/\.js(\?|$)|\/gtag\/js/.test(m[1]) && !TERTI_CUNOSCUTI.some(r => r.test(m[1]))) tertiNecunoscuti.push(f + ': ' + m[1]);
  if (/firebasejs\/[\d.]+\/firebase-app\.js/.test(s)) adauga('firebase-heartbeat-database', 'IndexedDB (Firebase)', f);
}
const consent = citeste('assets/consent.js');
const GA_ID = (consent.match(/const GA_ID = '([^']*)'/) || [])[1], META = (consent.match(/const META_PIXEL_ID = '([^']*)'/) || [])[1];
if (GA_ID && /googletagmanager\.com\/gtag\/js/.test(consent)) { adauga('_ga', 'cookie (Google Analytics)', 'assets/consent.js'); adauga('_ga_' + GA_ID.replace(/^G-/, ''), 'cookie (Google Analytics)', 'assets/consent.js'); }
if (META) adauga('_fbp', 'cookie (Meta Pixel)', 'assets/consent.js');

(async () => {
  const S = await porneste(), tests = [], t = (n, f) => tests.push({ n, f });
  t('politica (pagina) și fereastra de cookie-uri de pe prima pagină declară aceleași nume', async () => {
    assert.deepStrictEqual([...DECL_INDEX].sort(), [...DECL_POLITICA].sort());
  });
  t('codul: fiecare scriere pe dispozitiv are un nume citibil; niciun script terț necunoscut', async () => {
    assert.deepStrictEqual(nerezolvate, [], 'nume de cheie / cookie nerezolvat — scrie-l literal sau ca KEY = \'…\'');
    assert.deepStrictEqual(tertiNecunoscuti, [], 'script terț necunoscut: adaugă-l în TERTI_CUNOSCUTI împreună cu ce setează');
  });
  t('în browser, pe fiecare pagină, cu consimțământ „toate”: nimic scris în afara celor găsite în cod', async () => {
    const c = await S.context({ proprietari: {}, proiecte: {} });
    await c.addInitScript(() => { try { localStorage.setItem('imondo_cookie', 'all'); } catch (e) {} });
    const gasit = new Map();
    for (const f of PAGINI) {
      const pg = await S.deschide(c, '/' + f.replace(/\\/g, '/'));
      const r = await pg.evaluate(async () => ({ ls: Object.keys(localStorage), ss: Object.keys(sessionStorage), ck: document.cookie.split(';').map(x => x.split('=')[0].trim()).filter(Boolean),
        idb: indexedDB.databases ? (await indexedDB.databases()).map(d => d.name) : [] }));
      [...r.ls, ...r.ss, ...r.ck, ...r.idb].forEach(n => { if (!gasit.has(n)) gasit.set(n, f); });
      await pg.close();
    }
    (await c.cookies()).forEach(k => { if (!gasit.has(k.name)) gasit.set(k.name, '(context)'); });
    await c.close();
    const lipsa = [...gasit].filter(([n]) => !EXISTENT.has(n)).map(([n, f]) => n + ' (apare pe ' + f + ')');
    assert.deepStrictEqual(lipsa, [], 'scrise în browser, dar negăsite de citirea codului — completează testul');
  });
  t('POLITICA ↔ CODUL: niciun nume nedeclarat, niciun nume declarat care nu există', async () => {
    const nedeclarate = [...EXISTENT].filter(([n]) => !seDeclara(n, DECL_POLITICA)).map(([n, v]) => n + ' — ' + v.tip + ', ' + v.unde);
    const fantoma = DECL_POLITICA.filter(d => ![...EXISTENT.keys()].some(n => seDeclara(n, [d])));
    assert.ok(!nedeclarate.length && !fantoma.length,
      '\n      NEDECLARATE în politică (le scrie codul):\n        ' + (nedeclarate.join('\n        ') || '—')
      + '\n      DECLARATE, dar inexistente în cod:\n        ' + (fantoma.join('\n        ') || '—'));
  });
  t('subsol: fiecare link extern răspunde (fără internet: NEVERIFICAT)', async () => {
    const c = await S.context({ proprietari: {}, proiecte: {} }), linkuri = new Map();
    for (const f of ['index.html', 'contact.html', 'zone/floreasca.html']) {
      const pg = await S.deschide(c, '/' + f);
      (await pg.$$eval('footer a[href^="http"]', a => a.map(x => x.href))).forEach(u => { if (!linkuri.has(u)) linkuri.set(u, f); });
      await pg.close();
    }
    await c.close();
    assert.ok(linkuri.size, 'niciun link extern găsit în subsol — selectorul nu mai e bun');
    if (process.env.IMONDO_FARA_RETEA === '1') { console.log('      NEVERIFICAT (IMONDO_FARA_RETEA=1): ' + [...linkuri.keys()].join(', ')); return; }
    const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
    const rau = [];
    for (const [u, f] of linkuri) {
      let st = 0, err = '';
      for (const metoda of ['HEAD', 'GET']) {
        try { const r = await fetch(u, { method: metoda, redirect: 'follow', headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20000) }); st = r.status; if (st < 400) break; }
        catch (e) { err = (e.cause && e.cause.code) || e.message; }
      }
      if (!(st && st < 400)) rau.push(u + ' (' + f + ') → ' + (st || err));
    }
    assert.deepStrictEqual(rau, [], 'linkuri din subsol care nu răspund');
  });
  t('nicio eroare JavaScript', async () => { assert.deepStrictEqual(S.erori, []); });
  await ruleaza(tests, S.inchide);
})();
