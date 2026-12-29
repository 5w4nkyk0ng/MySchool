# MySchool

**App öffnen: https://5w4nkyk0ng.github.io/MySchool/**

Schulplaner für den Browser: Stundenplan mit A- und B-Wochen, Hausaufgaben, Klausuren und Noten. Läuft auf Handy, Tablet und Laptop, nach dem ersten Öffnen auch offline.

## Eine eigene Kopie veröffentlichen

1. Auf GitHub ein öffentliches Repository anlegen und alle Dateien aus diesem Ordner hochladen.
2. Im Repository **Settings → Pages** öffnen. Bei „Source“ **Deploy from a branch** wählen, darunter den Branch `main` und den Ordner `/ (root)`, dann speichern.
3. Nach ein paar Minuten steht dort der Link, meist `https://DEIN-NAME.github.io/REPO-NAME/`. Den schickst du deinen Freunden.

Änderungen am Repository kommen bei allen an, wenn sie die App das nächste Mal mit Internet öffnen.

## Als App installieren

- **iPhone und iPad:** Link in Safari öffnen, Teilen, „Zum Home-Bildschirm“.
- **Android:** Link in Chrome öffnen, Menü, „App installieren“.
- **Laptop:** In Chrome oder Edge auf das Installieren-Symbol in der Adresszeile klicken.

## Klausurenplan als Datei

Unter „Klausuren → Klausurenplan laden“ nimmt die App eine `.json`-Datei:

```json
{
  "klausuren": [
    { "fach": "Mathe", "kurs": "LK", "datum": "2027-01-14", "von": 3, "bis": 4, "raum": "204" }
  ]
}
```

`fach` ist der Name oder das Kürzel aus der Einrichtung. `datum` geht auch als `14.01.2027`. `kurs` (LK, GK oder Abdecker), `von`, `bis` und `raum` dürfen fehlen. Eine Datei für die ganze Stufe funktioniert: Jeder bekommt nur die Klausuren seiner Fächer, mit `kurs` auch getrennt nach LK und GK. In der App steht außerdem ein fertiger Text, mit dem eine KI einen fotografierten Plan umwandelt.

## Abgleich zwischen Geräten einschalten

Ohne diesen Schritt bleiben alle Daten auf dem jeweiligen Gerät. Für Konten braucht es ein Firebase-Projekt:

1. Auf [console.firebase.google.com](https://console.firebase.google.com) ein Projekt anlegen. Google Analytics wird nicht gebraucht.
2. **Authentication** öffnen, starten und bei den Anmeldemethoden **E-Mail/Passwort** aktivieren.
3. **Firestore Database** anlegen, im Produktionsmodus und mit einem Standort in Europa. Unter **Regeln** den Inhalt von `firestore.rules` einfügen und veröffentlichen.
4. In den **Projekteinstellungen** eine Web-App hinzufügen. `apiKey` und `projectId` in `firebase-config.js` eintragen und hochladen. Diese beiden Werte sind nicht geheim, den Zugriff regeln die Regeln aus Schritt 3.

Was dabei gespeichert wird:

- Firebase kennt den Benutzernamen (als erfundene Adresse `name@myschool.invalid`) und sieht wie jeder Server die IP-Adresse.
- Stundenplan, Hausaufgaben und Noten werden vor dem Hochladen auf dem Gerät verschlüsselt. Auch wer das Firebase-Projekt verwaltet, kann sie nicht lesen.
- Ein vergessenes Passwort lässt sich deshalb nicht zurücksetzen. Dann hilft nur ein Gerät, auf dem die Daten noch liegen, oder ein Backup.

Wer das für andere betreibt, ist für den Datenschutz verantwortlich und sollte seinen Freunden sagen, was gespeichert wird.

## Entwickeln

Es gibt keinen Build-Schritt. `js/logik.js` rechnet, `js/app.js` zeichnet die Oberfläche, `js/abgleich.js` spricht mit Firebase.

```
python3 -m http.server   # App unter http://localhost:8000
node --test              # Tests der Logik
```

## Quellen

- Ferien und Feiertage in `js/ferien.js`: [OpenHolidays API](https://github.com/openpotato/openholidaysapi.data), Lizenz ODbL 1.0, Stand Dezember 2026, reicht bis Sommer 2030. Bewegliche Ferientage und Sonderregeln für Inseln fehlen.
- Schrift: Hanken Grotesk, SIL Open Font License (`schrift/LICENSE.txt`).
- Der übrige Code steht unter der MIT-Lizenz.
