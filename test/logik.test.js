// Start: node --test
const { test } = require('node:test');
const a = require('node:assert/strict');
require('../js/ferien.js'); require('../js/logik.js');
const L = globalThis.Logik;
const DI = '2027-01-12';
function stand() {
  const s = L.neuerStand('2027-01-11');
  s.faecher = [['ma', 'Mathe', 'Ma', 'LK'], ['en', 'Englisch', 'En', 'GK'], ['ku', 'Kunst', 'Ku', 'AB']].map(([id, name, kurz, art]) => ({ id, name, kurz, art, raum: '1', farbe: '#9bd7ff', gewicht: 50 }));
  for (const w of ['A', 'B']) { s.plan[w][0][0] = s.plan[w][0][1] = 'ma'; s.plan[w][2][0] = 'en'; s.plan[w][3][2] = 'ma'; }
  s.plan.A[1][4] = 'ku';
  return s;
}
const aufgabe = (fach, seit, mehr) => ({ id: 'x', fach, text: 't', seit, bis: null, erledigt: false, ...mehr });

test('A und B wechseln jede Kalenderwoche, auch über Jahreswechsel und Zeitumstellung', () => {
  const s = stand();
  a.equal(L.woche(s, '2027-01-17'), 'A'); a.equal(L.woche(s, '2027-01-18'), 'B'); a.equal(L.woche(s, '2026-12-28'), 'A');
  a.equal(L.woche(s, '2027-03-29'), 'B'); a.equal(L.woche(s, '2027-04-05'), 'A');
});
test('Kunst nur in Woche A: nächste Stunde ist zwei Wochen später', () => a.equal(L.naechste(stand(), 'ku', DI), '2027-01-26'));
test('Rot erst genau einen Kalendertag vorher', () => {
  const s = stand(), h = aufgabe('ma', '2027-01-14'); // Do eingetragen, fällig Mo 18.
  a.equal(L.lage(s, h, '2027-01-15').dringend, false); a.equal(L.lage(s, h, '2027-01-16').dringend, false);
  a.equal(L.lage(s, h, '2027-01-17').dringend, true);
  a.equal(L.lage(s, { ...h, erledigt: true }, '2027-01-17').dringend, false);
});
test('Vergessenes bleibt stehen und bleibt rot', () => {
  const l = L.lage(stand(), aufgabe('en', DI), '2027-01-15');
  a.deepEqual(l, { tag: '2027-01-13', tage: -2, dringend: true });
});
test('Entfall verschiebt den Termin', () => {
  const s = stand(); s.ausfall['2027-01-13|en'] = { art: 'aus' };
  a.equal(L.faellig(s, aufgabe('en', DI)), '2027-01-20');
  s.ausfall['2027-01-13|en'] = { art: 'ver' }; a.equal(L.faellig(s, aufgabe('en', DI)), '2027-01-13');
});
test('Ferien und eigene freie Tage werden übersprungen', () => {
  const s = stand(); s.land = 'NW'; s.frei = [{ id: 'f', von: '2027-01-07', bis: '2027-01-08', name: 'Brückentag' }];
  a.equal(L.naechste(s, 'ma', '2026-12-22'), '2027-01-11'); a.equal(L.frei(s, '2026-12-25') !== null, true); a.equal(L.frei(s, '2027-01-07'), 'Brückentag');
});
test('Alle 16 Länder haben Sommerferien für 2027 bis 2029', () => {
  a.equal(Object.keys(FERIEN).length, 16);
  for (const [l, f] of Object.entries(FERIEN)) for (const j of ['2027', '2028', '2029']) a.ok(f.some(([v, b, n]) => v.startsWith(j) && n === 'Sommerferien' && L.abstand(v, b) > 35), l + j);
  for (const f of Object.values(FERIEN)) for (const [v, b] of f) a.ok(L.gueltig(v) && L.gueltig(b) && v <= b);
});
test('Noten: Gewichtung, nur eine Art, keine Note', () => {
  const s = stand(), n = (art, wert) => s.noten.push({ id: String(s.noten.length), fach: 'ma', art, wert }), f = s.faecher[0];
  a.equal(L.fachnote(s, f), null); n('m', 12); a.equal(L.fachnote(s, f), 12); n('s', 7); n('s', 9);
  a.equal(L.fachnote(s, f), 10); f.gewicht = 75; a.equal(L.fachnote(s, f), 9); a.equal(L.wort(s, 9), 'befriedigend'); a.equal(L.wort(s, 0), 'ungenügend');
});
test('Jetzt-Anzeige: Doppelstunde, Pause, Schluss', () => {
  const s = stand(), um = (h, m, d = 11) => L.jetzt(s, new Date(2027, 0, d, h, m));
  a.deepEqual([um(8, 10).art, um(8, 10).rest], ['laeuft', 85]); a.equal(um(7, 0).art, 'vorher');
  const f = um(15, 0); a.deepEqual([f.art, f.tag], ['frei', DI]); a.equal(L.jetzt(L.neuerStand(DI), new Date(2027, 0, 12)).art, 'leer');
});
test('Klausurenplan: Kurs, deutsches Datum, Unbekanntes wird gemeldet', () => {
  const s = stand(), { neu, raus } = L.leseKlausuren(s, JSON.stringify({ klausuren: [{ fach: 'mathe', kurs: 'LK', datum: '14.1.2027', von: 3, bis: 4 }, { fach: 'Mathe', kurs: 'GK', datum: '2027-01-15' }, { fach: 'En', datum: '2027-02-30' }, { fach: 'Latein', datum: '2027-01-15' }, null] }));
  a.equal(neu.length, 1); a.equal(neu[0].tag, '2027-01-14'); a.equal(raus.length, 4);
  a.throws(() => L.leseKlausuren(s, 'x')); a.throws(() => L.leseKlausuren(s, '{}'));
});
test('Backup: hin und zurück gleich, Kaputtes wird bereinigt', () => {
  const s = stand(); s.aufgaben.push(aufgabe('ma', DI)); a.deepEqual(L.pruefe(JSON.parse(JSON.stringify(s)), '2027-01-11'), s);
  a.throws(() => L.pruefe({ v: 2 }, DI));
  const b = L.pruefe({ v: 1, faecher: [{ id: 'ma', farbe: 'red;}' }, { id: '"><b' }], plan: { A: 'x' }, aufgaben: [{ id: 'q', fach: 'weg', seit: DI }] }, DI);
  a.equal(b.faecher.length, 1); a.equal(b.faecher[0].farbe, '#9bd7ff'); a.equal(b.aufgaben.length, 0); a.equal(b.plan.A.length, 5);
});
test('Zusammenführen: beide Geräte ändern Verschiedenes', () => {
  const b = stand(); b.aufgaben = [aufgabe('ma', DI), aufgabe('en', DI, { id: 'y' })];
  const h = structuredClone(b), d = structuredClone(b);
  h.aufgaben[0].erledigt = true; h.aufgaben.push(aufgabe('ma', DI, { id: 'neuH' })); h.plan.A[0][0] = 'en';
  d.aufgaben = [d.aufgaben[0], aufgabe('en', DI, { id: 'neuD' })]; d.plan.A[4][0] = 'ku'; d.stil = 'farbig';
  const m = L.vereine(b, h, d);
  a.deepEqual(m.aufgaben.map((x) => x.id).sort(), ['neuD', 'neuH', 'x']); a.equal(m.aufgaben.find((x) => x.id === 'x').erledigt, true);
  a.equal(m.plan.A[0][0], 'en'); a.equal(m.plan.A[4][0], 'ku'); a.equal(m.stil, 'farbig');
});
