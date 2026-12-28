# ♟️ Schachverein Rheinfelden – Dokumentation & CSV-Handbuch

Dieses Handbuch erklärt die Architektur der Website sowie alle Formatierungen, Typen und Besonderheiten für die Eingabe in die CSV-Dateien im Ordner `/data/`.

**Grundprinzip:** Die Website kommt komplett ohne Datenbank und ohne Backend aus. Sämtliche Inhalte stehen in CSV-Dateien, die sich in Excel, LibreOffice oder Google Sheets bearbeiten lassen. Wer eine Zeile ändert, ändert die Website.

---

## 📋 Inhaltsverzeichnis

**Grundlagen**
1. [Projektstruktur & lokaler Start](#1-projektstruktur--lokaler-start)
2. [Allgemeine Regeln für CSV-Dateien](#2-allgemeine-regeln-für-csv-dateien)
3. [Texte schreiben (Text oder HTML)](#3-texte-schreiben-text-oder-html)
4. [Bildergalerien mit Beschriftungen](#4-bildergalerien-mit-beschriftungen)

**Inhalte**

5. [Vereinsinfos, Footer & Heute-Anzeige (`info.csv`)](#5-vereinsinfos-footer--heute-anzeige-infocsv)
6. [Neuigkeiten & Berichte (`news.csv`)](#6-neuigkeiten--berichte-newscsv)
7. [Termine & Kalender (`events.csv`)](#7-termine--kalender-eventscsv)
8. [Turniere (`tournaments.csv`)](#8-turniere-tournamentscsv)
9. [Eigene Seiten (`pages.csv`)](#9-eigene-seiten-pagescsv)
10. [Menü-Steuerung & Reihenfolge](#10-menü-steuerung--reihenfolge)
11. [Mediathek (`media.csv`)](#11-mediathek-mediacsv)
12. [Mannschaften & Spieler (`teams.csv` & `players.csv`)](#12-mannschaften--spieler-teamscsv--playerscsv)
13. [Vorstand (`members.csv`)](#13-vorstand-memberscsv)
14. [Jugend (`youth.csv`)](#14-jugend-youthcsv)
15. [Zitate (`quotes.csv`)](#15-zitate-quotescsv)
16. [Stimmen aus der Community (`guestbook.csv`)](#16-stimmen-aus-der-community-guestbookcsv)

**Technisches**

17. [Liga-Center & Ergebnisdaten](#17-liga-center--ergebnisdaten)
18. [Turnier-Anmeldungen (`anmeldungen.csv`)](#18-turnier-anmeldungen-anmeldungencsv)
19. [Externe CSV-Quellen verknüpfen (`sources.csv`)](#19-externe-csv-quellen-verknüpfen-sourcescsv)
20. [Bestenliste (`bestenliste.csv`)](#20-bestenliste-bestenlistecsv)
21. [Online-Turniere auf Lichess (`online-turniere.csv`)](#21-online-turniere-auf-lichess-online-turnierecsv)
22. [Live-Event von Lichess (`liveevent.link` in `info.csv`)](#22-live-event-von-lichess-liveeventlink-in-infocsv)
23. [Taktik-Training (Taktik-Leiter, Taktik-Sprint, Bestenliste)](#23-taktik-training-taktik-leiter-taktik-sprint-bestenliste)
24. [Vereins-Zeitreise (`js/zeitreise.js`)](#24-vereins-zeitreise-jszeitreisejs)

---

## 1. Projektstruktur & lokaler Start

```
/
├── index.html            Startseite (News, Termine, Mannschaften, Turniere …)
├── news-archive.html     Vollständiges Nachrichtenarchiv mit Suche & Datumsfilter
├── events-archive.html   Terminarchiv
├── mediathek.html        Mediathek
├── liga-center.html      Tabellen, Runden & Spieler-Formkurven
├── bestenliste.html      Ewige Rangliste aller Mannschaftspartien
├── youth.html            Jugendseite
├── 404.html              Fehlerseite
├── CNAME                 Domain-Zuordnung für GitHub Pages
│
├── css/style.css         Gesamtes Design (Hell-/Dunkelmodus)
├── js/
│   ├── shared.js         Gemeinsame Logik: Menü, Datum, CSV, Footer, Textaufbereitung
│   ├── app.js            Startseite
│   ├── news-archive.js   Nachrichtenarchiv
│   ├── events-archive.js Terminarchiv
│   ├── mediathek.js      Mediathek
│   ├── liga-center.js    Liga-Center
│   ├── bestenliste.js    Bestenliste
│   ├── youth.js          Jugendseite: Abschnitte, Jugendtermine, Jugend-News
│   ├── online-turniere.js Online-Turniere (Lichess): Serien, Gesamtwertung, Ranglisten, Partien
│   ├── ot-hinweis.js     Countdown-Reiter fürs nächste Online-Turnier (auf allen anderen Seiten)
│   ├── ot-live.js        Reiter für ein Live-Event von Lichess (z. B. WM) mit Brett
│   ├── anmeldeliste.js   Live-Anmeldeliste (z. B. Freizeit-Arena)
│   ├── taktik.js         Taktik-Training mit Rätseln von Lichess (Leiter, Sprint, Bestenliste)
│   └── chess.min.js      Schachregeln (chess.js, BSD-Lizenz) – nur für taktik.js
│
├── data/                 Alle Inhalte als CSV (siehe unten)
└── assets/               Bilder, Logos, Dateien
```

### Lokal starten

Die Seite lädt die CSV-Dateien per JavaScript. Ein Öffnen der `index.html` per Doppelklick funktioniert deshalb **nicht** – der Browser blockiert das Laden lokaler Dateien.

Stattdessen einen lokalen Server verwenden:
* **VS Code:** Erweiterung *Live Server* installieren, Rechtsklick auf `index.html` → *Open with Live Server*.
* **Python:** Im Projektordner `python -m http.server` ausführen, dann `http://localhost:8000` öffnen.

### Veröffentlichen

Das Projekt ist für **GitHub Pages** ausgelegt. Änderungen an CSV-Dateien werden nach dem Push automatisch live geschaltet. Die Datei `CNAME` enthält die verknüpfte Domain.

> **Tipp:** Nach Änderungen im Browser mit `Strg + F5` (Mac: `Cmd + Shift + R`) neu laden, damit alte Dateien aus dem Zwischenspeicher nicht weiterverwendet werden.

---

## 2. Allgemeine Regeln für CSV-Dateien

* **Trennzeichen:** Das Semikolon (`;`) trennt die Spalten.
* **Leere Felder:** Wenn ein Feld leer bleiben soll, einfach nichts zwischen die Semikolons schreiben (`;;`).
* **Mehrzeilige Texte & Semikolons im Text:** Wenn ein Text Semikolons oder Zeilenumbrüche enthält, muss der gesamte Text in doppelte Anführungszeichen gesetzt werden (`"..."`). Ein Anführungszeichen *innerhalb* eines solchen Textes wird verdoppelt (`""`).
* **Zeichensatz:** Dateien als **UTF-8** speichern, damit Umlaute korrekt erscheinen. (Die Website korrigiert gängige Umlaut-Fehler automatisch, sauber gespeichert ist aber besser.)
* **Reihenfolge der Spalten:** Nicht verändern. Neue Spalten immer **hinten** anhängen.
* **Datumsangaben:** Du bist komplett flexibel – unterstützt werden `TT.MM.JJJJ` (`15.04.2026`), `TT.MM.JJ` (`15.04.26`), kompakte Zahlenreihen (`20260415` oder `260415`), ISO-Formate (`2026-04-15`) sowie ausgeschriebene Monats- und Jahresangaben (`April 2026` oder `2026`). Auch `?` oder `TBD` sind erlaubt für „Datum noch offen".
* **Ja/Nein-Felder:** Erlaubt sind `ja`, `j`, `yes`, `1`, `true` (= ja) bzw. `nein`, `no`, `0`, `false` (= nein). Groß-/Kleinschreibung spielt keine Rolle.

---

## 3. Texte schreiben (Text oder HTML)

Du hast zwei Möglichkeiten, Texte (für Neuigkeiten in `news.csv` oder Beschreibungen in `events.csv`) zu verfassen:

### Möglichkeit A: Einfacher Text (ohne HTML-Kenntnisse)
Die Website formatiert deinen normalen Text automatisch:
* **Absätze:** Drücke einfach **zweimal Enter** (zwei Zeilenumbrüche), um einen neuen Absatz zu beginnen.
* **Einfache Zeilenumbrüche:** Ein einzelner Zeilenumbruch wird als Zeilenumbruch dargestellt.
* **Links (URLs):** Internetadressen wie `https://www.schachbund.de` oder `www.lichess.org` werden automatisch in klickbare Links umgewandelt.

### Möglichkeit B: WYSIWYG-HTML-Editoren nutzen
Wenn du Texte aufwendig formatieren möchtest (z. B. fette Zwischenüberschriften, Listen, Tabellen oder farbige Markierungen), kannst du jeden beliebigen **WYSIWYG-HTML-Editor** (z. B. Online-HTML-Editoren, Word-to-HTML, TinyMCE) verwenden.
* Kopiere den dort erzeugten HTML-Code und füge ihn direkt in die Spalte `content` ein.
* Die Website erkennt HTML-Code automatisch und stellt deine Formatierung exakt dar.
* *Hinweis bei CSV:* Wenn dein HTML-Code Semikolons (`;`) oder Anführungszeichen enthält, umschließe den gesamten Text mit doppelten Anführungszeichen (`"..."`) und verdopple innere Anführungszeichen (`""`).

### 📊 Tabellen, Bilder & Videos in der Vorschau
Auf den Kacheln der Startseite und im Archiv wird nur ein **Textausschnitt** angezeigt. Tabellen, Bilder und Videos lassen sich dort nicht sinnvoll darstellen. Die Website ersetzt sie deshalb **an genau der Stelle, an der sie im Text stehen**, durch einen kursiven Hinweis:

| Im Beitrag enthalten | Anzeige in der Vorschau |
| :--- | :--- |
| Eine Tabelle | *📊 Tabelle – zum Ansehen klicken* |
| Ein Bild | *🖼️ Bild – zum Ansehen klicken* |
| Mehrere Bilder direkt hintereinander | *🖼️ Bilder – zum Ansehen klicken* |
| Eine Galerie (Spalte `gallery`) | *🖼️ Bildergalerie – zum Ansehen klicken* |
| Ein Video / eine Einbettung | *▶️ Video – zum Ansehen klicken* |

Bildunterschriften bleiben als normaler Text erhalten. Beim Klick auf die Kachel erscheint der vollständige Beitrag samt Tabellen und Bildern im Detailfenster.

---

## 4. Bildergalerien mit Beschriftungen

In der Mediathek (`media.csv`), bei Artikeln (`news.csv`) und bei Terminen (`events.csv`) können Fotoalben hinterlegt werden.

* Trenne die Bilder mit einem Doppel-Pipe-Symbol: `||`
* Hinter jeder Bild-URL kann optional mit einem einzelnen Pipe-Symbol (`|`) eine **Bildunterschrift** stehen.

**Beispiel:**
```
https://example.com/saal.jpg | Turniersaal vor Runde 1 || https://example.com/sieger.jpg | Siegerehrung 2026
```

---

## 5. Vereinsinfos, Footer & Heute-Anzeige (`info.csv`)

Die Datei `info.csv` hat die Spalten `keyPath;value` – links der Schlüssel, rechts der Wert.

### Allgemein
* `clubName` – Name des Vereins (`Schach Rheinfelden`)
* `slogan` – Untertitel auf der Startseite
* `announcement` – Banner oben auf der Seite. *Intelligentes Verhalten:* Schliesst ein Besucher das Banner über das `×`, bleibt es dauerhaft ausgeblendet. Erst wenn du einen **neuen Text** einträgst, erscheint es automatisch wieder.
* `announcement_color` – Farbe des Banners (`gold`, `red`, `blue`, `green` oder ein eigener Farbwert wie `#7c3aed`).
* `heroMedia` – Hintergrund ganz oben (siehe unten).
* `footer.copyright` – Überschreibt den Copyright-Text im Footer.
* `contact.email` / `contact.phone` – Kontaktdaten im Footer (mehrere E-Mails mit `;` trennen – dann Feld in Anführungszeichen setzen).
* `legal.impressum` / `legal.datenschutz` – Eigene Texte für Impressum und Datenschutz. Bleiben sie leer, greifen hinterlegte Standardtexte.
* `socialLinks.lichess` / `socialLinks.chesscom` – Links zu den Vereinsteams.
* `location.name` / `location.address` – Spielort samt Google-Maps-Vorschau.

### Hero-Banner & Hintergrund-Slideshow
Das Feld `heroMedia` steuert den grossen Hintergrund oben auf der Startseite:
* **Option A – Video:** Link zu Videodateien (`.mp4`, `.webm`, `.mov`, `.m4v`, `.ogg`) oder zu YouTube & Vimeo (automatische Vollbildabdeckung ohne schwarze Ränder, auch auf dem Smartphone).
* **Option B – Einzelbild:** Link zu einer Bilddatei (z. B. `assets/hero.jpg`).
* **Option C – Automatische Slideshow:** Mehrere Bild-URLs durch Komma getrennt eintragen:
  ```csv
  heroMedia;assets/turnier1.jpg, assets/turnier2.jpg, assets/turnier3.jpg
  ```
  👉 Die Website wechselt automatisch **alle 5 Sekunden sanft überblendend** zum nächsten Bild.

### Bankverbindung
* `bank.ch` / `bank.de` – Bankverbindung für den Footer-Punkt „Bankverbindung" (Umschalter 🇨🇭 / 🇩🇪). Einfach **Klartext** in die Zelle, kein HTML nötig:
  * **Erste Zeile** = Überschrift (z. B. `Rhy-Rheinfelden (Schweiz)`).
  * **Jede weitere Zeile** = eine Angabe. Text vor dem Doppelpunkt wird automatisch fett (z. B. `IBAN: CH25 0900 0000 4001 9443 9`).
  * In Google Sheets erzeugt man Zeilenumbrüche in einer Zelle mit **Alt+Enter** (Mac: Ctrl+Option+Enter).
  * Ist nur eines der beiden Felder gefüllt, erscheint kein Umschalter. Sind **beide leer**, verschwindet der Footer-Punkt komplett.

### Trainingszeiten & Heute-Anzeige
* `training.1.group` / `training.1.time` bis `training.n....` – Dynamische Trainingszeiten (z. B. `training.1.time;Dienstags, 17:00 - 19:00 Uhr`). Aus diesen Uhrzeiten bedient sich die automatische Heute-Anzeige für den jeweiligen Wochentag.
* `training.1.country` – **Länderzugehörigkeit** der Gruppe (`DE` oder `CH`). Wichtig für die automatische Erkennung von Ferien und Feiertagen.
* `training.1.overrideText` – **Gruppenspezifische Überschreibung** (z. B. `Fällt heute aus`, wenn nur das Dienstagstraining ausfällt).
* `training.1.overrideStatus` – Farbe/Status dieser Überschreibung (`red`, `green` …).
* `showTodayStatus` – Hauptschalter für die Heute-Anzeige in der Navigationsleiste (`ja` / `nein`).
* `todayOverride` (oder `todayOverrideText`) – **Globale manuelle Überschreibung** mit höchster Priorität, z. B. `geschlossen wegen Vereinsausflug` (wird automatisch rot) oder `Spezialtraining ab 18:00 Uhr` (grün).
* `todayOverrideStatus` – Setzt Farbe/Status für den globalen Override explizit (`red`, `green`, `closed`, `open`).
* `todayClosedText` – Text, wenn heute nichts stattfindet (Vorgabe: `kein Freizeitschach`).

### 🔝 Prioritäts-Hierarchie der Heute-Anzeige
Das System bestimmt den Status in der Navigationsleiste nach folgender Reihenfolge:
1. **Global Override** (`todayOverride` in `info.csv`) – überschreibt alles.
2. **Per-Training Override** (`training.N.overrideText`) – überschreibt nur diese Gruppe.
3. **Automatische Event-Erkennung** (`events.csv`) – prüft, ob heute ein rotes Ausfall-Event für das Land der Gruppe aktiv ist.
4. **Reguläre Trainingszeit** (`training.N.time`) – zeigt die normale Uhrzeit laut Wochentag (`🟢 Heute: 17:00 - 19:00 Uhr`).

### Gästebuch-Schalter
* `guestbook.show` – Hauptschalter (`ja`/`nein`). Bei `nein` verschwindet die komplette Sektion samt Nav-Link „Stimmen".
* `guestbook.formUrl` – Sende-URL für das Formular. Bleibt sie leer, läuft das Formular im Testmodus.
* `guestbook.fieldName` / `fieldOrigin` / `fieldMessage` – Feldnamen des Zielformulars (z. B. Google Forms).

### Kontaktformular
Im Footer jeder Seite steht der Knopf **„✉️ Nachricht schreiben"**; das Formular öffnet als Fenster. Der Besucher wählt eine der Adressen aus `contact.email`. Ein Link mit `?kontakt` (z. B. `https://schach-rheinfelden.com/?kontakt`) öffnet das Formular direkt.
* `contact.email` – Die wählbaren Empfänger, mit `;` getrennt. Nur diese Adressen können angeschrieben werden.
* `contact.formUrl` – URL der Web-App aus `apps-script/Kontakt.gs` (Einrichtung steht oben in der Datei). Bleibt sie leer, öffnet das Formular stattdessen das E-Mail-Programm des Besuchers mit fertigem Text.

---

## 6. Neuigkeiten & Berichte (`news.csv`)

```csv
id;date;category;title;author;color;image;content;gallery;bildImModal;bildAlsHintergrund
```

* `id` – Eindeutige Nummer des Artikels.
* `date` – Datum des Artikels.
* `category` – Kategorie-Badges, kommagetrennt (z. B. `Verein, Turnier`). Daraus entstehen automatisch die Filterknöpfe.
* `title` – Titel der Nachricht.
* `author` – Autor (z. B. `Vorstand`).
* `color` – Optionale Akzentfarbe der Karte (z. B. `#d4af37`, `red` oder leer für Standardgold).
* `image` – URL oder Pfad zum Hauptbild.
* `content` – Vollständiger Text oder HTML-Code (siehe Abschnitt 3).
* `gallery` – Optionale Bildergalerie (mit `||` getrennt, siehe Abschnitt 4).
* `bildImModal` – `ja` zeigt das Hauptbild zusätzlich gross im Detailfenster. Statt `ja` geht auch `oben`, `unten` oder eine Prozentzahl wie `15%`: Dann zeigt das Fenster einen anderen Ausschnitt (0 % = oberer Bildrand, 100 % = unterer). Praktisch bei Hochformaten, damit das Gesicht statt des Bauchs zu sehen ist – die Kachel bleibt unverändert.
* `bildAlsHintergrund` – `ja` legt das Bild als Hintergrund über die ganze Kachel (Text erscheint weiss darüber).

> **Kachelhöhe:** Steht eine Kachel **ohne Bild** neben einer **mit Bild**, füllt ihr Text den zusätzlichen Platz automatisch aus, statt Leerraum zu lassen.

---

## 7. Termine & Kalender (`events.csv`)

```csv
id;date;endDate;time;endTime;category;color;title;author;location;locationUrl;image;gallery;content;bildImModal
```

* `id` – Eindeutige Nummer des Termins.
* `date` – Startdatum (alle Formate aus Abschnitt 2, auch `?` / `TBD`).
* `endDate` – Optionales Enddatum, ideal für mehrtägige Turniere. Erscheint kompakt in der Datumsbox (z. B. `11.–13. SEP`).
* `time` – Startuhrzeit (z. B. `13:45`). Kann leer bleiben oder Text wie `Ganztägig` enthalten.
* `endTime` – Optionale Enduhrzeit. Leer lassen, wenn die Dauer unbekannt ist – dann erscheint nur die Startzeit.
* `category` – Kategorien kommagetrennt (z. B. `SMM, Rhy 1`).
  * **Länder-Tags (`DE`, `CH`):** Trägst du zusätzlich ein Länderkürzel ein (z. B. `Freizeit, DE`), verknüpft die Website den Termin automatisch mit den passenden Trainingsgruppen aus `info.csv`.
* `color` – Optionale Akzentfarbe der Terminkachel.
  * **🔴 Automatische Ausfallerkennung:** Betrifft ein Termin das heutige Datum und ist die Farbe `red` (oder ein roter Farbcode) **oder** enthält der Titel die Wörter `kein` und `Schach`, wechselt die Heute-Anzeige automatisch auf `🔴 Heute: kein Schach`.
  * Gilt das Event nur für `DE`, bleibt das Schweizer Training unberührt – und umgekehrt.
  * Ohne Länderkürzel gilt der Ausfall für den ganzen Verein.
* `title` – Titel des Termins.
* `author` – Optionale Turnierleitung / Ansprechpartner.
* `location` – Ort des Termins.
* `locationUrl` – Link zu Google Maps / OpenStreetMap.
* `image` / `gallery` – Optionales Bild bzw. Fotogalerie.
* `content` – Ausführliche Beschreibung, Zeitplan oder Links.
* `bildImModal` – `ja` zeigt das Bild zusätzlich gross im Detailfenster. Auch `oben`, `unten` oder `15%` für einen anderen Ausschnitt (siehe News).

> Termine ab heute erscheinen unter **Anstehende Termine**; vergangene lassen sich im Archiv einsehen. Jeder Termin kann einzeln oder gesammelt als **Kalenderdatei (.ics)** heruntergeladen werden.

### 🗓️ Ansichten im Terminarchiv

Das Terminarchiv (`events-archive.html`) bietet zwei Darstellungen, umschaltbar über die beiden Knöpfe rechts neben den Filtern. In der Kachelansicht sind die Termine **nach Monaten** gruppiert und je Monat lückenlos zusammengeschoben: Jede Kachel kommt in die Spalte, die gerade am weitesten oben endet, ein späterer Termin steht darum nie höher als ein früherer. Mehrtägiges, das schon begonnen hat, steht unter *Läuft bereits*, Termine ohne Datum am Schluss unter *Termin noch offen*.

| Ansicht | Eignung |
| :--- | :--- |
| **Kachelansicht** (Standard) | Einzelne Termine im Detail lesen, mit Bild und Beschreibung. |
| **Zeitleistenansicht** | Überblick über einen längeren Zeitraum – wann sich Termine häufen, überschneiden oder Lücken lassen. |

Beide Ansichten zeigen dieselbe Auswahl: Kategorie-Filter, Suche und Datumsfilter wirken auf beide gleichermassen.

#### Wie die Zeitleiste liest

* **Balkenlänge = Dauer.** Ein eintägiger Termin erscheint als kurzer Punkt, ein mehrtägiges Turnier (Spalte `endDate`) als durchgehender Balken über den gesamten Zeitraum.
* **Farbe = Spalte `color`.** Termine gleicher Farbe werden in einer gemeinsamen Spur gebündelt. So bleiben zusammengehörige Reihen – etwa alle SMM-Runden – auf einer Linie beieinander. Termine ohne eigene Farbe erhalten ein neutrales Grau.
* **Stapelung.** Überschneiden sich Termine zeitlich, rücken sie übereinander statt sich zu verdecken. Die längsten Balken liegen unten, kurze weiter oben.
* **Senkrechte Linie „Heute".** Markiert den heutigen Tag. Sie erscheint nur, wenn das aktuelle Datum im dargestellten Zeitraum liegt – bei einem reinen Vergangenheitsfilter also nicht.
* **Beschriftung der Zeitachse.** Die Skala passt sich der Spannweite an: bis eineinhalb Jahre einzelne Monate, darüber Quartale, ab fünf Jahren nur noch Jahreszahlen. So bleiben die Beschriftungen auch bei einem grossen Archiv lesbar.

#### Bedienung

* **Maus:** Fahren über einen Balken zeigt Datum und Titel, ein Klick öffnet das Detailfenster.
* **Touch:** Der erste Tipper zeigt die Beschriftung, der zweite öffnet das Detailfenster.
* **Tastatur:** Mit `Tab` von Termin zu Termin, `Enter` oder `Leertaste` öffnet das Detailfenster, `Esc` schliesst eine offene Beschriftung.

> **Termine ohne festes Datum** (`?` oder `TBD` in der Spalte `date`) lassen sich nicht auf einer Zeitachse verorten und erscheinen deshalb nur in der Kachelansicht. Enthält die Auswahl ausschliesslich solche Termine, weist die Zeitleiste darauf hin.

---

## 8. Turniere (`tournaments.csv`)

```csv
id;name;description;image;bildImModal;link;linkText;content;showInMenu;kategorie;sortierung;kategorieSortierung
```

* `id` – Eindeutige Nummer des Turniers.
* `name` – Kurzer Anzeigename auf der Karte, im Menü und im Detailfenster (z. B. `AJGP`, `SMM`).
* `description` – Fliesstext, der auf der Kartenrückseite und im Detailfenster unter dem Titel erscheint. **Tipp:** Bei Abkürzungen hier den vollen Namen einführen, z. B. *„Der Aargauer Jugendschach-Grand-Prix (AJGP) ist die Turnierserie …"*.
* `image` – Optionales Logo/Bild als Kartenhintergrund.
* `bildImModal` – `ja` zeigt das Bild zusätzlich gross im Detailfenster. Auch `oben`, `unten` oder `15%` für einen anderen Ausschnitt (siehe News).
* `link` / `linkText` – Ziel und Beschriftung des Knopfes auf der Kartenrückseite.
* `content` – Ausführlicher Inhalt des Detailfensters (Text oder HTML).
* `showInMenu` – `ja` nimmt das Turnier in die Navigationsleiste auf (siehe Abschnitt 10).
* `kategorie` – Untermenü, in dem der Link erscheinen soll (z. B. `Turniere`).
* `sortierung` / `kategorieSortierung` – Reihenfolge im Menü (siehe Abschnitt 10).

### Darstellung
Die Turniere erscheinen als **Karten in einem Raster**, die sich beim Überfahren umdrehen und die Beschreibung zeigen. Statt seitlich zu scrollen, lädt ein Knopf darunter weitere Turniere nach:

| Ansicht | Karten pro Reihe | Karten pro Klick |
| :--- | :--- | :--- |
| Desktop (breit) | 4 | 8 (2 Reihen) |
| Laptop | 3 | 6 (2 Reihen) |
| Tablet | 2 | 8 (4 Reihen) |
| Handy | 1 | 6 (6 Reihen) |

Der Knopf sagt jeweils, wie viele Turniere dazukommen (z. B. *„8 weitere Turniere anzeigen"*), darunter steht der Gesamtstand (*„8 von 17 Turnieren"*). Sind alle sichtbar, klappt *„Weniger anzeigen"* wieder ein.

---

## 9. Eigene Seiten (`pages.csv`)

Mit `pages.csv` legst du zusätzliche Unterseiten an, ohne eine neue HTML-Datei zu erstellen.

```csv
id;title;content;showInMenu;url;kategorie;sortierung;kategorieSortierung
```

* `id` – Kurzname ohne Leerzeichen (z. B. `open-ascona`). Die Seite ist danach über `index.html?page=open-ascona` erreichbar.
* `title` – Titel der Seite und Beschriftung im Menü.
* `content` – Inhalt der Seite (Text oder HTML).
* `showInMenu` – `nein` blendet den Menüpunkt aus, die Seite bleibt über den Link erreichbar. Leer oder `ja` = sichtbar.
* `url` – Optionaler **direkter Link** statt einer erzeugten Seite (z. B. `liga-center.html`). Ist er gefüllt, wird `content` ignoriert.
* `kategorie` / `sortierung` / `kategorieSortierung` – Menüposition (siehe Abschnitt 10).

---

## 10. Menü-Steuerung & Reihenfolge

Die Navigationsleiste baut sich automatisch auf: aus fest eingebauten Punkten sowie aus allen Einträgen in `pages.csv` und `tournaments.csv`, bei denen `showInMenu` auf `ja` steht.

### Wohin kommt ein Eintrag?
* **Mit `kategorie`** (z. B. `Turniere`) → erscheint im gleichnamigen Untermenü. Existiert es noch nicht, wird es angelegt.
* **Ohne `kategorie`** → erscheint als einzelner Link direkt in der obersten Menüleiste.

Turniere haben keine eigene Seite, sondern öffnen das **Detailfenster** des Turniers. Auf der Startseite geschieht das ohne Neuladen.

### Reihenfolge festlegen
Zwei Zahlenspalten steuern die Position. **Kleinere Zahl = weiter vorne.** Leere Felder wandern ans Ende.

| Spalte | Steuert |
| :--- | :--- |
| `sortierung` | Position **innerhalb** eines Untermenüs |
| `kategorieSortierung` | Position der **Kategorie** bzw. des Einzellinks in der obersten Leiste |

Die fest eingebauten Menüpunkte haben folgende Werte – daran orientierst du dich beim Einsortieren:

| Position | Menüpunkt | Wert |
| :--- | :--- | :--- |
| 1 | Aktuelles | 10 |
| 2 | Verein | 20 |
| 3 | Turniere | 30 |
| 4 | Mediathek | 40 |

**Beispiele:**
* Liga-Center soll zwischen Turniere und Mediathek → `kategorieSortierung` = `35`.
* Ein Turnier soll im Untermenü ganz oben stehen → `sortierung` = `5` (der Punkt *Turnier-Übersicht* hat fest die `1`).

> **Empfehlung:** In Zehnerschritten nummerieren (10, 20, 30). So lässt sich später mühelos etwas dazwischenschieben, ohne alles neu zu vergeben.

> **Bei Gleichstand** entscheidet die Ladereihenfolge (erst `pages.csv`, dann `tournaments.csv`). Wer eine eindeutige Reihenfolge will, vergibt unterschiedliche Zahlen.

> **Doppelte Namen:** Existiert ein Menüpunkt mit gleichem Titel oder Link bereits, wird der zweite Eintrag übersprungen. Das verhindert Dubletten, wenn ein Turnier zugleich eine eigene Seite in `pages.csv` besitzt.

---

## 11. Mediathek (`media.csv`)

```csv
id;title;date;category;type;color;url;description;thumbnail;author;emoji
```

* `id` – Eindeutige Nummer.
* `title` – Titel des Eintrags.
* `date` – Datum.
* `category` – Kategorie für die Filterknöpfe (z. B. `Training`, `Turnier`).
* `type` – Bestimmt Icon und Verhalten (siehe Tabelle unten).
* `color` – Optionale Akzentfarbe.
* `url` – Ziel-Link, Video-Link oder Bild-URL. Bei Galerien mehrere Bilder mit `||` trennen.
* `description` – Kurzbeschreibung auf der Karte.
* `thumbnail` – Vorschaubild der Karte.
* `author` – Optionale Quelle / Urheber.
* `emoji` – Optionales eigenes Badge statt des Standard-Icons.

### Unterstützte Typen in der Spalte `type`

| Typ (`type`) | Icon | Verhalten beim Klick |
| :--- | :--- | :--- |
| `webseite`, `website`, `link`, `extern`, `tool` | 🌐 Webseite | Öffnet die Webseite in einem **neuen Browser-Tab**. |
| `youtube` | ▶️ YouTube | Öffnet den YouTube-Player im **Video-Fenster** auf der Seite. |
| `vimeo` | 🟦 Vimeo | Öffnet den Vimeo-Player im Fenster. |
| `bild`, `image`, `foto` | 🖼️ Bild | Öffnet eine Grossansicht des Bildes. |
| `galerie`, `gallery`, `bilder` | 🖼️ Galerie | Öffnet ein Album zum Durchblättern. |
| `pdf`, `dokument`, `doc` | 📄 Dokument | Öffnet das PDF in einem neuen Tab. |
| `taktik`, `puzzle`, `training` | ♟️ Taktik | Badge für Schach-Taktiken und Trainingsseiten. |
| `lichess` | ♘ Lichess | Für Lichess-Studien oder Partien. |

---

## 12. Mannschaften & Spieler (`teams.csv` & `players.csv`)

### `teams.csv`
```csv
id;name;country;league
```
* `id` – Kurzname ohne Leerzeichen (z. B. `rhy1`).
* `name` – Anzeigename (z. B. `Rhy 1`). **Muss exakt** mit der Spalte `Team` in `players.csv` übereinstimmen.
* `country` – Land mit Flagge (z. B. `🇨🇭 Schweiz`).
* `league` – Spielklasse (z. B. `SMM / SGM`).

> **Reihenfolge:** Die Abfolge der Mannschaftssektionen richtet sich **zu 100 % nach der Zeilenreihenfolge in `teams.csv`**. Zeilen verschieben genügt.

### `players.csv` – Zuordnung & Datenschutz
* **Mannschaftszuordnung (`Team`):** Exakter Mannschaftsname aus `teams.csv`. Bei mehreren Mannschaften kommagetrennt (z. B. `Rhy 1, Rhy 2`).
* **Sichtbarkeit über die 2. Zeile (`ja` / `nein`):** Direkt unter der Kopfzeile steht eine Konfigurationszeile:
  * **`ja`** (oder leer) → Spalte wird öffentlich angezeigt und in Filter/Durchschnitte einbezogen.
  * **`nein`** → Spalte wird **vollständig ausgeblendet** (z. B. interne Notizen, Telefonnummern).
  * **`nein` unter `name`** → **automatischer Datenschutz-Modus**: Namen werden zu Initialen gekürzt (*Max Mustermann* → *M. M.*).

### Dynamische Wertungszahlen (ELO, DWZ & mehr)
* **Automatische Erkennung:** Spalten wie `ELO`, `DWZ`, `FIDE`, `SSB`, `Rating`, `Blitz`, `Rapid`, `Classic`, `Zahl`, `NWZ` oder `Punkte` werden automatisch als Wertungszahlen erkannt.
* **Keine Verwechslung mit Metadaten:** Spalten wie *Geburtsjahr*, *Alter*, *PLZ*, *Telefon* oder *Nummer* werden strikt gefiltert und **niemals** als Wertung berechnet.
* **Mannschaftsdurchschnitte:** Für jede erkannte Wertungszahl berechnet die Website den Mannschaftsdurchschnitt (`Ø ELO`, `Ø DWZ`).

### Ansichten & Filter
* **Schwebende Kartenansicht:** Interaktive Spieler-Kacheln, per Maus/Touch bewegbar, mit Zoom. Über die Legenden-Knöpfe nach Mannschaft filterbar.
* **Listenansicht:** Alle Spieler nach Mannschaften gegliedert, mit Sortier-Dropdown (*Alphabetisch*, *Nach ELO*, *Nach DWZ* …).
* **Schieberegler:** Über das Dropdown wählst du die Wertung, zwei Punkte auf einer Linie legen den Bereich fest. Die Skala passt sich automatisch an den höchsten Wert an.
* **Spieler-Detailfenster:** Klick auf eine Karte öffnet Avatar, Titel, Mannschafts-Badges und alle freigegebenen Daten.

---

## 13. Vorstand (`members.csv`)

```csv
Name;Role;Email;Image;Schweiz;Deutschland;ELO
ja;ja;ja;ja;ja;ja;nein
```

Wie bei `players.csv` steuert die **2. Zeile** die Sichtbarkeit jeder Spalte (`ja` / `nein`).

* `Name` – Name (bei `nein` in Zeile 2 automatisch als Initialen).
* `Role` – Funktion (z. B. `Präsident`, `Jugendleiter`).
* `Email` – Kontaktadresse.
* `Image` – Porträtbild. Fehlt es, erzeugt die Website automatisch einen Avatar aus den Initialen.
* `Schweiz` / `Deutschland` – `ja` ordnet die Person dem jeweiligen Land zu. Daraus entstehen die Filterknöpfe 🇨🇭 / 🇩🇪.
* Weitere eigene Spalten erscheinen automatisch auf der Kartenrückseite.

> Der Eintrag `offen` oder `vakant` als Name kennzeichnet eine unbesetzte Position und erhält ein neutrales Fragezeichen-Bild.

---

## 14. Jugend (`youth.csv`)

Inhalte der Jugendseite (`youth.html`).

```csv
id;title;content;icon
```
* `id` – Kurzname des Abschnitts (z. B. `training`, `liga`, `schulen`).
* `title` – Überschrift des Abschnitts.
* `content` – Text oder HTML (Listen mit `<ul><li>…</li></ul>` sind hier üblich).
* `icon` – Emoji als Symbol (z. B. `♟️`, `⚔️`, `🏫`).
* `image` – *freiwillig:* Bild der Kachel.

**Jugendtermine und Jugend-News** stehen automatisch unter dem ersten Abschnitt. Es genügt, dass in `events` bzw. `news` in der Spalte `category` das Wort **`Jugend`** steht, auch zusammen mit anderen (`Jugend, Turnier`). Gezeigt werden bis zu vier kommende Termine und die drei neuesten Beiträge. Steht weniger als zwei an, folgen unter *Zuletzt* die letzten beiden Termine. Die Farbe aus der Spalte `color` und das Bild aus `image` werden übernommen. Beiträge und Termine öffnen sich auf der Seite selbst. *Alle ansehen* führt ins Archiv mit vorgewähltem Filter: `news-archive.html?kategorie=Jugend`, `events-archive.html?kategorie=Jugend` (geht mit jeder Kategorie). Skript: `js/youth.js`.

---

## 15. Zitate (`quotes.csv`)

Auf der Startseite erscheint bei jedem Aufruf ein zufälliges Schachzitat.

```csv
author;role;text;status
```
* `author` – Urheber (z. B. `Emanuel Lasker`).
* `role` – Optionale Ergänzung (z. B. `2. Schachweltmeister`).
* `text` – Das Zitat selbst.
* `status` – **Interne Notiz zur Quellenlage**, wird auf der Website *nicht* angezeigt (z. B. `✅ belegt`, `❓ nicht verifizierbar`).

---

## 16. Stimmen aus der Community (`guestbook.csv`)

Die Startseite zeigt ein **Testimonial-Carousel**, das zufällige Grüsse sanft ein- und ausblendet (Wechsel alle 8 Sekunden, Pause bei Maus-Hover). Über den Knopf **„✍️ Nachricht schreiben"** können Besucher selbst etwas hinterlassen.

```csv
id;date;name;origin;message;show
```
* `id` – Eindeutige Nummer.
* `date` – Datum.
* `name` – Name des Verfassers (leer = `Anonym`).
* `origin` – Optionale Herkunft (z. B. `Gastmannschaft SMM`).
* `message` – Die Nachricht (wird sicher als reiner Text dargestellt).
* `show` – `ja` = sichtbar, `nein` = ausgeblendet ohne Löschen (Moderation).

Steuerung über `info.csv`: siehe Abschnitt 5 (`guestbook.show`, `guestbook.formUrl`).

Das Formular ist durch ein unsichtbares Honeypot-Feld und eine Zeitprüfung gegen Spam-Bots geschützt.

---

## 17. Liga-Center & Ergebnisdaten

Das **Liga-Center** (`liga-center.html`) hat drei Ansichten: **Tabelle** (Stand nach jeder Runde, abspielbar, Verlauf und Kreuztabelle), **Runden** (Begegnungen mit Brettern) und **Spieler** (Rangliste mit Spielerfenster). Es speist sich aus vier Dateien – zwei für die Schweiz (SSB), zwei für Deutschland (BSV).

* Oben stehen unsere Mannschaften der neusten Saison jedes Wettbewerbs. Was „unser“ ist, steht in `info.csv` unter `ligacenter.eigeneTeams` (Namensteile, mit Komma getrennt).
* Datum und Ort kommender Runden stammen aus `events.csv`: Kategorie `SGM, Rhy 1`, Titel mit `R4`. Fehlt der Termin, fehlt nur das Datum.
* Bei den Brettern markiert eine Zahl besondere Resultate: grün ein **Sieg** gegen mindestens 100 Elo mehr, orange ein **Remis** gegen mindestens 200 Elo mehr (der Pfeil zeigt, wem es gelang). Berechnet aus den Elo-Zahlen der Partie; Grenzen oben in `liga-center.js` (`UEBER_SIEG`, `UEBER_REMIS`).
* **Rang:** Mannschaftspunkte, dann Einzelpunkte. Sind beide gleich, teilen sich die Mannschaften den Rang (1, 2, 2, 4).
* Eine neue Saison erscheint von selbst, sobald ihre Zeilen in den CSV-Dateien stehen.

### Mannschaftsergebnisse: `ssb_spiele.csv` / `bsv_spiele.csv`
```csv
Turnier;Saison;Liga;Runde;Heimteam;Gastteam;MP_Heim;MP_Gast;EP_Heim;EP_Gast
```
* `Turnier` – Wettbewerb (`SMM`, `SGM`, `BMM`).
* `Saison` – Jahr (z. B. `2025`).
* `Liga` – Spielklasse (z. B. `3. Liga - Nordwest 2`).
* `Runde` – Rundennummer.
* `Heimteam` / `Gastteam` – Mannschaftsnamen.
* `MP_Heim` / `MP_Gast` – Mannschaftspunkte.
* `EP_Heim` / `EP_Gast` – Einzel-/Brettpunkte.

### Einzelergebnisse: `ssb_brett_details.csv` / `bsv_brett_details.csv`
```csv
Turnier;Saison;Liga;Runde;Brett;Team_Weiss;Weiss;Elo_Weiss;Team_Schwarz;Schwarz;Elo_Schwarz;Ergebnis
```
* `Brett` – Brettnummer.
* `Team_Weiss` / `Weiss` / `Elo_Weiss` – Mannschaft, Spielername und Wertung (Weiss).
* `Team_Schwarz` / `Schwarz` / `Elo_Schwarz` – dasselbe für Schwarz.
* `Ergebnis` – Ausgang der Partie (z. B. `1 - 1`, `2 - 0`, `0 - 2`).

### Kurzfassung auf der Startseite

Der Bereich **„Auf einen Blick“** in `index.html` zeigt links unsere Mannschaften der laufenden Saisons (Rang, Form, letztes Resultat, nächste Begegnung), rechts ein Mini-Rennen als Verweis zur Zeitreise. Ist alles gespielt, stehen dort die Schlussstände. Liegt ein Termin zurück und das Resultat fehlt noch, heisst es „Resultat folgt“.

> `js/liga-center.js`, `js/bestenliste.js` und `js/taktik.js` sind auch in **`index.html`** eingetragen (`data-skripte="…?v=…"`). Bei einer neuen Version dort mitziehen. Geladen werden sie erst beim Hinscrollen.

### Links auf eine bestimmte Ansicht

Alles Eingestellte steht in der Adresszeile: Neu laden behält die Ansicht, „Link kopieren“ verschickt sie. Ungültige Angaben werden ignoriert.

| Parameter | Bedeutung |
|---|---|
| `turnier`, `saison`, `liga` | Welche Liga; `?turnier=SMM` allein führt zur neusten Saison und unserer Mannschaft (so sind die Knöpfe in `tournaments.csv` verlinkt) |
| `ansicht` | `runden` oder `spieler`; ohne = Tabelle |
| `stand`, `team`, `bild=kreuz` | Tabelle nach Runde …, hervorgehobene Mannschaft, Kreuztabelle; ohne `stand` immer der aktuelle Stand |
| `runde`, `spiel` | Runde (oder `alle`) und Heimteam der aufgeklappten Begegnung |
| `sort`, `suche`, `nur=1` | Spielerliste sortieren (`quote`, `partien`, `elo`), durchsuchen, nur unsere |
| `spieler`, `spielerteam` | Spielerfenster offen |

---

## 18. Turnier-Anmeldungen (`anmeldungen.csv`)

Für Turniere mit Online-Anmeldung (z. B. Freizeit-Arena) zeigt die Turnierseite eine **Live-Anmeldeliste**. Die Datei wird üblicherweise automatisch aus einem Google-Formular befüllt.

```csv
Zeitstempel;E-Mail-Adresse;Wie sieht es mit deiner Teilnahme aus?;Vorname;Nachname;Team (optional);Team-Logo URL (optional);Anmerkung (optional)
```

* **Doppelte Anmeldungen** derselben E-Mail-Adresse werden automatisch zusammengeführt – es zählt der **neueste** Eintrag. So können Teilnehmende ihre Zusage nachträglich ändern.
* Die Antwort auf die Teilnahmefrage steuert das Statussymbol: beginnt sie mit `ja` → 🟢 Dabei, mit `nein` → 🔴 Absage, sonst ⚪ Offen.
* Die Liste lässt sich nach Status, Name, Team und Anmeldedatum sortieren sowie durchsuchen.
* **Das Skript steckt in `js/anmeldeliste.js`** (in `index.html` eingebunden) und startet von selbst, sobald eine Seite die Liste enthält (`<tbody id="turnier-list-tbody">`). In der `pages`-Zelle steht nur das HTML der Liste – **kein `<script>`-Block** mehr. Früher stand das Skript in der Zelle; der visuelle Editor entfernt `<script>`-Blöcke beim Speichern, danach blieb die Liste auf „Lade Anmeldungen…" stehen und der Knopf zum Formular tat nichts.
* Doppelte Einträge werden über **E-Mail und Name** zusammengeführt: Eltern können mehrere Kinder unter derselben Adresse anmelden, eine erneute Anmeldung mit gleichem Namen ersetzt nur den eigenen Eintrag.
* Anderes Formular? Am Knopf `data-formular="https://docs.google.com/forms/…/viewform"` ergänzen.

---

## 19. Externe CSV-Quellen verknüpfen (`sources.csv`)

Möchtest du eine Datei extern hosten (z. B. als veröffentlichte Google-Tabelle), trägst du den Link hier ein:

```csv
filename;source;description
media.csv;https://example.com/meine-mediathek.csv;Mediathek Fotos und Videos
```

* `filename` – Name der lokalen Datei, die ersetzt werden soll.
* `source` – Vollständige URL zur externen CSV. **Bleibt sie leer, wird die lokale Datei aus `/data/` geladen.**
* `description` – Notiz zur Datei (nur zur Orientierung, ohne Wirkung auf die Website).

**Nützlich zu wissen:**
* Ist die externe Quelle nicht erreichbar oder liefert sie kein gültiges CSV, greift die Website automatisch auf die lokale Datei zurück – die Seite bleibt also funktionsfähig.
* Externe Tabellen mit **Komma** als Trennzeichen werden automatisch erkannt und umgewandelt.
* Bei Google Sheets die Tabelle über *Datei → Freigeben → Im Web veröffentlichen* als **CSV** veröffentlichen und diesen Link eintragen.

---

## 20. Bestenliste (`bestenliste.csv`)

Die Seite **Bestenliste** (`bestenliste.html`) ist die ewige Rangliste des Mannschaftsschachs: jede Partie, die für Rhy 1, Rhy 2, Rhf 1 oder Rhf 2 gespielt wurde, seit 2006.

### Woher die Zahlen kommen

Gepflegt werden sie **nicht** hier, sondern im separaten Statistik-Dokument mit den Blättern `Rhy1`, `Rhy2`, `Rhf1` und `Rhf2`. Dort steht je Mannschaft eine breite Matrix: links der Name mit seinen Summen, rechts eine Spalte je gespielter Runde.

Das Apps Script `Bestenliste.gs` faltet diese Matrix ins Langformat und schreibt sie ins Blatt `bestenliste`:

> **♟️ Schach Rheinfelden → 🏆 Bestenliste → 🔄 Aus Statistik holen**
>
> Danach das Blatt wie gewohnt über **🚀 GitHub Upload** veröffentlichen.

Der Punkt **👁️ Vorschau** zeigt vorher an, wie viele Saisons je Blatt erkannt wurden, ohne etwas zu ändern – sinnvoll, nachdem im Statistik-Dokument eine neue Saison angefügt wurde.

### Aufbau der Datei

```csv
Name;Team;Liga;Saison;Jahr;Punkte;Partien;Siege;Remis;Niederlagen;Resultate
Hyötylä, Tapio;Rhy 1;SGM;07/08;2008;3.5;7;2;3;2;1,0.5,0,1,0.5,0.5,0
```

* `Name` – **`Nachname, Vorname`**, genau wie im Statistik-Dokument. Die Website dreht das für die Anzeige um.
* `Team` – `Rhy 1`, `Rhy 2`, `Rhf 1` oder `Rhf 2` (Schreibweise wie in `players.csv`).
* `Liga` – `SGM`, `SMM` oder `BMM`.
* `Saison` – Etikett aus dem Quellblatt, z. B. `07/08` oder `26`.
* `Jahr` – Jahr, in dem die Saison **endet** (siehe unten). Danach wird sortiert und gefiltert.
* `Punkte` … `Niederlagen` – Bilanz dieser einen Saison.
* `Resultate` – die Einzelergebnisse der Runden, komma­getrennt: `1` Sieg, `0.5` Remis, `0` Niederlage, leer = nicht gespielt. Daraus rechnet die Seite Siegesserien und die Rundenpunkte im Spielerfenster.

**Eine Zeile je Spieler, Mannschaft, Liga und Saison** – bewusst keine fertigen Gesamtsummen. Nur so lässt sich die Liste nach Mannschaft, Wettbewerb und Saison ausschneiden; eine vorberechnete Summe wäre für genau eine Ansicht richtig.

### Reihenfolge und Platzierung

**Gleichstand** entscheidet je Spalte der Massstab, der in ihrem Sinn „besser" heisst:

| Sortiert nach | bei Gleichstand zuerst |
| :--- | :--- |
| Punkte | **weniger** Partien – 30 aus 40 ist mehr Leistung als 30 aus 60 |
| Partien | mehr Punkte |
| Erfolg | **mehr** Partien – 75 % aus 40 wiegen schwerer als 75 % aus 4 |
| Siege | weniger Partien |

Dreht man die Sortierrichtung um, dreht sich auch dieser zweite Massstab mit.

**Die Platzierung** wird vergeben, *bevor* die Suche greift. Wer den eigenen Namen eintippt, sieht deshalb seinen echten Platz (`12.`) und nicht `1.`. Der Zähler rechts zeigt dann `1 von 103`.

Filter wie Mannschaft, Wettbewerb, Saison, Mindestpartien und der Mitglieder-Schalter bestimmen dagegen, **wer überhaupt gewertet wird** – sie verändern die Platzierung also sehr wohl. Podest, Vereinsbilanz und Rekordtafel bleiben von der Suche ebenfalls unberührt.

### Die Vereinsbilanz oben

Die vier Zahlen – Spieler, Partien, Punkte, Saisons – beziehen sich immer auf **genau die Personen, die gerade gewertet werden**. Auch „👥 Nur heutige Mitglieder" und die Mindestzahl an Partien gehen also mit: Blendest du die Ehemaligen aus, sinken nicht nur die Spieler, sondern auch die Partien und Punkte.

Das war zunächst anders – die Bilanz zählte alle gefilterten Zeilen, weil diese beiden Filter je Person greifen statt je Zeile. Vier Zahlen nebeneinander, von denen eine etwas anderes meint als die drei anderen, laden aber zum Fehlschluss ein.

### 🔥 Serien: Siege in Folge und ungeschlagen

Gezählt wird **innerhalb eines Wettbewerbs**, dort aber über die Jahre hinweg: Runde 7 der SGM 24/25 und Runde 1 der SGM 25/26 folgen tatsächlich aufeinander. Von SGM, SMM und BMM gilt der beste Wert; welcher Wettbewerb es war, steht klein unter der Zahl.

* **Siege in Folge** – lauter Siege, eine Niederlage *oder ein Remis* beendet die Serie.
* **Ungeschlagen** – ohne Niederlage, Remis zählen mit.
* Runden ohne Einsatz unterbrechen **nicht**: Wer aussetzt, verliert nichts.

**Warum nicht alles in eine Kette?** Weil SGM und BMM *parallel* laufen, von Oktober bis März. Hängt man sie hintereinander, entsteht eine Reihenfolge, die es nie gab – und die Zahl hängt davon ab, welchen Wettbewerb man zuerst einsortiert. Das erzeugt Fehler in beide Richtungen: Bei einem Spieler zerriss eine Niederlage aus dem parallel laufenden Wettbewerb eine echte Serie von 15 ungeschlagenen Partien zu 12; bei anderen verband sie zwei getrennte Läufe zu einem zu langen.

Zu den Runden gibt es im Statistik-Dokument nur Nummern, keine Daten – eine echte zeitliche Verzahnung der Wettbewerbe ist deshalb nicht möglich.

### Der Untertitel

Er nennt die Mannschaften, die **wirklich in den Daten stehen** – nicht eine feste Liste im HTML. Kommt eine dritte Rhy-Mannschaft dazu, steht sie am nächsten Tag oben im Satz. Ab fünf Mannschaften wird aus der Aufzählung eine Zahl („für unsere 6 Mannschaften"), sonst verdrängt sie den Rest des Satzes.

Die Angaben in `<title>`, `<meta name="description">` und den Open-Graph-Feldern von `bestenliste.html` sind dagegen **fest eingetragen** und nennen SMM, SGM und BMM. Das ist Text für Suchmaschinen und Link-Vorschauen; er veraltet nicht von selbst und will bei einem neuen Wettbewerb von Hand nachgezogen werden.

### Ansichten verlinken

**Jede Auswahl steht in der Adresszeile** und lässt sich damit verschicken oder als Lesezeichen behalten:

```
bestenliste.html?spieler=Tapio%20Hyötylä
bestenliste.html?team=Rhy%201&wettbewerb=SGM&von=2020&bis=2026
bestenliste.html?sortieren=quote&min=25
```

| Parameter | Bedeutung |
| :--- | :--- |
| `spieler` | öffnet das Fenster dieser Person. Schreibweise egal – Gross-/Kleinschreibung, Akzente und Wortstellung werden ignoriert |
| `team`, `wettbewerb` | Mannschaft bzw. Wettbewerb |
| `von`, `bis` | Zeitraum (Jahreszahlen) |
| `zeit` | `kalender` für den Kalenderjahr-Modus |
| `min` | Mindestzahl an Partien |
| `mitglieder` | `1` für „nur heutige Mitglieder" |
| `suche` | Suchbegriff |
| `sortieren`, `richtung` | Sortierspalte und `auf` / `ab` |

Geschrieben wird nur, was **vom Standard abweicht** – die unveränderte Seite hat eine saubere Adresse ohne Fragezeichen.

**Alte Verweise brechen nicht.** Gibt es die Mannschaft nicht mehr oder ist die Person ausgetreten, wird der Wert still verworfen und die Seite zeigt die volle Liste. Wer den Link bekommen hat, kann nichts dafür.

Die Adresse wird mit `replaceState` gesetzt, nicht mit `pushState`: Ein Filterklick ist kein Seitenwechsel. Würde jeder einen Eintrag im Verlauf anlegen, müsste man sich zwanzig Mal zurückklicken, um die Seite zu verlassen.

### Tastatur und Vorlesen

Das Spielerfenster ist ein richtiger Dialog: `role="dialog"`, `aria-modal`, und `aria-labelledby` zeigt auf den Namen – eine Sprachausgabe liest beim Öffnen also die Person vor, nicht „Dialog".

* **Tab bleibt im Fenster.** Ohne das wandert der Fokus dahinter in die Liste, die gar nicht sichtbar ist; man tippt blind.
* **Nach dem Schliessen** springt der Fokus zurück auf die Zeile, aus der das Fenster kam. Wurde die Liste zwischendurch neu aufgebaut, wird die Zeile über den Spielerschlüssel wiedergefunden.
* **Escape** schliesst.

### Profilbilder

Avatare, ELO, DWZ und Rolle holt die Seite aus `players.csv`. Zugeordnet wird über den Namen – unabhängig von Reihenfolge, Gross-/Kleinschreibung und Akzenten, sodass `Ödül, Ismail Irfan` und `Ismail Irfan Ödül` zusammenfinden.

Wer dort **kein** Profil hat, erscheint trotzdem in der Liste, nur mit seinen Initialen statt einem Bild. Das ist der Normalfall für ehemalige Mitglieder: Von gut hundert Personen in der Bestenliste spielen rund vierzig heute noch. Der Schalter **👥 Nur heutige Mitglieder** blendet die übrigen aus.

### Was die Seite selbst rechnet

Summen, Quoten, Siegesserien, Rekorde und das Podest entstehen im Browser aus den Rohzeilen. Ändert sich nur `bestenliste.csv`, stimmt alles andere automatisch mit.

### ⭐ Ertragreichste und 🎯 stärkste Saison

Im Spielerfenster stehen **zwei** Bestmarken, weil „beste Saison" zwei verschiedene Dinge heissen kann:

* **⭐ Ertragreichste Saison** – die grösste Punktausbeute. Misst aber zu einem guten Teil, wann jemand am meisten Zeit hatte.
* **🎯 Stärkste Saison** – die beste Quote, **nur unter Saisons ab 3 Partien**. Ohne diese Schwelle gewänne immer die kürzeste Saison: Eine einzige gewonnene Partie steht mit 100 % da. Für 28 von 80 Spielern wäre die „beste Saison" dann eine mit höchstens zwei Partien.

Dazu kommt eine dritte Ebene:

* **🏆 Stärkste Bilanz** – das beste Ergebnis in **einem** Wettbewerb einer Saison, z. B. „SGM 23/24 · 5 aus 6 (83 %)". „Stärkste Saison" zählt SGM, SMM und BMM eines Jahrgangs zusammen; ein starker Lauf in einem Wettbewerb kann dort von einem schwachen im anderen aufgezehrt werden. Diese Marke zeigt ihn trotzdem.

Nennen zwei Marken denselben Wert, erscheint nur die erste. Die Schwelle steht in `js/bestenliste.js` als `SAISON_MINDESTPARTIEN` und liegt bei **3**: Bei fünf bekam nur die Hälfte der Spieler überhaupt eine stärkste Bilanz (53 von 103), mit drei sind es 76.

### 🗓️ „Aktiv von – bis"

Gemeint sind die **Kalenderjahre, in denen wirklich gespielt wurde** – nicht die Saison-Etiketten. Wer im Herbst 2011 seine erste Partie in der Saison 11/12 bestritt, ist ab **2011** aktiv, nicht ab 2012.

Der Unterschied ist kein Randfall: Bei **48 von 103** Spielern weicht er ab. Gezählt werden nur gespielte Runden; eine Saison, in der jemand nur auf der Liste stand, verlängert seine Laufbahn nicht.

Die Spalte **Zeitraum** in der Rangliste und die Zusätze auf der Rekordtafel rechnen genauso.

### Filter im Spielerfenster

Hat jemand in mehreren Wettbewerben oder für mehrere Mannschaften gespielt, erscheinen oben im Fenster Knopfreihen dafür. **Alles rechnet mit:** Kennzahlen, Sieg-Remis-Niederlage-Balken, Bestmarken, Säulendiagramm und Tabelle.

Kombinationen, die es nicht gibt – etwa „SGM" und „Rhf 1", eine Mannschaft, die nie SGM gespielt hat – sind **abgeblendet statt entfernt**. Entfernte Knöpfe liessen die Leiste bei jedem Klick eine andere Länge haben, und man suchte Knöpfe, die eben noch da waren.

**Die Filterleiste der Seite verhält sich genauso.** Wählst du Rhf 1, werden SGM und SMM abgeblendet; wählst du SGM, verschwinden die deutschen Mannschaften aus der Auswahl. Der Zeitraum zählt mit: Ist 2006–2010 eingestellt, ist BMM nicht wählbar, weil es die erst ab 2012 gibt.

Eine Reihe mit nur einer Möglichkeit entfällt ganz: Wer nie für eine zweite Mannschaft gespielt hat, braucht keine Mannschaftswahl. Das ist eine Eigenschaft der Person und ändert sich beim Filtern nicht – die Leiste bleibt also trotzdem still.

Aufgebaut ist sie als **eine Reihe je Filter**, Beschriftung links, Knöpfe rechts. Nebeneinander sähe es bei drei Wettbewerben aufgeräumt aus und zerfiele, sobald es mehr werden: Die zweite Beschriftung rutschte dann mitten in die Knöpfe der ersten. Geprüft ist das mit acht Mannschaften und fünf Wettbewerben.

In der Tabelle **Alle Saisons** hat jede Zeile einen **farbigen linken Rand** je Wettbewerb – dieselbe Sprache wie die Zeitleiste im Terminarchiv. In einer Laufbahn von zwanzig Jahren stehen dort vierzig Zeilen untereinander, die sich nur in drei Buchstaben unterscheiden; die Farbe macht daraus Blöcke, ohne dass die Zeile breiter wird.

**Die Farben vergibt die Seite selbst.** Zwölf Plätze auf dem Farbkreis, möglichst weit auseinander; der Name des Wettbewerbs bestimmt über eine Prüfsumme seinen Wunschplatz, ist der besetzt, rückt er auf den nächsten freien. Das heisst:

* **Ein neuer Wettbewerb bekommt von selbst eine Farbe** – niemand muss den Quelltext anfassen.
* **Stabil:** `SGM` behält seinen Ton über die Jahre, unabhängig davon, in welcher Reihenfolge die Zeilen in der CSV stehen.
* **Getrennt:** Zwei Wettbewerbe bekommen nie denselben Ton. Geprüft bis 20 Wettbewerbe – mehr als zwölf teilen sich einen Platz, werden dann aber um einige Grad verschoben.
* **Kein Gold:** Die Töne zwischen 30 und 65 Grad bleiben frei. Dort liegt das Vereinsgold, das auf dieser Seite „Bestwert" und „ausgewählt" bedeutet.

Sättigung und Helligkeit stehen im Stylesheet, nicht im Skript – nur so lässt sich derselbe Ton im hellen Theme dunkler ausgeben, damit er auf Weiss lesbar bleibt. Die Plätze stehen in `js/bestenliste.js` als `LIGA_TOENE`.

### Ausgeschriebene Wettbewerbsnamen

Beim Darüberfahren über eine Zeile erscheint der volle Name. Er steht in **`info.csv`**, nicht im Code:

```csv
liga.SGM;Schweizerische Gruppenmeisterschaft
liga.SMM;Schweizerische Mannschaftsmeisterschaft
liga.BMM;Badische Mannschaftsmeisterschaft
```

Fehlt der Eintrag, **erscheint kein Hinweis** – nur das Kürzel, das ohnehin in der Zeile steht. Das ist Absicht: Ein erfundener Langname sähe aus, als hätte ihn jemand nachgeschlagen.

**Bei einem neuen Wettbewerb** bekommt die Seite Filterknopf, Farbe und Tabellenzeile von selbst. Den ausgeschriebenen Namen trägst du nach, sobald du magst – eine Zeile `liga.NMM;…` in `info.csv`, fertig. Gross- und Kleinschreibung spielt keine Rolle: `liga.nmm` findet auch den Wettbewerb `NMM`.

Sie führt Punkte und Partien in **zwei getrennten Spalten**. Kompakter wäre „3½ / 7" in einer Zelle gewesen – aber dann richtet sich jede Zeile für sich aus, und weil `3½` breiter ist als `1`, wandert der Schrägstrich. Zwei Spalten richtet die Tabelle selbst aus.

### Was ein „Saisonjahr" ist

Die Spalte `Jahr` ist das Jahr, in dem eine Saison **endet** – die letzte Zahl im Etikett:

| Wettbewerb | Etikett | Saisonjahr |
| :--- | :--- | :--- |
| Schweizer Gruppenmeisterschaft | `SGM 25/26` | 2026 |
| Bezirksmannschaftsmeisterschaft | `BMM 25/26` | 2026 |
| Schweizer Mannschaftsmeisterschaft | `SMM 26` | 2026 |

Alle drei liegen damit im Saisonjahr **2025/26**.

**Die Reihenfolge innerhalb eines Jahrgangs leitet die Seite aus den Daten ab**, sie steht nicht als Liste im Code: Trägt das Saisonetikett einen Schrägstrich (`25/26`), läuft der Wettbewerb über den Jahreswechsel und endet im Frühjahr. Steht dort nur ein Jahr (`26`), liegt er ganz darin und endet später. Erst die einen, dann die anderen, innerhalb der Gruppen alphabetisch.

Die **SMM endet also zuletzt** und steht in absteigenden Listen ganz oben – auch wenn „SMM 26" nach weniger aussieht als „SGM 25/26". Ein neuer Wettbewerb ordnet sich von selbst richtig ein.

> Die Regel ist eine Annahme, keine Gewissheit: Ein Wettbewerb, der nur von Januar bis März läuft, trägt ebenfalls ein einzelnes Jahr im Etikett und würde zu spät einsortiert. Für solche Fälle gibt es `LIGA_ORDNUNG_FEST` in `js/bestenliste.js` (und dieselbe Regel in `Bestenliste.gs`, damit CSV und Seite übereinstimmen). Das folgt dem Spielkalender: SGM und BMM beginnen im Herbst 2025 und enden im Frühjahr 2026, die SMM 26 wird im Lauf des Jahres 2026 gespielt – zusammen ein durchgehender Zeitraum von Herbst bis Herbst.

Nach **Kalenderjahr** zu gruppieren wäre die naheliegende Alternative und die schlechtere: Sie würde SGM und BMM mitten in der Saison zerschneiden.

Aus 50 einzelnen Wettbewerbs-Saisons werden so **21 Saisonjahre**. Deshalb stehen im Spielerfenster Werte wie „11½ aus 19" – das sind drei Wettbewerbe zusammen.

Damit „2025/26" für die SMM nicht rätselhaft bleibt, nennt die Saison-Auswahl ihren Inhalt mit: **`2025/26 · SGM 25/26 · SMM 26 · BMM 25/26`**. Filterst du auf einen Wettbewerb, schrumpft die Aufzählung entsprechend. Im Spielerfenster steht unter jeder Bestmarke klein, welche Wettbewerbe die Person in dem Jahr gespielt hat.

### Zeitraum: Saison oder Kalenderjahr

Über dem Schieberegler steht ein Umschalter:

* **Saison** – ganze Saisonjahre. SGM 25/26, BMM 25/26 und SMM 26 gehören zusammen, Meisterschaften werden nicht zerschnitten.
* **Kalenderjahr** – das echte Jahr der einzelnen Runde. Von einer Saison zählen dann nur die Partien, die tatsächlich in diesem Jahr gespielt wurden.

Der Unterschied ist erheblich: 2026 sind es **226 Partien** nach Saisonjahr, aber **163** nach Kalenderjahr. Beides ist richtig, nur eben etwas anderes.

Der Regler hat zwei Griffe. Beide aufeinander ergibt ein einzelnes Jahr; ein Griff ganz aussen heisst „keine Grenze". Er arbeitet mit Positionen in der Jahresliste, nicht mit Jahreszahlen – so entsteht keine tote Stelle, wenn ein Jahr fehlt (2020 hat wegen Corona keine SMM). Wenn ein gewähltes Jahr im neu gewählten Wettbewerb gar nicht vorkommt, rückt die Grenze auf die nächstgelegene vorhandene, statt eine leere Liste ohne erkennbaren Grund zu zeigen.

### `saisons.csv` – welche Runde in welchem Jahr

Für den Kalenderjahr-Modus braucht die Seite eine zweite, kleine Datei:

```csv
Team;Liga;Saison;Jahr;Runden;Jahre;Rundennummern
Rhy 1;SGM;25/26;2026;7;2025,2025,2025,2026,2026,2026,2026;1,2,3,4,5,6,7
Rhy 1;SGM;21/22;2022;5;2022,2022,2022,2022,2022;2,3,4,5,6
```

* `Runden` – wie viele Runden diese Mannschaft in dieser Saison hatte.
* `Jahre` – das Kalenderjahr **jeder Runde**, in derselben Reihenfolge wie `Resultate` in `bestenliste.csv`.
* `Rundennummern` – die **echten** Rundennummern. Zwei Eigenheiten stecken darin, und beide sehen wie Fehler aus, wenn man sie nicht kennt:
  * **Lücken:** Hat eine Mannschaft spielfrei, fehlt die Spalte im Statistikblatt ganz. Die SGM 21/22 von Rhy 1 besteht deshalb aus den Runden **2 bis 6** – das betrifft 25 der 78 Blöcke.
  * **Doppelte:** In den früheren BMM-Saisons von Rhf 2 wurde mit **Rückspiel** gespielt, deshalb `1,1,2,2,3,3,4,4,6,6`. Die Website schreibt das aus: „Runde 1 · Hinrunde" und „Runde 1 · Rückrunde".

In `bestenliste.csv` sind leere Runden am **Ende** weggeschnitten, weil sie nichts zur Bilanz beitragen. Für die Anzeige holt die Seite die volle Rundenzahl aus dieser Datei zurück – sonst sähe eine Saison mit fünf Runden, in der nur Runde 4 gespielt wurde, nach vier Runden aus.

78 Zeilen, eine je Mannschaft und Saison. Eine eigene Tabelle statt einer weiteren Spalte, weil die Jahre für alle Spielerinnen und Spieler derselben Mannschaft gleich sind – in jede der 801 Zeilen geschrieben stünde dieselbe Angabe hundertfach da.

**Warum steht die Mannschaft mit drin?** Weil Rhy 1 und Rhy 2 dieselbe SGM-Saison spielen, aber in verschiedenen Gruppen und damit an verschiedenen Terminen. Runde 3 der SGM 09/10 fiel für Rhy 1 ins Jahr 2009, für Rhy 2 ins Jahr 2010. In den Daten gibt es sieben solcher Fälle.

Das Apps Script erzeugt das Blatt `saisons` im selben Durchgang – **beide Blätter** müssen hochgeladen werden.

Jahre, in denen nur ein Wettbewerb stattfand, verraten sich so von selbst – etwa `2020/21 · SMM 21` (Corona).

---

## 21. Online-Turniere auf Lichess (`online-turniere.csv`)

Die Seite **Online-Turniere** (`index.html?page=online-turniere`) zeigt unsere Turniere auf [Lichess](https://lichess.org): Übersicht, Countdown, Gesamtwertung, Rangliste, Kreuztabelle, alle Partien mit Brett zum Nachspielen und eine Laufbahn je Spieler. Alles kommt **live von Lichess** – eingetragen wird nur der Link zum Turnier.

Gepflegt wird alles im Blatt **`online-turniere`** (wird über den GitHub-Upload zu `data/online-turniere.csv`).

### Aufbau des Blatts

```csv
serie;link;gesamtwertung;punkte;teilnahme;streich;anzahl;kurzname;beschreibung;bild;team;werbung;anzeigen;notiz
```

Das Blatt ist eine **Matrix**: Jede Zeile **mit Link** ist ein Turnier. Eine Zeile **ohne Link** ist die (freiwillige) **Einstellungszeile** einer Serie.

| Spalte | In der Einstellungszeile (ohne Link) | In einer Turnierzeile (mit Link) |
| :--- | :--- | :--- |
| `serie` | Name der Serie, z. B. `Jans Online-Turniere`. **Pflicht.** | Zu welcher Serie das Turnier gehört. **Leer = wie die Zeile darüber.** |
| `link` | leer lassen | Lichess-Link, z. B. `https://lichess.org/swiss/AbCd1234` oder `…/tournament/XyZ98765` |
| `gesamtwertung` | `ja` = die Serie hat eine Gesamtwertung, **alle** Turniere zählen. `nein` oder leer = keine Gesamtwertung. | `nein` = dieses Turnier zählt ausnahmsweise **nicht**. Ohne `ja` in der Einstellungszeile zählen nur Turniere mit `ja`. |
| `punkte` | Punkte für Platz 1, 2, 3 … – z. B. `10,8,6,5,4,3,2,1` (Vorgabe). Auch `10-8-6` geht. | – |
| `teilnahme` | Zusatzpunkte für jede gespielte Teilnahme (Vorgabe `1`, `0` = keine). | – |
| `streich` | Anzahl **Streichresultate**: So viele schlechteste Ergebnisse je Spieler fallen aus der Gesamtwertung (Vorgabe `0`). | – |
| `anzahl` | *Freiwillig:* wie viele Turniere die Serie **insgesamt** haben soll, z. B. `8`. Dann rechnet die Gesamtwertung aus, **wer noch gewinnen kann**, und der Kopf zeigt `3 / 8`. Fehlt die Spalte oder ist sie leer, heisst die Frage: Wer kann nach dem nächsten Turnier führen? | – |
| `kurzname` | Kurzname für Links, z. B. `jans` → `…&serie=jans`. Leer = aus dem Namen gebildet (`jans-online-turniere`). **Tipp:** fest setzen – dann bleiben geteilte Links auch nach einer Umbenennung der Serie gültig. | – |
| `beschreibung` | Kurzer Text unter dem Seriennamen: im Kopf der Serie (mit Formatierung) und – bei mehreren Serien – auf ihrer Karte in der Übersicht (als reiner Text). | – |
| `bild` | Bild der Serie – Link (z. B. Cloudinary) oder Pfad `assets/…`, wie bei News und Terminen. Erscheint im Kopf der Serie (rechts, weich auslaufend; auf dem Handy als Streifen oben), als Bildstreifen auf ihrer Karte in der Übersicht und oben in der Karte des Countdown-Reiters. Querformat wirkt am besten. | – |
| `team` | Lichess-Team, dem man **vorher beitreten muss** – Link (`https://lichess.org/team/schach-rheinfelden`) oder Kurzname (`schach-rheinfelden`). Gilt für alle Turniere der Serie. | Team nur für dieses Turnier (überschreibt das der Serie). |
| `werbung` | `nein` = kein Turnier dieser Serie im Countdown-Reiter. | `nein` = dieses Turnier nie im Countdown-Reiter. |
| `anzeigen` | `nein` = ganze Serie ausblenden (ohne Zeilen zu löschen). | `nein` = dieses Turnier ausblenden. |
| `notiz` | frei, erscheint nirgends | frei, erscheint nirgends |

**Geteilte Links bleiben gültig:** Jeder Link enthält `serie=…`, auch solange es nur eine Serie gibt. Kommt später eine zweite Serie dazu, öffnet ein alter Link trotzdem die richtige Serie. Ältere Links ohne `serie=` (oder mit altem Seriennamen) werden über die Turnier-ID der passenden Serie zugeordnet. Die Seite beginnt immer mit der Serien-Übersicht (auch bei nur einer Serie); ein Link ohne Serie und ohne Turnier – z. B. `?page=online-turniere&bereich=turniere` – landet dort.

Nur `serie` und `link` sind nötig; alle anderen Spalten dürfen leer bleiben. Ja/Nein-Felder wie überall (`ja`, `x`, `1` … / `nein`, `0` …).

**Beispiel:**

| serie | link | gesamtwertung | punkte | kurzname | beschreibung | werbung |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Jans Online-Turniere | | nein | | jans | Blitz bequem von zu Hause | |
| | https://lichess.org/swiss/AAAA1111 | | | | | |
| | https://lichess.org/tournament/BBBB2222 | | | | | nein |
| 960 Series | | ja | 10,8,6,5,4,3,2,1 | | | |
| 960 Series | https://lichess.org/swiss/CCCC3333 | | | | | |
| 960 Series | https://lichess.org/swiss/DDDD4444 | nein | | | | |

* *Jans Online-Turniere*: zwei Turniere, keine Gesamtwertung; BBBB2222 wird nicht im Countdown-Reiter beworben.
* *960 Series*: mit Gesamtwertung; DDDD4444 zählt ausnahmsweise nicht.

Die **Reihenfolge der Serien** auf der Seite entspricht der Reihenfolge im Blatt. Die Reihenfolge der Turniere ist egal – sortiert wird nach Datum.

### Die Seite in `pages.csv`

In der Zelle `content` der Zeile `online-turniere` steht nur noch ein Platzhalter – sie muss danach **nie mehr angepasst** werden:

```html
<div style="max-width:1000px;margin:0 auto;"><p style="color:var(--text-secondary);margin:0 0 1.5rem;font-size:1.05rem;">Unsere Online-Turniere auf Lichess …</p><div class="online-turniere" data-quelle="data/online-turniere.csv"></div></div><script src="js/online-turniere.js?v=37"></script>
```

### Was Besucher sehen

* **Eine Serie** → direkt die Serie. **Mehrere Serien** → zuerst eine **Übersicht mit einer Karte pro Serie** (Anzahl Turniere und Spieler, laufendes bzw. nächstes Turnier, Spitzenreiter). Ein Klick öffnet die Serie; oben führt *„← Alle Serien"* zurück.
* **Eine Serie mit nur einem Turnier** → eine schlichte Turnierseite ohne Serien-Kopf.
* In einer Serie: **Gesamtwertung** (nur mit Gesamtwertung), **Turniere** (Karten, neueste oben, Laufendes und Geplantes zuerst) und **Spieler** (alle Teilnehmer mit Teilnahmen, Siegen, Podesten, Laufbahn).
* In einem Turnier: **Rangliste**, **Kreuztabelle**, **Partien & Paarungen** (Filter, Direktvergleich, Brett zum Nachspielen).
* Ist ein `team` eingetragen, steht bei jedem **offenen** Turnier (Countdown, Karte, geplantes Turnier, Live-Hinweis, Countdown-Reiter) *„Mitspielen können nur Mitglieder des Lichess-Teams – Zuerst dem Team beitreten ↗"*. **Swiss-Turniere** sind auf Lichess immer an ein Team gebunden – dort das Team also unbedingt eintragen.
* Turniere, die nicht zur Gesamtwertung zählen, stehen in einer Serie mit Gesamtwertung unter **„Weitere Turniere – Ohne Gesamtwertung"**, ohne Seriennummer. Im Turnier und im Countdown steht dezent *„· ohne Gesamtwertung"*.

### Live: Die Seite hält sich selbst aktuell

* Läuft ein Turnier, steht oben **Hier live verfolgen**. Im Turnier erscheinen bis zu **vier Live-Bretter** (die bestplatzierten Partien) mit Uhren; weitere Partien per Antippen, ein Brett führt zu Lichess. Beendete Partien zeigen kurz das Ergebnis und machen der nächsten Platz.
* Lichess gibt die Züge mit **drei Halbzügen Verzögerung** heraus (gegen Vorsagen). Darum laufen die Uhren nicht im Sekundentakt, sondern zeigen den Stand nach dem gezeigten Zug. Lichess erlaubt höchstens acht Bretter gleichzeitig **je Internetanschluss**. Schauen im Vereinslokal mehrere über dasselbe WLAN zu, erscheint bei den Letzten ein Hinweis statt der Bretter.
* Rangliste, Kreuztabelle und Partien: alle 15 Sekunden im geöffneten Turnier, sonst jede Minute. Anmeldungen: alle 2 Minuten. Der Start und das Ende (Podest, Gesamtwertung) kommen ebenfalls von selbst.
* Im Hintergrund (anderer Tab, Handy gesperrt) ruht alles und holt beim Zurückkehren auf.
* **Nicht** von selbst: neue Zeilen im Blatt `online-turniere` – dafür die Seite neu laden.

### Auf der Startseite

Der Bereich **Online-Turniere** (`index.html`, `#online-serien`) zeigt je laufender Serie eine Karte: was gerade läuft oder als Nächstes kommt, die ersten drei der Gesamtwertung (während eines Turniers den Zwischenstand, ohne Gesamtwertung das letzte Turnier) und den letzten Sieger. Quelle ist dasselbe Blatt `online-turniere`, zu pflegen ist nichts.

* Reihenfolge: laufend, dann das nächste geplante Turnier, dann das jüngste Ergebnis. Höchstens **drei** Serien.
* Eine Serie gilt als laufend, wenn ein Turnier läuft oder geplant ist, das letzte höchstens **120 Tage** zurückliegt oder die `anzahl` noch nicht erreicht ist. Läuft keine, steht dort die jüngste; ohne eingetragene Turniere verschwindet der Bereich.
* Bei nur einer Serie steht daneben der Zeitraffer als Vorschau. Er zeigt so viele Spieler, wie die Höhe der Kachel erlaubt (höchstens 8, am Handy 3).
* **Neue Skript-Version:** steht an **zwei** Orten, in `pages.csv` und in `index.html` (`data-skripte` bei `#online-serien`).

Reihenfolge der Startseite: News · Termine und Training · Rätsel des Tages · Auf einen Blick · Online-Turniere · Turniere · Mannschaften · Stimmen · Vorstand.

### Partien nachspielen

Das Brett zeigt neben den Zügen (deutsche Notation) die **Uhren**, geschlagene Figuren und die **Bedenkzeit** pro Zug. Ist die Partie auf Lichess analysiert, kommen dazu: Bewertungsbalken und -kurve (antippen springt zum Zug), Genauigkeit und Fehlerzahl beider Seiten, Zeichen `?!` `?` `??` in der Zugliste und ein Satz zur Stellung. *„Besser war …"* antippen zeigt den besseren Zug als Pfeil, *Nächster Fehler* springt weiter. Mit dem **Mausrad** über dem Brett geht es Zug für Zug vor (nach unten) und zurück. Tasten: ← →, Pos1/Ende, Leertaste (abspielen), F (drehen), N (nächster Fehler). Der Ton hat denselben Schalter wie die Taktikaufgaben. Die Zusatzdaten werden erst beim Öffnen einer Partie geholt.

### Einladung und Rückblick

* **Vor dem Turnier** stehen im Countdown drei Knöpfe: **In den Kalender** (Datei mit Beginn, Dauer und Link), **Einladung teilen** (fertiger Text samt Link auf unsere Seite) und **Einladungsbild** (mit dem Serienbild aus der Spalte `bild`). Darunter *„Zum ersten Mal dabei? So geht's"* mit den Schritten für Neulinge und den Regeln – anfangs zugeklappt. Dauer, Siegesserien, Berserk, Wertung, Variante und Teilnahmebedingungen kommen aus den Einstellungen des Turniers auf Lichess.
* **Nach dem Turnier** beginnt der Reiter *Rückblick & Rangliste* mit dem **Podest** (als Bild teilbar) und den **Höhepunkten**: grösste Überraschung (ab 50 Elo), schnellstes Matt, längste Partie, längste Siegesserie (ab 3), grösste Leistung über dem eigenen Rating (ab 50, mindestens 3 Partien), am fleissigsten (nur Arena), beliebteste Eröffnung. Alles aus den Partien gerechnet; was es nicht gab, fehlt.

### Gesamtwertung

* Jeder Spieler bekommt pro **beendetem** Turnier die Punkte seines Platzes (`punkte`) plus den Teilnahmepunkt (`teilnahme`). **Wer nur angemeldet war, bekommt nichts** – auch nicht, wenn er gepaart wurde und nicht erschienen ist, ein Freilos hatte oder nur kampflos gewann. Es zählt allein die Partienliste: mindestens eine begonnene Partie. Die Plätze werden ohne die Abwesenden gezählt; unter der Rangliste sind sie genannt. (Bei Turnieren über 300 Personen gilt eine Näherung.)
* Umschaltbar: **Platzierung** (Punkte je Platz) oder **Turnierpunkte** (die echten Lichess-Punkte addiert).
* **Streichresultate** (`streich`): die schlechtesten Ergebnisse jedes Spielers fallen weg; Besucher können die Zahl auch selbst ausprobieren. Gestrichene Werte erscheinen durchgestrichen.
* Gleichstand teilt sich den Rang. CSV-Export per Knopf.
* **Form** zeigt die letzten fünf Partien (S/R/N, neueste rechts, antippen öffnet die Partie), der Pfeil neben dem Rang die Veränderung durch das letzte Turnier. Form gibt es auch in der Rangliste eines Turniers und unter *Spieler*.
* Ab zwei Turnieren zeigt der **Verlauf** den Platz nach jedem Turnier; eine Linie antippen hebt sie hervor.
* **Wer kann noch gewinnen?** Jeder bekommt rechnerisch in allen restlichen Turnieren die Höchstpunkte, die anderen keine. Streichresultate sind auf den Schluss gerechnet. Nur bei der Zählweise *Platzierung*.

### Statistik

**Serien-Statistik** (oben) rechnet über alle Turniere der Serie, **Turnier-Statistik** (Reiter im Turnier) nur über dieses eine. Alles wird im Browser aus den Partien gerechnet, es ist nichts zu pflegen.

* **Kennzahlen:** Partien, Züge, Zeit am Brett, Weiss gegen Schwarz.
* **Turnier im Zeitraffer / Serie im Zeitraffer:** spielt ein Turnier als Balkenrennen ab, eine Arena Minute für Minute, ein Swiss Runde für Runde. Umschaltbar auf **Platzverlauf**, dazu Punkte, Siege, Partien oder Quote. In einer Arena brennt neben den Punkten eine Flamme mit der Zahl der Siege in Folge, sobald der nächste Sieg doppelt zählt. Der Kreis pulsiert, solange jemand spielt; gewonnene Punkte steigen als „+4“ auf. Beim Abspielen hat jede Partie ihre Szene: Handschlag bei Remis, kippender König bei Matt, „Überraschung“ bei Siegen gegen mindestens 100 Elo Stärkere, am Schluss Turniersieg mit Konfetti. Wer im Betriebssystem Bewegungen reduziert hat, sieht nur die Zahlen. **Pause** und **aufgehört** meldet Lichess nachträglich nicht, sie werden aus den Paarungen abgeleitet (nur im laufenden Turnier kommt der aktuelle Stand direkt von Lichess): Wer nach seiner Partie zwei Paarungsrunden hintereinander fehlt, gilt als abwesend (Swiss: *setzt aus* für die Runde). Während einer Pause friert der Balken ein. Der farbige Streifen zeigt, wer vorne lag, darunter stehen die letzten Ergebnisse (antippen öffnet die Partie). Es startet einmal von selbst, sobald es ins Bild kommt. Ab zwei beendeten Turnieren gibt es in der Serien-Statistik die **Serie im Zeitraffer** (Serienpunkte von Turnier zu Turnier; ohne Gesamtwertung die zusammengezählten Turnierpunkte); über *Zeige* lässt sich weiterhin ein einzelnes wählen. In der Gesamtwertung und im Rückblick lädt ein kleines Vorschau-Rennen dazu ein. Die Arenapunkte werden nach den Regeln von Lichess nachgerechnet (Siegesserie doppelt, Berserk, Remisregeln); der Endstand ist immer der von Lichess.
* **Rekorde:** genaueste Partie, beide stark gespielt, grösste Überraschung (ab 50 Elo), schnellstes Matt, längste Partie, Nerven aus Stahl (gewonnen mit weniger als 30 Sekunden auf der Uhr), längste Siegesserie (ab 3, auch über Turniere hinweg), ungeschlagen, Mattsiege, Favoritenschreck (Siege gegen 100 Elo Stärkere), Berserk, Fleiss, häufigstes Duell. Bei Gleichstand stehen alle Namen; was nicht vorkommt, fehlt einfach.
* **Wer spielt wie?** Tabelle nach Quote, Genauigkeit, Siegen, Matt, Überraschungen oder Gegnerstärke, mit wählbarer Mindestzahl Partien. Antippen öffnet die Person mit Bilanz, Gegnern und Eröffnungen.
* **Eröffnungen** (antippen zeigt die Partien). Lichess liefert englische Namen, die Seite übersetzt sie; die Suche findet deutsche und englische. Dazu Partieende und Partielänge.
* **Genauigkeit:** kommt von Lichess und existiert nur für Partien, bei denen dort jemand die **Computeranalyse** angefordert hat (kostenlos, einmal pro Partie genügt). Ganz unten steht, wie viele analysiert sind, mit Links zu den übrigen. Neue Werte erscheinen, sobald man die Statistik öffnet oder von Lichess zurückkehrt; daneben gibt es den Knopf „Jetzt nachsehen“. Für den Rekord zählen nur Partien ab 15 Zügen.

### Countdown-Reiter auf allen anderen Seiten

Auf **jeder Seite ausser der Online-Turniere-Seite** steht am rechten Rand (Handy: unten rechts) ein schmaler Reiter mit Springer und Restzeit, sobald ein Turnier **angekündigt ist oder läuft**:

* Es wird immer nur **ein** Turnier gezeigt: ein laufendes, sonst das nächste geplante.
* Maus darüber oder antippen → Karte mit Name, Datum, Modus, Angemeldeten, Countdown, *„Auf Lichess beitreten"* und *„Mehr erfahren →"* (öffnet das Turnier direkt auf der Turnierseite).
* Das **×** schliesst nur die Karte; der Reiter bleibt.
* `werbung` = `nein` nimmt Turniere oder ganze Serien heraus.
* Lichess wird höchstens alle paar Minuten gefragt (Zwischenspeicher im Browser), beendete Turniere nie wieder.

Eingebunden ist er in allen HTML-Dateien direkt nach `shared.js`: `<script src="js/ot-hinweis.js?v=8"></script>`.

### Direkte Links

Die Adresszeile zeigt immer, was gerade offen ist, und lässt sich kopieren (oder per Knopf **🔗 Link**). Die Zurück-Taste funktioniert wie gewohnt.

| Ziel | Link |
| :--- | :--- |
| Übersicht | `index.html?page=online-turniere` |
| Serie | `…&serie=jans` |
| Bereich einer Serie | `…&serie=jans&bereich=spieler` (`gesamt`, `turniere`, `spieler`, `statistik`) |
| Turnier | `…&serie=jans&turnier=AbCd1234` |
| Eine Partie | `…&turnier=AbCd1234&partie=XyZ98765` – im Brett per Knopf **Link zur Partie** |
| Eine Stellung | `…&partie=XyZ98765&zug=24` (Halbzug) – der Knopf heisst dann **Link zur Stellung** |
| Reiter im Turnier | `…&turnier=AbCd1234&reiter=partien` (`rangliste`, `kreuz`, `partien`, `statistik`) |

`turnier=` ist die 8-stellige Kennung aus dem Lichess-Link. Unbekannte oder veraltete Links öffnen einfach die Startansicht.

### Gut zu wissen

* **Ladezeit:** Lichess gibt Ranglisten und Partien gedrosselt heraus (etwa 50 Spieler bzw. 25 Partien pro Sekunde). Die Seite zeigt deshalb sofort, was schon da ist, lädt Partien erst bei Bedarf und merkt sich beendete Turniere im Browser.
* **Namen** sind Lichess-Benutzernamen, keine Klarnamen.
* **Alternative ohne Blatt:** Statt des Platzhalters können die Links auch direkt in der `pages`-Zelle stehen – `<div class="online-turniere" data-serie="…" data-wertung="ja">Link Link …</div>`, mehrere Blöcke für mehrere Serien, Abschnitte mit `MIT GESAMTWERTUNG:` / `OHNE GESAMTWERTUNG:`. Die Einstellungen heissen dann `data-punkte`, `data-teilnahme`, `data-streich`, `data-id`, `data-beschreibung`, `data-bild`, `data-team`. Die Details stehen im Dateikopf von `js/online-turniere.js`. Der Countdown-Reiter liest allerdings nur das Blatt.
* Die Datei ist in `sources.csv` eingetragen und kann wie die anderen auch direkt aus einem veröffentlichten Google-Sheet gelesen werden (Abschnitt 19).

---

## 22. Live-Event von Lichess (`liveevent.link` in `info.csv`)

Für grosse Übertragungen auf Lichess (z. B. eine Weltmeisterschaft) zeigt die Website auf **allen Seiten** einen zweiten schmalen Reiter am rechten Rand (Handy: Pille unten rechts, über der des Online-Turniers).

```csv
liveevent.link;https://lichess.org/broadcast/fide-world-chess-championship-2026/game-1/xLgOJ6cb/j7pdr7s2
```

* **Irgendein Link aus dem Event genügt** – von einer Runde oder einer Partie (`…/runde/RUNDENID[/PARTIEID]`) oder von der Event-Seite (`…/event/EVENTID`). Die Seite findet selbst heraus, welche Runde läuft oder als nächste kommt; der Link muss nicht nach jeder Runde getauscht werden.
* Zeile leer oder gelöscht = kein Reiter.
* **Reiter:** „● LIVE" während einer Runde, sonst Countdown bis zur nächsten Runde („folgt", wenn Lichess die Runde direkt nach der vorherigen startet).
* **Karte** (Maus darüber oder antippen): Event-Name, Countdown, **Brett 1** mit Spielern (Titel, Elo, Föderation), Uhren (die des Spielers am Zug läuft mit), letztem Zug und Ergebnis. Mit **‹ ›** oder den Pfeiltasten durch alle Bretter. Unter dem Brett steht der **letzte Zug** in deutscher Notation (z. B. „38… Kg8“). Beendete Partien sind leicht abgedunkelt und tragen eine **Ergebnis-Banderole** („½–½ · Remis“, „1–0 · Sindarov gewinnt“), laufende einen grünen Live-Punkt. Wer die Schlussstellung ungetrübt sehen will, fährt mit der Maus aufs Brett oder tippt es an – die Banderole verschwindet (nochmal antippen holt sie zurück). Zwischen den Runden zeigt die Karte die Schlussstellungen der letzten Runde. Zugweise nachspielen geht bewusst nur auf Lichess (Link „Partie“) – die Karte bleibt so leicht. Links: *„Event auf Lichess"* und *„Partie"*. Das **×** schliesst nur die Karte.
* **Sichtbar** ab 2 Tagen vor der ersten Runde bis 12 Stunden nach der letzten.
* **Schonend:** Die Bretter werden nur bei offener Karte geholt – während einer Runde alle 10 Sekunden. Die Rundenliste merkt sich der Browser einige Minuten.

Eingebunden in allen HTML-Dateien: `<script src="js/ot-live.js?v=6"></script>`.

---

## 23. Taktik-Training (Tagesrätsel, Leiter, Sprint, Üben, Bestenliste)

Im Menü **Taktik** stehen zwei Seiten (Zeilen in `pages.csv`, Kategorie `Taktik`):

| Seite | Zeile | Platzhalter in der Zelle |
| :--- | :--- | :--- |
| Taktik-Training (Spiel) | `taktik` | `<div class="taktik" data-modus="leiter"></div><script src="js/taktik.js?v=22"></script>` |
| Taktik-Bestenliste | `taktik-bestenliste` | `<div class="taktik-bestenliste"></div><script src="js/taktik.js?v=22"></script>` |

Oben auf der Spielseite wählt man den Modus. Direkt in einen Modus springen: `index.html?page=taktik&modus=sprint` (`tag`, `leiter`, `sprint`, `uebung`); beim Wechseln passt sich die Adresse an.

> **Neue Version von `taktik.js`?** Die Nummer `?v=` steht an drei Stellen: in den zwei `pages`-Zeilen und in `index.html` (Karte auf der Startseite).

### Rätsel des Tages (`modus=tag`)

* Das Tagesrätsel von Lichess – **für alle dasselbe**, drei Versuche. Neu laden schenkt keinen Versuch. Ein Tipp zeigt das Motiv.
* **Tagesserie:** gelöste Tage in Folge, dazu die letzten sieben Tage als Kreise. „Ergebnis teilen“ verrät die Lösung nicht.
* **Startseite:** Unter den Trainingszeiten steht eine Karte mit dem Rätsel (`<div class="taktik-tag">` in `index.html`). Man löst es **gleich dort**, mit denselben drei Versuchen und derselben Tagesserie wie auf der Taktik-Seite. Am Handy tippt man Figur und Feld an, damit das Scrollen über das Brett frei bleibt. Am Desktop füllt sie den Platz neben der Terminliste, die dort sechs statt fünf Termine zeigt (`currentEventsLimit` in `app.js`); bei wenigen oder keinen Terminen liegt sie automatisch quer unter beiden Spalten (`platziereRaetsel` in `app.js`). Am Handy folgt sie immer auf die Trainingszeiten. Sie erscheint erst, wenn Lichess geantwortet hat; ohne Antwort bleibt sie weg. Zum Entfernen den Block samt Skript in `index.html` löschen.

### Üben (`modus=uebung`)

* **Fehler-Training:** Jedes falsch gelöste Rätsel (Tagesrätsel, Leiter, Sprint, Üben) wird gemerkt und kommt nach **1, 3 und 7 Tagen** wieder. Dreimal richtig: Es sitzt und verschwindet. Falsch: von vorne. Die rote Zahl am Reiter zeigt, wie viele heute fällig sind (höchstens 150 gemerkt).
* **Stärken und Schwächen:** Lichess nennt zu jedem Rätsel die Motive. Je Motiv zählen die letzten 30 Rätsel; ab 4 Rätseln erscheint ein Balken, das schwächste zuerst. Antippen wählt Motive aus – **eines oder mehrere**, oder per Knopf die drei schwächsten; „Üben starten“ holt sie in der gewählten Stärke: Leicht (1000–1300), Mittel (1300–1600), Schwer (1600–1900), Sehr schwer (1900–2200). Lichess hält die Stärke nur bei häufigen Motiven ein; darum sucht die Seite selbst die passenden aus mehreren Vorschlägen heraus. Bei seltenen Motiven kommt das nächstliegende. Umschalten wirkt ab dem nächsten Rätsel. **„Zufällig üben“** mischt alles, ohne das Motiv zu verraten. Bei mehreren kommt jedes gleich oft dran, und welches es war, steht erst nach der Lösung da. Übersprungene Rätsel zählen nicht.
* Tagesserie, Fehler und Motive stehen **nur in diesem Browser** (`taktik-tag`, `taktik-fehler`, `taktik-motive`).

### Herausforderung per Link

Nach einer Runde Leiter oder Sprint gibt es **„Freunde herausfordern“**. Der Link enthält die Kennungen der Rätsel (`&duell=…&ziel=24&von=Az`) – der andere bekommt **genau dieselben**, sieht laufend den Abstand und kann zurückfordern. Solche Runden zählen **nicht** für Bestenliste und Bestleistung, weil man die Rätsel schon kennen kann.

### Leiter und Sprint

**Taktik-Leiter** (wie *Puzzle Streak* auf Lichess):
* Die Rätsel werden **stetig schwerer** (etwa 1000 bis 2800 Elo) – es ist die Reihenfolge, die Lichess für Puzzle Streak verwendet. Nie leichter; nach einer ganzen Folge geht es mit dem schwersten Teil einer neuen weiter.
* **Ein falscher Zug beendet die Runde**; danach zeigt das Brett die Lösung („Richtig wäre Dxg2# gewesen“).
* **Einmal pro Runde** darf ein Zug übersprungen werden.

**Taktik-Sprint** (wie *Puzzle Storm* auf Lichess):
* **3 Minuten** – die Uhr startet mit dem ersten Zug.
* Die Rätsel werden doppelt so schnell schwerer (jedes zweite der Lichess-Folge).
* **Fehler:** 10 Sekunden Abzug, Combo weg, weiter mit dem nächsten Rätsel.
* **Combo-Bonus:** bei 5 / 12 / 20 / 30 richtigen in Folge +3 / +5 / +7 / +10 Sekunden, danach alle 10 weiteren nochmals +10.
* **Combo-Balken:** zeigt unter der Uhr, wie viele richtige in Folge noch bis zum nächsten Zeitbonus fehlen (z. B. „noch 5 bis +5 s“). Erreichte Stufen leuchten auf, bei einem Fehler wackelt der Balken rot. Die Kachel daneben zeigt die beste Combo der Runde.
* Am Ende: gelöste Rätsel, Fehler, beste Combo, höchste erreichte Stärke. **„Letztes Rätsel ansehen“** zeigt das Rätsel, in dem die Zeit ablief, mit Lösung.

**Züge ansehen:** Unter dem Brett blättert man mit ⏮ ‹ › ⏭ (oder den Pfeiltasten ← →) durch die Züge des Rätsels und zurück **durch die ganze Partie**, aus der das Rätsel stammt (Lichess liefert sie mit). ⏮ springt erst zur Rätselstellung, beim zweiten Mal zum Partieanfang. Unter dem Brett steht immer der Zug zur gezeigten Stellung, z. B. „Aktuelle Stellung · 3… Sf6“. Beim Blättern ist das Brett gesperrt; ein Klick darauf führt zurück zur aktuellen Stellung. Nach einem Fehler in der Leiter lässt sich so die ganze Lösung durchgehen.

**Ton:** Zug, Schlagen, Schach, Matt sowie richtig/falsch – mit 🔊/🔇 oben in der Seitenleiste ein- und ausschalten (Vorgabe: an; der Browser merkt sich die Wahl). Die Töne werden im Browser erzeugt, es gibt keine Tondateien. Drei Klangsätze stehen bereit (`KLANGSATZ` oben in `js/taktik.js`: `holz`, `marimba`, `leise`); `klangprobe-taktik.html` spielt sie zum Vergleich vor (lokal öffnen, nicht hochladen).

**Weiterspielen:** Der Browser merkt sich je Modus die laufende Runde **bis zu 6 Stunden** – auch nach Seitenwechsel, Neuladen oder Schliessen des Tabs; beide Modi behalten ihren Stand nebeneinander. Die Leiter wartet einfach; beim Sprint läuft die Uhr weiter (wie bei Lichess) – ist sie bei der Rückkehr abgelaufen, erscheint die Endkarte zum Eintragen. 6 Stunden, weil die Startmarke für die Bestenliste so lange gilt (Grenze des Google-Zwischenspeichers). „Nochmal“ beginnt bewusst eine neue Runde.

**Rückblick (läuft mit):** Schon während der Runde, sobald das erste Rätsel erledigt ist, steht unter dem Spiel eine Galerie aller bisherigen Rätsel als Mini-Brett: grün ✓ gelöst, rot ✗ falsch (der eigene Fehlzug ist rot markiert), mit Stärke und Link **„Lichess ↗“**. Oben stehen gelöst, Fehler und höchste Stärke, dazu der Filter **Alle / Nur Fehler**. Ein Klick auf eine Karte (oder auf ein Kästchen in der Seitenleiste) bringt das Rätsel aufs grosse Brett. Mit ‹ › geht man die Lösung durch und, wie im Spiel, mit ‹ / ⏮ auch zurück durch die Partie, aus der das Rätsel stammt. Der eigene Fehlzug ist rot markiert. Das Infofeld zeigt „Dein Zug … · richtig …“, ‹ Vorheriges / Nächstes ›, **„Auf Lichess öffnen“** und „Zurück zur Endstellung“. Während der Runde wartet das aktuelle Rätsel unverändert, bis „Zurück zum aktuellen Rätsel“ gedrückt wird. Ziehen ist in der Zwischenzeit gesperrt, im Sprint läuft die Uhr aber weiter. Bei einem Fehler mitten im Rätsel zeigt der Rückblick genau diese Stellung, also Mini-Brett, Fehlzug und die an dieser Stelle richtige Antwort. Die Endkarte verweist mit „Alle Rätsel im Rückblick ↓“ dorthin. Der Rückblick überlebt auch ein Neuladen (er steckt im gemerkten Stand).

**Pfeile zeichnen (wie auf Lichess):** Die rechte Maustaste öffnet auf dem Brett kein Menü mehr. Rechts ziehen zeichnet einen Pfeil, ein Rechtsklick auf ein Feld einen Kreis. Normal ist er grün, mit Shift rot, mit Alt blau, mit Strg gelb. Derselbe Pfeil nochmals entfernt ihn. Ein Linksklick oder eine neue Stellung räumt alles weg.

**Für beide:** Beim letzten Zug zählt jedes Matt (wie bei Lichess). Ziehen per Antippen (mögliche Felder werden markiert) oder mit Maus/Finger. **Umwandlung:** Der Schalter **„Automatisch zur Dame umwandeln“** in der Seitenleiste (Vorgabe: an, der Browser merkt sich die Wahl) wandelt sofort in eine Dame um. Verlangt die Lösung ausdrücklich Turm, Läufer oder Springer, wird trotzdem gefragt. Ist der Schalter aus, wählt man jedes Mal selbst. Die eigene Bestleistung merkt sich der Browser.

**Keine Wiederholungen:** Lichess gibt die Streak-Folge eine Weile lang allen gleich heraus. Ohne Gegenmassnahme bekäme man in Leiter und Sprint und in jeder neuen Runde dieselben Rätsel. Darum merkt sich der Browser die Kennungen aller gezeigten Rätsel (beide Modi gemeinsam, höchstens 4000, je 90 Tage, Schlüssel `taktik-gesehen`) und überspringt sie. Reihenfolge und Steigerung bleiben dabei erhalten. Erst wenn von einer Folge fast alles schon gesehen ist, gibt es lieber Wiederholungen als gar keine Rätsel. **Nie leichter gilt dabei immer:** Nach einer ganzen Folge geht es nur im allerschwersten Teil der neuen Folge weiter (die letzten 12 Plätze). Sind die schon gesehen, kommen sie nochmals statt leichterer. Zusätzlich wird jedes Rätsel übersprungen, das mehr als 150 Punkte unter der bisher höchsten Stärke der Runde liegt.

**Woher die Rätsel kommen:** Auf GitHub liegt keine Rätsel-Datei. Der Browser holt von Lichess eine Folge von rund 150 Kennungen (`/api/streak`) und jedes Rätsel einzeln (`/api/puzzle/<id>`, etwa 1 KB), einige im Voraus. Bremst Lichess, erscheint „Nochmal versuchen“ – im Sprint hält dabei die Uhr an.

### Bestenliste

* **Unter dem Spiel:** Top 10 *Diesen Monat* und *Allzeit* für den gewählten Modus, mit Link zur ganzen Liste.
* **Seite Taktik-Bestenliste:** Podest und Plätze bis 50 für den laufenden Monat, frühere Monate (‹ ›) oder *Allzeit*. Freie Podestplätze laden zum Spielen ein, eine Zeile sagt, wie viele Rätsel zum nächsten Platz fehlen (Name = der zuletzt eingetragene in diesem Browser). Daneben Rekord und **Monatssieger**. Ein Klick auf einen Namen zeigt dessen Monate in beiden Spielarten. Alles steht in der Adresse (`&modus=sprint&monat=2026-11&spieler=Az`, `monat=allzeit`) und wird aus der CSV gerechnet.
* Je Name zählt nur das beste Ergebnis; bei Gleichstand steht vorne, wer die Punkte zuerst erreicht hat. Jeder Eintrag zeigt das **Datum des Rekords**, beim Darüberfahren mit Uhrzeit.
* **Eintragen:** Beim Game Over Name oder Spitzname (2–20 Zeichen) – der Browser merkt ihn sich. Gespeichert werden nur Name, Punkte, Datum und Spielangaben.

**Wie die Bestenliste funktioniert (wie das Gästebuch):**
* Das Blatt **`taktik-bestenliste`** im Sheet *ist* die Bestenliste – mit genau den Spalten der Datei `data/taktik-bestenliste.csv`, die die Website liest: `modus;monat;name;punkte;zeit`. Je Modus, Monat und Name gibt es **eine** Zeile mit dem besten Ergebnis; Einzelversuche werden nicht gespeichert.
* **Ansehen** liest nur die Datei von GitHub – kein Aufruf bei Google, egal wie viele Besucher schauen.
* **Eintragen** geht an das Apps Script: Es prüft, aktualisiert die Zeile (ein besseres Ergebnis ersetzt sie, ein schlechteres wird nur bestätigt: „dein Bestwert diesen Monat bleibt 24“) und lädt das Blatt **sofort selbst nach GitHub**. Bis GitHub Pages die neue Datei ausliefert (rund eine Minute), zeigt der Browser des Spielers seinen Eintrag schon selbst an.
* Pro Spiel ruft die Seite das Skript nur zweimal auf (Startmarke, Eintrag).
* Das Blatt lässt sich auch ganz normal mit dem GitHub-Upload im Sheet hochladen – es ergibt dieselbe Datei. Kein Sonderfall.

**Einrichten (einmalig):** Die Bestenliste läuft im **selben Apps-Script-Projekt und unter derselben Web-App-Adresse wie das Kontaktformular** (`contact.formUrl` in `info.csv`) – es braucht keinen zweiten Link. Anleitung oben in `apps-script/Taktik.gs`, kurz:

1. Im Apps-Script-Projekt eures Sheets eine Datei **Taktik** anlegen und `Taktik.gs` hineinkopieren.
2. **Kontakt.gs** durch die neue Fassung ersetzen (sie leitet Anfragen der Bestenliste an Taktik.gs weiter).
3. `taktikEinrichten` einmal ausführen (Berechtigungen zulassen) – es entsteht das Blatt **taktik-bestenliste**, und auf GitHub liegt `data/taktik-bestenliste.csv` (noch leer). Für den Upload nutzt das Skript Token und Repository aus `Sync.gs`.
4. *Bereitstellen → Bereitstellungen verwalten → Stift → Neue Version.* Die URL bleibt gleich.

Bis dahin läuft das Spiel ohne Bestenliste (nur mit der Bestleistung im Browser). Eine eigene Adresse ist trotzdem möglich: `taktik.highscoreUrl;…` im Infoblatt hat Vorrang vor `contact.formUrl`.

**Schutz vor Schummeln** (ganz verhindern lässt es sich ohne eigenen Server nicht): Jedes Spiel holt eine einmalige Startmarke; die Zeit seit dem Start muss zu den Punkten passen; die Kennungen der gelösten Rätsel werden mitgeschickt und geprüft; Namen laufen durch einen Wortfilter (`VERBOTEN` in `Taktik.gs`, erweiterbar); höchstens 30 Einträge pro Minute. **Aufräumen:** Die Zeile im Blatt „taktik-bestenliste“ löschen und das Blatt wie gewohnt hochladen (oder `taktikVeroeffentlichen` ausführen) – nach rund einer Minute ist der Eintrag von der Website verschwunden.

**Schachregeln:** `js/chess.min.js` (chess.js 1.4.0, BSD-Lizenz, Lizenztext in `rest/chess.js-LICENSE.txt`). Wird nur auf den Taktik-Seiten geladen.

---

## 24. Vereins-Zeitreise (`js/zeitreise.js`)

Interaktive Statistikseite zur ewigen Bestenliste mit eigener Datei `zeitreise.html`, verlinkt oben auf der Bestenliste. Die Zeile `zeitreise` in `pages.csv` hat zwei Aufgaben: Mit `showInMenu` = `ja` (z. B. `kategorieSortierung` 38) erscheint die Seite im Menü, und alte Links `index.html?page=zeitreise…` leiten weiter.

**Keine eigene Pflege, keine eigene Rechnung.** Laden, Namensvergleich, Bilanz, Serien und Saisonbezeichnung kommen aus `js/bestenliste.js` (`window.BestenlisteDaten`). Darum bindet `zeitreise.html` beide Dateien ein. Eine neue Version von `bestenliste.js` muss in `bestenliste.html` **und** `zeitreise.html` stehen.

**Verweis auf der Bestenliste:** Das Mini-Rennen im goldenen Kasten zeigt die echten ersten drei jeder Saison, der Satz daneben den aktuellen Vorsprung (`verweisBeleben_`). Es läuft zweimal und bleibt dann stehen.

### Rennen
* ▶ spielt alle Saisons ab, das Tempo ist wählbar (½×, 1×, 2×, 4×). Mit Regler oder Pfeiltasten springt man in jede Saison.
* **Wertung:** Punkte, Siege, Partien oder Erfolgsquote. Bei der Quote erscheint daneben **„Quote ab … Partien“** (5, 10, 20, 30 oder 50): Wer im gewählten Zeitraum weniger gespielt hat, wird nicht aufgeführt. Vorgabe: 20, bei den letzten 3 oder 5 Saisons 10. Gleichstand wird wie in der Bestenliste entschieden.
* **Zeitraum:** Ewig oder die letzten 3, 5 oder 10 Saisons. Das Fenster wandert mit – bei 5 Saisons zählen in der Saison 2015 die Jahre 2011 bis 2015. Es sind für alle dieselben Saisons, auch wenn jemand pausiert hat. Auf der Zeitleiste ist nur golden, was gerade zählt. Dazu Filter nach Mannschaft und Wettbewerb.
* **Zeige:** Top 5, 10, 12, 20, 30, 50 oder alle. Bei vielen werden die Balken schmaler, das Pult mit ▶ bleibt beim Scrollen sichtbar.
* **Neue Nummer 1:** Bei einem Führungswechsel bremst das Rennen kurz ab und blendet den Namen gross ein.
* **Farbiger Streifen:** wer an den Saisonenden vorne stand. Antippen springt zum Beginn dieser Führung.
* **Verfolgen:** Balken antippen. Die Person bleibt golden im Bild, auch weiter hinten, mit ihrem echten Rang.
* **Chronik:** Führungswechsel, Punktbeste, grösster Aufstieg (in die ersten 12) und Neulinge der Saison.
* Innerhalb einer Saison laufen die Balken gleichmässig, weil die Daten keine Spieltage enthalten. Genau ist der Stand am Saisonende.

### Karte
* Jeder Punkt ist eine Person: nach rechts mehr Partien, nach oben bessere Erfolgsquote. Gold ab 50 %, blau darunter, hohl: spielt in der gezeigten Saison nicht. Die Ecken sind beschriftet: „Selten, aber stark“, „Oft und stark“, „Oft dabei“.
* ▶ lässt die Punkte durch die Saisons wandern. Regler, Tempo, Filter und verfolgte Person teilt sie sich mit dem Rennen.
* **Antippen oder „Finde“:** Die Person wird hervorgehoben und zieht ihre Spur durch die Jahre.
* **Zeige:** ab 5, 10, 20 (Standard) oder 40 Partien. Die Partien-Achse ist gestaucht (Wurzel), weil die meisten zwischen 10 und 60 Partien liegen. Namen erscheinen, wo Platz ist.

### Duell
* Zwei Personen, immer über die ganze Laufbahn. Die grosse Zahl zählt gewonnene Kennzahlen: Punkte, Quote, Siege, Siege in Folge, ungeschlagen in Folge und stärkste Saison. Partien und Saisons werden nur gezeigt.
* **Verlauf nach Saisons** zeigt, wer wann vorne lag. **Nach Partien** vergleicht bei gleich vielen Partien.
* **Gegner wählen:** „Wechseln“ öffnet eine Liste, in der jede Zeile im Duell-Stil leuchtet, je spannender, desto kräftiger. Berechnet aus Punkteabstand (45 %), Führungswechseln (30 %), gemeinsamen Mannschaften (15 %) und gemeinsamen Saisons (10 %); wer deutlich weniger gespielt hat als der andere, zählt anteilig weniger (`spannung`). Der Grund steht jeweils dabei.
* **Spannend für …:** die vier besten Gegner der zuletzt gewählten Person.
* **Als Bild teilen:** zeichnet das Duell mit demselben Werkzeug wie die Spielerkarte (`bildwerkzeug` in `shared.js`), in den Farben des eingestellten Designs.
* **Aktuell Kopf an Kopf:** heutige Mitglieder ab 20 Partien, die in den letzten zwei Saisons spielten und höchstens 2 Punkte auseinanderliegen.
* **Ewige Rivalen:** die Paare mit den meisten Führungswechseln (ab 40 Partien). Beide Listen berechnet die Seite bei jedem Laden aus den Daten.

### Laufbahn
„Laufbahn ansehen“ öffnet das Spielerfenster der Bestenliste direkt auf der Zeitreise (`BestenlisteDaten.laufbahnOeffnen`). Nach dem Schliessen steht alles wie zuvor. „Teilen“ im Fenster verschickt den Link zur Bestenliste.

### Links
`zeitreise.html?` mit `saison=2016` (Saisonjahr), `&wert=quote`, `&min=30` (nur bei der Quote), `&fenster=5` (3, 5 oder 10), `&top=20` (oder `alle`), `&team=Rhy 1`, `&wettbewerb=SGM`, `&folge=Name` `ansicht=karte&ab=10` sowie `&ansicht=duell&a=Name&b=Name&nach=partien`. Ungültige Angaben werden still verworfen.
