'use strict';
/* Rulează toate testele site-ului, pe rând:  node _teste/toate.js   (ies cu cod 1 dacă pică vreunul) */
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const fis = fs.readdirSync(__dirname).filter(f => /^site-.*\.test\.js$/.test(f)).sort();
const pica = [];
for (const f of fis) {
  const r = spawnSync(process.execPath, [path.join(__dirname, f)], { encoding: 'utf8', cwd: path.join(__dirname, '..') });
  const rez = ((r.stdout || '').match(/\d+ trecute, \d+ eșuate/) || ['(fără rezultat)'])[0];
  // ⚠ = trece, dar are ceva de văzut (ex. lipsuri în așteptarea avizului juridic, NEVERIFICAT fără internet): se afișează mereu
  const atentie = (r.stdout || '').split('\n').reduce((a, l, i, L) => { if (/^\s*⚠/.test(l)) { a.push(l); for (let j = i + 1; j < L.length && /^\s{6}·/.test(L[j]); j++) a.push(L[j]); } return a; }, []);
  console.log((r.status === 0 ? '✓ ' : '✗ ') + f.padEnd(36) + rez + (atentie.length ? '   ⚠' : ''));
  if (atentie.length) console.log(atentie.join('\n'));
  // la eșec: tot ce nu e ✓ — titlul eșecului și detaliile (inclusiv diferența + / -)
  if (r.status !== 0) { pica.push(f); process.stdout.write((r.stdout || '').split('\n').filter(l => l.trim() && !/^\s*✓/.test(l) && !atentie.includes(l)).join('\n') + '\n' + (r.stderr || '').slice(0, 800)); }
}
console.log(pica.length ? '\nAU PICAT: ' + pica.join(', ') : '\nToate trec (' + fis.length + ' fișiere).');
process.exit(pica.length ? 1 : 0);
