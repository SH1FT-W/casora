# Regeltests – welche Regel wird wie automatisch rot

Ziel: Fehler (Verhalten, Lesbarkeit, Texte, Sicherheit) macht ein Test rot, bevor ein Mensch sie sieht. Gestaltung ist
frei: hält ein Test nur eine Gestaltungsregel fest, wird er mit der neuen Lösung angepasst. Stufen: **statisch** (`dev/unit/`, Sekunden, läuft in jedem Gate) → **Laufzeit** (Test-HA,
`dev/qa/regress/` oder eigener Gate-Schritt).

Altlasten: Ein Regeltest nennt die bekannten Stellen mit Grund; neue Stellen sind rot, weniger ist immer in Ordnung
(keine Zahl nachziehen). Ist ein Umbau fertig, wird sein Regeltest im selben Commit vereinfacht. Neue Regeltests nur
für Fehler, die wirklich wiederkehren.

## 1. Schon vorhanden

| Regel | Test | Art |
|---|---|---|
| Verschachtelte Karte mit javascript-Aktion hat `do_not_eval`; Popup-Auftritt respektiert reduzierte Bewegung; kein Haken als Auswahlwert | `dev/unit/vorlagen_regeln.mjs` | statisch |
| Jede antippbare Vorlage hat `haptic` | `dev/unit/tippen_einheitlich.mjs`, `dev/unit/badge_haptic.mjs` | statisch |
| Vorlagen-JS kompiliert mit den echten Parametern (kein `let html`) | `dev/qa/check-templates.mjs` | statisch (Gate) |
| Badges gleich hoch, lange Namen mit `…`, Jalousie-Badge in Casora-Teal | `badge_summe_hoehe.mjs`, `badge_langer_name.mjs`, `badge_jalousie_farbe.mjs` | statisch |
| Wortlaut: du-Form, nie „Studio B“, gleiche Schlüssel/Platzhalter, Muster kompilieren | `wortlaut_regeln.mjs`, `wortlaut.mjs`, `phrasen_en.mjs`, `schloss_zustaende.mjs`, `oeffnungen.mjs`, `tools/i18ncheck.py`, `tools/phrase-gaps.py` | statisch |
| Eigene Fenster an `document.body` (Glocke, Menüs, Dialoge, Suche, Schoner) tragen `data-casora-window` und werden so übersetzt; sonst Grund in derselben Zeile (`// casora-window: none, …`). Glocken-Zeitleiste englisch | `dev/unit/i18n_body_windows.mjs`, `dev/unit/i18n_bell_timeline.mjs`, `dev/qa/regress/r898_body_windows_english.mjs` | statisch + Laufzeit |
| Werte in HTML-Strings escaped, jeder `esc` voll (& < > " '), Vorlagen mit feindlichen Namen ohne eingeschleustes Markup | `dev/unit/html_escape.mjs` (+ `tools/html-escape-check.mjs`), `dev/qa/regress/r330_html_escape.mjs` | statisch + Laufzeit |
| Keine neuen Datums- und Uhrzeit-Stellen in der Browser-Zone (Display-Zone-Helfer statt `getHours()`, `toLocaleTimeString()` ohne `timeZone` …); Liste der bekannten Stellen in `tools/display-zone-allow.txt`, ein behobener Fund muss auch von der Liste; echte Dauer/Gerätezeit mit `// display-zone: <kind>, <why>` in derselben Zeile; auch eine Uhrzeit, die an der 12/24-Stunden-Regel vorbeigeht, wird abgelehnt | `dev/unit/display_zone.mjs` (+ `tools/display-zone-check.mjs`) | statisch, Sperrklinke |
| Keine persönlichen Daten | `tools/privacy-check.py` (pre-commit + Gate) | statisch |
| Studio-Meldung im Dunkeln lesbar | `studio_toast_dunkel.mjs` | statisch |
| Keine doppelten Farben im Casora-Look | `farben_zwillinge.mjs` | statisch |
| Popup-Design: Kontrast Schalter/Pfeil auf aktiver Zeile, Kopf, langer Titel, Trefferflächen, Leck | `dev/qa/regress/r105_popup_design.mjs` | Laufzeit |
| Studio-Felder 38/44 px | `dev/qa/regress/r19_einstellungen_feldgroesse.mjs` | Laufzeit |
| Touch-Ziele 44 px (Handy-Leiste, Handy-Badges, Glocke, Seitenpunkte, Raumleisten-Pfeile), Maus unverändert | `dev/qa/regress/r768_tippen_44_touch.mjs` | Laufzeit |
| Offline-Kachel: Warnfarbe, gestrichelter Rand, „Offline · seit …“, kein Schalter | `dev/unit/tile_offline.mjs`, `dev/qa/regress/r769_offline_kachel.mjs` | statisch + Laufzeit |
| Umzug unverändert | `r24_umzug_wie_vorher`, `rf02_raum_ablauf`, `r121`, `r122` | Laufzeit |
| Leistung: Voll-Durchläufe, Leck, doppelte Abrufe | `dev/unit/leistung_13.mjs`, `dev/qa/leistung.mjs --grenzen dev/qa/leistung-grenzen.json` | statisch + Laufzeit (Zähler) |
| Popup v3 „Bühne“ ([popup-richtlinien-v3.md](popup-richtlinien-v3.md)): `UI.stage` S1–S8 und `UI.quick` da, migrierte Popups mit variant 'v3' und Bühne aus `UI.stage`, Schnellwahl ohne gefährliche Einträge und höchstens 4, Diagramme ohne Hex und nur 120/140/160 hoch, jede Popup-Vorlage in der Liste, Bausteine aus v2 (Zeilen, Breite, Symmetrie), keine neuen eigenen Breiten/Köpfe/Pfeile außer den bekannten Stellen | `dev/unit/popup_v3.mjs` | statisch |
