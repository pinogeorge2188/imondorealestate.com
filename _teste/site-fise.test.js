'use strict';
/* FIȘE DIN COLECȚIA `fise` (pasul A, 17.12.2026): fișa client și fișa de colaborare citesc ÎNTÂI fise/{id} — un singur
   document — și abia dacă lipsește folosesc rezerva de până acum (lista publică). Rezerva rămâne până la confirmarea din CRM. */
const assert = require('assert'), { porneste, ruleaza } = require('./_comun');

const P = (o) => Object.assign({ id: 'pp_1', status: 'Activ', tip_tranzactie: 'Vânzare', tipologie: 'Apartament', zona: 'Floreasca', camere: 3, suprafata_utila: 95,
  descriere: 'Descriere din fișă.', poze: ['https://img.test/p1.jpg', 'https://img.test/p2.jpg'] }, o);
const LISTA = { proprietari: { o1: { agent_uid: 'ag1', agent_nume: 'Agent Lista', proprietati: [P({ pret: 111111, descriere: 'Descriere din LISTA.' }), P({ id: 'pp_2', pret: 222222 })] } } };
const FISE = { fise: { pp_1: { owner_id: 'o1', agent_uid: 'ag1', agent_nume: 'Agent Fisa', status: 'Activ', p: P({ pret: 333333 }) } } };
const citiri = pg => pg.evaluate(() => window.__reads || []);

(async () => {
  const S = await porneste(), tests = [], t = (n, f) => tests.push({ n, f });
  t('fișa există → pagina vine DIN fise/{id}: o singură citire de document, nicio citire a listei publice', async () => {
    const c = await S.context(Object.assign({}, LISTA, FISE));
    for (const u of ['/fisa-colaborare.html?id=pp_1', '/fisa-client.html?id=pp_1']) {
      const pg = await S.deschide(c, u);
      assert.ok(/333\.333/.test(await pg.innerText('#fPrice')), u + ': prețul nu e cel din fișă: ' + await pg.innerText('#fPrice'));
      assert.ok(/Descriere din fișă/.test(await pg.innerText('body')));
      assert.strictEqual(await pg.evaluate(() => window.__fisaSursa), 'fise');
      assert.deepStrictEqual(await citiri(pg), ['doc:fise/pp_1'], u + ': citiri în plus');
      await pg.close();
    }
    await c.close();
  });
  t('fișa NU există încă → rezerva de până acum (lista publică), pagina se deschide normal', async () => {
    const c = await S.context(Object.assign({}, LISTA, FISE));
    const pg = await S.deschide(c, '/fisa-colaborare.html?id=pp_2');
    assert.ok(/222\.222/.test(await pg.innerText('#fPrice')), await pg.innerText('#fPrice'));
    assert.strictEqual(await pg.evaluate(() => window.__fisaSursa), 'rezerva');
    const r = await citiri(pg);
    assert.strictEqual(r[0], 'doc:fise/pp_2', 'nu a încercat întâi fișa: ' + r);
    assert.ok(r.length > 1, 'nu a folosit rezerva: ' + r);
    await pg.close(); await c.close();
  });
  t('fișă cu alt id înăuntru (date greșite) → ignorată, rezerva', async () => {
    const c = await S.context(Object.assign({}, LISTA, { fise: { pp_1: Object.assign({}, FISE.fise.pp_1, { p: P({ id: 'pp_alta', pret: 999999 }) }) } }));
    const pg = await S.deschide(c, '/fisa-colaborare.html?id=pp_1');
    assert.ok(/111\.111/.test(await pg.innerText('#fPrice')) && await pg.evaluate(() => window.__fisaSursa) === 'rezerva');
    await pg.close(); await c.close();
  });
  t('nicio fișă și nici în listă → mesajul „nu este disponibilă”', async () => {
    const c = await S.context(Object.assign({}, LISTA, FISE));
    const pg = await S.deschide(c, '/fisa-colaborare.html?id=pp_nu_exista');
    assert.ok(await pg.isVisible('#fError'));
    await pg.close(); await c.close();
  });
  t('nicio eroare JavaScript', async () => { assert.deepStrictEqual(S.erori, []); });
  await ruleaza(tests, S.inchide);
})();
