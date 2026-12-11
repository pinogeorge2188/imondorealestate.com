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
