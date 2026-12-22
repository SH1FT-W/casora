# Blaupause: neue Studio-Fläche

> Orientierung, keine Vorschrift (seit 22.12.2026): Abweichen ist erlaubt, wenn es besser wird, siehe [README.md](README.md).

Das Studio ist das Panel unter `custom_components/casora/panel/casora-panel*.js` (20 Dateien, eine Klasse,
Teile hängen sich als `P._name = function …` an den Prototyp). Es hat eigene Token und eine eigene
Schriftskala, die im Casora-/Nebel-Look aus den Design-Tokens des Themes gespeist werden.

> **Entschieden 06.11.2026 (Studio-Sprache): B Casora-Sprache** – Inter (`--casora-font-studio`),
> Radien 12/18/24/32 aus den Theme-Tokens, Sand-Platten (`--casora-studio-*` in `theme_weich.yaml`).
> Umgesetzt als Token-Änderung: die Studio-Token unten bleiben die einzige Quelle; ohne Casora-Theme
> gelten die Rückfallwerte (iOS-Werkzeug-Look 8/12/18/26, SF/System).

**Einstellungen sind Entwürfe.** Jede Einstellung, auch ein Schalter, landet erst im Entwurf (`this._cs`, Prüfung in
`_csOwnDirty`), zeigt die Speicherleiste und wirkt erst mit „Einstellungen speichern“ (`_csSave`); „Verwerfen“
(`_csDiscardAll`) nimmt sie zurück. Nie direkt beim Umschalten speichern (Fund 06.11.2026, Design-Bereich #129, r559).

## 1. Welche Fläche – welcher Weg

| Fläche | Wie | Vorbild |
|---|---|---|
| Einstellung | Block in einer der acht Kacheln: Eintrag in `NEU` (`casora-panel-settings.js`): `{ k, title, plain, kw, personal \| opt \| sec \| page, adv? }` (Regeln in Abschnitt 3) | „fuel“ (Tanken), „vent“ (Lüften-Push) |
| Abschnitt im Inspektor / Dashboard-Einstellungen | `SECS` in `casora-panel-b.js` bzw. `casora-panel-b-mehr.js` | „Scenes“, „Now Playing“ |
| Kachel-Felder | `fields: [ICON, TITLE, …]` am `TILE_TYPES`-Eintrag (`casora-panel-types.js`) | `casora_pulse` |
| Ablauf in Schritten (Assistent, Umzug) | `this._flowScreen({ full, icon, title, step: [n, m], lede, back })` → `s.body`, `s.acts`; Knopf `this._flowButton(s.acts, "Continue", fn)` | `_fillStep` in `casora-panel-basis.js` |
| Rückfrage | `await this._ask({ title, message, icon, picks, check, wide, confirmLabel, extend })` | „Open on phone“ in `casora-panel-b-mehr.js` |
| Suche („Wo finde ich …“) | Aktion `A(id, label, wörter, run, ok, way(…))` in `_mSearchItems` (`casora-panel-b-mehr.js`); jeder Block der Einstellungen erscheint dort von selbst (aus `window.casoraSettingsMap`) | „askfirst“, „ventpush“ |
| Neue Panel-Datei (selten) | Datei anlegen **und** in `__init__.py` an beiden Stellen eintragen (`_stamp()`-Liste und `_write_loader()`-Imports) | – |

## 2. Token des Studios (bevorzugt verwenden)

Definiert im Panel-Stil (`casora-panel.js`, „Schrift- und Eckensystem des Studios“):

| Token | Wert |
|---|---|
| Schrift | `--t-large 34` · `--t-title 22` · `--t-body 17` · `--t-callout 15` · `--t-foot 13` · `--t-caption 12` |
| Radien | Casora-Look `--r-s 12` · `--r-m 18` · `--r-l 24` · `--r-xl 32` (Theme-Tokens `--casora-r-small/-element/-row/-surface`; Rückfall ohne Casora-Theme 8/12/18/26) · Gruppe `--r-group` |
| Abstände | `--gap 18` · `--card-pad-h 16` · Zeile `--head-row 26` |
| Feldhöhe | `--k-h` (40 bzw. 46 am Handy); Einstellungszeilen min. 44 px (`r19_einstellungen_feldgroesse`) |
| Farben | `--casora-studio-*` aus dem Theme: `ink`, `cap`, `accent`, `done`, `chip`, `field`, `pane`, `sw-on/off`, `shadow` … |
| Symbolfarbe | `I().studioIcon(tone)` aus der zentralen Tabelle `STUDIO_ICON` (`casora-panel.js`) |

**Jede neue Farbe gilt für hell und dunkel**: Theme-Variablen `--casora-studio-*` in `modes: light` und
`modes: dark` von `theme_weich.yaml` (danach `python3 tools/build-nebel-theme.py` – `theme_nebel.yaml` wird
daraus erzeugt, nie von Hand bearbeiten); Studio-eigene Variablen, die nur im hellen Zweig
(`:host(.is-light)`) gesetzt werden, brauchen einen dunklen Rückfallwert. Sonst erscheint die Fläche im
Dunkeln hell mit heller Schrift (per-04, Test `studio_toast_dunkel.mjs`).


## 3. Einstellungen: acht Kacheln (seit 03.11.2026)

Eine Startseite mit Suche und acht Kacheln, nach dem benannt, was man tun will: Aussehen · Bedienen · Handy ·
Glocke & Meldungen · Haus & Geräte · Wetter, Strom & Tanken · KI · Updates & Einrichtung. Die Themen von 26.10.
mit ihren Unterseiten gibt es nicht mehr.

- **Haus & Geräte (`fold: true`):** ein Abschnitt pro Geräteart, jeder Block öffnet sich an seiner Überschrift, ohne „Erweitert“. Ein Sprung (Suche, Kachel) öffnet genau seinen Abschnitt (`_nOpen`). Das bleibt eine Ebene.
- **Höchstens zwei Ebenen:** Start → Kachel. Seltenes steht in der Kachel unter „Erweitert“ (zugeklappt, erst beim
  Öffnen gezeichnet). Keine dritte Ebene, keine Liste, die auf eine weitere Seite führt (Ausnahme: Updates).
- **Jede Kachel** hat eine kurze Zeile (auf dem Handy höchstens zwei Zeilen), **jeder Block** einen Titel und einen
  einfachen Satz, was man dort tut, **jede Einstellungszeile** einen kurzen Satz darunter (bei Listen: die erste
  Zeile). Für Laien: keine Fachwörter (Entität, Helfer, Template, YAML), Wörter nach der Wortliste.
- **Was nur dieses Dashboard betrifft**, steht als Block in der Kachel mit dem Schild „Nur dieses Dashboard“ und
  wird vom Studio selbst gezeichnet (`_csDashCard`) – kein Sprung in den Inspektor.
- **Ein Raster** (04.11.2026): Blocküberschrift, Satz, Platte und Hinweis darunter stehen auf derselben linken und
  rechten Kante wie der Block; Einleitung der Seite, „‹ Einstellungen“ und „Erweitert“ ebenso. Eine Plattenfarbe und
  ein Radius für alle Platten (`--casora-popup-row-fill`, Radius `--r-group` wie im Kachel-Editor), Zeilen 10 px innen. Keine Karte
  in der Karte, keine zweite Überschriftenebene (die erste Gruppenüberschrift entfällt, weitere Gruppen sehen aus wie
  die Blocküberschrift), ein Hinweis zu einer Zeile steht in der Platte unter ihr, kein Satz wird mit „…“ gekürzt.
  Die Styles stehen zentral in `casora-panel-settings.js` (`.cn-block`), nicht je Block; Test
  `dev/qa/regress/r545_settings_grid.mjs` (alle Kacheln, „Erweitert“ und innere Ausklapper offen, 1440/1180/820/393).
- **Ein „Erweitert“** (Entscheidung 26.11.2026, u03-08/u04-10/d04-05): überall dieselbe aufklappbare Zeile wie am
  Seitenende (`.cn-adv`): das Wort fett in Textfarbe (17/650), dahinter „ ›“, offen „ ⌄“, darunter höchstens eine
  graue Zeile mit dem Inhalt. Gilt auch für das Aufklappen in einer Platte (Uhr, Glocke: `.adv > .advsum` im
  Abschnitts-Code) und für Abfall (`.casora-pmore`) – keine Akzent-Linkzeile, kein Pfeil rechts. Das Verhalten jeder
  Stelle bleibt (zu, erst beim Öffnen gezeichnet bzw. offen gemerkt). Styles zentral in `casora-panel-settings.js`
  und `casora-panel-personal.js`, Test `dev/unit/settings_one_form.mjs`.
- **Eine Zeilenform** (Entscheidung 26.11.2026, d04-03): jede Einstellungszeile hat Titel 13 (`--t-foot`), den Satz
  direkt darunter (12, `--t-caption`, bricht um), dann das Feld darunter bzw. Schalter oder Wert rechts – egal ob
  Zeile aus `_flowRow`, `casora-prow` oder Feld eines Dashboard-Abschnitts (dessen Hinweis rückt unter den Titel,
  `rowHints` in `trimCard`; ein Hinweis mit Knopf bleibt unter dem Feld, sonst löst ein Tipp auf den Titel den Knopf aus). Ein Satz zum ganzen Block steht unter der Platte. Zeilen mit Symbol sind Auswahl-Listen
  (Kameras, Kalender) und behalten ihre Größe. Test `dev/unit/settings_one_form.mjs`.
- **Gespeichert** wird über eine Leiste für alles; Verlassen mit Ungespeichertem fragt.
- **Alte Wege** (Seiten-IDs wie `home`, `alerts`, Themen `t-*`, Fokus wie `security`) führen über `ROUTE` /
  `FOCUS_BLOCK` zur Kachel und zum Block – Sprünge aus dem Studio, der Glocke und gespeicherte Links bleiben gültig.
- **Neue Einstellung:** Block in die passende Kachel, Texte in alle Sprachen, `dev/unit/settings_map.mjs` grün
  (nichts verloren, jeder alte Weg führt an), Durchklick-Test `r480_settings_tiles`.

## 4. Texte

- **Studio-Code schreibt Englisch** (`tr("Fuel prices")`), die deutsche Fassung steht in
  `translations/panel/de.json`. Titel/Knöpfe englisch in Title Case, Hinweise in Satzschreibung.
- Wörter laut [wortliste.md](wortliste.md): Kachel (tile), Popup, Badge, Raum, Studio (nie „Studio B“),
  Sicherung, Entfernen vs. Löschen, du-Form.
- Werte, die nicht übersetzt werden dürfen (Namen, URLs): `data-no-i18n` am Element.
- Danach `python3 tools/i18ncheck.py`.

## 5. Verhalten

- **Ungespeichertes nicht verlieren**: Verlassen mit offenen Änderungen fragt nach (Fund per-08).
- Speichern über die vorhandene Speicherleiste/„Fertig“; Rückmeldung als Studio-Meldung.
- Rückgängig/Zeitreise wirken auf alles, was die Fläche ändert.
- Laden sichtbar machen (Zeitreise leer ohne Ladehinweis war ein Fund, per-11).
- Enter wählt in Suchlisten den Treffer (per-22, für 1.4 vorgemerkt).
- Dialoge passen auf Tablet 1024/768 neben die HA-Seitenleiste (per-03).
- Integration fehlt → Fläche erklärt, was fehlt, statt leer zu bleiben.

## 6. Pflicht-Zustände

| Zustand | Erwartung |
|---|---|
| leer (kein Dashboard, keine Räume, keine Einträge) | erklärender Text, Weg zum Anlegen |
| viele Einträge / lange Namen | scrollt, `…`, nichts überlappt |
| Fehler vom Server (WebSocket wirft) | Meldung in der Oberflächensprache, nie „Unknown error“ (umzug-03) |
| Desktop 1440 · Tablet 1024/768 · Handy 393 | Dialoge vollständig sichtbar |
| hell / dunkel · Casora / Casora Nebel | Kontrast, Meldungen lesbar |
| Deutsch / Englisch | keine Mischsprache |
| Tastatur | Esc schließt, Tab-Reihenfolge sinnvoll |

## 7. Checkliste

- [ ] Möglichst Studio-Token (`--t-*`, `--r-*`, `--casora-studio-*`); eigene Farben/Schatten hell und dunkel geprüft
- [ ] Neue Theme-Variablen hell + dunkel
- [ ] Texte englisch im Code, deutsch in `translations/panel/de.json`, `i18ncheck` grün
- [ ] Fläche über die Suche findbar (Suchwörter deutsch und englisch)
- [ ] `node --check` je Datei; Studio aus dem Checkout prüfen mit `CASORA_LOCAL=1`
- [ ] `dev/qa/ausrichtung.mjs --only <station>` ohne Fund (Symbole in Kreisen, Texte in Pillen, Radien)
- [ ] Unit-Test (`dev/unit/studio_*.mjs` als Vorbild), bei behobenem Fehler Regress-Test
- [ ] Panel-Änderung braucht in Prod einen HA-Neustart (siehe [test-und-release.md](test-und-release.md))
