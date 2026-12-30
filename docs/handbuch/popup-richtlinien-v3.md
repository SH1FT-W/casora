# Casora Popup-Richtlinien v3 „Bühne“

> Orientierung, keine Vorschrift (seit 22.12.2026): Abweichen ist erlaubt, wenn es besser wird, siehe [README.md](README.md).

Kurzfassung vom 22.12.2026. Genaue Maße stehen im Code (`casora-core.js`, `theme_weich.yaml`); die lange Fassung mit allen
Einzelentscheidungen liegt in der Git-Historie dieser Datei. Die Abschnittsnummern bleiben, Kommentare im Code nennen sie.

![Licht nach v3: Kopf, Bühne, Liste](bilder/popup-v3-licht.webp)

## 1. Grundsätze

1. **Eine Sache zuerst**: oben in einem Blick die Antwort, wegen der man das Popup öffnet (die Bühne).
2. **Gleiches an gleicher Stelle**: Kopf, Bühne, Schnellwahl, Listen.
3. **Direkt bedienen**: ziehen, tippen, ±, keine versteckten Gesten für Häufiges.
4. **Ruhe vor Vollständigkeit**: Seltenes nach unten, Einstellungen ins Studio (§8).
5. **Zustand ohne Lesen**: Farbe, Form und Wort sagen dasselbe, Auswahl nie nur über Farbe.
6. **Nichts springt**: Popup erscheint fertig, Werte ändern sich ohne Sprung der Fläche.

## 2. Aufbau

Desktop ab 761 px: 900 breit, links Bühne, Schnellwahl und Verlauf, rechts die Listen; ohne Liste 552 und eine Spalte.
Bild-Bühne über beide Spalten. Handy: Sheet, eine Spalte (Kopf → Bühne → Schnellwahl → Verlauf → Listen). Beide Spalten
beginnen auf derselben Höhe. Den Ausgleich der Spalten machen die Layout-Bausteine (`UI.colBalance`, aus: `noBalance: true`).
Was zum laufenden Vorgang gehört („Programm abbrechen“), bleibt unter der Bühne (`underStage`), Zahlen dazu stehen rechts.

## 3. Kopf

Etikett (Raum, sonst „Zuhause“; auf Unterseiten die Seite davor) über dem Titel (Gerät ohne Raumnamen), darunter eine
einzeilige Statuszeile. Rechts Hauptschalter und ✕, für Admins ein Zahnrad ins Studio, auf Unterseiten links ‹. Der Kopf ist
überall gleich hoch. **Die Statuszeile wiederholt nie den Bühnenwert**; hat sie nichts Neues zu sagen, bleibt sie leer.

## 4. Bühne

Genau eine pro Popup, `UI.stage(type, o)`.

### 4.1 Typen (in dieser Reihenfolge wählen)

| Typ | Wofür |
|---|---|
| S1 Regler / S3 Position | stufenloser Wert (Licht, Lautstärke) / Jalousie, Tor, Vorhang |
| S2 Wert mit ± | Zielwert in Schritten (Thermostat, Klima, Befeuchter): groß steht das Ziel, klein der Ist-Wert |
| S4 Programm | Lauf mit Ende (Waschmaschine, Drucker, Saugroboter) mit der Hauptaktion |
| S5 Bild | Kamera, Klingel, Cover; Medien mit Cover als Kino (`UI.cinema`) |
| S6 Verlauf | Messwert, Energie, Pflanze: Wert, Diagramm, Zeitraum |
| S7 Zustand | „Ist alles in Ordnung?“ (Schloss, Alarm, Kontakte, Updates) |
| S8 Inhalt | eigener Hauptbereich (Kalender, Tabelle, Szenen, Listen) |

### 4.2 bis 4.6

- Bedienen: Wert zeigt beim Ziehen live mit, der Dienst kommt beim Loslassen; Tastatur und `role="slider"`.
- Mehrere Geräte (4.4): Bühne zeigt und bedient den gemeinsamen Wert, einzelne Geräte stehen in der Liste und öffnen ihre
  Unterseite im selben Popup. Die Seite einer Lampe ist das Ende der Kette, ohne Liste der übrigen Lampen (#126).
- Aus: Fläche bleibt gleich groß und bedienbar. Offline: grau, „zuletzt …“, keine Bedienung. Leer: `UI.empty`.

### 4.7 Rückfall

Passt nichts: S7 mit dem Zustand der Kachel. Nie eine leere Bühne.

### 4.8 Dial und Monde

S1 bis S4, S7 und S6 mit Bereich zeichnen sich als rundes Rad (aus: `o.dial: false`). Drei Ringe: Wert (drehbar, nur auf dem
Ring), Füllstand (ohne Knopf), Segmente (je Ding eins in Ampelfarbe). Die Mitte berührt den Ring nicht. Die Schnellwahl sitzt
als bis zu 4 **Monde** am Rad (`moons`), mehr öffnen als kleines Menü am Mond „Alle (n)“. Gefährliches ist nie ein Mond,
sondern eine ungefüllte Taste unter dem Rad mit Rückfrage.

## 5. Schnellwahl

Ohne Dial 2 bis 4 Kacheln (`UI.quick`) für die häufigsten Wahlen, mehr über „Alle (n)“. Antippen wählt sofort. Nichts
Gefährliches (Entriegeln, Alarm aus, Sirene).

## 6. Listen

Eine Platte je Abschnitt (`UI.section`, `UI.row.*`, `UI.group`), rechts in der Zeile höchstens ein Bedienteil. Reihenfolge
Bedienung → Zustand. Ab 12 Zeilen die ersten 12 und „Alle (n) ›“. Überschriften dürfen zählen („Leuchten · 2 von 4 an“).

- 6.1 Mehrere Regler gleicher Art: eine Liste mit Spur (`_casoraAqChanList`).
- 6.2 Zusatzgerät mit eigener Bedienung (Dosierpumpe): eine Zeile, die eine Unterseite öffnet.
- 6.3 Aktionswort rechts in Akzentfarbe („Erledigt“, „Pausieren“) statt Wert oder Schalter; Nicht-Rückholbares in zwei Schritten.

## 7. Diagramme

Nur Casoras `custom:casora-chart` (`window._hpChartCfg`, `HH.chart`).

- 7.1 Ein Diagramm pro Popup: auf der Bühne (S6, 160 hoch, Handy 140) oder als Abschnitt „Verlauf“ unter der Bühne (120).
  Höchstens 4 Serien, dann mit Legende.
- 7.2 Linie für Zustände, Balken für Summen. Abschnitt fest 24 Std. (Batterien 30 Tage; Pflanzen und Energie-Sensoren 7 Tage; laufendes Programm
  4 Std.), Umschalter nur auf der Bühne und der Messwertseite.
- 7.3 Farben aus dem Theme: Gerätefarbe für die eigene Größe, Temperatur Orange, Feuchte und Wasser Blau, Luft Türkis, Solar
  Gelb, Netz neutral, Akku Grün. Ampelfarben nur für Zustände.
- 7.4 Laden in Endhöhe; ohne Werte „Noch keine Werte“. 7.5 Name mit Zusammenfassung für die Sprachausgabe.
- 7.6 Zustand über die Zeit als Band mit einer Höhe, die Farbe sagt die Schwere.

## 8. Keine Einstellungen im Popup, aber Gewünschtes bleibt

Ein Popup ist die nächste Stufe nach der Kachel. Eingestellt wird im Studio; `UI.settings` und `UI.more` liefern in v3 nichts
(Ausnahme `keep: true`). **Fest:** Was Nutzer ausdrücklich gewünscht haben, bleibt und verschwindet nie still bei einem Umbau;
jede dieser Funktionen hat einen Test (`dev/unit/popup_v3_issue_features.mjs` und die genannten).

| Issue | Popup | Was bleibt | Wo |
|---|---|---|---|
| #98 | Netzwerk | Abschnitt „Internet“: Anbieter (auch aus einem Attribut, Studio „Wert aus“), öffentliche IPv4/IPv6, Latenz je Ziel | `05-weich-mehr.js`, Teil `inet` |
| #81 | Jalousien (Raum, einzeln) | Zeile „Beschattungsautomatik“ als letzte Zeile der Jalousien-Liste, sofort aktualisierend; „Automatik heute“ als Unterzeile; Studio-Felder „Shade automation“ / „Automation today“ | Vorlagen `casora_popup_cover`, `casora_cover` |
| #32 | Velair | Zeile „Zeitplan ›“ → Unterseite mit der Woche (ansehen, bearbeiten, an/aus, Ziel je Block); Zeile „Velair-Modus“ | `31-velair.js`, Teil `rows`, Seite `velair-plan` |
| #240 | Smart Heating Control | Zeile „Zeitplan ›“ → Unterseite mit den Profilen (Tage, wechseln), der Woche und den Zeitfenstern je Tag (bearbeiten); Zeilen „Manuell“ (mit „Automatik“), „Modus“ des Hauses, „Entscheidung“ | `51-smart-heating.js`, Teil `rows`, Seite `shc-plan` (Test `smart_heating.mjs`) |
| #269 | TV-Fernbedienung | Bühne S8: die Karte Firemote (HACS), wenn sie installiert ist und ein ADB-Player da ist, sonst Casoras eigene Fernbedienung (Steuerkreuz, OK, Zurück, Startseite, Wiedergabe/Pause, Lautstärke); Abschnitt „Apps“ (App starten); Zeile „Firemote“ mit dem, was für die volle Fernbedienung fehlt | `53-tv-remote.js`, Teile `stage`, `apps`, `hint` (Test `tv_remote.mjs`) |
| #23 | Türklingel | Zeile „Ton ›“ → Unterseite mit je einem Abschnitt „Innenklingel“ (Stummschaltung, Lautstärke, Klingelton für Besucher; Zeile „Ton“ zeigt „Innenklingel“) und darunter den Lautstärke-Reglern (Klingelton, Sprechen, Lautsprecher) | `24-klingel.js`, Teil `tonrow`, Seite `klingel-ton`; Innenklingel in `chimeSection` (Teil `vol`) |
| #89 | Fahrzeug | Kilometerstand im Abschnitt „Zustand“ (auch BMW CarData) | `03-popups.js`, Teil `state_s3` |
| #56 | Wetter | „gefühlt“ in der Mitte des Rads, immer wenn die Quelle einen Wert hat (Attribut `apparent_temperature` oder Sensor, ohne Studio-Schalter); die gefühlte Kurve im Verlauf nach der Studio-Wahl; Zusätzliche Werte aus dem Studio (`weather_extras`: Taupunkt, Windböen, Bewölkung, Niederschlag, Sonneneinstrahlung …) als Zeilen in „Details“ nach Regen, Wind und UV (was Rad und diese drei zeigen, nicht doppelt) | Vorlage `casora_weather` (Popup), `00-finder.js` `weatherSources` |

Nicht zurück: #35 (Jalousie-Stufen bleiben die Monde Auf · Beschatten · Zu). Dazu kommt „Stopp“ wie im Schnellmenü (u05-06, 26.11.2026), sobald eine der Jalousien anhalten kann (Funktion 8): Auf · Beschatten · Stopp · Zu, ohne Beschatten Auf · Stopp · Zu; Stopp ist nie gewählt. Test `cover_popup_stop.mjs`.

## 9. Zustände

Fehler beim Dienst: Wert springt zurück, kurzer Hinweis. Rückfrage: der Knopf wird zu „Bestätigen“, kein eigener Dialog. Themes
ohne Casora-Look behalten den Aufbau v2.

## 10. Bewegung

Öffnen nur mit `opacity` und `transform` (Token-Kurven), beim Ziehen ohne Übergang, `prefers-reduced-motion` schaltet alles aus.

## 11. Handy

Daumenreichweite: Bühne und Schnellwahl oben. In WebKit prüfen, nicht nur in Chrome.

## 12. Zugang

**Fest:** Tippflächen ab 44 × 44, Text 4,5 : 1 und Symbole 3 : 1 in hell und dunkel, Bedienteile mit Namen für die
Sprachausgabe. Symbol auf Gerätefarbe ist weiß (`inkOn(fill)`), Text darauf nach Kontrast (`inkOn(fill, 4.5)`). Nicht
Erreichbares ist ausgegraut und tut nichts.

## 13. Texte

Wörter aus [wortliste.md](wortliste.md), keine Gerätekennungen in Titeln (`casoraCleanName`), deutsch im Code, englisch in
`phrases/en.json`, dann `tools/i18ncheck.py`.

## 14. Bausteine

`variant: 'v3'` in der Vorlage bzw. in `casoraPopup.open(cfg)`; `UI.stage`, `UI.quick`, `UI.section`, `UI.row.*`, `UI.group`;
Layout über `HH.layout({ …, stage, quick })` oder `_casoraSoftKit.layout`. Maße in `--casora-v3-*` und `--casora-pv-*`.

## 15. Weiteres Verhalten

- Der Hauptschalter schaltet, was die Kachel schaltet. **Fest:** nie bei Schloss, Alarm, Tor, Sirene; dort eine Aktion mit
  Rückfrage, Gefährliches nie gefüllt.
- › öffnet eine Seite mit ‹, ↗ verlässt Casora. Unterseiten im selben Popup (`casoraPopup.sub`, `UI.page`), höchstens 2 Ebenen.
- Breite über `window.casoraPopupWidth('one' | 'two' | 'image')`, Spaltenpaar mit `UI.colsMark(a, b)` anmelden.
- Eigene Bühnen (Farbrad, Kaffee, Fußball-Tabelle, Abfall-Kalender, Rezepte, Frigate) bleiben.

## 16. und 17.

Entfallen (Beispiele und Mockups, weiter unter [bilder/](bilder/)).

## 18. Ein neues Popup bauen

| Teil | Datei |
|---|---|
| Inhalt | Modul `scripts/local/NN-name.js` (`P.popup(states, hass, variables)`, Teile über `P.sec`) |
| Öffnen + Stil | Vorlage `casora_popup_<name>` in `dashboards/casora/button_card_templates.json`, `variant: 'v3'` bei tap und hold |
| Kachel verbinden | Kachel-Vorlage erbt `"template": ["casora_entity", "casora_popup_<name>"]` |
| Test | `dev/unit/<name>.mjs`; mit Test-HA `dev/qa/regress/rNNN_<name>.mjs` |

Vorbilder: CO-Melder (`42-co.js`), Pulse (`14-pulse.js`). `content` wird einmal beim Öffnen ausgewertet; live bleibt nur eine
eigene Karte mit `triggers_update` (`_casoraSoftKit.secCard`). Vor dem Commit: an, aus, offline, leer und lange Namen angesehen
(kein `undefined`/`NaN`), `node dev/unit/popup_v3.mjs` grün.
