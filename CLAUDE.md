# Casora – Hinweise für Claude

Casora ist eine Home-Assistant-Integration (`custom_components/casora/`) mit Studio-Panel und
button-card-Vorlagen. Öffentliches Repo: keine persönlichen Daten (echte Entitäts-IDs, Namen,
Adressen, Zugangsdaten) in Code, Tests, Commits oder PR-Texten.

## Stil
- Texte, die Nutzer sehen, schreibt der Code auf Deutsch; die englische Fassung steht in
  `custom_components/casora/translations/dashboard/phrases/en.json` (Dashboard) bzw.
  `custom_components/casora/translations/panel/` (Studio). Danach `python3 tools/i18ncheck.py`.
- Ein eigenes Fenster an `document.body` bekommt `el.setAttribute('data-casora-window', '')` in derselben Zeile wie das
  `appendChild`, sonst übersetzt es niemand (#175). `casora-i18n.js` ist gebaut: Quelle `tools/build-i18n.py`.

## Bau-Handbuch
- **Design entscheidest du selbst.** `docs/handbuch/` beschreibt den heutigen Stand und die Gründe, es ist Orientierung und
  keine Vorschrift: bei neuen Kacheln, Popups und Studio-Flächen hineinschauen, abweichen, wenn es besser aussieht oder
  sich besser bedient. Dafür nicht nachfragen; die Abweichung kurz im Commit nennen.
- Hält ein Regeltest nur eine Gestaltungsregel fest (z. B. `dev/unit/popup_v3.mjs`), ihn mit der neuen Lösung im selben
  Commit anpassen. Tests für Verhalten, Daten und Sicherheit nicht aufweichen.
- Fest bleibt: Text und Symbole lesbar (hell und dunkel), Tippflächen am Handy groß genug, Gefährliches (Entriegeln,
  Sirene) nur mit Rückfrage, von Nutzern gewünschte Funktionen verschwinden nicht still (popup-richtlinien-v3.md §8).
- Studio-Einstellungen sind Entwürfe: jede Einstellung, auch ein Schalter, wirkt erst mit „Einstellungen speichern“
  und lässt sich verwerfen (`_cs`-Entwurf in `casora-panel-settings.js`), nie sofort.

## Vorlagen (button-card)
- Quelle ist `dashboards/casora/button_card_templates.json`. Nur dort ändern, danach
  `python3 tools/build-templates.py` – das baut `custom_components/casora/panel/casora-templates.json`.
- `casora-templates.json` nie von Hand bearbeiten. Bei Konflikten: Quelle zusammenführen, neu bauen.
- Die JSON-Quelle ist mit Einrückung 2 formatiert (`json.dumps(..., ensure_ascii=False, indent=2)`).

## Prüfen (ohne Home Assistant)
- `node dev/qa/check-templates.mjs` – alle `[[[ … ]]]`-Ausdrücke müssen 0 Fehler haben.
- `node --check <datei>` für jede geänderte JS-Datei.
- Unit-Tests: `node dev/unit/<name>.mjs` bzw. `python3 dev/unit/<name>_test.py` (Node 22).
  `dev/unit/vorlagen_print_js.mjs` ist ein Hilfsskript mit Argumenten, kein Test.
- Neues Python-Modul: `python3 dev/unit/no_config_writes_test.py` und `dev/unit/no_foreign_internals_test.py` laufen
  lassen; greift es auf HA zu, `docs/ha-annahmen.md` im selben Commit ergänzen.
- Jeder Bugfix bekommt einen Regressionstest, der ohne den Fix rot ist (`dev/unit/` ohne HA,
  `dev/qa/regress/` mit Test-HA – siehe `dev/qa/README.md`).

## Version und Release
- Allgemeines (Schema, Labels, „Refs #n“) steht in der globalen CLAUDE.md. Casora-eigen: Tag und Titel „vYY.M.N“, weil
  ältere Casora-Versionen nur v-Tags erkennen. `tools/release.sh` schlägt die Nummer vor und prüft sie.
- Fertiges geht gleich als stabiles Release raus (seit 04.12.2026), nie ohne grünes Gate:
  - üblich: Patch-Gate `dev/qa/gate-kopie.sh --patch` (enge Auswahl seit dem letzten grünen Gate, `dev/qa/README.md`), dann
    `tools/release.sh <version> --patch --publish`;
  - große Umbauten (viele Module, Vorlagen-Umbau, Migration, gespeicherte Daten): `dev/qa/gate-kopie.sh --voll`, dann ohne
    `--patch`. Ist das letzte volle Gate über 14 Tage alt, erinnert `release.sh`: nachfragen, tagsüber laufen lassen.
  - Nie ein Gate über Nacht laufen lassen (30.12.2026).
- `gate-kopie.sh` prüft den aktuellen Commit in `../casora-gate`, main bleibt frei. Sind Version und CHANGELOG committet,
  kommt nichts mehr dazu; Weiteres ins nächste Release.
- Beta nur für einen Fix auf Verdacht (Gerät nicht nachstellbar): `tools/release.sh --beta --publish`, Patch-Gate
  (`--patch --kette`) reicht, dazu `.qa/release-notes-<version>.md` (englisch) und die Beta-Nummer im manifest.
- Neue Regressionstests vor dem Merge einmal im Gate-Zustand prüfen: `dev/qa/probe.sh rNNN_name …` (~2–3 Min.);
  casora-test allein reicht nicht. Immer mit `// @deckt: <datei>#<global/funktion>,…` markieren: ohne laufen sie im Patch-Gate womöglich nicht.

## Nicht anfassen
- Version (`manifest.json`), `CHANGELOG*.md`, „Neu“-Popup (`casora-panel-welcome.js`, WHATS_NEW),
  Vorschaubilder unter `assets/themes/`, `.github/`, Versionszeile in `docs/index.html` – das gehört zum Release.

## Pull Requests
- Issues mit „Refs #N“ nennen, nie „Fixes #N“: geschlossen wird nach dem Release von Hand.
- Im PR-Text sagen, was bewusst nicht enthalten ist.
