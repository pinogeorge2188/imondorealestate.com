'use strict';
/* SECURITATE HTML (17.12.2026). Un cont de agent din CRM scrie în câmpurile libere ale proprietății / proiectului
   ghilimele, <script> și un link javascript:. Pe paginile publice nimic din ce a scris nu are voie să ruleze
   și niciun href / src nu are voie să înceapă cu altceva decât https: (sau linkurile noastre interne).
   Paginile: vânzări (filtre: zonă, facilități), proiecte + proiect (card, specificații, facilități, broșură, tur virtual),
   fișa client și fișa de colaborare (galerie, comision), prima pagină (secțiunea „Vândute”).
   Pică pe codul din 16.12.2026. Rulează:  node _teste/site-securitate.test.js */
const assert = require('assert'), fs = require('fs'), path = require('path'), { porneste, ruleaza, SITE } = require('./_comun');

// iese din atribut cu ", deschide <img onerror> și <script>; fiecare încercare care rulează incrementează window.__PWN
const X = '"><img src=x onerror="window.__PWN=(window.__PWN||0)+1"><script>window.__PWN=(window.__PWN||0)+1</script>\'><svg onload="window.__PWN=1">';
const JS = 'javascript:window.__PWN=1//';
const POZA = 'https://img.test/p1.jpg';

const PROP = (id, extra) => Object.assign({ id, status: 'activ', tip_tranzactie: 'Vânzare', tipologie: 'Apartament', denumire: 'Ap ' + X, zona: 'Floreasca ' + X,
  camere: 3, pret: 250000, facilitati: ['Lift ' + X], descriere: X, poze: [POZA, JS, 'x" onerror="window.__PWN=1', 'data:text/html,<script>window.__PWN=1</script>'],
  comision_cumparator: X, etaj: X }, extra || {});
const DATA = {
  proprietari: {
    o1: { agent_uid: '', agent_nume: 'Agent ' + X, proprietati: [PROP('pp_1'), PROP('pp_v', { status: 'vândut', data_inchidere: '2026-11-01' })] }
  },
  proiecte: {
    a: { status: 'Activ', slug: 'obor', nume_ansamblu: 'Obor ' + X, zona: 'Obor ' + X, dezvoltator: X, stadiu: X, descriere_scurta: X,
      tipuri_apartamente: X, suprafete: X, termen_finalizare: X, facilitati: ['Piscină ' + X], poze: [POZA, JS],
      brosura_pdf: JS, tur_virtual: 'JaVaScRiPt:window.__PWN=1' },
    b: { status: 'Activ', slug: 'bun', nume_ansamblu: 'Bun', zona: 'Pipera', poze: [POZA], brosura_pdf: 'https://img.test/brosura.pdf', tur_virtual: 'https://img.test/tur' }
  }
};

(async () => {
  const S = await porneste(), tests = [], t = (n, f) => tests.push({ n, f });

  // ce a reușit să ruleze + elementele periculoase rămase în DOM
  const verifica = async (pg, unde) => {
    await pg.waitForTimeout(400);
    const r = await pg.evaluate(() => {
      const sus = [...document.querySelectorAll('*')];
      return {
        pwn: window.__PWN || 0,
        handlere: sus.filter(el => [...el.attributes].some(a => /^on/i.test(a.name) && /__PWN/.test(a.value))).map(el => el.outerHTML.slice(0, 120)),
        linkuri: sus.filter(el => el.hasAttribute('href') || el.hasAttribute('src')).map(el => el.getAttribute('href') || el.getAttribute('src')).filter(u => /^\s*(javascript|data|vbscript):/i.test(u)),
        scripturi: [...document.scripts].filter(s => s.type !== 'application/ld+json' && /__PWN/.test(s.textContent)).length
      };
    });
    assert.deepStrictEqual(r, { pwn: 0, handlere: [], linkuri: [], scripturi: 0 }, unde + ': ' + JSON.stringify(r));
  };

  t('vânzări: zona și facilitățile cu " și <script> apar ca text în filtre și în carduri, nimic nu rulează', async () => {
    const c = await S.context(DATA), pg = await S.deschide(c, '/vanzari.html');
    await verifica(pg, 'vanzari');
    const z = await pg.$$eval('.lf-check input[data-f="zone"]', a => a.map(i => i.value));
    assert.ok(z.some(v => v === 'Floreasca ' + '"><img src=x onerror="window.__PWN=(window.__PWN||0)+1"><script>window.__PWN=(window.__PWN||0)+1</script>\'><svg onload="window.__PWN=1">'), 'valoarea zonei trebuie păstrată exact (ca text): ' + JSON.stringify(z));
    // bifarea filtrului cu zona „ciudată” încă filtrează corect
    await pg.click('.lf-check input[data-f="zone"]'); await pg.waitForTimeout(200);
    assert.strictEqual(await pg.$$eval('#listGrid .pcard, #listGrid a[href*="proprietate.html"]', a => a.length > 0), true);
    await verifica(pg, 'vanzari după filtru');
    await c.close();
  });
  t('vânzări: parametrii din adresă (supraf_min, buget …) cu " nu ies din atributul value', async () => {
    const c = await S.context(DATA), pg = await S.deschide(c, '/vanzari.html?supraf_min=' + encodeURIComponent('1"><img src=x onerror="window.__PWN=1">') + '&buget=' + encodeURIComponent('"autofocus onfocus="window.__PWN=1'));
    await verifica(pg, 'vanzari URL');
    assert.strictEqual(await pg.$eval('input[data-f="supraf_min"]', i => i.value), '1"><img src=x onerror="window.__PWN=1">');
    await c.close();
  });
  t('proiecte: cardul (nume, zonă, dezvoltator, stadiu, descriere, poză javascript:) nu rulează nimic', async () => {
    const c = await S.context(DATA), pg = await S.deschide(c, '/proiecte.html');
    await verifica(pg, 'proiecte');
    assert.ok((await pg.innerText('#projGrid')).indexOf('<script>') >= 0, 'textul apare ca text');
    await c.close();
  });
  t('proiect: specificații / facilități escapate; broșura javascript: și turul JaVaScRiPt: NU apar ca linkuri', async () => {
    const c = await S.context(DATA), pg = await S.deschide(c, '/proiect.html?slug=obor');
    await verifica(pg, 'proiect');
    const res = await pg.$$eval('#pjRes a', a => a.map(x => x.getAttribute('href')));
    assert.deepStrictEqual(res, [], JSON.stringify(res));
    await c.close();
  });
  t('proiect: broșura și turul https: rămân linkuri', async () => {
    const c = await S.context(DATA), pg = await S.deschide(c, '/proiect.html?slug=bun');
    assert.deepStrictEqual(await pg.$$eval('#pjRes a', a => a.map(x => x.getAttribute('href'))), ['https://img.test/brosura.pdf', 'https://img.test/tur']);
    await c.close();
  });
  for (const pag of ['fisa-client', 'fisa-colaborare']) {
    t(pag + ': galeria nu pune javascript: / data: / " în src; comisionul, descrierea și caracteristicile nu rulează nimic', async () => {
      const c = await S.context(DATA), pg = await S.deschide(c, '/' + pag + '.html?id=pp_1');
      await verifica(pg, pag);
      const srcs = await pg.$$eval('#fGallery img', a => a.map(i => i.getAttribute('src')));
      assert.ok(srcs.length > 0 && srcs.every(s => s === POZA), JSON.stringify(srcs));
      await c.close();
    });
  }
  t('prima pagină: secțiunea „Vândute” escapează numele și zona', async () => {
    const c = await S.context(DATA), pg = await S.deschide(c, '/index.html');
    await pg.waitForTimeout(600);
    assert.ok(await pg.$$eval('#soldGrid .sold-card', a => a.length) >= 1, 'secțiunea „Vândute” nu s-a afișat');
    assert.ok((await pg.innerText('#soldGrid')).indexOf('<script>') >= 0, 'numele apare ca text');
    await verifica(pg, 'index');
    await c.close();
  });
  t('o singură funcție de escapare: assets/siguranta.js; nicio altă definiție în assets/ sau în pagini; încărcată înaintea i18n.js / fise.js', async () => {
    const fisiere = fs.readdirSync(path.join(SITE, 'assets')).filter(f => f.endsWith('.js')).map(f => 'assets/' + f)
      .concat(fs.readdirSync(SITE).filter(f => f.endsWith('.html'))).concat(fs.readdirSync(path.join(SITE, 'zone')).map(f => 'zone/' + f));
    const def = fisiere.filter(f => f !== 'assets/siguranta.js' && /replace\(\/<\/g\s*,\s*['"]&lt;/.test(fs.readFileSync(path.join(SITE, f), 'utf8')));
    assert.deepStrictEqual(def, [], 'alte funcții de escapare: ' + def.join(', '));
    for (const f of fisiere.filter(f => f.endsWith('.html'))) {
      const s = fs.readFileSync(path.join(SITE, f), 'utf8'), i = s.search(/assets\/siguranta\.js/), j = s.search(/assets\/(i18n|fise|listings|projects|galerie)\.js"/);
      if (j >= 0) assert.ok(i >= 0 && i < j, f + ': siguranta.js lipsește sau e după scripturile care o folosesc');
    }
  });

  await ruleaza(tests, S.inchide);
})();
