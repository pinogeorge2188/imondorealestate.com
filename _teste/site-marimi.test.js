'use strict';
/* MĂRIMI MINIME DE TEXT (refăcut 11.12.2026). Mărimea EFECTIVĂ = mărimea CSS × size-adjust al fontului
   ('IMONDO Playfair' 88%, 'IMONDO Poppins' 90% — assets/fonturi.css; fonturile cu numele original: 100%).
   • pagina proprietății: nimic vizibil sub 12px — antet, subsol, formularul din panou, calculatorul, bannerul de cookie-uri, ecranul complet;
   • celelalte pagini: nimic vizibil sub 13px (etichetele cu majuscule ≥ 13px, textul ≥ 14px — assets/shared.css).
   La 1440 și 390 px. Un text sub prag apare în mesaj cu mărimea, locul și conținutul lui. */
const assert = require('assert'), { porneste, ruleaza } = require('./_comun');
const P = o => Object.assign({ id: 'pp_1', status: 'Activ', tip_tranzactie: 'Vânzare', tipologie: 'Apartament', zona: 'Floreasca', pret: 300000, camere: 3, bai: 2, suprafata: 80, etaj: '2', total_etaje: 5,
  an_constructie: 2015, compartimentare: 'Decomandat', descriere: 'Text.', poze: [1, 2, 3, 4, 5, 6].map(n => 'https://img.test/p' + n + '.jpg').concat(['https://img.test/p11.png']), poze_schite: ['https://img.test/p11.png'],
  dotari_imo: { heating: ['central-heating'] }, prima_pagina: true }, o);
const DATA = { proprietari: { o1: { agent_uid: '', proprietati: [P({}), P({ id: 'pp_2', tip_tranzactie: 'Închiriere', pret: 1500 })] } },
  site_cache: { index: { credit: { ircc: 5.57, marja: 2, avans: 15, perioada: 30, valabil_la: '2026-10-22' } } },
  proiecte: { a: { status: 'Activ', slug: 'obor', nume_ansamblu: 'Obor', zona: 'Obor', stadiu: 'În construcție', poze: [1, 2, 3].map(n => 'https://img.test/p' + n + '.jpg') } } };
const ECRANE = [['1440', { viewport: { width: 1440, height: 900 } }], ['390', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }]];

(async () => {
  const S = await porneste(), tests = [], t = (n, f) => tests.push({ n, f });
  /* toate textele vizibile sub prag: [{ ef, unde, text }] */
  const subPrag = (pg, prag) => pg.evaluate(prag => { const ADJ = { 'IMONDO Playfair': .88, 'IMONDO Poppins': .9 }, o = {};
    document.querySelectorAll('body *').forEach(e => {
      if (![...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim()) || e.closest('script,style')) return;
      for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return; }
      if (!e.getClientRects().length) return;
      const s = getComputedStyle(e), fam = s.fontFamily.split(',')[0].replace(/["']/g, ''), ef = Math.round(parseFloat(s.fontSize) * (ADJ[fam] || 1) * 10) / 10;
      if (ef >= prag) return;
      const unde = e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/)[0] : '') + (e.parentElement && typeof e.parentElement.className === 'string' && e.parentElement.className.trim() ? ' ⊂ .' + e.parentElement.className.trim().split(/\s+/)[0] : '');
      o[ef + ' ' + unde] = ef + 'px ' + unde + ' „' + [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.nodeValue.trim()).join(' ').slice(0, 40) + '”'; });
    return Object.values(o).sort(); }, prag);
  for (const [lat, ecran] of ECRANE) {
    t('pagina proprietății @' + lat + ': nimic sub 12px — pagina, antetul, subsolul, bannerul de cookie-uri, formularul deschis, ecranul complet', async () => {
      const c = await S.context(DATA, { ecran }); await c.addInitScript(() => { try { localStorage.removeItem('imondo_cookie'); } catch (e) {} });
      const pg = await S.deschide(c, '/proprietate.html?id=pp_1'), gasit = new Set();
      (await subPrag(pg, 12)).forEach(x => gasit.add(x));                                   // cu bannerul de cookie-uri
      await pg.click('.imck button[data-v="essential"]'); await pg.click('.pv-intreb'); await pg.waitForTimeout(200);
      (await subPrag(pg, 12)).forEach(x => gasit.add(x));                                   // formularul deschis
      await pg.click('#pvGal .big'); await pg.waitForTimeout(300);
      (await subPrag(pg, 12)).forEach(x => gasit.add(x));                                   // ecranul complet
      assert.deepStrictEqual([...gasit], []); await c.close();
    });
    t('celelalte pagini @' + lat + ': nimic sub 13px (prima pagină, vânzări, închirieri, zonă, proiecte, proiect, Despre, Servicii, Contact)', async () => {
      const c = await S.context(DATA, { ecran }), gasit = [];
      for (const u of ['/index.html', '/vanzari.html', '/inchirieri.html', '/zone/floreasca.html', '/proiecte.html', '/proiect.html?slug=obor', '/despre.html', '/servicii.html', '/contact.html']) {
        const pg = await S.deschide(c, u); (await subPrag(pg, 13)).forEach(x => gasit.push(u + ' → ' + x)); await pg.close();
      }
      assert.deepStrictEqual(gasit, []); await c.close();
    });
  }
  /* BANNERUL DE COOKIE-URI (11.12.2026): compact — o linie de text (~12px), două butoane (≥12px), titlul proprietății rămâne vizibil deasupra lui */
  for (const [lat, ecran, hMax] of [['1440', ECRANE[0][1], 64], ['390', ECRANE[1][1], 90]]) t('bannerul de cookie-uri @' + lat + ': cel mult ' + hMax + 'px înălțime, o linie de text, butoane ≥12px, titlul proprietății vizibil', async () => {
    const c = await S.context(DATA, { ecran }); await c.addInitScript(() => { try { localStorage.removeItem('imondo_cookie'); } catch (e) {} });
    const pg = await S.deschide(c, '/proprietate.html?id=pp_1');
    const r = await pg.evaluate(() => { const b = document.querySelector('.imck'), p = b.querySelector('p'), h1 = document.getElementById('pvTitle'), ef = e => parseFloat(getComputedStyle(e).fontSize) * (/IMONDO Poppins/.test(getComputedStyle(e).fontFamily.split(',')[0]) ? .9 : 1);
      return { h: b.getBoundingClientRect().height, linii: Math.round(p.getBoundingClientRect().height / parseFloat(getComputedStyle(p).lineHeight)), text: ef(p), butoane: [...b.querySelectorAll('button')].map(ef), titluSub: h1.getBoundingClientRect().bottom, bannerSus: b.getBoundingClientRect().top }; });
    assert.ok(r.h <= hMax, 'înălțime ' + r.h); assert.strictEqual(r.linii, 1); assert.ok(r.text >= 12 && r.text < 13, 'text ' + r.text);
    assert.ok(r.butoane.length === 2 && r.butoane.every(x => x >= 12), 'butoane ' + r.butoane); assert.ok(r.titluSub <= r.bannerSus, JSON.stringify(r)); await c.close();
  });
  t('nicio eroare JavaScript', async () => { assert.deepStrictEqual(S.erori, []); });
  await ruleaza(tests, S.inchide);
})();
