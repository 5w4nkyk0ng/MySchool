// Oberfläche: Jede Ansicht ist eine Funktion, die HTML-Text liefert. zeichne() gleicht ihn mit der Seite ab,
// ohne Vorhandenes neu zu bauen. Darum laufen Übergänge weiter und Eingaben bleiben stehen.
(function () {
  const L = Logik, PLATZ = 'myschool.stand';
  const $ = (s, w = document) => w.querySelector(s);
  const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const heute = () => L.iso(new Date());
  const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  const FARBEN = ['#9bd7ff', '#ffe65c', '#a5ec8b', '#ffb866', '#c9a6ff', '#ff9fe0', '#5fdcc6', '#d9b98a', '#a9b8d6', '#8d9bff', '#d8ee5a', '#f2a08f'];
  const VORSCHLAG = { Mathe: 'Ma', Deutsch: 'De', Englisch: 'En', Biologie: 'Bi', Chemie: 'Ch', Physik: 'Ph', Informatik: 'If', Geschichte: 'Ge', Erdkunde: 'Ek', Politik: 'Po', Wirtschaft: 'Wi', Philosophie: 'Pl', Religion: 'Re', Ethik: 'Et', Kunst: 'Ku', Musik: 'Mu', Sport: 'Sp', Französisch: 'Fr', Spanisch: 'Sn', Latein: 'La', Pädagogik: 'Pä' };
  const LAENDER = { BW: 'Baden-Württemberg', BY: 'Bayern', BE: 'Berlin', BB: 'Brandenburg', HB: 'Bremen', HH: 'Hamburg', HE: 'Hessen', MV: 'Mecklenburg-Vorpommern', NI: 'Niedersachsen', NW: 'Nordrhein-Westfalen', RP: 'Rheinland-Pfalz', SL: 'Saarland', SN: 'Sachsen', ST: 'Sachsen-Anhalt', SH: 'Schleswig-Holstein', TH: 'Thüringen' };
  const ART = { LK: 'LK', GK: 'GK', AB: 'Abdecker' };
  const SEITEN = [['plan', 'Stundenplan', 'Plan', 'M4 5h16v15H4zM4 10h16M9.3 10v10M14.6 10v10'], ['aufgaben', 'Hausaufgaben', 'Aufgaben', 'M5 4h14v16H5zM8.5 12l2.5 2.5 4.5-5'], ['klausuren', 'Klausuren', 'Klausuren', 'M6 3h9l4 4v14H6zM9 12h7M9 16h5'], ['noten', 'Noten', 'Noten', 'M4 4v16h16M8.5 16v-4M12.5 16V8M16.5 16v-6'], ['mehr', 'Einstellungen', 'Mehr', 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4']];

  // ---------- Stand ----------
  let S, ui = { seite: 'plan', woche: null, bearbeiten: false, stift: null, schritt: 0, richtung: 1, fachNeu: null, hilfe: false };
  let speicherVoll = false;
  function lade() {
    try { const t = localStorage.getItem(PLATZ); return t ? L.pruefe(JSON.parse(t), heute()) : null; } catch (e) { console.error(e); return null; }
  }
  function schreibe() {
    try { localStorage.setItem(PLATZ, JSON.stringify(S)); speicherVoll = false; } catch { if (!speicherVoll) melde('Speichern klappt gerade nicht. Der Browser hat keinen Platz oder verbietet es.'); speicherVoll = true; }
  }
  function sichere() { schreibe(); zeichne(); planeAbgleich(); }

  let wecker, abgleichText = '';
  function planeAbgleich(warte = 2500) {
    if (!Abgleich.moeglich() || !Abgleich.konto()) return;
    clearTimeout(wecker); wecker = setTimeout(jetztAbgleichen, warte);
  }
  async function jetztAbgleichen() {
    try {
      await Abgleich.abgleichen(() => S, (neu) => { S = L.pruefe(neu, heute()); schreibe(); });
      abgleichText = `Zuletzt abgeglichen um ${new Date().toLocaleTimeString('de', { hour: '2-digit', minute: '2-digit' })}.`;
    } catch (e) { abgleichText = e.message; }
    zeichne();
  }

  // ---------- Zeichnen ----------
  function gleicheAb(alt, neu) {
    for (const a of [...alt.attributes]) if (!neu.hasAttribute(a.name) && a.name !== 'open') alt.removeAttribute(a.name);
    for (const a of neu.attributes) if (alt.getAttribute(a.name) !== a.value) alt.setAttribute(a.name, a.value);
    if (alt.nodeName === 'INPUT' && alt !== document.activeElement) {
      if (alt.type === 'checkbox') alt.checked = neu.hasAttribute('checked');
      else if (neu.hasAttribute('value') && alt.value !== neu.getAttribute('value')) alt.value = neu.getAttribute('value');
    }
    const kinder = [...alt.childNodes].filter((x) => !x.geht), mitK = new Map(kinder.filter((x) => x.dataset?.k).map((x) => [x.dataset.k, x])), rest = kinder.filter((x) => !x.dataset?.k), bleibt = new Set();
    let stelle = alt.firstChild;
    for (const n of [...neu.childNodes]) {
      let m = n.dataset?.k ? mitK.get(n.dataset.k) : rest.shift();
      if (m && m.nodeName === n.nodeName) { if (n.nodeType === 1) gleicheAb(m, n); else if (m.data !== n.data) m.data = n.data; } else m = n;
      bleibt.add(m);
      while (stelle?.geht) stelle = stelle.nextSibling;
      if (m === stelle) stelle = stelle.nextSibling; else alt.insertBefore(m, stelle);
    }
    for (const x of kinder) if (!bleibt.has(x)) (x.dataset?.raus !== undefined && !ruhig() ? geh(x) : x.remove());
  }
  function geh(x) {
    x.geht = true; x.style.overflow = 'hidden';
    x.animate([{ height: x.offsetHeight + 'px', opacity: 1 }, { height: x.offsetHeight + 'px', opacity: 0, transform: 'translateX(24px)', offset: .5 }, { height: 0, opacity: 0, transform: 'translateX(24px)' }], { duration: 380, easing: 'ease' }).onfinish = () => x.remove();
  }
  function zeichne() {
    const dunkel = S.modus === 'dunkel' || (S.modus === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches), w = document.documentElement;
    w.toggleAttribute('data-dunkel', dunkel); w.dataset.stil = S.stil;
    $('meta[name=theme-color]').content = dunkel ? '#131416' : '#ffffff';
    const neu = document.createElement('div'); neu.id = 'app';
    neu.innerHTML = S.fertig && ui.seite !== 'einrichtung' ? rahmen() : `<main data-k="einrichtung">${einrichtung()}</main>`;
    gleicheAb($('#app'), neu);
  }

  const wahl = (tu, liste, wert, name) => `<div class="wahl" role="group" aria-label="${esc(name)}" style="--n:${liste.length};--i:${Math.max(0, liste.findIndex(([k]) => k === wert))}">${liste.map(([k, t]) => `<button type="button" data-tu="${tu}" data-wert="${esc(k)}" aria-pressed="${k === wert}">${esc(t)}</button>`).join('')}</div>`;
  const farbe = (f) => `--f:${f.farbe}`;
  const auswahlFach = (id, wert) => `<select id="${id}" name="fach" aria-label="Fach" class="breit">${S.faecher.map((f) => `<option value="${esc(f.id)}"${f.id === wert ? ' selected' : ''}>${esc(f.name)}</option>`).join('')}</select>`;
  const raum = (f) => (f.raum ? (/^\S*\d/.test(f.raum) ? 'Raum ' : '') + f.raum : '');
  function wann(t) {
    if (!t) return 'keine Stunde im Plan';
    const n = L.abstand(heute(), t), d = `${L.TAGE[L.wochentag(t)]} ${L.kurzDatum(t)}`;
    return n === 0 ? 'heute' : n === 1 ? `morgen, ${d}` : n === -1 ? `gestern, ${d}` : d;
  }

  function rahmen() {
    const n = S.aufgaben.filter((a) => L.lage(S, a, heute()).dringend).length, da = ui.seite === 'zeugnis' ? 'noten' : ui.seite;
    const nav = `<nav class="nav" data-k="nav" aria-label="Bereiche">${SEITEN.map(([k, t, kurz, d]) => `<button data-tu="seite" data-wert="${k}"${k === da ? ' aria-current="page"' : ''}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg><span class="lang">${t}</span><span class="kurz">${kurz}</span>${k === 'aufgaben' && n ? `<span class="zahl" data-k="zahl" aria-label="${n} dringend">${n}</span>` : ''}</button>`).join('')}</nav>`;
    const breit = !matchMedia('(max-width: 760px)').matches;
    return `<header class="kopf" data-k="kopf"><div class="marke">MySchool</div>${breit ? nav : ''}</header><main data-k="main"><div class="seite ${ui.seite === 'plan' ? 'planseite' : ''}" data-k="s-${ui.seite}">${{ plan: seitePlan, aufgaben: seiteAufgaben, klausuren: seiteKlausuren, noten: seiteNoten, zeugnis: seiteZeugnis, mehr: seiteMehr }[ui.seite]()}</div></main>${breit ? '' : nav}`;
  }

  // ---------- Stundenplan ----------
  function gezeigteWoche() {
    const h = heute(); let mo = L.montag(h); if (L.wochentag(h) > 4) mo = L.plus(mo, 7);
    if (ui.woche && S.ab && L.woche(S, mo) !== ui.woche) mo = L.plus(mo, 7);
    return { mo, w: L.woche(S, mo), text: ['Diese Woche', 'Nächste Woche', 'In zwei Wochen'][L.abstand(L.montag(h), mo) / 7] };
  }
  function seitePlan() {
    const { mo, w, text } = gezeigteWoche(), b = ui.bearbeiten;
    return `<div class="planteil"><div class="leiste">${S.ab ? wahl('woche', [['A', 'Woche A'], ['B', 'Woche B']], w, 'Woche') : ''}<span class="leise${b ? ' hinweis' : ''}">${b ? hinweisBearbeiten(w) : text}</span>${b && w === 'B' ? '<button class="still" data-tu="kopiereA">Woche A neu kopieren</button>' : ''}<button class="${b ? 'haupt' : 'knopf'}" data-k="bearb" data-tu="bearbeiten">${b ? 'Fertig' : 'Bearbeiten'}</button></div>
      ${b ? stifte() : `<p class="jetzt" data-k="jetzt" id="jetzt">${jetztText()}</p>`}${b ? raster(w) : wochenplan(mo, w)}</div>${b ? '' : `<aside class="neben" data-k="neben">${aufgabenTeil('n')}</aside>`}`;
  }
  const spalten = (mo) => L.TAGE.slice(0, 5).map((t, d) => {
    const tag = mo && L.plus(mo, d), dran = tag === heute();
    const offen = tag && S.klausuren.some((k) => k.tag === tag && !imBlock(k));
    return `<div class="tag${dran ? ' heute' : ''}" style="grid-column:${d + 2}"><b>${t}</b>${tag ? `<small>${L.kurzDatum(tag)}</small>` : ''}${offen ? '<i title="Klausur" role="img" aria-label="Klausur an diesem Tag"></i>' : ''}</div>`;
  }).join('');
  const zeitspalte = () => L.zeiten(S).map((z, r) => `<div class="zeit" style="grid-row:${r + 2}"><b>${r + 1}</b>${L.uhr(z.von)}</div>`).join('');
  const trifft = (k, tag, b) => k.tag === tag && k.fach === b.fach && (!k.von || (k.von <= b.r + b.n && (k.bis ?? k.von) > b.r));
  const imBlock = (k) => L.schultag(S, k.tag) && L.bloecke(S, L.woche(S, k.tag), L.wochentag(k.tag)).some((b) => trifft(k, k.tag, b));
  function wochenplan(mo, w) {
    const j = L.jetzt(S, new Date()), h = heute(); let out = '';
    for (let d = 0; d < 5; d++) {
      const tag = L.plus(mo, d), fr = L.frei(S, tag);
      if (fr) { out += `<div class="freitag" style="grid-column:${d + 2}">${esc(fr)}</div>`; continue; }
      const schon = new Set();
      for (const b of L.bloecke(S, w, d)) {
        const f = L.fach(S, b.fach), a = L.ausfall(S, tag, f.id), m = [];
        if (S.klausuren.some((k) => trifft(k, tag, b))) m.push(['voll', 'Klausur', 'Klausur']);
        if (a) m.push(['voll', a.art === 'aus' ? 'Entfall' : a.notiz || 'Vertretung', a.art === 'aus' ? 'Entfall' : 'Vertr.']);
        if (!schon.has(f.id)) {
          const ha = S.aufgaben.filter((x) => x.fach === f.id && !x.erledigt && L.faellig(S, x) === tag);
          if (ha.length) m.push([L.abstand(h, tag) <= 1 ? 'dringend' : '', ha.length > 1 ? `${ha.length} Hausaufgaben` : 'Hausaufgabe', ha.length > 1 ? ha.length + ' HA' : 'HA']);
        }
        schon.add(f.id);
        const an = j.art === 'laeuft' && tag === h && j.block.r === b.r;
        out += `<button class="block ${f.art}${an ? ' laeuft' : ''}${a?.art === 'aus' ? ' aus' : ''}" data-k="b${d}-${b.r}" data-tu="stunde" data-tag="${tag}" data-fach="${esc(f.id)}" data-r="${b.r}" style="${farbe(f)};--d:${d};grid-column:${d + 2};grid-row:${b.r + 2}/span ${b.n}" aria-label="${L.TAGE[d]} ${b.r + 1}. Stunde ${esc(f.name)}"><b><span class="lang">${esc(f.name)}</span><span class="kurz">${esc(f.kurz)}</span></b><span><span class="lang">${[ART[f.art], esc(raum(f))].filter(Boolean).join(', ')}</span><span class="kurz">${esc(f.raum)}</span></span>${m.length ? `<span class="marken">${m.map(([c, l, k]) => `<span class="${c}"><span class="lang">${esc(l)}</span><span class="kurz">${esc(k)}</span></span>`).join('')}</span>` : ''}</button>`;
      }
    }
    return `<div class="plan" data-k="plan-${mo}" style="--stunden:${S.zeiten.stunden}">${spalten(mo)}${zeitspalte()}${out}</div>`;
  }
  function jetztText() {
    const j = L.jetzt(S, new Date()), wo = (b) => { const f = L.fach(S, b.fach); return esc(f.name) + (f.raum ? ` (${esc(raum(f))})` : ''); };
    const danach = j.danach && j.art === 'laeuft' ? `, danach ${wo(j.danach)}` : '';
    if (j.art === 'laeuft') return `${esc(L.fach(S, j.block.fach).name)}, noch ${j.rest} min <span>bis ${L.uhr(j.ende)}${danach}</span>`;
    if (j.art === 'pause') return `Pause bis ${L.uhr(j.ab)} <span>danach ${wo(j.danach)}</span>`;
    if (j.art === 'vorher') return `Los geht es um ${L.uhr(j.ab)} <span>mit ${wo(j.danach)}</span>`;
    if (j.art === 'frei') return `${j.grund ? esc(j.grund) : L.amTag(S, heute()).length ? 'Schluss für heute' : 'Schulfrei'} <span>Weiter geht es ${wann(j.tag)} um ${L.uhr(j.ab)} mit ${wo(j.danach)}</span>`;
    return 'Noch keine Stunden eingetragen <span>Tippe auf Bearbeiten</span>';
  }
  function hinweisBearbeiten(w) {
    if (w === 'A') return 'Fach wählen, dann Stunden antippen';
    let n = 0; S.plan.B.forEach((t, d) => t.slice(0, S.zeiten.stunden).forEach((f, r) => { if (f !== S.plan.A[d][r]) n++; }));
    return n ? `${n} ${n === 1 ? 'Stunde' : 'Stunden'} anders als in Woche A` : 'Noch gleich wie Woche A';
  }
  const stift = () => (ui.stift === '' || L.fach(S, ui.stift) ? ui.stift : S.faecher[0]?.id ?? '');
  const stifte = () => `<div class="farbkasten" data-k="stifte" role="group" aria-label="Fach zum Eintragen">${S.faecher.map((f) => `<button class="${f.art}" style="${farbe(f)}" data-tu="stift" data-wert="${esc(f.id)}" aria-pressed="${stift() === f.id}" aria-label="${esc(f.name)}"><span class="lang">${esc(f.name)}</span><span class="kurz">${esc(f.kurz)}</span></button>`).join('')}<button class="AB" style="--f:#999999" data-tu="stift" data-wert="" aria-pressed="${stift() === ''}">Frei</button></div>`;
  function raster(w) {
    let out = '';
    for (let d = 0; d < 5; d++) for (let r = 0; r < S.zeiten.stunden; r++) {
      const f = L.fach(S, S.plan[w][d][r]), anders = w === 'B' && S.plan.A[d][r] !== S.plan.B[d][r];
      out += `<button class="zelle ${f ? f.art : 'leer'}${anders ? ' anders' : ''}" data-tu="zelle" data-d="${d}" data-r="${r}" style="${f ? farbe(f) + ';' : ''}grid-column:${d + 2};grid-row:${r + 2}" aria-label="${L.TAGE[d]} ${r + 1}. Stunde: ${f ? esc(f.name) : 'frei'}${anders ? ', anders als Woche A' : ''}"><b>${f ? `<span class="lang">${esc(f.name)}</span><span class="kurz">${esc(f.kurz)}</span>` : ''}</b></button>`;
    }
    return `<div class="plan" data-k="raster" style="--stunden:${S.zeiten.stunden}">${spalten()}${zeitspalte()}${out}</div>`;
  }

  // ---------- Hausaufgaben ----------
  function aufgabenTeil(ort) {
    const h = heute(), l = S.aufgaben.map((a) => ({ a, ...L.lage(S, a, h) })).sort((x, y) => (x.tag ?? '9').localeCompare(y.tag ?? '9')), fertig = l.filter((x) => x.a.erledigt).length;
    const wahlFach = ui.fachNeu && L.fach(S, ui.fachNeu) ? ui.fachNeu : S.faecher[0]?.id;
    return `<div style="display:flex;flex-direction:column;gap:14px"><h1 data-k="h">Hausaufgaben</h1><ul class="liste" data-k="l">${l.map(({ a, tag, tage, dringend }) => {
      const f = L.fach(S, a.fach);
      return `<li class="aufgabe${a.erledigt ? ' fertig' : ''}${dringend ? ' dringend' : ''}" data-k="${esc(a.id)}" data-raus style="${farbe(f)}"><label><input type="checkbox" data-tu="abhaken" data-id="${esc(a.id)}"${a.erledigt ? ' checked' : ''}><span class="was"><span><span class="strich">${esc(a.text)}</span></span><span class="leise">${a.erledigt ? 'erledigt' : tage < 0 && tag ? 'war fällig: ' + wann(tag) : (dringend ? 'bis ' : '') + wann(tag)}</span></span><span class="fachname">${ort === 'n' ? esc(f.kurz) : esc(f.name)}</span></label></li>`;
    }).join('')}</ul>${l.length ? '' : '<p class="leer-hinweis" data-k="leer">Nichts offen.</p>'}${fertig ? `<button class="knopf leeren" data-k="leeren" data-tu="leeren">Clear (${fertig} erledigt)</button>` : ''}
    ${S.faecher.length ? `<form data-k="f" data-form="aufgabe"><label class="feld" for="ha-${ort}">Neue Hausaufgabe</label><input id="ha-${ort}" name="text" maxlength="500" autocomplete="off" placeholder="z. B. S. 114, Nr. 2"><div class="reihe">${auswahlFach('hf-' + ort, wahlFach)}<button class="haupt">Eintragen</button></div><p class="leise">Fällig zur nächsten Stunde: ${wann(L.naechste(S, wahlFach, h))}</p></form>` : ''}</div>`;
  }
  const seiteAufgaben = () => aufgabenTeil('s');

  // ---------- Klausuren ----------
  const beispiel = () => JSON.stringify({ klausuren: [{ fach: S.faecher[0]?.name ?? 'Mathe', kurs: 'LK', datum: L.plus(heute(), 14), von: 3, bis: 4, raum: '204' }] }, null, 2);
  const kiText = () => `Wandle diesen Klausurenplan in JSON um. Gib nur das JSON aus, genau in diesem Format:\n${beispiel()}\n\n"kurs" ist LK, GK oder Abdecker. "von" und "bis" sind Schulstunden. Fehlt eine Angabe, lass das Feld weg und rate nicht.\nNimm nur diese Fächer: ${S.faecher.map((f) => `${f.name} (${ART[f.art]})`).join(', ')}`;
  const hilfe = () => `<div data-k="hilfe" style="display:flex;flex-direction:column;gap:12px;align-items:flex-start;animation:rein 220ms"><p>Fotografiere euren Klausurenplan, gib das Foto einer KI und schick diesen Text mit. Die Antwort speicherst du als .json-Datei und lädst sie hier. Prüfe danach die Termine.</p><pre class="code">${esc(kiText())}</pre><button class="knopf" data-tu="kopieren">Text kopieren</button></div>`;
  const dateiKnopf = (art) => `<label class="${art}">Klausurenplan laden<input type="file" accept=".json,application/json" data-datei="klausuren"></label>`;
  function seiteKlausuren() {
    const h = heute(), l = S.klausuren.filter((k) => k.tag >= h).sort((a, b) => a.tag.localeCompare(b.tag) || (a.von ?? 0) - (b.von ?? 0));
    return `<h1>Klausuren</h1><div data-k="l">${l.map((k) => {
      const f = L.fach(S, k.fach), n = L.abstand(h, k.tag), std = k.von ? (k.bis > k.von ? `, ${k.von}. bis ${k.bis}. Stunde` : `, ${k.von}. Stunde`) : '';
      return `<div class="zeile" data-k="${esc(k.id)}" data-raus><div class="tage"><b>${n}</b><span>${n === 1 ? 'Tag' : 'Tage'}</span></div><div class="mitte" style="${farbe(f)}"><strong class="punkt">${esc(f.name)}</strong><p class="leise">${wann(k.tag)}${std}${k.raum ? ', ' + esc(raum(k)) : ''}</p></div><button class="still" data-tu="klausurWeg" data-id="${esc(k.id)}" aria-label="Klausur ${esc(f.name)} löschen">Löschen</button></div>`;
    }).join('') || '<p class="leer-hinweis">Keine Klausuren eingetragen.</p>'}</div>
    <div class="reihe" data-k="r">${dateiKnopf('haupt')}<button class="knopf" data-tu="klausurNeu">Einzeln eintragen</button><button class="still" data-tu="hilfe" aria-expanded="${ui.hilfe}">Wie bekomme ich die Datei?</button></div>${ui.hilfe ? hilfe() : ''}`;
  }

  // ---------- Noten ----------
  const zahl = (n, k = 1) => n.toFixed(k).replace('.', ',');
  const kurzNote = (n) => String(n).replace('.', ',');
  function seiteNoten() {
    const p = !S.noten6;
    return `<div class="titel" data-k="t"><h1>Noten</h1><button class="knopf" data-tu="seite" data-wert="zeugnis">Zeugnis anzeigen</button></div>
    <form data-k="f" data-form="note"><div class="reihe">${auswahlFach('nf')}<select id="na" name="art" class="breit" aria-label="Art der Note"><option value="s">schriftlich</option><option value="m">mündlich</option></select><input id="nw" name="wert" class="breit" inputmode="decimal" autocomplete="off" aria-label="${p ? 'Punkte von 0 bis 15' : 'Note von 1 bis 6'}" placeholder="${p ? 'Punkte (0–15)' : 'Note (1–6)'}"><button class="haupt">Eintragen</button></div></form>
    <div data-k="l">${S.faecher.map((f) => {
      const n = L.fachnote(S, f), werte = (art) => S.noten.filter((x) => x.fach === f.id && x.art === art).map((x) => `<button data-k="${esc(x.id)}" data-tu="note" data-id="${esc(x.id)}" aria-label="Note ${kurzNote(x.wert)} ansehen">${kurzNote(x.wert)}</button>`).join('') || '–';
      return `<div class="note" data-k="${esc(f.id)}" style="${farbe(f)}"><div><strong class="punkt">${esc(f.name)}</strong> <span class="leise">${ART[f.art]}</span></div><div class="gesamt">${n === null ? '–' : zahl(n)}</div><div class="werte ganz"><div>schriftlich ${werte('s')}</div><div>mündlich ${werte('m')}</div></div><label class="regler ganz"><input type="range" min="0" max="100" step="5" value="${f.gewicht}" data-gewicht="${esc(f.id)}" aria-label="Anteil schriftlich in ${esc(f.name)}"><span>${f.gewicht} % schriftlich, ${100 - f.gewicht} % mündlich</span></label></div>`;
    }).join('')}</div>`;
  }
  function seiteZeugnis() {
    const l = S.faecher.map((f) => [f, L.zeugnisnote(S, f)]), m = L.mittel(l.filter(([, n]) => n !== null).map(([, n]) => n));
    return `<div><button class="still" data-tu="seite" data-wert="noten">Zurück zu den Noten</button></div><section class="zeugnis"><div><h1>Zeugnis</h1><p class="leise">Vorschau aus deinen Noten, kein offizielles Dokument. Stand ${new Date().toLocaleDateString('de')}.</p></div>
    <table><thead><tr><th scope="col">Fach</th><th scope="col">Kurs</th><th scope="col" class="rechts">${S.noten6 ? 'Note' : 'Punkte'}</th><th scope="col">In Worten</th></tr></thead><tbody>${l.map(([f, n]) => `<tr><td>${esc(f.name)}</td><td>${f.art === 'AB' ? 'Abd.' : f.art}</td><td class="rechts">${n ?? '–'}</td><td>${n === null ? 'keine Note' : L.wort(S, n)}</td></tr>`).join('')}</tbody></table>
    ${m === null ? '<p>Trag Noten ein, dann erscheint hier dein Schnitt.</p>' : `<p><strong>Schnitt: ${zahl(m, S.noten6 ? 2 : 1)}${S.noten6 ? '' : ` Punkte, etwa Note ${zahl(Math.min(6, (17 - m) / 3))}`}</strong><br><span class="leise">Alle Kurse zählen gleich viel.</span></p>`}</section>`;
  }

  // ---------- Einstellungen ----------
  function kontoTeil() {
    const k = Abgleich.konto();
    if (!Abgleich.moeglich()) return '<p class="leise">Der Abgleich zwischen Geräten ist in dieser Version noch nicht eingeschaltet. Wie das geht, steht in der README.</p>';
    if (k) return `<p>Angemeldet als <strong>${esc(k.name)}</strong>. <span class="leise">${esc(abgleichText)}</span></p><div class="reihe"><button class="knopf" data-tu="abgleichen">Jetzt abgleichen</button><button class="knopf" data-tu="abmelden">Abmelden</button><button class="still rot" data-tu="kontoWeg">Konto löschen</button></div>`;
    return `<p class="leise">Mit einem Konto siehst du auf allen Geräten denselben Stand. Deine Daten werden vor dem Hochladen verschlüsselt. Ein vergessenes Passwort lässt sich nicht zurücksetzen, speichere deshalb ein Backup.</p>${kontoFormular()}`;
  }
  const kontoFormular = () => `<form data-form="konto"><label class="feld">Benutzername<input id="kn" name="name" autocomplete="username" autocapitalize="none" spellcheck="false"></label><label class="feld">Passwort<input id="kp" name="passwort" type="password" autocomplete="current-password"></label><div class="reihe"><button class="haupt" value="neu">Konto anlegen</button><button class="knopf" value="alt">Anmelden</button></div></form>`;
  const backupLaden = '<label class="knopf">Backup laden<input type="file" accept=".json,application/json" data-datei="backup"></label>';
  function seiteMehr() {
    return `<h1>Einstellungen</h1>
    <section class="gruppe"><h2>Aussehen</h2>${wahl('stil', [['schlicht', 'Schlicht'], ['farbig', 'Farbig']], S.stil, 'Stil')}${wahl('modus', [['auto', 'Wie Gerät'], ['hell', 'Hell'], ['dunkel', 'Dunkel']], S.modus, 'Helligkeit')}</section>
    <section class="gruppe"><h2>Schule</h2>${S.ab ? `<p>Diese Woche ist gerade:</p>${wahl('anker', [['A', 'Woche A'], ['B', 'Woche B']], L.woche(S, heute()), 'Aktuelle Woche')}` : ''}<div class="reihe">${SCHRITTE.map(([t], i) => `<button class="knopf" data-tu="schritt" data-wert="${i}">${t}</button>`).join('')}</div></section>
    <section class="gruppe"><h2>Konto</h2>${kontoTeil()}</section>
    <section class="gruppe"><h2>Backup</h2><p class="leise">Eine Datei mit allen Daten, zum Aufheben oder für ein anderes Gerät.</p><div class="reihe"><button class="knopf" data-tu="backup">Backup speichern</button>${backupLaden}</div></section>
    <section class="gruppe"><button class="still rot" data-tu="allesWeg">Alle Daten auf diesem Gerät löschen</button><p class="leise">Ferien und Feiertage: OpenHolidays API, Lizenz ODbL.</p></section>`;
  }

  // ---------- Einrichtung ----------
  const SCHRITTE = [['Grunddaten', stGrund], ['Fächer', stFaecher], ['Zeiten', stZeiten], ['Stundenplan', stPlan], ['Freie Tage', stFrei]];
  function einrichtung() {
    const i = ui.schritt, [t, f] = SCHRITTE[i], einzeln = S.fertig, letzter = i === SCHRITTE.length - 1;
    return `<div class="einrichtung${i === 3 ? ' weit' : ''}"><div style="display:flex;flex-direction:column;gap:14px" data-k="kopf"><div class="titel"><h1>${i === 0 && !einzeln ? 'Willkommen bei MySchool' : t}</h1>${einzeln ? '' : `<span class="leise">${i + 1} von ${SCHRITTE.length}</span>`}</div>${einzeln ? '' : `<div class="stufen"><div style="transform:scaleX(${(i + 1) / SCHRITTE.length})"></div></div>`}</div>
    <div class="schritt" data-k="st${i}" style="--richtung:${ui.richtung}">${f()}</div>
    <div class="fuss" data-k="fuss">${einzeln ? '<button class="haupt" data-tu="schrittFertig">Fertig</button>' : `${i ? '<button class="knopf" data-tu="zurueck">Zurück</button>' : ''}<button class="haupt" data-tu="weiter"${i === 1 && !S.faecher.length ? ' disabled style="opacity:.4"' : ''}>${letzter ? 'Stundenplan öffnen' : 'Weiter'}</button>`}</div></div>`;
  }
  function stGrund() {
    return `<label class="feld">Bundesland, für Ferien und Feiertage<select id="land" data-land><option value="">Bitte wählen</option>${Object.entries(LAENDER).map(([k, n]) => `<option value="${k}"${k === S.land ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
    <div class="gruppe"><h2>Notensystem</h2>${S.noten.length ? `<p class="leise">${S.noten6 ? 'Noten 1 bis 6' : '0 bis 15 Punkte'}. Ändern geht erst wieder, wenn keine Noten eingetragen sind.</p>` : wahl('noten6', [['0', '0 bis 15 Punkte'], ['1', 'Noten 1 bis 6']], S.noten6 ? '1' : '0', 'Notensystem')}</div>
    <div class="gruppe"><h2>A- und B-Wochen</h2>${wahl('ab', [['1', 'Ja'], ['0', 'Nein']], S.ab ? '1' : '0', 'A- und B-Wochen')}${S.ab ? `<p>Welche Woche ist gerade?</p>${wahl('anker', [['A', 'Woche A'], ['B', 'Woche B']], L.woche(S, heute()), 'Aktuelle Woche')}<p class="leise">Danach wechselt es jede Kalenderwoche.</p>` : ''}</div>
    ${S.fertig ? '' : `<div class="gruppe"><h2>Schon eingerichtet?</h2><div class="reihe">${Abgleich.moeglich() ? '<button class="knopf" data-tu="anmeldeDialog">Anmelden</button>' : ''}${backupLaden}<button class="still" data-tu="beispiel">Mit Beispieldaten ausprobieren</button></div></div>`}`;
  }
  function stFaecher() {
    const n = (a) => S.faecher.filter((f) => f.art === a).length, da = new Set(S.faecher.map((f) => f.name)), offen = Object.keys(VORSCHLAG).filter((x) => !da.has(x));
    return `<p class="leise" data-k="z">${S.faecher.length ? `${n('LK')} LK, ${n('GK')} GK, ${n('AB')} Abdecker. Tippe auf ein Fach für Raum, Kürzel und Farbe.` : 'Tippe deine Fächer an. Danach legst du LK, GK oder Abdecker fest.'}</p>
    <div data-k="l">${S.faecher.map((f) => `<div class="fachzeile" data-k="${esc(f.id)}" data-raus style="${farbe(f)}"><button data-tu="fach" data-id="${esc(f.id)}"><span class="punkt">${esc(f.name)}</span> <span class="leise">${esc(raum(f))}</span></button>${wahl('art:' + f.id, [['LK', 'LK'], ['GK', 'GK'], ['AB', 'Abd.']], f.art, 'Kursart ' + f.name)}</div>`).join('')}</div>
    <div class="vorschlaege" data-k="v">${offen.map((x) => `<button data-k="${x}" data-tu="fachDazu" data-wert="${x}">${x}</button>`).join('')}</div>
    <form data-k="f" data-form="fach"><div class="reihe"><input id="fneu" name="name" class="breit" maxlength="40" autocomplete="off" aria-label="Anderes Fach" placeholder="Anderes Fach"><button class="knopf">Hinzufügen</button></div></form>`;
  }
  function stZeiten() {
    const z = S.zeiten, t = L.zeiten(S), feld = (k, name, min, max) => `<label class="feld">${name}<input id="z-${k}" type="number" inputmode="numeric" min="${min}" max="${max}" value="${z[k]}" data-zeit="${k}"></label>`;
    return `<div class="raster"><label class="feld">Beginn<input id="z-start" type="time" value="${z.start}" data-zeit="start"></label>${feld('laenge', 'Stunde in min', 10, 180)}${feld('stunden', 'Stunden am Tag', 1, L.MAX_STUNDEN)}</div>
    <div>${t.map((x, i) => `<div class="pause" data-k="p${i}"><b>${i + 1}</b><span>${L.uhr(x.von)} bis ${L.uhr(x.bis)}</span>${i < t.length - 1 ? `<label>Pause<input id="p${i}" type="number" inputmode="numeric" min="0" max="180" value="${z.pausen[i]}" data-pause="${i}">min</label>` : ''}</div>`).join('')}</div>`;
  }
  function stPlan() {
    const w = S.ab ? ui.woche ?? 'A' : 'A';
    return `<div class="planteil"><div class="leiste">${S.ab ? wahl('woche', [['A', 'Woche A'], ['B', 'Woche B']], w, 'Woche') : ''}<span class="leise">${hinweisBearbeiten(w)}</span>${w === 'B' ? '<button class="still" data-tu="kopiereA">Woche A neu kopieren</button>' : ''}</div>${stifte()}${raster(w)}</div>`;
  }
  function stFrei() {
    const l = [...S.frei].sort((a, b) => a.von.localeCompare(b.von));
    return `<p class="leise" data-k="t">${S.land ? `Ferien und Feiertage für ${LAENDER[S.land]} sind bis Sommer 2030 dabei.` : 'Ohne Bundesland kennt die App keine Ferien.'} Bewegliche Ferientage und andere freie Tage trägst du hier ein. Du kannst das auch später machen.</p>
    <div data-k="l">${l.map((f) => `<div class="zeile" data-k="${esc(f.id)}" data-raus><div class="mitte"><strong>${esc(f.name)}</strong><p class="leise">${L.kurzDatum(f.von)}${f.bis > f.von ? ' bis ' + L.kurzDatum(f.bis) : ''}${L.datum(f.bis).getFullYear()}</p></div><button class="still" data-tu="freiWeg" data-id="${esc(f.id)}" aria-label="${esc(f.name)} löschen">Löschen</button></div>`).join('')}</div>
    <form data-k="f" data-form="frei"><div class="raster"><label class="feld">Von<input id="fv" name="von" type="date" required></label><label class="feld">Bis (freiwillig)<input id="fb" name="bis" type="date"></label></div><label class="feld">Name<input id="fnn" name="name" maxlength="40" placeholder="Beweglicher Ferientag"></label><div><button class="knopf">Hinzufügen</button></div></form>`;
  }

  // ---------- Dialog und Meldung ----------
  const D = $('#dialog');
  let antwort = null;
  function dialog(html) {
    if (!D.open) { D.innerHTML = html; return D.showModal(); }
    const neu = document.createElement('dialog'); neu.innerHTML = html; gleicheAb(D, neu);
  }
  function zu() { const r = antwort; antwort = null; D.close(); r?.(false); }
  D.addEventListener('cancel', (e) => { e.preventDefault(); zu(); });
  D.addEventListener('close', () => { if (!D.open && antwort) zu(); });
  D.addEventListener('click', (e) => { if (e.target === D) zu(); });
  function frage(titel, text, ja) {
    return new Promise((r) => { dialog(`<h2>${esc(titel)}</h2><p>${esc(text)}</p><div class="reihe"><button class="haupt" data-tu="ja">${esc(ja)}</button><button class="knopf" data-tu="zu">Abbrechen</button></div>`); antwort = r; });
  }
  let meldeZeit;
  function melde(text, rueck) {
    const m = $('#meldung'); m.textContent = text;
    if (rueck) { const b = document.createElement('button'); b.textContent = 'Rückgängig'; b.onclick = () => { m.classList.remove('da'); rueck(); }; m.append(b); }
    m.classList.add('da'); clearTimeout(meldeZeit); meldeZeit = setTimeout(() => m.classList.remove('da'), rueck ? 7000 : 4000);
  }
  // Löschen mit Rückgängig: merkt sich nur die entfernten Einträge, spätere Änderungen bleiben erhalten.
  function entferne(liste, test, text) {
    const weg = S[liste].filter(test); S[liste] = S[liste].filter((x) => !test(x)); sichere();
    melde(text, () => { S[liste] = [...S[liste], ...weg.filter((x) => !x.fach || L.fach(S, x.fach))]; sichere(); });
  }

  function stundeDialog(tag, fid, r) {
    const f = L.fach(S, fid), a = L.ausfall(S, tag, fid);
    dialog(`<div><h2>${esc(f.name)}</h2><p class="leise">${wann(tag)}, ab ${L.uhr(L.zeiten(S)[r].von)}${f.raum ? ', ' + esc(raum(f)) : ''}</p></div>${wahl(`ausfall:${tag}:${fid}:${r}`, [['', 'Normal'], ['aus', 'Entfall'], ['ver', 'Vertretung']], a?.art ?? '', 'Status')}${a?.art === 'ver' ? `<label class="feld">Notiz<input id="notiz" maxlength="60" value="${esc(a.notiz)}" data-notiz="${tag}|${esc(fid)}" placeholder="z. B. Raum 101"></label>` : ''}<form data-form="aufgabe"><label class="feld" for="hd">Hausaufgabe eintragen</label><input id="hd" name="text" maxlength="500" autocomplete="off" placeholder="z. B. S. 114, Nr. 2"><input type="hidden" name="fach" value="${esc(fid)}"><div class="reihe"><button class="haupt">Eintragen</button><button type="button" class="knopf" data-tu="zu">Schließen</button></div></form>`);
  }
  function fachDialog(f) {
    dialog(`<form data-form="fachAendern"><input type="hidden" name="id" value="${esc(f.id)}"><label class="feld">Fach<input name="name" maxlength="40" required value="${esc(f.name)}"></label><div class="raster"><label class="feld">Kürzel<input name="kurz" maxlength="4" required value="${esc(f.kurz)}"></label><label class="feld">Raum<input name="raum" maxlength="20" value="${esc(f.raum)}"></label></div><div class="feld">Farbe<div class="farben">${FARBEN.map((c, i) => `<button type="button" style="--f:${c}" data-tu="farbe" data-id="${esc(f.id)}" data-wert="${c}" aria-label="Farbe ${i + 1}" aria-pressed="${c === f.farbe}"></button>`).join('')}</div></div>${S.stil === 'schlicht' ? '<p class="leise">Farben siehst du, wenn du in den Einstellungen „Farbig“ wählst.</p>' : ''}<div class="reihe"><button class="haupt">Speichern</button><button type="button" class="still rot" data-tu="fachWeg" data-id="${esc(f.id)}">Fach löschen</button></div></form>`);
  }
  function neuesFach(name) {
    const n = name.trim(); if (!n) return;
    if (S.faecher.some((f) => f.name.toLowerCase() === n.toLowerCase())) return melde(`${n} ist schon dabei.`);
    const genutzt = new Set(S.faecher.map((f) => f.kurz)), kurz = [VORSCHLAG[n], n.slice(0, 2), n.slice(0, 3), n.slice(0, 4)].find((k) => k && !genutzt.has(k)) ?? n.slice(0, 2);
    const bunt = FARBEN.find((c) => !S.faecher.some((f) => f.farbe === c)) ?? FARBEN[S.faecher.length % FARBEN.length];
    S.faecher.push({ id: L.id(), name: n, kurz, art: 'GK', raum: '', farbe: bunt, gewicht: 50 }); sichere();
  }

  // ---------- Aktionen ----------
  const wechsle = (seite) => { ui.seite = seite; ui.bearbeiten = false; zeichne(); $('main').scrollTop = 0; };
  const geheZu = (i) => { ui.richtung = i >= ui.schritt ? 1 : -1; ui.schritt = i; if (i === 3) ui.woche = 'A'; zeichne(); $('main').scrollTop = 0; };
  const TU = {
    zu, ja() { const r = antwort; antwort = null; zu(); r?.(true); },
    seite: (d) => wechsle(d.wert),
    woche(d) { ui.woche = d.wert; zeichne(); },
    bearbeiten() { ui.woche = gezeigteWoche().w; ui.bearbeiten = !ui.bearbeiten; zeichne(); },
    stift(d) { ui.stift = d.wert; zeichne(); },
    zelle(d) {
      const w = !S.ab ? 'A' : ui.woche ?? 'A', neu = stift() || null, t = S.plan[w][d.d];
      t[d.r] = t[d.r] === neu ? null : neu;
      if (w === 'B') S.bEigen = true; else if (!S.bEigen) S.plan.B = structuredClone(S.plan.A); // B folgt A, bis man B selbst ändert
      sichere();
    },
    async kopiereA() { if (S.bEigen && !(await frage('Woche A neu kopieren?', 'Deine Änderungen in Woche B werden überschrieben.', 'Kopieren'))) return; S.plan.B = structuredClone(S.plan.A); S.bEigen = false; sichere(); },
    stunde: (d) => stundeDialog(d.tag, d.fach, +d.r),
    ausfall(d, arg) { const [tag, fid, r] = arg, k = `${tag}|${fid}`; if (d.wert) S.ausfall[k] = { art: d.wert, notiz: '' }; else delete S.ausfall[k]; sichere(); stundeDialog(tag, fid, +r); },
    leeren() { const n = S.aufgaben.filter((a) => a.erledigt).length; entferne('aufgaben', (a) => a.erledigt, `${n} ${n === 1 ? 'Hausaufgabe' : 'Hausaufgaben'} entfernt.`); },
    klausurWeg: (d) => entferne('klausuren', (k) => k.id === d.id, 'Klausur gelöscht.'),
    klausurNeu() { dialog(`<h2>Klausur eintragen</h2><form data-form="klausur">${auswahlFach('kf')}<label class="feld">Datum<input name="tag" type="date" required min="${heute()}"></label><div class="raster"><label class="feld">Von Stunde<input name="von" type="number" inputmode="numeric" min="1" max="${L.MAX_STUNDEN}"></label><label class="feld">Bis Stunde<input name="bis" type="number" inputmode="numeric" min="1" max="${L.MAX_STUNDEN}"></label><label class="feld">Raum<input name="raum" maxlength="20"></label></div><div class="reihe"><button class="haupt">Eintragen</button><button type="button" class="knopf" data-tu="zu">Abbrechen</button></div></form>`); },
    hilfe() { ui.hilfe = !ui.hilfe; zeichne(); },
    async kopieren() { try { await navigator.clipboard.writeText(kiText()); melde('Text kopiert.'); } catch { melde('Kopieren klappt hier nicht. Markiere den Text und kopiere ihn von Hand.'); } },
    note(d) { const n = S.noten.find((x) => x.id === d.id), f = L.fach(S, n.fach); dialog(`<div><h2>${esc(f.name)}: ${kurzNote(n.wert)}${S.noten6 ? '' : ' Punkte'}</h2><p class="leise">${n.art === 's' ? 'Schriftlich' : 'Mündlich'}, eingetragen am ${L.datum(n.tag).toLocaleDateString('de')}</p></div><div class="reihe"><button class="knopf" data-tu="zu">Schließen</button><button class="still rot" data-tu="noteWeg" data-id="${esc(n.id)}">Note löschen</button></div>`); },
    noteWeg(d) { zu(); entferne('noten', (n) => n.id === d.id, 'Note gelöscht.'); },
    stil(d) { S.stil = d.wert; sichere(); }, modus(d) { S.modus = d.wert; sichere(); },
    noten6(d) { S.noten6 = d.wert === '1'; sichere(); }, ab(d) { S.ab = d.wert === '1'; ui.woche = null; sichere(); },
    anker(d) { S.anker = { tag: heute(), woche: d.wert }; ui.woche = null; sichere(); },
    schritt(d) { ui.seite = 'einrichtung'; geheZu(+d.wert); }, schrittFertig: () => { ui.woche = null; wechsle('mehr'); },
    zurueck: () => geheZu(ui.schritt - 1),
    weiter() { if (ui.schritt < SCHRITTE.length - 1) return geheZu(ui.schritt + 1); S.fertig = true; ui.woche = null; ui.seite = 'plan'; sichere(); },
    beispiel() { S = beispielStand(); ui.seite = 'plan'; sichere(); },
    fach: (d) => fachDialog(L.fach(S, d.id)), fachDazu: (d) => neuesFach(d.wert),
    art(d, [id]) { L.fach(S, id).art = d.wert; sichere(); },
    farbe(d, _, knopf) { L.fach(S, d.id).farbe = d.wert; for (const b of knopf.parentNode.children) b.setAttribute('aria-pressed', b === knopf); sichere(); },
    async fachWeg(d) {
      const f = L.fach(S, d.id), n = ['aufgaben', 'noten', 'klausuren'].reduce((a, k) => a + S[k].filter((x) => x.fach === f.id).length, 0) + [...S.plan.A, ...S.plan.B].flat().filter((x) => x === f.id).length;
      zu(); if (n && !(await frage(`${f.name} löschen?`, 'Stunden, Hausaufgaben, Klausuren und Noten in diesem Fach verschwinden mit.', 'Löschen'))) return;
      S.faecher = S.faecher.filter((x) => x.id !== f.id); S = L.pruefe(S, heute()); sichere(); // pruefe räumt alles ohne Fach weg
    },
    freiWeg: (d) => entferne('frei', (f) => f.id === d.id, 'Freier Tag gelöscht.'),
    backup() {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' })); a.download = `myschool-backup-${heute()}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    },
    async allesWeg() {
      if (!(await frage('Alle Daten löschen?', Abgleich.konto() ? 'Du wirst abgemeldet und dieses Gerät wird geleert. Die Daten in deinem Konto bleiben.' : 'Stundenplan, Hausaufgaben und Noten sind dann weg. Ohne Backup lässt sich das nicht zurückholen.', 'Alles löschen'))) return;
      Abgleich.abmelden(); S = L.neuerStand(heute()); ui.schritt = 0; ui.seite = 'plan'; ui.woche = null; sichere();
    },
    abgleichen() { abgleichText = 'Wird abgeglichen …'; zeichne(); jetztAbgleichen(); },
    abmelden() { Abgleich.abmelden(); zeichne(); melde('Abgemeldet. Die Daten bleiben auf diesem Gerät.'); },
    async kontoWeg() { if (!(await frage('Konto löschen?', 'Konto und hochgeladene Daten werden gelöscht. Auf diesem Gerät bleibt alles erhalten.', 'Konto löschen'))) return; try { await Abgleich.loeschen(); melde('Konto gelöscht.'); } catch (e) { melde(e.message); } zeichne(); },
    anmeldeDialog: () => dialog(`<h2>Anmelden</h2>${kontoFormular()}`),
  };

  const FORM = {
    aufgabe(d, form) {
      const text = d.text.trim(); if (!text) return $('[name=text]', form).focus();
      S.aufgaben.push({ id: L.id(), fach: d.fach, text, seit: heute(), bis: null, erledigt: false }); ui.fachNeu = d.fach; form.reset(); if (D.open) { zu(); melde('Hausaufgabe eingetragen.'); } sichere();
    },
    klausur(d) { const n = (x) => (x ? +x : null), von = n(d.von); S.klausuren.push({ id: L.id(), fach: d.fach, tag: d.tag, von, bis: von ? Math.max(von, n(d.bis) ?? von) : null, raum: d.raum.trim(), datei: false }); zu(); sichere(); },
    note(d, form) {
      const w = Number(d.wert.trim().replace(',', '.')), ok = d.wert.trim() && (S.noten6 ? w >= 1 && w <= 6 : Number.isInteger(w) && w >= 0 && w <= 15);
      if (!ok) { melde(S.noten6 ? 'Gib eine Note von 1 bis 6 ein.' : 'Gib ganze Punkte von 0 bis 15 ein.'); return $('[name=wert]', form).focus(); }
      S.noten.push({ id: L.id(), fach: d.fach, art: d.art, wert: w, tag: heute() }); $('[name=wert]', form).value = ''; sichere();
    },
    fach(d, form) { neuesFach(d.name); form.reset(); },
    fachAendern(d) { Object.assign(L.fach(S, d.id), { name: d.name.trim() || 'Fach', kurz: d.kurz.trim() || '?', raum: d.raum.trim() }); zu(); sichere(); },
    frei(d, form) { if (!L.gueltig(d.von)) return; const bis = L.gueltig(d.bis) ? d.bis : d.von; if (bis < d.von) return melde('„Bis“ liegt vor „Von“.'); S.frei.push({ id: L.id(), von: d.von, bis, name: d.name.trim() || 'Beweglicher Ferientag' }); form.reset(); sichere(); },
    async konto(d, form, knopf) {
      const neu = knopf?.value === 'neu', ks = form.querySelectorAll('button'); ks.forEach((b) => { b.disabled = true; });
      try {
        await (neu ? Abgleich.registrieren : Abgleich.anmelden)(d.name, d.passwort);
        if (!neu) {
          const fern = await Abgleich.hole(); if (D.open) zu();
          // Zwei fertige Pläne ohne gemeinsamen Ursprung lassen sich nicht sinnvoll mischen, also entscheidet der Mensch.
          if (fern && (!S.fertig || await frage('Welcher Stand soll gelten?', 'In deinem Konto liegt schon ein Stand. Er ersetzt die Daten auf diesem Gerät. Bei „Abbrechen“ bleibt alles, wie es ist, und du wirst abgemeldet.', 'Stand aus dem Konto nehmen'))) { S = L.pruefe(fern.stand, heute()); ui.seite = 'plan'; ui.woche = null; } else if (fern) { Abgleich.abmelden(); return zeichne(); }
        }
        if (D.open) zu();
        schreibe(); zeichne(); await jetztAbgleichen(); melde(neu ? 'Konto angelegt.' : 'Angemeldet.');
      } catch (e) { Abgleich.abmelden(); melde(e.message); zeichne(); } finally { ks.forEach((b) => { b.disabled = false; }); }
    },
  };
  const DATEI = {
    klausuren(t) {
      if (!S.faecher.length) throw new Error('Trag zuerst deine Fächer ein.');
      const { neu, raus } = L.leseKlausuren(S, t); if (!neu.length && raus.length) throw new Error(`Keine Klausur passt zu deinen Fächern. ${raus[0]}.`);
      S.klausuren = [...S.klausuren.filter((k) => !k.datei), ...neu]; sichere();
      if (raus.length) dialog(`<h2>${neu.length} Klausuren übernommen</h2><p>${raus.length} nicht übernommen:</p><ul style="margin:0;padding-left:20px">${raus.slice(0, 40).map((x) => `<li>${esc(x)}</li>`).join('')}</ul><div><button class="haupt" data-tu="zu">Verstanden</button></div>`); else melde(`${neu.length} Klausuren übernommen.`);
    },
    async backup(t) {
      let neu; try { neu = L.pruefe(JSON.parse(t), heute()); } catch { throw new Error('Das ist kein MySchool-Backup.'); }
      if (S.faecher.length && !(await frage('Backup laden?', 'Es ersetzt alle Daten auf diesem Gerät.', 'Ersetzen'))) return;
      S = neu; ui.seite = 'plan'; ui.woche = null; ui.schritt = 0; sichere(); melde('Backup geladen.');
    },
  };

  document.addEventListener('click', (e) => {
    const k = e.target.closest('[data-tu]'); if (!k || k.type === 'checkbox') return;
    const [tu, ...arg] = k.dataset.tu.split(':'); TU[tu](k.dataset, arg, k);
  });
  document.addEventListener('submit', (e) => { e.preventDefault(); FORM[e.target.dataset.form](Object.fromEntries(new FormData(e.target)), e.target, e.submitter); });
  document.addEventListener('change', async (e) => {
    const t = e.target, d = t.dataset;
    if (d.tu === 'abhaken') { S.aufgaben.find((a) => a.id === d.id).erledigt = t.checked; sichere(); }
    else if ('land' in d) { S.land = t.value; sichere(); }
    else if (d.zeit === 'start') { if (t.value) { S.zeiten.start = t.value; sichere(); } }
    else if (d.zeit || d.pause) { const n = Math.min(+t.max, Math.max(+t.min, Math.round(+t.value) || 0)); t.value = n; if (d.zeit) S.zeiten[d.zeit] = n; else S.zeiten.pausen[d.pause] = n; sichere(); }
    else if (d.notiz) { const a = S.ausfall[d.notiz]; if (a) { a.notiz = t.value.trim(); sichere(); } }
    else if (t.name === 'fach' && t.form?.dataset.form === 'aufgabe') { ui.fachNeu = t.value; t.blur(); zeichne(); }
    else if (d.datei) { const f = t.files[0]; t.value = ''; if (f) try { await DATEI[d.datei](await f.text()); } catch (x) { melde(x.message); } }
  });
  document.addEventListener('input', (e) => { const g = e.target.dataset.gewicht; if (g) { L.fach(S, g).gewicht = +e.target.value; sichere(); } });

  // ---------- Beispiel ----------
  function beispielStand() {
    const s = L.neuerStand(heute()), h = heute();
    const f = [['ma', 'Mathe', 'LK', '204'], ['en', 'Englisch', 'LK', '112'], ['bi', 'Biologie', 'LK', 'B03'], ['de', 'Deutsch', 'GK', '115'], ['ge', 'Geschichte', 'GK', '208'], ['ph', 'Physik', 'GK', 'P01'], ['ku', 'Kunst', 'GK', 'K02'], ['sp', 'Sport', 'GK', 'Halle'], ['re', 'Religion', 'AB', '117'], ['if', 'Informatik', 'AB', 'PC1']];
    s.faecher = f.map(([id, name, art, r], i) => ({ id, name, kurz: VORSCHLAG[name], art, raum: r, farbe: FARBEN[i], gewicht: 50 }));
    const plan = (z) => z.map((t) => [...t.split(' ').map((x) => (x === '-' ? null : x)), ...Array(L.MAX_STUNDEN)].slice(0, L.MAX_STUNDEN).map((x) => x ?? null));
    s.plan.A = plan(['ma ma de de bi bi', 'en en ge ge ma - ku ku', 'ph ph en en de re', 'bi bi ma ma if if sp sp', 'ge en re ph bi']);
    s.plan.B = plan(['ma ma de de bi bi', 'en en ge ge ma', 'ph ph en en de de', 'bi bi ma ma if if sp sp', 'ge en ge ph bi']);
    s.bEigen = s.fertig = true; s.zeiten.start = '07:50';
    let morgen = L.plus(h, 1); const dran = L.amTag(s, morgen)[0]?.fach ?? 'ma', a = (fach, text, erledigt = false) => s.aufgaben.push({ id: L.id(), fach, text, seit: h, bis: null, erledigt });
    a(dran, 'Arbeitsblatt fertig machen'); a('ma', 'S. 112, Nr. 4 a bis c'); a('de', 'Gedichtanalyse, Einleitung schreiben', true); a('ge', 'Quelle M3 lesen'); a('ku', 'Skizzenbuch mitbringen');
    let t = h; for (const x of ['bi', 'en', 'ma', 'de']) { t = L.naechste(s, x, t); const b = L.amTag(s, t).find((y) => y.fach === x); s.klausuren.push({ id: L.id(), fach: x, tag: t, von: b.r + 1, bis: b.r + b.n, raum: L.fach(s, x).raum, datei: false }); t = L.plus(t, 4); }
    for (const [x, sch, m] of [['ma', [11, 9], [12, 10]], ['en', [13], [12, 13]], ['bi', [8], [11]], ['de', [10], [9, 11]], ['ge', [], [12]], ['ph', [7], [9]], ['ku', [], [13]], ['sp', [], [14]], ['re', [], [11]]]) for (const [art, l] of [['s', sch], ['m', m]]) for (const wert of l) s.noten.push({ id: L.id(), fach: x, art, wert, tag: h });
    return s;
  }

  // ---------- Start ----------
  S = lade() ?? (globalThis.MYSCHOOL_BEISPIEL ? beispielStand() : L.neuerStand(heute()));
  zeichne();
  planeAbgleich(0);
  let tagZuletzt = heute();
  setInterval(() => { // Uhr: nur das Nötige auffrischen, bei neuem Tag alles
    if (heute() !== tagZuletzt || (ui.seite === 'plan' && !ui.bearbeiten)) { tagZuletzt = heute(); zeichne(); }
  }, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { zeichne(); planeAbgleich(0); } });
  addEventListener('online', () => planeAbgleich(0));
  addEventListener('storage', (e) => { if (e.key === PLATZ && e.newValue) { S = lade() ?? S; zeichne(); } }); // zweiter offener Tab
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', zeichne);
  matchMedia('(max-width: 760px)').addEventListener('change', zeichne);
  try { // fehlt in eingebetteten Vorschauen und beim Öffnen als Datei
    navigator.serviceWorker?.register('sw.js').catch(() => {});
    navigator.storage?.persist?.().catch(() => {});
  } catch { /* geht auch ohne */ }
})();
