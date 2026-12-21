'use strict';
/* TRANZACȚII ÎNCHEIATE (16.12.2026): Vândut / Închiriat pe site, ca dovadă de activitate.
   - vânzări / închirieri: rezultatele și filtrele DOAR cu cele active; sub ele „Vândute recent” / „Închiriate recent”
     (ultimele 24 de luni după data_inchidere, fără cele ascunse, fără cele fără dată), cu eticheta în locul prețului;
   - prima pagină: „Tranzacții recente” (vândute + închiriate), carduri cu link la pagină;
   - pagina proprietății închise: descriere, TOATE fotografiile, caracteristici; fără preț, calculator, finanțare, vizionare;
     „Cauți ceva similar?”; JSON-LD SoldOut fără preț; fără noindex; fără limită de timp;
   - „Nu afișa public după închidere” → ca Retras: nici în secțiuni, nici pagină. */
const assert = require('assert'), { porneste, ruleaza } = require('./_comun');

const zi = luni => { const d = new Date(); d.setMonth(d.getMonth() - luni); return d.toISOString().slice(0, 10); };
const POZE = ['https://img.test/p1.jpg', 'https://img.test/p2.jpg', 'https://img.test/p3.jpg', 'https://img.test/p4.jpg'];
const P = (id, o) => Object.assign({ id, status: 'Activ', tip_tranzactie: 'Vânzare', tipologie: 'Apartament', zona: 'Floreasca', pret: 300000, camere: 3, bai: 2,
  suprafata: 92, etaj: '4', an_constructie: 2015, descriere: 'Descriere ' + id + '. ' + 'Apartament luminos, finisaje premium. '.repeat(4), poze: POZE.slice(0, 2), denumire: 'Titlu ' + id }, o);
const PROPS = [
  P('pp_act'),
  P('pp_ainch', { tip_tranzactie: 'Închiriere', pret: 1800 }),
  P('pp_v1', { status: 'Vândut', pret: 987654, data_inchidere: zi(1), poze: POZE }),                  // recentă
  P('pp_v0', { status: 'Vândut', pret: 111111, data_inchidere: zi(3) }),                              // recentă, mai veche
  P('pp_vasc', { status: 'Vândut', pret: 222222, data_inchidere: zi(1), ascuns_dupa_inchidere: true }), // ascunsă
  P('pp_vvechi', { status: 'Vândut', pret: 333333, data_inchidere: zi(30) }),                         // peste 24 de luni
  P('pp_vfara', { status: 'Vândut', pret: 444444 }),                                                 // fără dată
  P('pp_i1', { status: 'Închiriat', tip_tranzactie: 'Închiriere', pret: 2500, data_inchidere: zi(2) }),
  P('pp_retras', { status: 'Retras', pret: 555555 })
];
const DATA = { proprietari: { o1: { agent_uid: '', proprietati: PROPS } },
  site_cache: { index: { credit: { ircc: 5.5, marja: 2.5, avans: 15, perioada: 30, valabil_la: '2026-12-01' } } } };
const ids = (pg, sel) => pg.$$eval(sel + ' a[href*="proprietate.html?id="]', a => a.map(x => new URL(x.href).searchParams.get('id')));

(async () => {
  const S = await porneste(), tests = [], t = (n, f) => tests.push({ n, f });
  let c;
  t('vânzări: rezultatele DOAR active; „Vândute recent” sub ele: recente, neascunse, cu dată, cele noi primele; eticheta, niciun preț', async () => {
    c = await S.context(DATA);
    const pg = await S.deschide(c, '/vanzari.html');
    assert.deepStrictEqual(await ids(pg, '#listGrid'), ['pp_act']);
    assert.ok(await pg.isVisible('#listInchise'), 'secțiunea „Vândute recent” nu apare');
    assert.deepStrictEqual(await ids(pg, '#listInchiseGrid'), ['pp_v1', 'pp_v0']);
    const txt = await pg.innerText('#listInchise');
    assert.ok(/Vândute recent/.test(txt) && /VÂNDUT/i.test(await pg.innerText('#listInchiseGrid .pprice')), txt);
    assert.ok(!/987|111\.111/.test(txt), 'prețul unei proprietăți vândute apare: ' + txt);
    // titlul de secțiune e după rezultate, în pagină
    const ord = await pg.evaluate(() => document.getElementById('listGrid').compareDocumentPosition(document.getElementById('listInchise')) & Node.DOCUMENT_POSITION_FOLLOWING);
    assert.ok(ord, 'secțiunea nu e sub rezultate');
    // un filtru care nu prinde nimic: rezultatele se golesc, secțiunea închise rămâne neatinsă
    await pg.click('.lp-type[data-tip="Teren"]'); await pg.waitForTimeout(200);
    assert.deepStrictEqual(await ids(pg, '#listGrid'), []);
    assert.deepStrictEqual(await ids(pg, '#listInchiseGrid'), ['pp_v1', 'pp_v0'], 'filtrele au atins secțiunea închise');
    await pg.close();
  });
  t('închirieri: doar „Închiriat” în „Închiriate recent”, nimic vândut', async () => {
    const pg = await S.deschide(c, '/inchirieri.html');
    assert.deepStrictEqual(await ids(pg, '#listGrid'), ['pp_ainch']);
    assert.deepStrictEqual(await ids(pg, '#listInchiseGrid'), ['pp_i1']);
    assert.ok(/Închiriate recent/.test(await pg.innerText('#listInchise')) && /ÎNCHIRIAT/i.test(await pg.innerText('#listInchiseGrid .pprice')));
    assert.ok(!/2\.500/.test(await pg.innerText('#listInchise')));
    await pg.close();
  });
  t('prima pagină: „Tranzacții recente” — vândute + închiriate recente, cele noi primele, link la pagină, eticheta pe fiecare; fără ascunse / vechi / fără dată', async () => {
    const pg = await S.deschide(c, '/index.html');
    assert.ok(await pg.isVisible('#sold'));
    assert.ok(/Tranzacții\s+recente/i.test(await pg.innerText('#sold h2')), await pg.innerText('#sold h2'));
    assert.deepStrictEqual(await ids(pg, '#soldGrid'), ['pp_v1', 'pp_i1', 'pp_v0']);
    assert.deepStrictEqual(await pg.$$eval('#soldGrid .sold-stamp', s => s.map(x => x.textContent.trim())), ['Vândut', 'Închiriat', 'Vândut']);
    assert.ok(!/987|2\.500|111\.111/.test(await pg.innerText('#sold')));
    await pg.close();
  });
  t('pagina închisă: descriere, toate fotografiile, caracteristici; fără preț, calculator, finanțare, vizionare; „Cauți ceva similar?” → vânzări', async () => {
    const pg = await S.deschide(c, '/proprietate.html?id=pp_v1');
    assert.ok(await pg.isVisible('#propContent'), 'pagina proprietății vândute nu se deschide');
    assert.strictEqual((await pg.innerText('#pvPrice')).trim().toUpperCase(), 'VÂNDUT');
    const corp = await pg.innerText('body');
    assert.ok(!/987|€\/mp/.test(corp), 'apare prețul: ' + corp.match(/.{0,30}(987|€\/mp).{0,30}/));
    assert.ok(/Descriere pp_v1/.test(await pg.innerText('#pvDesc')));
    assert.ok(await pg.isVisible('#pvCarSec'), 'caracteristicile lipsesc');
    await pg.evaluate(() => window.pdFull(0)); await pg.waitForTimeout(300);   // ecranul complet: contorul arată câte fotografii are galeria
    assert.strictEqual((await pg.innerText('.imlb-cnt')).replace(/\s/g, ''), '1/4', 'nu sunt toate fotografiile');
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(150);
    assert.ok(!(await pg.isVisible('#pvCalcSec')) && !(await pg.isVisible('#pvFinSec2')), 'calculatorul / finanțarea apar');
    assert.ok(!(await pg.isVisible('.pv-btns [data-cerere="vizionare"]')), '„Programează o vizionare” apare');
    assert.ok(await pg.isVisible('#pvSim') && /Cauți ceva similar/.test(await pg.innerText('#pvSim')));
    assert.strictEqual(await pg.getAttribute('#pvSimLink', 'href'), 'vanzari.html');
    const ld = await pg.$$eval('script[type="application/ld+json"]', s => s.map(x => JSON.parse(x.textContent)).find(x => x.offers));
    assert.ok(ld && ld.offers.availability === 'https://schema.org/SoldOut' && ld.offers.price === undefined, JSON.stringify(ld && ld.offers));
    assert.strictEqual(await pg.$('meta[name="robots"][content*="noindex"]'), null, 'pagina are noindex');
    await pg.close();
  });
  t('pagina închiriată → „Închiriat” și link spre închirieri; fără limită de timp: vândută acum 30 de luni și vândută fără dată se deschid', async () => {
    let pg = await S.deschide(c, '/proprietate.html?id=pp_i1');
    assert.strictEqual((await pg.innerText('#pvPrice')).trim().toUpperCase(), 'ÎNCHIRIAT');
    assert.strictEqual(await pg.getAttribute('#pvSimLink', 'href'), 'inchirieri.html'); await pg.close();
    for (const id of ['pp_vvechi', 'pp_vfara']) { pg = await S.deschide(c, '/proprietate.html?id=' + id); assert.ok(await pg.isVisible('#propContent'), id); await pg.close(); }
  });
  t('„Nu afișa public după închidere” și Retras: pagina se comportă ca retrasă; activa rămâne cu preț, calculator și vizionare', async () => {
    for (const id of ['pp_vasc', 'pp_retras']) {
      const pg = await S.deschide(c, '/proprietate.html?id=' + id);
      assert.ok(await pg.isVisible('#propError') && !(await pg.isVisible('#propContent')), id + ' se deschide');
      assert.ok(/retras/.test(await pg.innerText('#propError'))); await pg.close();
    }
    const pg = await S.deschide(c, '/proprietate.html?id=pp_act');
    assert.ok(/300\.000/.test(await pg.innerText('#pvPrice')) && await pg.isVisible('#pvCalcSec') && await pg.isVisible('.pv-btns [data-cerere="vizionare"]') && !(await pg.isVisible('#pvSim')));
    await pg.close();
  });
  t('engleză: „Sold” / „Rented”, „Recent transactions”', async () => {
    const ce = await S.context(DATA, { limba: 'en' });
    let pg = await S.deschide(ce, '/index.html');
    assert.deepStrictEqual(await pg.$$eval('#soldGrid .sold-stamp', s => s.map(x => x.textContent.trim())), ['Sold', 'Rented', 'Sold']);
    assert.ok(/Recent\s+transactions/i.test(await pg.innerText('#sold h2'))); await pg.close();
    pg = await S.deschide(ce, '/proprietate.html?id=pp_v1');
    assert.strictEqual((await pg.innerText('#pvPrice')).trim().toUpperCase(), 'SOLD');
    assert.ok(/Looking for something similar/.test(await pg.innerText('#pvSim'))); await pg.close(); await ce.close();
  });
  t('fișa de colaborare a unei proprietăți vândute: „Vândut” în locul prețului', async () => {
    const pg = await S.deschide(c, '/fisa-colaborare.html?id=pp_v1');
    assert.strictEqual((await pg.innerText('#fPrice')).trim(), 'Vândut');
    assert.ok(!/987/.test(await pg.innerText('body'))); await pg.close();
  });
  t('nicio eroare JavaScript', async () => { await c.close(); assert.deepStrictEqual(S.erori, []); });
  await ruleaza(tests, S.inchide);
})();
