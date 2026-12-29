// Reine Rechenlogik ohne Oberfläche. Läuft im Browser und in Node (siehe test/).
// Ein Tag ist überall ein Text wie "2027-01-12". So gibt es keinen Ärger mit Zeitzonen.
(function (g) {
  const TAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  const MAX_STUNDEN = 12;
  const zwei = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
  const datum = (t) => { const [y, m, d] = t.split('-').map(Number); return new Date(y, m - 1, d); };
  const plus = (t, n) => { const d = datum(t); d.setDate(d.getDate() + n); return iso(d); };
  const abstand = (von, bis) => Math.round((datum(bis) - datum(von)) / 864e5);
  const wochentag = (t) => (datum(t).getDay() + 6) % 7;
  const montag = (t) => plus(t, -wochentag(t));
  const gueltig = (t) => typeof t === 'string' && /^\d{4}-\d\d-\d\d$/.test(t) && iso(datum(t)) === t;
  const kurzDatum = (t) => `${datum(t).getDate()}.${datum(t).getMonth() + 1}.`;
  const uhr = (min) => `${Math.floor(min / 60) % 24}:${zwei(min % 60)}`;
  const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  const leererPlan = () => Array.from({ length: 5 }, () => Array(MAX_STUNDEN).fill(null));
  const neuerStand = (heute) => ({
    v: 1, fertig: false, land: '', noten6: false, ab: true, anker: { tag: heute, woche: 'A' },
    zeiten: { start: '08:00', laenge: 45, stunden: 8, pausen: [5, 20, 5, 20, 5, 15, 5, 5, 5, 5, 5] },
    faecher: [], plan: { A: leererPlan(), B: leererPlan() }, bEigen: false,
    aufgaben: [], klausuren: [], noten: [], ausfall: {}, frei: [], stil: 'schlicht', modus: 'auto',
  });

  // Macht aus fremden Daten (Backup, Abgleich) einen Stand, mit dem die App sicher umgehen kann.
  function pruefe(roh, heute) {
    if (!roh || typeof roh !== 'object' || roh.v !== 1 || !Array.isArray(roh.faecher)) throw new Error('Das ist kein MySchool-Backup.');
    const s = neuerStand(heute), text = (x, n = 200) => String(x ?? '').slice(0, n), zahl = (x, min, max, sonst) => (Number.isFinite(+x) ? Math.min(max, Math.max(min, Math.round(+x))) : sonst);
    const liste = (x) => (Array.isArray(x) ? x.filter((e) => e && typeof e === 'object') : []);
    const kennung = (x) => /^[\w-]{1,40}$/.test(x);
    s.fertig = !!roh.fertig; s.noten6 = !!roh.noten6; s.ab = roh.ab !== false; s.bEigen = !!roh.bEigen;
    s.land = g.FERIEN?.[roh.land] ? roh.land : '';
    if (gueltig(roh.anker?.tag)) s.anker = { tag: roh.anker.tag, woche: roh.anker.woche === 'B' ? 'B' : 'A' };
    s.stil = roh.stil === 'farbig' ? 'farbig' : 'schlicht';
    s.modus = ['hell', 'dunkel'].includes(roh.modus) ? roh.modus : 'auto';
    const z = roh.zeiten ?? {};
    s.zeiten = {
      start: /^([01]\d|2[0-3]):[0-5]\d$/.test(z.start) ? z.start : s.zeiten.start, laenge: zahl(z.laenge, 10, 180, 45), stunden: zahl(z.stunden, 1, MAX_STUNDEN, 8),
      pausen: s.zeiten.pausen.map((p, i) => zahl(z.pausen?.[i], 0, 180, p)),
    };
    s.faecher = liste(roh.faecher).filter((f) => kennung(f.id)).map((f) => ({
      id: f.id, name: text(f.name, 40) || 'Fach', kurz: text(f.kurz, 4) || '?', art: ['LK', 'GK', 'AB'].includes(f.art) ? f.art : 'GK', raum: text(f.raum, 20),
      farbe: /^#[0-9a-f]{6}$/i.test(f.farbe) ? f.farbe : '#9bd7ff', gewicht: zahl(f.gewicht, 0, 100, 50),
    }));
    const da = new Set(s.faecher.map((f) => f.id));
    for (const w of ['A', 'B']) s.plan[w] = s.plan[w].map((tag, d) => tag.map((_, r) => (da.has(roh.plan?.[w]?.[d]?.[r]) ? roh.plan[w][d][r] : null)));
    const mitFach = (x) => liste(x).filter((e) => kennung(e.id) && da.has(e.fach));
    s.aufgaben = mitFach(roh.aufgaben).filter((a) => gueltig(a.seit)).map((a) => ({ id: a.id, fach: a.fach, text: text(a.text, 500), seit: a.seit, bis: gueltig(a.bis) ? a.bis : null, erledigt: !!a.erledigt }));
    s.klausuren = mitFach(roh.klausuren).filter((k) => gueltig(k.tag)).map((k) => ({ id: k.id, fach: k.fach, tag: k.tag, von: k.von ? zahl(k.von, 1, MAX_STUNDEN, null) : null, bis: k.bis ? zahl(k.bis, 1, MAX_STUNDEN, null) : null, raum: text(k.raum, 20), datei: !!k.datei }));
    s.noten = mitFach(roh.noten).filter((n) => Number.isFinite(n.wert)).map((n) => ({ id: n.id, fach: n.fach, art: n.art === 's' ? 's' : 'm', wert: s.noten6 ? Math.min(6, Math.max(1, n.wert)) : zahl(n.wert, 0, 15, 0), tag: gueltig(n.tag) ? n.tag : heute }));
    for (const [k, a] of Object.entries(roh.ausfall ?? {})) { const [t, f] = k.split('|'); if (gueltig(t) && da.has(f) && ['aus', 'ver'].includes(a?.art)) s.ausfall[k] = { art: a.art, notiz: text(a.notiz, 60) }; }
    s.frei = liste(roh.frei).filter((f) => kennung(f.id) && gueltig(f.von) && gueltig(f.bis) && f.von <= f.bis).map((f) => ({ id: f.id, von: f.von, bis: f.bis, name: text(f.name, 40) || 'Frei' }));
    return s;
  }

  const fach = (s, i) => s.faecher.find((f) => f.id === i);
  function woche(s, t) {
    if (!s.ab) return 'A';
    const gerade = (abstand(montag(s.anker.tag), montag(t)) / 7) % 2 === 0;
    return gerade ? s.anker.woche : s.anker.woche === 'A' ? 'B' : 'A';
  }
  // Name des freien Tags, oder null an einem normalen Schultag. Wochenenden meldet wochentag().
  function frei(s, t) {
    const e = s.frei.find((f) => f.von <= t && t <= f.bis);
    if (e) return e.name;
    return (g.FERIEN?.[s.land] ?? []).find(([a, b]) => a <= t && t <= b)?.[2] ?? null;
  }
  const schultag = (s, t) => wochentag(t) < 5 && !frei(s, t);
  function zeiten(s) {
    const [h, m] = s.zeiten.start.split(':').map(Number), out = [];
    let t = h * 60 + m;
    for (let i = 0; i < s.zeiten.stunden; i++) { out.push({ von: t, bis: t + s.zeiten.laenge }); t += s.zeiten.laenge + (s.zeiten.pausen[i] ?? 5); }
    return out;
  }
  // Gleiche Fächer direkt hintereinander werden zu einem Block: {fach, r (ab 0), n}
  function bloecke(s, w, d) {
    const tag = s.plan[w][d].slice(0, s.zeiten.stunden), out = [];
    tag.forEach((f, r) => { if (!f) return; const l = out.at(-1); if (l && l.fach === f && l.r + l.n === r) l.n++; else out.push({ fach: f, r, n: 1 }); });
    return out;
  }
  const ausfall = (s, t, f) => s.ausfall[`${t}|${f}`];
  const amTag = (s, t) => (schultag(s, t) ? bloecke(s, woche(s, t), wochentag(t)).filter((b) => ausfall(s, t, b.fach)?.art !== 'aus') : []);
  function naechste(s, f, nach) {
    for (let i = 1, t = plus(nach, 1); i <= 120; i++, t = plus(t, 1)) if (amTag(s, t).some((b) => b.fach === f)) return t;
    return null;
  }
  // Fällig ist die erste Stunde nach dem Eintragen. Danach bleibt der Termin stehen, damit Vergessenes nicht verschwindet.
  const faellig = (s, a) => a.bis ?? naechste(s, a.fach, a.seit);
  function lage(s, a, heute) {
    const t = faellig(s, a), tage = t ? abstand(heute, t) : null;
    return { tag: t, tage, dringend: !a.erledigt && tage !== null && tage <= 1 };
  }
  const mittel = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
  function fachnote(s, f) {
    const von = (art) => mittel(s.noten.filter((n) => n.fach === f.id && n.art === art).map((n) => n.wert)), a = von('s'), b = von('m');
    return a === null ? b : b === null ? a : (a * f.gewicht + b * (100 - f.gewicht)) / 100;
  }
  const zeugnisnote = (s, f) => { const n = fachnote(s, f); return n === null ? null : Math.round(n); };
  const wort = (s, n) => (s.noten6
    ? ['', 'sehr gut', 'gut', 'befriedigend', 'ausreichend', 'mangelhaft', 'ungenügend'][n]
    : n > 12 ? 'sehr gut' : n > 9 ? 'gut' : n > 6 ? 'befriedigend' : n > 3 ? 'ausreichend' : n > 0 ? 'mangelhaft' : 'ungenügend');

  function jetzt(s, d) {
    const t = iso(d), min = d.getHours() * 60 + d.getMinutes(), z = zeiten(s), heute = amTag(s, t);
    const ende = (b) => z[b.r + b.n - 1].bis, start = (b) => z[b.r].von;
    const laeuft = heute.find((b) => start(b) <= min && min < ende(b)), danach = heute.find((b) => start(b) > min);
    if (laeuft) return { art: 'laeuft', block: laeuft, rest: ende(laeuft) - min, ende: ende(laeuft), danach };
    if (danach) return { art: danach === heute[0] ? 'vorher' : 'pause', danach, ab: start(danach) };
    for (let i = 1, x = plus(t, 1); i <= 120; i++, x = plus(x, 1)) { const l = amTag(s, x); if (l.length) return { art: 'frei', grund: frei(s, t), tag: x, danach: l[0], ab: start(l[0]) }; }
    return { art: 'leer' };
  }

  const glatt = (x) => String(x ?? '').trim().toLowerCase();
  function leseTag(x) {
    const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(String(x ?? '').trim());
    const t = m ? `${m[3]}-${zwei(m[2])}-${zwei(m[1])}` : String(x ?? '').trim();
    return gueltig(t) ? t : null;
  }
  function leseKlausuren(s, inhalt) {
    let j; try { j = JSON.parse(inhalt.replace(/^\uFEFF/, '')); } catch { throw new Error('Die Datei ist kein gültiges JSON.'); }
    const l = Array.isArray(j) ? j : j?.klausuren;
    if (!Array.isArray(l)) throw new Error('In der Datei fehlt die Liste „klausuren“.');
    const neu = [], raus = [];
    for (const k of l) {
      const name = glatt(k?.fach), tag = leseTag(k?.datum), art = { lk: 'LK', gk: 'GK', abdecker: 'AB', ab: 'AB' }[glatt(k?.kurs)];
      const f = s.faecher.find((x) => (glatt(x.name) === name || glatt(x.kurz) === name) && (!art || art === x.art));
      const std = (x) => (Number.isInteger(+x) && +x >= 1 && +x <= MAX_STUNDEN ? +x : null);
      if (!f) { raus.push(`${k?.fach ?? '?'}${k?.kurs ? ' ' + k.kurs : ''}: nicht in deinen Fächern`); continue; }
      if (!tag) { raus.push(`${f.name}: Datum „${k?.datum ?? ''}“ nicht lesbar`); continue; }
      const von = std(k.von); neu.push({ id: id(), fach: f.id, tag, von, bis: Math.max(std(k.bis) ?? von, von) || null, raum: String(k.raum ?? '').slice(0, 20), datei: true });
    }
    return { neu, raus };
  }

  // Führt zwei Stände zusammen, die beide aus "basis" entstanden sind. Bei echtem Widerspruch gewinnt "hier".
  const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const objekt = (x) => x && typeof x === 'object' && !Array.isArray(x);
  function vereine(basis, hier, dort) {
    if (gleich(hier, dort) || gleich(basis, dort)) return hier;
    if (gleich(basis, hier)) return dort;
    if (Array.isArray(hier) && Array.isArray(dort)) {
      const ids = (l) => l.every((x) => objekt(x) && x.id);
      if (ids(hier) && ids(dort)) {
        const karte = (l) => Object.fromEntries((Array.isArray(l) ? l : []).map((x) => [x.id, x]));
        return Object.values(vereine(karte(basis), karte(hier), karte(dort)));
      }
      return hier.length === dort.length ? hier.map((x, i) => vereine(basis?.[i], x, dort[i])) : hier;
    }
    if (objekt(hier) && objekt(dort)) {
      const out = {};
      for (const k of new Set([...Object.keys(dort), ...Object.keys(hier)])) {
        const h = k in hier, d = k in dort;
        if (h && d) out[k] = vereine(basis?.[k], hier[k], dort[k]);
        else if (!basis || !(k in basis)) out[k] = h ? hier[k] : dort[k];
      }
      return out;
    }
    return hier;
  }

  g.Logik = { TAGE, MAX_STUNDEN, iso, datum, plus, abstand, wochentag, montag, gueltig, kurzDatum, uhr, id, leererPlan, neuerStand, pruefe, fach, woche, frei, schultag, zeiten, bloecke, ausfall, amTag, naechste, faellig, lage, mittel, fachnote, zeugnisnote, wort, jetzt, leseKlausuren, vereine, gleich };
})(globalThis);
