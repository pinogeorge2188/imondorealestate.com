'use strict';
/* GALERIA DE PROIECT (refăcut 11.12.2026; originalul din 24.10 s-a pierdut). Aceeași galerie ca la proprietăți (assets/galerie.js).
   Bug-ul din octombrie: pe tema de noapte, caruselul vechi arăta toate pozele suprapuse, iar săgețile nu schimbau ce se vede.
   De aceea testul verifică CE SE VEDE pe ecran (culoarea reală din captură), pe zi și pe noapte. */
const assert = require('assert'), fs = require('fs'), path = require('path'), { porneste, ruleaza, pozaVizibila, SITE } = require('./_comun');
const P = n => 'https://img.test/p' + n + '.jpg', PL = n => 'https://img.test/p' + n + '.png';
const DATA = { proiecte: {
  a: { status: 'Activ', slug: 'obor', nume_ansamblu: 'Obor', zona: 'Obor', stadiu: 'În construcție', poze: [1, 2, 3, 4, 5, 6, 7].map(P) },
  b: { status: 'Activ', slug: 'doua', nume_ansamblu: 'Două', zona: 'Pipera', poze: [1, 2].map(P) },
  c: { status: 'Activ', slug: 'fara', nume_ansamblu: 'Fără poze', zona: 'Pipera', poze: [] },
  d: { status: 'Activ', slug: 'cu-planuri', nume_ansamblu: 'Cu planuri', zona: 'Obor', poze: [PL(11), P(1), PL(12), P(2), PL(13), PL(14)], poze_schite: [11, 12, 13, 14].map(PL) } } };
const NUM = [1, 2, 3, 4, 5, 6, 7, 11, 12, 13, 14];

(async () => {
  const S = await porneste(), tests = [], t = (n, f) => tests.push({ n, f });
  // elementul e adus în ecran înainte de captură (culoarea se citește din ce se vede, nu din pagina întreagă)
  const centru = (pg, sel) => pg.$eval(sel, e => { e.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const vede = async (pg, sel) => { const m = await centru(pg, sel); return pozaVizibila(pg, m.x, m.y, NUM); };
  const peEcran = pg => vede(pg, '.imlb-stage');
  for (const tema of ['light', 'dark']) {
    const nume = tema === 'light' ? 'zi' : 'noapte';
    t(nume + ': 7 fotografii → mozaic (mare + 3 mici); pe ecran se văd pozele 1, 2, 3 în căsuțe; „+3 foto”; insigna stadiului; fără caruselul vechi', async () => {
      const c = await S.context(DATA, { tema }), pg = await S.deschide(c, '/proiect.html?slug=obor');
      assert.strictEqual(await pg.$eval('#pjGallery', e => e.className), 'pv-gal n4');
      const v = []; for (let i = 0; i < 3; i++) v.push(await vede(pg, '#pjGallery button >> nth=' + i));
      assert.deepStrictEqual(v, [1, 2, 3], 'pe ecran, în mozaic');
      assert.strictEqual((await pg.innerText('#pjGallery .more')).trim(), '+3 foto');
      assert.strictEqual((await pg.innerText('#pjGallery .pv-badge')).trim().toUpperCase(), 'ÎN CONSTRUCȚIE');
      assert.strictEqual(await pg.$('.pd-prev, .pd-dots'), null, 'caruselul vechi');
      await c.close();
    });
    t(nume + ': click pe a treia → pe tot ecranul se VEDE poza 3; ›, ‹ și tastele schimbă ce se vede; de la 7, › arată 1; Esc închide', async () => {
      const c = await S.context(DATA, { tema }), pg = await S.deschide(c, '/proiect.html?slug=obor');
      await pg.click('#pjGallery .sm >> nth=1'); await pg.waitForTimeout(300); assert.strictEqual(await peEcran(pg), 3, 'la deschidere');
      await pg.click('.imlb-next'); await pg.waitForTimeout(150); assert.strictEqual(await peEcran(pg), 4, 'după ›');
      await pg.click('.imlb-prev'); await pg.waitForTimeout(150); assert.strictEqual(await peEcran(pg), 3, 'după ‹');
      for (let i = 0; i < 4; i++) await pg.keyboard.press('ArrowRight');
      await pg.waitForTimeout(150); assert.strictEqual(await peEcran(pg), 7, 'după 4 × →');
      await pg.click('.imlb-next'); await pg.waitForTimeout(150); assert.strictEqual(await peEcran(pg), 1, 'de la ultima, › revine la prima');
      await pg.keyboard.press('Escape'); assert.strictEqual(await pg.evaluate(() => IMONDO_lightbox._state().open), false);
      await c.close();
    });
    t(nume + ': 2 fotografii + 4 planuri marcate „Schiță” → mozaicul arată DOAR fotografiile; planurile în „Schițe și planuri”, întregi, pe crem; click → se vede planul, eticheta „Schiță”', async () => {
      const c = await S.context(DATA, { tema }), pg = await S.deschide(c, '/proiect.html?slug=cu-planuri');
      assert.strictEqual(await pg.$$eval('#pjGallery button', b => b.length), 2);
      assert.deepStrictEqual([await vede(pg, '#pjGallery button >> nth=0'), await vede(pg, '#pjGallery button >> nth=1')], [1, 2], 'pe ecran, în mozaic');
      assert.ok(await pg.isVisible('#pjSchiteSec'));
      const v = []; for (let i = 0; i < 4; i++) v.push(await vede(pg, '#pjSchite button >> nth=' + i));
      assert.deepStrictEqual(v, [11, 12, 13, 14], 'pe ecran, în „Schițe și planuri”');
      const st = await pg.$$eval('#pjSchite img', i => i.map(x => getComputedStyle(x).objectFit + '|' + getComputedStyle(x.parentElement).backgroundColor));
      assert.ok(st.every(x => x === 'contain|rgb(249, 245, 238)'), st.join(' '));
      await pg.click('#pjSchite button >> nth=2'); await pg.waitForTimeout(300);
      assert.strictEqual(await peEcran(pg), 13); assert.strictEqual((await pg.innerText('.imlb-lbl')).trim().toUpperCase(), 'SCHIȚĂ');
      await c.close();
    });
  }
  t('lista de proiecte: pe ecran, coperta „Cu planuri” e prima FOTOGRAFIE (1), nu planul (11)', async () => {
    const c = await S.context(DATA), pg = await S.deschide(c, '/proiecte.html');
    const i = await pg.$$eval('.projcard h3', h => h.map(x => x.textContent).indexOf('Cu planuri')); assert.ok(i >= 0);
    assert.strictEqual(await vede(pg, '.projcard-img >> nth=' + i), 1);
    await c.close();
  });
  t('2 fotografii → mozaic n2; fără fotografii → imaginea de rezervă, fără ecran complet la click', async () => {
    const c = await S.context(DATA); let pg = await S.deschide(c, '/proiect.html?slug=doua');
    assert.strictEqual(await pg.$eval('#pjGallery', e => e.className), 'pv-gal n2'); await pg.close();
    pg = await S.deschide(c, '/proiect.html?slug=fara');
    assert.strictEqual(await pg.$eval('#pjGallery', e => e.className), 'pv-gal n1 gol');
    await pg.click('#pjGallery .big'); await pg.waitForTimeout(200);
    assert.ok(!(await pg.evaluate(() => window.IMONDO_lightbox && IMONDO_lightbox._state().open)));
    await c.close();
  });
  t('telefon (390 px): mare sus, trei mici dedesubt, fără derulare laterală; glisarea pe tot ecranul schimbă ce se vede', async () => {
    const c = await S.context(DATA, { ecran: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } }), pg = await S.deschide(c, '/proiect.html?slug=obor');
    const r = await pg.evaluate(() => { const g = document.getElementById('pjGallery'), b = g.querySelector('.big').getBoundingClientRect(), sm = [...g.querySelectorAll('.sm')].map(x => x.getBoundingClientRect());
      return { sub: sm.every(x => x.top >= b.bottom - 1), scroll: document.documentElement.scrollWidth <= innerWidth }; });
    assert.ok(r.sub && r.scroll, JSON.stringify(r));
    await pg.tap('#pjGallery .big'); await pg.waitForTimeout(300); assert.strictEqual(await peEcran(pg), 1);
    const cdp = await c.newCDPSession(pg), y = 420;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 330, y }] });
    for (let k = 1; k <= 6; k++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 330 - 45 * k, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await pg.waitForTimeout(300);
    assert.strictEqual(await peEcran(pg), 2, 'după glisare spre stânga');
    await c.close();
  });
  t('același cod: proprietate.html și proiect.html încarcă assets/galerie.js; caruselul vechi nu mai există în projects.js', async () => {
    ['proprietate.html', 'proiect.html'].forEach(f => assert.ok(/assets\/galerie\.js/.test(fs.readFileSync(path.join(SITE, f), 'utf8')), f));
    assert.ok(!/pjNav|pdImgs|pd-dots/.test(fs.readFileSync(path.join(SITE, 'assets/projects.js'), 'utf8')));
  });
  t('nicio eroare JavaScript', async () => { assert.deepStrictEqual(S.erori, []); });
  await ruleaza(tests, S.inchide);
})();
