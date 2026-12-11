'use strict';
/* VIZUALIZATORUL PE TOT ECRANUL (10.12.2026). Bug prins: săgeata › nu schimba imaginea (rămânea pe „1 / 13”) —
   scena captura pointerul la apăsare, iar browserele noi trimit atunci click-ul scenei, nu butonului.
   Verifică: săgeți (click), taste ← →, glisare (atingere reală), contorul și imaginea afișată, pe zi și pe noapte,
   pe desktop, tabletă (cu atingere, săgețile vizibile) și telefon (fără săgeți, doar glisare). */
const assert = require('assert'), { porneste, ruleaza } = require('./_comun');
const poze = Array.from({ length: 13 }, (_, i) => 'https://img.test/p' + (i + 1) + '.jpg');
const DATA = { proprietari: { o1: { agent_uid: '', proprietati: [
  { id: 'pp_1', status: 'Activ', tip_tranzactie: 'Vânzare', tipologie: 'Apartament', zona: 'Floreasca', pret: 300000, camere: 3, poze, poze_schite: [] }] } } };

(async () => {
  const S = await porneste(), tests = [], t = (n, f) => tests.push({ n, f });
  const stare = pg => pg.evaluate(() => { const s = IMONDO_lightbox._state(), im = document.querySelector('.imlb-stage img');
    return { deschis: s.open, idx: s.idx, poza: (s.src || '').replace(/.*\//, ''), contor: document.querySelector('.imlb-cnt').textContent,
      vizibila: !!im && im.complete && im.naturalWidth > 0 && getComputedStyle(im).opacity === '1' && getComputedStyle(im).visibility !== 'hidden' }; });
  const egal = (s, idx) => { assert.ok(s.deschis, 'vizualizatorul s-a închis'); assert.strictEqual(s.idx, idx, JSON.stringify(s)); assert.strictEqual(s.poza, 'p' + (idx + 1) + '.jpg', JSON.stringify(s)); assert.strictEqual(s.contor, (idx + 1) + ' / 13'); assert.ok(s.vizibila, 'imaginea nu se vede: ' + JSON.stringify(s)); };
  async function glisare(c, pg, x0, x1) {
    const cdp = await c.newCDPSession(pg), y = 420;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] });
    for (let k = 1; k <= 6; k++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * k / 6, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await pg.waitForTimeout(250);
  }
  async function atinge(c, pg, sel) {   // atingere reală (touchStart / touchEnd) pe centrul elementului
    const r = await pg.$eval(sel, e => { const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
    const cdp = await c.newCDPSession(pg);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [r] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await pg.waitForTimeout(400);
  }
  for (const tema of ['light', 'dark']) {
    const nume = tema === 'light' ? 'zi' : 'noapte';
    t(nume + ' · desktop: click pe › și ‹ schimbă imaginea și contorul; tastele → ← la fel; de la ultima, › revine la prima; Esc închide', async () => {
      const c = await S.context(DATA, { tema }), pg = await S.deschide(c, '/proprietate.html?id=pp_1');
      await pg.click('#pvGal .big'); await pg.waitForTimeout(300); egal(await stare(pg), 0);
      await pg.click('.imlb-next'); await pg.waitForTimeout(150); egal(await stare(pg), 1);
      await pg.click('.imlb-next'); await pg.waitForTimeout(150); egal(await stare(pg), 2);
      await pg.click('.imlb-prev'); await pg.waitForTimeout(150); egal(await stare(pg), 1);
      await pg.keyboard.press('ArrowRight'); egal(await stare(pg), 2);
      await pg.keyboard.press('ArrowLeft'); await pg.keyboard.press('ArrowLeft'); egal(await stare(pg), 0);
      await pg.click('.imlb-prev'); await pg.waitForTimeout(150); egal(await stare(pg), 12);
      await pg.click('.imlb-next'); await pg.waitForTimeout(150); egal(await stare(pg), 0);
      await pg.keyboard.press('Escape'); assert.strictEqual((await stare(pg)).deschis, false);
      await c.close();
    });
    t(nume + ' · desktop: deschis de pe a treia fotografie → pornește de la ea; „+N foto” deschide la a patra; după zoom, › trece mai departe', async () => {
      const c = await S.context(DATA, { tema }), pg = await S.deschide(c, '/proprietate.html?id=pp_1');
      await pg.click('#pvGal .sm >> nth=1'); await pg.waitForTimeout(300); egal(await stare(pg), 2);
      await pg.dblclick('.imlb-stage'); await pg.waitForTimeout(150); assert.ok((await pg.evaluate(() => IMONDO_lightbox._state().z)) > 2);
      await pg.click('.imlb-next'); await pg.waitForTimeout(150); egal(await stare(pg), 3);
      assert.strictEqual(await pg.evaluate(() => IMONDO_lightbox._state().z), 1, 'zoom-ul se resetează la poza următoare');
      await pg.keyboard.press('Escape'); await pg.click('#pvGal .sm >> nth=2'); await pg.waitForTimeout(300); egal(await stare(pg), 3);
      await c.close();
    });
    t(nume + ' · desktop: zoom, apoi tragere cu butonul apăsat care IESE din scenă (pe bara de sus) și revine → imaginea urmează mouse-ul tot drumul, zoom-ul nu se resetează', async () => {
      // pentru asta există setPointerCapture: fără el, la ieșirea din scenă tragerea se oprește și imaginea rămâne în urmă
      const c = await S.context(DATA, { tema }), pg = await S.deschide(c, '/proprietate.html?id=pp_1');
      await pg.click('#pvGal .big'); await pg.waitForTimeout(300); egal(await stare(pg), 0);
      const r = await pg.$eval('.imlb-stage', e => { const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, top: b.top }; });
      const bara = await pg.$eval('.imlb-bar', e => { const b = e.getBoundingClientRect(); return b.top + b.height / 2; });
      assert.ok(bara < r.top, 'bara de sus e în afara scenei');
      await pg.mouse.dblclick(r.x, r.y); await pg.waitForTimeout(150);
      // transform: translate(calc(-50% + 100px), calc(-50% - 351.852px)) scale(2.5) — browserul scrie negativele cu „- ”
      const poz = () => pg.evaluate(() => { const t = document.querySelector('.imlb-stage img').style.transform;
        const m = /translate\(calc\(-50% ([+-]) ([\d.]+)px\), calc\(-50% ([+-]) ([\d.]+)px\)\) scale\(([\d.]+)\)/.exec(t);
        if (!m) return { transform: t, idx: IMONDO_lightbox._state().idx };
        return { tx: Math.round((m[1] === '-' ? -1 : 1) * m[2]), ty: Math.round((m[3] === '-' ? -1 : 1) * m[4]), z: +(+m[5]).toFixed(2), idx: IMONDO_lightbox._state().idx }; });
      const aprox = (a, b) => Math.abs(a - b) <= 1;
      const p0 = await poz(); assert.strictEqual(p0.z, 2.5, JSON.stringify(p0));
      await pg.mouse.move(r.x, r.y); await pg.mouse.down();
      await pg.mouse.move(r.x + 100, r.y, { steps: 5 });
      const p1 = await poz(); assert.ok(aprox(p1.tx - p0.tx, 100) && aprox(p1.ty, p0.ty) && p1.z === 2.5, 'în scenă: ' + JSON.stringify([p0, p1]));
      await pg.mouse.move(r.x + 100, bara, { steps: 8 });          // în afara scenei, pe bara cu butoane
      const p2 = await poz(); assert.ok(p2.z === 2.5 && p2.ty < p1.ty, 'în afara scenei imaginea trebuie să urmeze în sus: ' + JSON.stringify([p1, p2]));
      await pg.mouse.move(r.x + 150, r.y + 20, { steps: 8 });       // înapoi în scenă, alt punct
      await pg.mouse.up(); await pg.waitForTimeout(100);
      const p3 = await poz();
      assert.ok(aprox(p3.tx - p0.tx, 150) && aprox(p3.ty - p0.ty, 20) && p3.z === 2.5 && p3.idx === 0, 'la final imaginea e deplasată exact cât mouse-ul, fără reset: ' + JSON.stringify([p0, p3]));
      assert.ok((await stare(pg)).deschis, 'vizualizatorul a rămas deschis');
      await c.close();
    });
    t(nume + ' · tabletă (768 px, atingere): săgețile se văd și o atingere pe › / ‹ schimbă imaginea; glisarea merge', async () => {
      const c = await S.context(DATA, { tema, ecran: { viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: true } }), pg = await S.deschide(c, '/proprietate.html?id=pp_1');
      await pg.click('#pvGal .big'); await pg.waitForTimeout(300); egal(await stare(pg), 0);
      assert.ok(await pg.isVisible('.imlb-next'), 'săgețile trebuie să se vadă pe tabletă');
      await atinge(c, pg, '.imlb-next'); egal(await stare(pg), 1);
      await atinge(c, pg, '.imlb-prev'); egal(await stare(pg), 0);
      await glisare(c, pg, 600, 150); egal(await stare(pg), 1);
      await c.close();
    });
    t(nume + ' · telefon (390 px): fără săgeți; glisare spre stânga → următoarea, spre dreapta → anterioara; o glisare scurtă nu schimbă', async () => {
      const c = await S.context(DATA, { tema, ecran: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } }), pg = await S.deschide(c, '/proprietate.html?id=pp_1');
      await pg.click('#pvGal .big'); await pg.waitForTimeout(300); egal(await stare(pg), 0);
      assert.ok(!(await pg.isVisible('.imlb-next')), 'pe telefon săgețile sunt ascunse (se glisează)');
      await glisare(c, pg, 330, 60); egal(await stare(pg), 1);
      await glisare(c, pg, 330, 60); egal(await stare(pg), 2);
      await glisare(c, pg, 60, 330); egal(await stare(pg), 1);
      await glisare(c, pg, 200, 175); egal(await stare(pg), 1);
      await c.close();
    });
  }
  t('nicio eroare JavaScript', async () => { assert.deepStrictEqual(S.erori, []); });
  await ruleaza(tests, S.inchide);
})();
