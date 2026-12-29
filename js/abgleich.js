// Abgleich zwischen Geräten über Firebase (Auth + Firestore, direkt per REST, ohne Zusatzpakete).
// Aus dem Passwort entstehen auf dem Gerät zwei Schlüssel: einer zum Anmelden, einer zum Verschlüsseln.
// Der zweite verlässt das Gerät nie. In der Datenbank liegt deshalb nur unlesbarer Text.
(function (g) {
  const PLATZ = 'myschool.konto', C = () => g.MYSCHOOL_FIREBASE;
  const b64 = (u) => { let s = ''; for (const x of new Uint8Array(u)) s += String.fromCharCode(x); return btoa(s); };
  const un64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const konto = () => { try { return JSON.parse(localStorage.getItem(PLATZ)); } catch { return null; } };
  const merke = (k) => (k ? localStorage.setItem(PLATZ, JSON.stringify(k)) : localStorage.removeItem(PLATZ));
  let marke = null; // Zugangsmarke nur im Speicher: {token, bis}

  const TEXTE = { EMAIL_EXISTS: 'Diesen Benutzernamen gibt es schon.', INVALID_LOGIN_CREDENTIALS: 'Benutzername oder Passwort stimmt nicht.', INVALID_PASSWORD: 'Benutzername oder Passwort stimmt nicht.', EMAIL_NOT_FOUND: 'Benutzername oder Passwort stimmt nicht.', TOO_MANY_ATTEMPTS_TRY_LATER: 'Zu viele Versuche. Warte ein paar Minuten.' };
  async function ruf(url, opt = {}) {
    let r;
    try { r = await fetch(url, opt); } catch { throw Object.assign(new Error('Keine Verbindung. Deine Änderungen sind auf diesem Gerät gespeichert.'), { netz: true }); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const c = j.error?.message ?? ''; throw Object.assign(new Error(TEXTE[c.split(' ')[0]] ?? `Der Abgleich hat nicht geklappt (${r.status}).`), { status: r.status, code: j.error?.status ?? c }); }
    return j;
  }
  const post = (url, daten) => ruf(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(daten) });
  const auth = (was, daten) => post(`${C().authUrl ?? 'https://identitytoolkit.googleapis.com'}/v1/accounts:${was}?key=${C().apiKey}`, daten);
  const wurzel = () => `projects/${C().projectId}/databases/(default)/documents`;
  const db = (pfad) => `${C().dbUrl ?? 'https://firestore.googleapis.com'}/v1/${wurzel()}${pfad}`;
  const dok = (uid) => db(`/staende/${uid}`);

  async function schluessel(name, passwort) {
    const e = new TextEncoder(), roh = await crypto.subtle.importKey('raw', e.encode(passwort), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode('myschool:' + name), iterations: 400000 }, roh, 512);
    return { anmeldung: b64(bits.slice(0, 32)), geheim: b64(bits.slice(32)) };
  }
  const aes = (k) => crypto.subtle.importKey('raw', un64(k), 'AES-GCM', false, ['encrypt', 'decrypt']);
  async function verschluessle(k, stand) {
    const iv = crypto.getRandomValues(new Uint8Array(12)), c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(k), new TextEncoder().encode(JSON.stringify(stand)));
    return b64(iv) + '.' + b64(c);
  }
  async function entschluessle(k, text) {
    const [iv, c] = text.split('.');
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(iv) }, await aes(k), un64(c))));
  }

  function pruefeName(name) {
    const n = name.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(n)) throw new Error('Der Benutzername braucht 3 bis 30 Zeichen: Buchstaben ohne Umlaute, Zahlen, Punkt, Strich.');
    return n;
  }
  async function einloggen(was, name, passwort) {
    const n = pruefeName(name);
    if (passwort.length < 8) throw new Error('Das Passwort braucht mindestens 8 Zeichen.');
    const k = await schluessel(n, passwort);
    // Firebase kennt nur E-Mail-Adressen. ".invalid" ist dafür reserviert und gehört niemandem.
    const r = await auth(was, { email: `${n}@myschool.invalid`, password: k.anmeldung, returnSecureToken: true });
    marke = { token: r.idToken, bis: Date.now() + r.expiresIn * 1000 - 60000 };
    merke({ name: n, uid: r.localId, refresh: r.refreshToken, geheim: k.geheim, basis: null });
  }
  async function token() {
    if (marke && marke.bis > Date.now()) return marke.token;
    const r = await post(`${C().tokenUrl ?? 'https://securetoken.googleapis.com'}/v1/token?key=${C().apiKey}`, { grant_type: 'refresh_token', refresh_token: konto().refresh });
    marke = { token: r.id_token, bis: Date.now() + r.expires_in * 1000 - 60000 };
    const k = konto(); if (k) merke({ ...k, refresh: r.refresh_token });
    return marke.token;
  }
  const kopf = async () => ({ Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' });
  async function hole() {
    const k = konto();
    try { const d = await ruf(dok(k.uid), { headers: await kopf() }); return { stand: await entschluessle(k.geheim, d.fields.daten.stringValue), zeit: d.updateTime }; } catch (e) { if (e.status === 404) return null; throw e; }
  }
  async function schreibe(stand, zeit) {
    const k = konto(), name = `${wurzel()}/staende/${k.uid}`, fields = { daten: { stringValue: await verschluessle(k.geheim, stand) } };
    // Die Bedingung lehnt das Schreiben ab, wenn ein anderes Gerät dazwischen gespeichert hat.
    await ruf(db(':commit'), { method: 'POST', headers: await kopf(), body: JSON.stringify({ writes: [{ update: { name, fields }, currentDocument: zeit ? { updateTime: zeit } : { exists: false } }] }) });
  }

  // lies() gibt den aktuellen Stand der App, setze(stand) übernimmt den zusammengeführten.
  let laeuft = null;
  async function abgleichen(lies, setze) {
    for (let versuch = 0; ; versuch++) {
      const uid = konto().uid, start = lies(), fern = await hole();
      const ziel = fern ? Logik.vereine(konto().basis, start, fern.stand) : start;
      try { if (!fern || !Logik.gleich(ziel, fern.stand)) await schreibe(ziel, fern?.zeit); } catch (e) {
        if (versuch < 3 && ['FAILED_PRECONDITION', 'ALREADY_EXISTS', 'ABORTED'].includes(e.code)) continue; // anderes Gerät war schneller
        throw e;
      }
      if (konto()?.uid !== uid) return;
      // Während des Abgleichs kann weiter getippt worden sein.
      const jetzt = lies(), neu = Logik.vereine(start, jetzt, ziel);
      merke({ ...konto(), basis: ziel });
      if (!Logik.gleich(neu, jetzt)) setze(neu);
      return;
    }
  }

  g.Abgleich = {
    moeglich: () => !!C()?.apiKey && !!C()?.projectId, konto, hole,
    registrieren: (n, p) => einloggen('signUp', n, p), anmelden: (n, p) => einloggen('signInWithPassword', n, p),
    abmelden() { marke = null; merke(null); },
    async loeschen() {
      const k = konto(); await ruf(dok(k.uid), { method: 'DELETE', headers: await kopf() });
      await auth('delete', { idToken: await token() }); this.abmelden();
    },
    // Nie zwei Abgleiche gleichzeitig.
    abgleichen(lies, setze) { laeuft = (laeuft ?? Promise.resolve()).catch(() => {}).then(() => (konto() ? abgleichen(lies, setze) : null)); return laeuft; },
  };
})(globalThis);
