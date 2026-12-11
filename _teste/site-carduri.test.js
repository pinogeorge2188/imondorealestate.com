'use strict';
/* UN SINGUR CARD DE PROPRIETATE (refăcut 11.12.2026): IMONDO_card.html din assets/i18n.js, același pe prima pagină,
   vânzări, zonă și „similare”. Compară structura, textele și coperta AFIȘATĂ (culoarea reală de pe ecran). */
const assert = require('assert'), fs = require('fs'), path = require('path'), { porneste, ruleaza, pozaVizibila, SITE } = require('./_comun');
const P = (id, o) => Object.assign({ id, status: 'Activ', tip_tranzactie: 'Vânzare', tipologie: 'Apartament', zona: 'Floreasca', pret: 300000, camere: 1, bai: 1, suprafata: 52, etaj: '2',
  poze: ['https://img.test/p11.png', 'https://img.test/p3.jpg'], poze_schite: ['https://img.test/p11.png'] }, o);
const DATA = { proprietari: { o1: { agent_uid: '', proprietati: [P('pp_1', { prima_pagina: true, prima_pagina_ordine: 1 }), P('pp_2', { tip_tranzactie: 'Închiriere', pret: 1500, camere: 3 })] } } };

(async () => {
  const S = await porneste(), tests = [], t = (n, f) => tests.push({ n, f });
  const schelet = (pg, sel) => pg.$eval(sel + ' a.pcard[href*="pp_1"]', a => {
    a.scrollIntoView({ block: 'center', behavior: 'instant' });
    const s = e => e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).filter(c => c !== 'pfav').join('.') : '') + '(' + [...e.children].filter(c => !c.classList.contains('pfav')).map(s).join(',') + ')';
    const r = a.querySelector('.pi').getBoundingClientRect();
    return { s: s(a), txt: a.querySelector('.pbody').innerText.replace(/\s+/g, ' ').trim(), tag: a.querySelector('.ptag').innerText.trim(), x: r.left + r.width / 2, y: r.top + r.height * 0.6 }; });
  t('același card (structură, preț, titlu, zonă, specificații, etichetă) pe prima pagină, vânzări, zonă și „similare”; pe ecran, coperta e fotografia, nu schița', async () => {
    const c = await S.context(DATA), r = {};
    for (const [u, sel] of [['/index.html', '#pgrid'], ['/vanzari.html', '#listGrid'], ['/zone/floreasca.html', '#zoneGrid'], ['/proprietate.html?id=pp_2', '#pdSimilar']]) {
      const pg = await S.deschide(c, u); const x = await schelet(pg, sel); await pg.waitForTimeout(200);
      x.coperta = await pozaVizibila(pg, x.x, x.y, [3, 11]); delete x.x; delete x.y; r[u] = x; await pg.close();
    }
    const v = Object.values(r); v.forEach((x, i) => assert.deepStrictEqual(x, v[0], Object.keys(r)[i] + ' diferă: ' + JSON.stringify(r, null, 1)));
    assert.ok(/1 cameră/.test(v[0].txt) && v[0].tag.toUpperCase() === 'DE VÂNZARE' && v[0].coperta === 3, JSON.stringify(v[0]));
    await c.close();
  });
  t('codul cardului există într-un singur loc (assets/i18n.js); paginile doar îl cheamă', async () => {
    ['index.html', 'proprietate.html', 'assets/listings.js', 'assets/zone-props.js'].forEach(f => { const s = fs.readFileSync(path.join(SITE, f), 'utf8');
      assert.ok(/IMONDO_card\.html\(|C\(\)\.html\(/.test(s), f + ' nu folosește IMONDO_card.html'); assert.ok(!/class="pbody"|class=\\"pbody/.test(s), f + ' are încă HTML de card propriu'); });
  });
  t('nicio eroare JavaScript', async () => { assert.deepStrictEqual(S.erori, []); });
  await ruleaza(tests, S.inchide);
})();
