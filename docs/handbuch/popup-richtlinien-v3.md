# Casora Popup-Richtlinien v3 „Bühne“

> Orientierung, keine Vorschrift (seit 22.12.2026): Abweichen ist erlaubt, wenn es besser wird, siehe [README.md](README.md).

Gilt seit 28.10.2026 (Entscheidung Maintainer: „Richtung 1 für alle Popups“, Theme bleibt, Aufbau wird neu).
Diese Seite ist die gemeinsame Designsprache der Casora-Popups – so wie Apples Human Interface Guidelines für iOS:
erst die Grundsätze, dann die Teile von oben nach unten, dann Maße, Zustände und Beispiele.

- **Theme bleibt**: Farben, Flächen, Schrift, Schatten und Radien kommen weiter aus „Casora“ (`theme_weich.yaml`). Neu ist nur der **Aufbau**.
- **Einzige Popup-Quelle.** Was aus der Blaupause v2 weiter gilt, steht in §15; wie man ein neues Popup baut
  (Dateien, Muster, Checkliste), in §18. Die alten Dokumente (v2, Blaupause, beide Umbau-Aufträge) liegen nur noch
  zum Nachlesen unter [archiv/](archiv/). Der Umbau aller Popups ist seit 06.11.2026 abgeschlossen.
- Nichts auf dieser Seite ist „OFFEN“. Passt ein Popup in keine Regel, hilft die Rückfallregel in §4.7 oder eine eigene Lösung.

![Licht nach v3: schlanker Kopf, Bühne mit Regler und Lichtfarbe, Szenen als Schnellwahl, Leuchten als Liste](bilder/popup-v3-licht.webp)

---

## 1. Grundsätze

1. **Eine Sache zuerst.** Jedes Popup beantwortet oben in einem Blick die Frage, wegen der man es öffnet
   („Wie hell?“, „Wie warm?“, „Wie weit offen?“, „Ist alles zu?“). Das ist die **Bühne**.
2. **Gleiches steht an gleicher Stelle.** Kopf, Bühne, Schnellwahl, Listen – in jedem Popup in dieser
   Reihenfolge. Wer ein Popup kennt, kennt alle.
3. **Direkt bedienen.** Ziehen, Tippen, ± – keine Menüs, keine versteckten Gesten für Häufiges.
4. **Ruhe vor Vollständigkeit.** Häufiges oben und groß, Seltenes unten in Listen, Seltenstes gar nicht (das ist das Studio, §8).
5. **Zustand ohne Lesen.** Farbe, Form und Wort sagen dasselbe (Gerätefarbe = an/aktiv, grau = aus).
   Auswahl nie nur über Farbe.
6. **Nichts springt.** Das Popup erscheint erst, wenn alles sitzt; Werte ändern sich ohne Sprung der Fläche.

## 2. Anatomie

```
┌─────────────────────────────────────────────────────────────────┐
│ ETIKETT                                          [Schalter] (✕) │  Kopf        §3
│ Titel                                                           │
│ Zustand · Zusatz · Zusatz                                       │
├─────────────────────────────────────────────────────────────────┤
│ ┌───────────────────────────┐   LISTE                           │
│ │          Bühne            │   ┌─────────────────────────────┐ │  Bühne       §4
│ │  (genau eine, Typ S1–S8)  │   │ Zeile                     › │ │  Listen      §6
│ └───────────────────────────┘   │ Zeile                  [◯ ] │ │
│ SCHNELLWAHL                     └─────────────────────────────┘ │
│ ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐                                 │  Schnellwahl §5
│ │     │ │     │ │     │ │     │                                 │
│ └─────┘ └─────┘ └─────┘ └─────┘                                 │
└─────────────────────────────────────────────────────────────────┘
```

| Fläche | Desktop ≥ 761 px | Handy |
|---|---|---|
| Mit Liste | 900 breit, **links nur** Bühne + Schnellwahl (+ der eine Verlauf, §7.1), **rechts alle** Listen | eine Spalte: Kopf → Bühne → Schnellwahl → Verlauf → Listen |
| Ohne Liste oder nur 1 Abschnitt | 552 breit, eine Spalte in derselben Reihenfolge | wie Desktop |
| Bild-Bühne (S5) | 900 breit, Bühne über **beide** Spalten, darunter links Schnellwahl, rechts Listen | eine Spalte |

Die Spalten beginnen auf derselben Höhe (v2 Regel 12, `UI.colsMark`). Am Handy ist das Popup ein Sheet von unten mit
Griff (vorhanden im Rahmen).

Leere Flächen (01.11.2026): Unter der kürzeren Spalte soll kein großer leerer Block stehen. Gemessen wird mit
`dev/qa/popup-galerie.mjs pruefen --spalten` (Unterkanten beider Spalten, `dev/qa/popup-spalten.mjs`); der Regeltest
`dev/qa/regress/r457_popup_spalten.mjs` lässt höchstens 200 px zu, die am 01.11. gemessenen Ausreißer stehen dort als
Obergrenze, die nicht wachsen darf. Unter dem Rad steht immer zuerst der Verlauf (§7.1), auch beim Wetter.

Spaltenausgleich (02.11.2026, eine Regel für alle): Die Layout-Bausteine (`HH.layout`, `_casoraSoftKit.layout`,
`_casoraStdLayout`) geben ihre Aufteilung an `_casoraUI.colBalance` (casora-core). Links fest: Bühne,
Schnellwahl, Verlauf, `underStage`; rechts die Abschnitte in Lesereihenfolge. Das offene Popup misst die Höhen und merkt
sie sich je Popup und Gerät (localStorage `casora_col_bal`); ab dann gilt beim Aufbau:
- Regel A: Ist rechts mehr als 120 px länger, rücken die ersten ganzen Abschnitte (Überschrift mit allen Zeilen) unter die
  Bühne, so viele, dass das Popup am niedrigsten wird. Eine Liste wird nie geteilt (Maintainer, 03.11.2026: geteilte
  Lichtliste sah schlecht aus). Die Reihenfolge bleibt die des Handys. Die Licht-Popups (Haus, Raum, Lampe) haben nur
  eine Liste und behalten darum ihren Aufbau.
- Regel B: Ist links mehr als 120 px länger und die ganze rechte Spalte höchstens 200 px hoch, wird das Popup einspaltig
  (552) mit dem rechten Teil unter der Bühne (nur v3).
Beim ersten Öffnen (noch nichts gemessen) baut sich das Popup nach dem Messen einmal um (Regel A); einspaltig (Regel B) wird es erst ab dem nächsten Öffnen. Ein langer linker Teil mit mehr
als 200 px rechts bleibt zweispaltig (Kamera unter dem Rad beim Drucker, Getränke beim Kaffee). Abschalten je Aufruf:
`noBalance: true`.

Breite (Prüfung 2, 01.11.2026): Die Layout-Bausteine (`HH.layout`, `_casoraSoftKit.layout`) legen jede Liste rechts ab;
bleibt rechts nichts, wird das Popup einspaltig und 552 breit (`casora_cols: 1`, liest der Rahmen). Unterseiten ohne eigene
Breite behalten die Breite der Seite davor; die Leer-Zeile allein ist immer 552. Schmale Fenster: `min(Breite, 100vw − 16)`
für alle Popups (vorher teils 92vw – iPad hoch 754 neben 804).

## 3. Kopf

```
ETIKETT                                           [Schalter]  (✕)
Titel
Zustand · Zusatz · Zusatz
```

| Teil | Regel | Maß |
|---|---|---|
| Symbol-Kachel | **entfällt** (die Bühne zeigt Farbe und Zustand) | – |
| Etikett | **In jedem Popup**, immer **über** dem Titel: der Raum (aus dem Dashboard, sonst der HA-Bereich des Geräts; ein Badge in einer Raumkarte: dieser Raum); bei Sammel-Popups und Popups ohne einen Raum „Zuhause“ (setzt der Rahmen, wenn sonst nichts dasteht); auf Unterseiten die Seite davor (setzt der Rahmen, wenn die Seite ‹ hat) | 12/700, Großbuchstaben, Sperrung .06em, Text 2 |
| Titel | Gerätename ohne Raum, höchstens 2 Zeilen, dann „…“ | 24/800, -0.02em (Handy 22) |
| Statuszeile | Zustand fett in Text 1, dann höchstens 2 Zusätze in Text 2, „·“ getrennt, eine Zeitform (unter 1 Std. „vor 11 Min.“, sonst „seit 14:42“). Hat der Inhalt keine eigene, zeigt der Rahmen den Zustand der Kachel-Entität (HAs Wort; ein Zustand der Wortliste in deren Wort – „Bereit“ statt „Leerlauf“, „An“ statt „Ein“ –, ein Rohwert ohne Übersetzung nie, dann „Seit 14:42“). **Keine Pflicht**, wenn das Rad schon alles zeigt (Entscheidung 26.11.2026, d03-06): nennt das Rad Zustand **und** Zeit („Entriegelt · Zuletzt vor 18 Min.“), bleibt die Zeile leer (siehe unten „wiederholt nie den Bühnenwert“) | 14/500, Zustand 14/700 |
| Hauptschalter | wie v2 Regel 2: schaltet, was die Kachel schaltet; nie bei Schloss, Alarm, Tor, Sirene | 51×31, Gerätefarbe |
| ✕ | immer, rechts außen | Kreis 40 auf Zeilenfläche, Trefferfläche 44 |
| ‹ | nur auf Unterseiten, links vor dem Etikett | Kreis 40 |
| Abstand Kopf → Bühne | | 20 |

**Zahnrad** (Einstellungen-Rework): Der Rahmen zeigt Admins links neben ✕ ein Zahnrad (`.header-gear`), nicht auf Unterseiten und nicht in der Studio-Vorschau. Von der Kachel führt es auf ihren Reiter „Popup“ im Studio, ohne Kachel zur passenden Stelle der Einstellungen (`casoraPopupGear`). Test `r604_popup_gear.mjs`.

**Kopf-Knöpfe beim Darüberfahren** (13.11.2026): ✕, Zahnrad und ‹ teilen eine Regel – eine Scheibe in Symbolfarbe mit 10 %, nur auf Zeigegeräten (`@media (hover: hover)`). Test `dev/unit/popup_kopf_hover.mjs`.

**Ein Kopf, eine Höhe** (Entscheidung 05.11.2026): Der Kopf ist in jedem Popup gleich hoch – Etikett-Zeile und
Statuszeile halten ihren Platz auch leer (ein Popup ohne Statuszeile, z. B. Licht, oder eins, dessen Rad Zustand und Zeit schon nennt, lässt die Zeile frei) –, und die
Bühne beginnt in jedem Popup auf derselben Höhe: der Rahmen rückt den ersten sichtbaren Inhalt auf denselben Abstand
unter den Kopf, auch wenn der Inhalt eine leere Karte darüber hat (casora-core.js `_paintSoft`, `_fitHeadGap`).
Nur ein zweizeiliger Titel macht den Kopf höher. Test `r578_popup_head_uniform.mjs`. Die Statuszeile bleibt
dafür einzeilig (26.11.2026, d03-07): passt sie nicht, fallen die Zusätze von hinten ganz weg, mit ihrem „·“; der
Zustand bleibt immer und endet nur allein mit „…“ (casora-core.js `headFit`, Test `dev/unit/kopf_eine_zeile.mjs`).
Das Wichtigste steht deshalb vorn.

Der Zustand steht nicht noch einmal groß auf der Bühne, **außer** als Wert (68 %, 21,2°) – die Bühne zeigt die
Zahl, die Statuszeile das Wort.

**Licht-Popups: ein Kopf für jeden Weg** (Entscheidung 03.11.2026). Egal wie das Popup geöffnet wird (Badge
„Beleuchtung“ auf Zuhause, Haus → Raum, Licht-Badge im Raum, Raum-Chip auf Zuhause, Lampen-Chip, Lampe aus einer
Liste, Raum mit einer Lampe): Etikett = der Raum (das Haus: „Zuhause“), Titel = „Beleuchtung“; die Seite einer Lampe:
Etikett = ihr Raum, Titel = die Lampe ohne Raumnamen. **Keine Statuszeile** – die Zählung steht nur in der
Listen-Überschrift („Lampen im Raum · 2 von 5 an“, Haus: „Räume · 4 von 17 Lampen an“), so ist der Kopf auf jeder
Seite gleich hoch und das Rad springt beim Wechsel Raum ↔ Lampe nicht. Den Kopf rechnet das Licht-Modul
(`_casoraLightSoft.headOf`, Raum aus dem Dashboard: `placeOf`); der Rahmen zeigt ihn unverändert (`head_fixed`:
kein Raum-Etikett der Kachel, kein Etikett der Seite davor, nichts gekürzt, keine Rückfall-Statuszeile). Die Seite
einer Lampe hat ihren eigenen Hauptschalter (nur diese Lampe); das Haus hat den Hauptschalter „Alle aus“: er schaltet
nur aus, nie ein, mit Rückfrage, und ist ausgegraut, solange alles aus ist (14.11.2026: am Handy fehlte er nach dem Laden,
solange „Wer sieht das?“ noch lud; Test `r791_haus_licht_hauptschalter.mjs`). Eine Lichtgruppe im Raum („Spots“) ist überall **eine**
Zeile. **Die Lampe ist das Ende der Kette** (Issue 126, Entscheidung 05.11.2026): Die Seite einer einzelnen Lampe ist
immer eine Einzelgerät-Seite wie beim Thermostat, egal wie sie geöffnet wird (aus der Raum-Übersicht, aus den Lampen
einer Licht-Kachel, Raum mit einer Lampe, eigene Kachel oder Chip der Lampe): nur die Bühne mit dem, was zu dieser
einen Lampe gehört (Rad mit Helligkeit, Lichtfarbe/Weißton, ihr Mond „Effekte“; **kein** Mond „Szenen“ mit den Szenen
des Raums – die stehen in der Übersicht), **keine Liste der Lampen des Raums**, einspaltig (552). Aus einer Liste
geöffnet führt ‹ immer zurück in diese Liste, kein Springen von Lampe zu Lampe. Listen von Lampen haben nur die
Raum-Übersicht, das Haus und eine Licht-Kachel mit eigenen „Lichter im Pop-up“ (`S.lampAlone`, Test
`r586_lamp_page_end_of_chain.mjs`). Zeilen: Name ohne Raum, Unterzeile kurz („Aus“,
„An · 80 %“). Ein Raum, dessen Lichtgruppe **eine** Lampe hält, öffnet von überall (Haus-Liste, Licht-Badge des Raums)
gleich die Seite dieser Lampe (Entscheidung 03.11.2026). Wer aus einer Liste antippt, nennt den Ort: die Seite einer
Lampe trägt den Raum der Liste, in der sie angetippt wurde (`_casoraBackNext.head`), auch wenn das Dashboard die Lampe
keinem Raum zuordnet. Ein eigener Popup-Titel (`room_name`) gilt nur für die Seite einer Lampe; ein Raum heißt immer
„Beleuchtung“ (nie „WOHNZIMMER / Wohnzimmer“). Tests `r516_light_popup_uniform.mjs`, `r517_house_room_one_lamp_label.mjs`.

**Die Statuszeile wiederholt nie den Bühnenwert** (Entscheidung 01.11.2026): weder die Zahl der Bühne („513 W“) noch den
Satz in der Rad-Mitte („Aktiviert · Zuhause“). Sie sagt etwas anderes in Worten – Energie: woher der Strom kommt („Bezug
aus dem Netz · Akku bereit“, „Solar deckt 80 %“, „Netz offline“); Alarm und andere S7 ohne eigenes Wort: seit wann
(„Seit 14:42“). Liest sich der erste Teil der Kopfzeile wie der Wert bzw. Satz der Bühne (auch HAs Zustandswort als Rückfall: „Aus“ im Kopf und im Rad, „Verriegelt“ zweimal), setzt der Rahmen „Seit 14:42“ dafür ein (`_dedupeHead`, Zeit der Kachel-Entität). Nennt das Rad schon eine Zeit („Zuletzt vor 18 Min.“, „Seit 19:40“), entfällt dieser Teil ganz, statt die Zeit ein zweites Mal zu sagen; bleibt kein Zusatz, ist die Statuszeile leer und hält nur ihren Platz (Entscheidung 26.11.2026, d03-06: Schloss, Waschmaschine, Trockner, Spüler, Drucker, Steckdose u. a. – kein Fehler). Geprüft
von `popup-geo.mjs` („doppelt“: erster Teil der Kopfzeile = Wert bzw. Satz der Bühne). Umgekehrt nennt das Rad nicht noch
einmal, was schon im Kopf steht: die Wetterwarnung zeigt ihr Gebiet nur in der Statuszeile, im Rad stehen Satz,
„Bis …“ und bei mehreren die Zahl (14.11.2026, Test `warning_area_once.mjs`).

## 4. Bühne

Genau **eine** Bühne pro Popup, direkt unter dem Kopf, ohne Überschrift darüber. Seit 31.10.2026 zeichnet sie sich bei
S1–S4, S7 und S6 mit Bereich als **Dial** (§4.8, ohne Platte); sonst ist sie eine Platte:
Fläche `--casora-soft-row-fill`, Radius **32** (`--casora-r-surface`), Innenabstand **20**, Abstand der Teile **16**.
Die Bühne nimmt vorhandene Bedienlogik (Live-Werte, Dienste, Rückfrage) und ordnet sie neu – keine zweite Logik
neben der alten.

### 4.1 Die Typen

| Typ | Name | Wofür | Aufbau |
|---|---|---|---|
| **S1** | Regler | Licht, Dimmer, Lautstärke als Hauptsache | links senkrechter Regler 96×236 (Handy 88×200), Radius 30, Füllung von unten in Gerätefarbe (`--casora-lps-fill`), Symbol unten im Regler; rechts groß der Wert, darunter ein Wort, unten ein Segment (z. B. Lichtfarbe) |
| **S2** | Wert mit ± | Thermostat, Fußbodenheizung, Klima, Befeuchter-Ziel, Velair | groß steht immer der **Zielwert**, den ± ändert (nie der Ist-Wert neben ±); oben klein, was er bedeutet („Heizt auf“, „Ziel aller Räume“); Mitte − Wert + (Knöpfe 56 rund, Wert 72/800); unten der Ist-Wert und ein Zusatz („Jetzt 21,5° · Ventil 64 %“); Leiste darunter erlaubt (v2 Entscheidung 4) |
| **S3** | Position | Jalousie, Markise, Tor, Garage, Vorhang | links Grafik, die man zieht (Füllung von oben, Griff 60×6), rechts groß der Wert, darunter „2 von 3 offen“ |
| **S4** | Programm | Waschmaschine, Trockner, Spüler, 3D-Drucker, Saugroboter, Mäher, Kaffee | groß die Restzeit oder der Zustand („1:24 Std.“, „Bereit“), darunter Fortschrittsbalken 8 hoch, Programmname; die Hauptaktion („Jetzt starten · Eco 50°“) als Pille 52 hoch über die Bühnenbreite **in** der Bühne |
| **S5** | Bild | Kamera, Klingel, Frigate, Medien (Cover), Rezept | das Bild ist die Bühne (Kamera 16:9, Cover quadratisch), Bedienung (Wiedergabe, Sprechen) direkt darunter in derselben Platte |
| **S6** | Verlauf | Messwert, Energie, Batterie-Gerät, Pflanze, Diagramm-Kachel | groß der aktuelle Wert mit Einheit, daneben Trend („+0,4° in 1 Std.“), darunter Diagramm 160 hoch, Zeitraum-Umschalter als Segment |
| **S7** | Zustand | Sicherheit, Kontakte, Schloss, Alarm, Updates, Netzwerk, Person, Batterie-Übersicht, Wetterwarnung | Symbol 64 in Ampelfarbe, daneben ein Satz („Alles zu“, „2 Fenster offen“), darunter höchstens 3 Kennzahlen; eine Hauptaktion („Alle verriegeln“) als Pille in der Bühne, Gefährliches nie gefüllt |
| **S8** | Inhalt | Kalender, Abfall, Fußball, Szenen, Einkaufsliste, Liste von Entitäten, „Mehr“-Popup, Updates-Liste | keine eigene Bühne: der eigene Hauptbereich (Monatsraster, Tabelle, Szenenraster) steht an ihrer Stelle, in derselben Platte |

**Kino (Entscheidung 13.12.2026):** Läuft auf einem Player etwas mit Cover (Film, Serie, Sender, Musik, Podcast, Spiel), steht das
Cover groß hinter dem Kopf bis an den Popup-Rand und läuft per Maske in die Fläche aus (`UI.cinema`, `UI.cinemaOn`; der
Rahmen malt es, `_syncCinema`). Kopf weiß auf dunklem Verlauf, Titel links darunter, Lautstärke als Balken unter den Tasten,
bis zu vier Quellen als Pillen, Lautsprecher zum Gruppieren darunter. Höhe höchstens 46 % des Fensters; ein Hochformat-Cover
im breiten Popup steht ganz vor seiner unscharfen Kopie. Beim Scrollen geht das Bild mit, der Kopf bekommt wieder die Farben
des Popups. Ob Kino oder
Rad, entscheidet der Moment des Öffnens und bleibt, solange das Popup offen ist (§1.6); ein Titel ohne Cover lässt den Platz
mit einem ruhigen Symbol stehen. Beim Rad (§4.8, Schallplatte bzw. ruhige Scheibe) bleiben: Player ohne Cover und der Medien-Badge. Tests `media_cinema.mjs`, `r9740_media_cinema.mjs`.

### 4.2 Wert-Schrift

| Wo | Maß |
|---|---|
| Wert S1/S3/S4/S6 | 56/800, -0.03em, Ziffern gleich breit (`tabular-nums`), Einheit 22/700 in Text 2 direkt dahinter |
| Wert S2 | 72/800 |
| Satz S7 | 22/800 |
| Wort/Zusatz unter dem Wert | 15/600, Text 2, 6 Abstand |

### 4.3 Bedienen auf der Bühne

- Ziehen und Tippen auf den Regler setzt den Wert (wie heute `.lps-bar` und `UI.slider`); Tastatur: Pfeile ±1 %,
  Bild auf/ab ±10 %; `role="slider"` mit `aria-valuenow`.
- Während des Ziehens zeigt der Wert live mit; der Dienst wird wie heute erst beim Loslassen gerufen.
- ± in S2: ein Tipp = ein Schritt des Geräts (`target_temp_step`, sonst 0,5°), Halten wiederholt.
- Die Bühne ist nie waagrecht scrollbar und nie höher als 280 (S5 und der Dial §4.8 ausgenommen).

### 4.4 Mehrere Geräte

Gruppen (Raum-Licht, Haus-Heizung, Jalousien eines Raums) zeigen auf der Bühne den **gemeinsamen** Wert (Mittel bzw.
Anteil) und bedienen alle; die einzelnen Geräte stehen rechts in der Liste. Bei S2 ist das das gemeinsame Ziel
(„Ziel aller Räume“, bei unterschiedlichen Zielen das Mittel mit „Ø“; im Rad einzeilig „Ziel aller“ bzw. „Ø Ziel“); ein Schritt ± verschiebt alle Ziele um einen Schritt, Drehen am Knopf setzt beim Loslassen alle eingeschalteten Räume auf den gewählten Wert (ausgeschaltete bleiben aus).

**Ein Gerät aus der Liste antippen** (Zeile mit ›) öffnet seine **Unterseite im selben Popup** (v2 Regel 7): ‹ links,
Etikett = Titel der Gruppe („Fußbodenheizung“), Titel = Raum bzw. Gerät, kein Hauptschalter der Gruppe. Die Unterseite ist
ein vollständiges v3-Popup dieses einen Geräts – eigene Bühne (gleicher Typ wie die Gruppe), Schnellwahl, der Verlauf unter dem Rad (§7.1), rechts
der Zustand. Sie zeigt dieselbe Seite, die das Gerät auch einzeln öffnet (ein Popup pro Ding).

![Unterseite „Wohnzimmer“ aus der Fußbodenheizung: ‹ und Etikett, Bühne mit Ziel, Modus, Zustand, Verlauf, Einstellungen](bilder/popup-v3-heizung-raum.webp)

### 4.5 Aus, offline, leer

- **Aus**: Bühne bleibt gleich groß, Füllung leer, Wert „Aus“ in Text 2, Bedienung bleibt nutzbar (Ziehen schaltet ein).
- **Nicht erreichbar**: Statuszeile sagt es, Bühne grau (Deckkraft .5), letzter Wert mit „zuletzt …“, keine Bedienung.
- **Noch kein Gerät**: Bühne enthält die Leer-Zeile (`UI.empty`) mit „Im Studio wählen ›“.

### 4.6 Zuordnung ohne Nachdenken

Für jedes bestehende Popup steht der Typ in der Tabelle des (abgeschlossenen) Auftrags
([archiv/popup-rework-v3-auftrag.md §5](archiv/popup-rework-v3-auftrag.md)). Neue Popups wählen nach dieser Reihenfolge:
1. Gibt es einen Wert, den man stufenlos stellt? → S1 (Helligkeit/Lautstärke) bzw. S3 (Position).
2. Stellt man einen Zielwert in Schritten? → S2.
3. Läuft ein Programm mit Ende? → S4.
4. Ist ein Bild das Wichtigste? → S5.
5. Zählt der Verlauf eines Messwerts? → S6.
6. Geht es um „ist alles in Ordnung?“ über mehrere Dinge? → S7.
7. Sonst → S8.

### 4.7 Rückfallregel

Passt ein Popup trotz Tabelle nicht (fehlende Daten, ungewöhnliches Gerät): **S7** mit dem Zustand der Kachel und
ohne Hauptaktion. Nie zwei Bühnen, nie eine leere Bühne.

### 4.8 Dial (Entscheidung 31.10.2026)

Die Bühne ist ein großes rundes Rad. Vorlage: `vergleich/2026-10-31-design/dial-alle.html` (klickbar). Baustein:
`UI.stage(type, o)` zeichnet S1, S2, S3, S4, S7 – und S6, wenn der Wert einen Bereich hat – als Dial; kein eigener Typ,
die Typen S1–S8 und ihre Felder bleiben. `o.dial: false` behält die Platte (nur mit Grund im Kommentar).

| Teil | Regel | Maß |
|---|---|---|
| Rad | Quadrat, Breite `min(400, Spalte / 1,18)` – Platz für die Monde links und rechts (Prüfung 2); Desktop (ab 761) in **jedem** Popup gleich groß, so groß wie eine Spalte des 900-Popups es zulässt (≈ 348, iPad 820 ≈ 307), ein- wie zweispaltig – beim Wechsel Gruppe → Raum (‹) springt nichts (01.11.2026); Handy ≈ 305 | viewBox 420 |
| Bogen | 270°, Start 135° (unten links), Ende unten rechts; Lücke unten | Radius 150, Spur 26 |
| Spur | `--casora-soft-control-fill` | |
| Gefüllter Teil | Gerätefarbe `--casora-popup-accent`, darunter derselbe Bogen weich verwischt (Glow, Deckkraft .55) | |
| Teilstriche | außen, 41 Striche, jeder zehnte länger; Text 2 mit Deckkraft .4 | 26–32 bzw. 38 vom Bogen |
| Knopf | nur bei drehbarem Wert, am Ende des Bogens; `--casora-lps-knob`. Aus: Ring leer, kein Knopf, aber Pfeiltasten, Mausrad und Ziehen beginnen beim angezeigten Ziel; Aus am Minimum (Fußbodenheizung 5,0 °C) zeigt „Aus“ statt des Werts. Ein Wert ohne Zahl (offline) zeichnet einen leeren Ring | Radius 19 |
| Mitte | (Überschrift 13–15/600, höchstens 2 Zeilen, kurz: „Ziel“) · Wert 80/800 (Handy ≈ 63) mit Einheit 28/700 in Text 2 · Wort 15/600 · Zusatz 13/600. Teile mit „·“ stehen je in einer eigenen Zeile (nie ein „·“ am Zeilenrand); Kennzahlen lesen sich natürlich: Zahl vorn bei Zählungen („2 geöffnet“), sonst das Wort vorn („Seit 19:40“, „Zuletzt vor 7 Min.“) | |
| Sicherer Innenkreis | die Mitte berührt den Ring nie: jede Zeile bleibt 4 px innerhalb seines Innenrands (Radius 137 von 420); ein Wort als Wert (36, zwei Zeilen), ein Satz kleiner (26, drei Zeilen), lange Wörter trennen; Zusatz höchstens 2 Zeilen. Geprüft von `popup-geo.mjs` („rad“) | |
| Ohne Mond unten | die leere Lücke wird hochgezogen: die Fläche des Rads endet bei 88 % seiner Breite, die Zeichnung darunter ist abgeschnitten (kein negativer Rand – das Rad lag sonst über dem Segment darunter) | |

**Drei Ringe**

| Ring | Für | Verhalten |
|---|---|---|
| (a) Wert | S1 Helligkeit/Stufe/Lautstärke, S2 Zielwert, S3 Position | drehbar: Ziehen **nur auf dem Ring** (nicht in der Mitte, nicht außen), Mausrad, Tastatur (Pfeile ±1 Schritt, Bild ±10, Pos1/Ende), `role="slider"`. Der Wert zeigt live mit, der Dienst kommt erst beim Loslassen (bei Tasten/Mausrad 400 ms nach dem letzten Schritt), Rückfrage wie überall. S2: Bereich `min`/`max`/`step` des Geräts, der Ring rastet auf den Schritt; − / + (44 rund) stehen in der Mitte und nehmen den Ring mit. Heizen (`heat`): Verlauf blau → orange → rot; der Ist-Wert (`current`) ist ein Punkt auf dem Ring. Medien: die Schallplatte (schwarzes Vinyl mit Rillen) dreht sich in der Mitte, solange es spielt, das Cover ist ihr rundes Etikett (ohne Cover: Gerätefarbe mit Note); „Lautstärke 35 %“ steht unter dem Rad. |
| (b) Füllstand | S4 Fortschritt, Akku, Tank, Luftqualität, S6 mit Bereich (Prozent: 0–100) | nicht drehbar, kein Knopf; ohne Wert bleibt der Ring leer. Ein S6-Messwert ohne bekannten Bereich behält die Diagramm-Platte (kein Raten). S6 Leistung im Raum (Entscheidung 04.11.2026): Ring = Anteil am Haus (wenn der Hausverbrauch aus den Energie-Einstellungen bekannt ist; Wert bleibt „155 W“, darunter „18 % vom Haus“, nie über 100 %); sonst (Entscheidung 07.11.2026) Ring = Leistung jetzt gegen den üblichen Bereich des Raums: 95. Perzentil seiner Stunden-Maxima der letzten 30 Tage aus HAs Langzeit-Statistik (Summen-Raum: Maxima der Geräte je Stunde addiert), aufgerundet auf eine runde Stufe (… 100, 150, 200, 250, 300, 400, 500, 750, 1000 …), darunter „Üblich bis 500 W“; seltene Spitzen zählen so nicht, liegt der Wert darüber, ist der Ring voll (nie über 100 %), die Skala ändert sich nicht live (höchstens stündlich neu geholt). Weniger als 3 Tage Stunden-Werte: die Spitze der letzten 24 Std. aus der 5-Minuten-Statistik („Spitze 24 Std.: 2,9 kW“, nie kleiner als jetzt). Werte nie mitten im Wert umbrechen (geschützte Leerzeichen). Solange die Skala lädt, ein leerer Ring; Platte nur ohne Statistik; das Haus-Popup behält seinen Energiefluss. Das Diagramm einer S6-Bühne steht unter dem Rad. |
| (c) Segmente | S7 über mehrere Dinge: Türen & Fenster, Schlösser, Batterien, Updates, Räume, Personen, Pulse | je Ding ein Segment in Ampelfarbe (grün in Ordnung, gelb beobachten, orange Warnung, rot Alarm, grau aus/nicht erreichbar; `UI.stage` Töne `good`/`caution`/`warn`/`bad`/`off`), Lücke 4° (ab 13 Dingen 2°, ab 25 1°), Name als Tooltip; nicht in Ordnung leuchtet weich. Türen & Fenster: offen und gekippt orange, rot nur in der Alarmstufe (`casoraSecurityLevel`, z. B. abwesend scharf; Prüfrunde u07-07, Test `kontakte_ring_ton.mjs`). `w`: gewichtete Segmente (Pulse: 3 ausgefallen, 40 gut). S7 ohne Liste: ein Ring in der Ampelfarbe (Pulse-Status: Gut grün, Beobachten gelb, Prüfen orange, Ausgefallen rot, Lernt/nicht erreichbar grau – r520). Binärsensor (#377): aktiv ein Ring in der festen Farbe seiner Art, offenes Fenster/Tür/Garage orange, Rauch/Gas/CO/Wasser/Problem/Sicherheit/Hitze/Manipulation rot, Bewegung/Belegung und alle übrigen neutral Teal (Ton `teal`), inaktiv leer; Verlaufspunkte und Band nehmen für jeden Eintrag dieselbe Farbe nach dessen eigenem Zustand, nie den Popup-Akzent (der folgt der Badge und damit dem Zustand jetzt; Test r9738). |

**Monde** (statt der Schnellwahl-Kacheln, sobald die Bühne ein Dial ist)

| Regel | Wert |
|---|---|
| Form | rund, 76 (Handy ≥ 62), Fläche `--casora-soft-control-fill`, Symbol 22 in Text 2 über dem Wort 11/700 (höchstens 2 Zeilen, Umbruch nur an Leerzeichen; **nie ein Trennstrich, nie mitten im Wort** (01.11.2026): ein Wort ab 10 Zeichen wird so klein gesetzt, dass es in den Mond passt (10 bzw. ab 13 Zeichen 9 px, kleiner Mond bis 7 px), oder der Mond bekommt ein Kurzwort (`short`, z. B. „Alle“ für „Alle aktualisieren“; voller Name bleibt Tooltip und Sprachausgabe)). Namen, die das Gerät mitbringt (Effekte und Profile einer Lampe, `fit`), werden nie kleiner als 11 px (14.11.2026): ab einem Wort mit 10 Zeichen zeigt der Mond das erste Wort, ist auch das zu lang, die ersten 7 Buchstaben mit „…“ (Test `moon_fit_word.mjs`). Monde mit gleichem Anfang („WZ Dreamview An/Aus“) zeigen nur den Unterschied, der volle Name ist Tooltip und Name für die Sprachausgabe |
| Gewählt | Fläche `--casora-soft-seg-on`, Ring 3 in Gerätefarbe mit weichem Schatten, Symbol in Gerätefarbe (zur Schrift hin abgedunkelt, 3 : 1) |
| Lage (Grad, 0 = rechts) | 1: 155 · 2: 155, 25 · 3: 155, 90, 25 · 4: −150, −30, 155, 25 – Abstand 53,5 % der Radbreite vom Mittelpunkt (außerhalb des Knopfwegs, nie am Ringende), unten (90°) 44 %; die Teilstriche unter einem seitlichen Mond fallen weg. Geprüft von `popup-geo.mjs` („rad“: Mond ≥ 6 px vom Knopfweg) |
| Hauptaktion | S4/S7-Aktion („Jetzt starten“, „Alle verriegeln“) ist der Mond unten (90°; bei 1 oder 3 Monden rechts unten 25°), gefüllt in Gerätefarbe. **Gefährliches ist nie ein Mond** (Unscharf schalten, Alarm beenden, Alle entriegeln): ungefüllte Pille mit roter Schrift unter dem Rad, mit Rückfrage |
| Licht-Popup | höchstens **zwei** Monde (Entscheidung 03.11.2026): links „Szenen“ – ein kleines Menü am Mond mit den Szenen des Raums (auch bei einer Szene; ohne Szene kein Mond; markiert, solange eine Szene der Liste gilt), rechts „Effekte“ der Lampe (auch allein rechts, `right`). Kein dritter Mond unter dem Rad, Szenen nie als einzelne Monde. Test `light_effects.mjs`, `r516_light_popup_uniform.mjs` |
| Mehr als 4 | die 3 häufigsten + Mond „Alle (n)“ (ohne ›); er öffnet ein **kleines Menü direkt am Mond** (Entscheidung 01.11.2026): Platte im Casora-Stil mit Schatten, Zeilen Symbol + Wort, die gewählte hinterlegt, Antippen wählt sofort und schließt, Tipp daneben oder Esc schließt; bleibt immer im Fenster (Handy: Breite höchstens Fenster − 16). Test `moon_menu.mjs` |
| Verboten | wie §5 |

Aufruf: `UI.stage(type, { …, moons: items | function })` – `items` wie `UI.quick`; eine Funktion ruft den vorhandenen
Schnellwahl-Baustein des Popups auf, sein `UI.quick` wird eingesammelt (keine zweite Logik). `moonsLive` wie `UI.quick`
`o.live` (Jalousie: der gewählte Mond folgt dem Mittel). Ohne Dial (S5, S8, leer) werden die Monde wieder Kacheln unter
der Bühne. Das Feld „quick“ im Layout entfällt dann.

Symbole: nur einfarbige MDI-Symbole (Outline, wo es sie gibt: `mdi:lock-outline`, `mdi:door-closed`,
`mdi:window-closed-variant`, `mdi:speaker`, `mdi:spotify`, `mdi:radio`, `mdi:television`, `mdi:cast-audio`) bzw. die
Casora-Symbole; keine Emojis. Ein Symbol aus einem anderen Satz (`ios:lamp-floor`) wird auf dem Mond auf MDI abgebildet.
Medien: ohne Quellen-Spalte und ohne Lautsprecher zum Gruppieren steht rechts nichts – das Popup ist einspaltig 552
breit; am Handy schließen sich die leeren Plätze für Titel, Unterzeile und Fortschritt, solange nichts spielt (die Tasten
rücken unter die Lautstärke; Tablet und Desktop behalten die Plätze, dort springen die Tasten bei „Play“ nicht; 14.11.2026,
Tests `media_popup_one_column.mjs`, `r64`). Ein Fernseher hat keine Schallplatte (ruhige Scheibe mit `mdi:television`, aus ohne Lautstärke-Zeile). Farben nur aus Tokens (`--casora-color-*`, `--casora-soft-*`, `--casora-lps-knob`).

## 5. Schnellwahl

Ist die Bühne ein Dial (§4.8), wird die Schnellwahl zu **Monden** um das Rad; die Kacheln unten gelten für Popups ohne Dial.

Kacheln für die 2–4 häufigsten **Wahlen** – Modi, Szenen, Programme, Vorgaben („Auf / Beschatten / Zu“).

| Regel | Wert |
|---|---|
| Anzahl | 2 bis 4 in einer Reihe, die Kacheln füllen die Reihe (2 je halbe Breite, 14.11.2026); Handy: 4 als 2 × 2, 3 bleiben eine Reihe |
| Kachel | gleich breit, mindestens 96 hoch, Radius 24, Innenabstand 14, Fläche `--casora-soft-control-fill` |
| Inhalt | Symbol 24 oben links, unten Titel 14/700, optional Unterzeile 12/500 („ab 13:00“, „Aktiv“); öffnet eine Kachel die Seite eines Werts, steht der Wert darunter (Energie: „620 W“, „1,8 kW“, Netz beim Einspeisen „↑ 520 W“, Akku „78 %“, 14.11.2026) |
| Gewählt | Fläche `--casora-soft-row-active` mit `--casora-soft-row-active-shadow`, Symbol in Gerätefarbe, Unterzeile „Aktiv“ oder der Wert |
| Überschrift | nur wenn die Kacheln sich nicht selbst erklären („Szenen“, „Modus“); Stil der Listen-Überschrift §6 |
| Abstand | 16 unter der Bühne (mit Überschrift: 24 bis zur Überschrift), 10 zwischen den Kacheln |
| Mehr als 4 | die 3 häufigsten + Kachel „Alle (n)“ (ohne ›) → Unterseite mit Auswahl-Liste (v2 Regel 6) |
| Verboten | Gefährliches (Entriegeln, Alarm aus, Sirene), An/Aus des Hauptschalters, Navigation › |

Antippen wählt sofort (kein „Übernehmen“); ist das Gerät aus, schaltet die Wahl es ein (v2 Regel 2).

## 6. Listen

Die Listen sind die gruppierten Platten aus Variante B (Commit „Popup rework variant B“, Tokens `--casora-pv-*`).

| Teil | Wert |
|---|---|
| Platte | eine pro Abschnitt, Fläche `--casora-popup-row-fill`, Radius 20, kein Abstand zwischen den Zeilen |
| Trennlinie | 1 px `--casora-pill-divider`, ab dem Text (52 vom Plattenrand), fehlt neben einer hinterlegten Zeile |
| Zeile | mindestens 52 hoch, Innenabstand 12 / 16 / 12 / 12, Symbol 28 mit Radius 8 (12 + 8 = 20 konzentrisch) |
| Symbol | aus: `--casora-soft-icon-off`; an/aktiv: Gerätefarbe mit weißer bzw. dunkler Glyphe (DP-17) |
| Titel / Unterzeile | 15/700 / 13/500 in Text 2, Unterzeile einzeilig mit „…“ am Handy |
| Rechts | Schalter (51×31) **oder** Wert 14/600 **oder** Wert + › **oder** ↗ **oder** ein Aktionswort (§6.3) – nie zwei Bedienteile |
| Überschrift | außen über der Platte, 13/600, Großbuchstaben, Sperrung .04em, Text 2, Einzug 16 (bündig mit dem Text), 8 bis zur Platte |
| Abstand | 24 zwischen Abschnitten und zwischen den Spalten |
| Reihenfolge | Bedienung → Zustand → Verlauf (v2 Regel 5, ohne Einstellungen §8) |
| Lange Listen | ab 12 Zeilen die ersten 12 und „Alle (n) ›“ (v2 Regel 9) |

Die Überschrift darf zählen: „Leuchten · 2 von 4 an“, „Räume · 2 heizen“.

### 6.1 Regler in einer Liste (Entscheidung 03.11.2026, „Liste mit Spur“)

Mehrere Werte derselben Art, die man einzeln zieht (Farbkanäle einer Beckenlampe), stehen als **eine Platte** wie jede
Liste, nicht als einzelne bunte Pillen. Muster: `_casoraAqChanList` (`scripts/local/02-devices.js`), Regeltest
`dev/unit/aquarium_dose_v3.mjs`, Regress `r522`.

| Teil | Wert |
|---|---|
| Zeile | oben Farbpunkt 10, Name 15/600 links, Wert 15/600 rechts in Text 2; darunter die Spur; Innenabstand 12 / 0 / 14 |
| Spur | 6 hoch, Radius 3, `--casora-soft-control-fill`; Füllung **einfarbig** in der Farbe des Werts (kein Verlauf) |
| Knopf | 16 rund, weiß mit leichtem Schatten, sitzt am Ende der Füllung – bei jedem Wert, auch 0 % |
| Bedienen | die ganze Zeile ist der Regler (`data-casora-slider`, Achse x): Ziehen, Tippen, Pfeiltasten wie `UI.slider` |
| Trennlinie | 1 px zwischen den Zeilen |

`UI.slider` (breite Pille mit Verlauf) bleibt für einzelne Regler (Klingel-Lautstärke, freie Licht-Kachel).

### 6.2 Zusatzgerät mit eigener Seite: Dosierpumpe (Entscheidung 03.11.2026)

Ein Gerät, das zum Popup gehört, aber eigene Bedienung hat (Dosierpumpe am Becken), steht als **eine Zeile** in der
rechten Spalte und öffnet eine Unterseite – nur wenn es eingerichtet ist, sonst ändert sich nichts.

| Teil | Wert |
|---|---|
| Zeile | „Dosierung“, Unterzeile „4 Kanäle · alles in Ordnung“, rechts „heute 4,5 ml ›“ |
| Warnung | Behälter unter 20 % oder weniger als 7 Tage: Symbol und Unterzeile in Warnton, genannt wird der dringendste Kanal („Calcium reicht noch 3 T.“, nur der Füllstand: „Calcium fast leer“) |
| Unterseite | eine Zeile je Kanal: Name, Unterzeile kurz („heute 1,5 ml · noch 61 T.“), dünner Balken für den Behälter, › |
| Kanalseite | Zustand (Behälter, Reicht noch, Heute dosiert, Gesamt), Dosiermenge mit ± 0,1 / 0,5 und Schnellwahl, „Jetzt dosieren“ mit Rückfrage |

### 6.3 Aktion in der Zeile (Entscheidung 26.11.2026, Muster vom 04.11.2026)

Eine Zeile darf rechts statt Wert oder Schalter **ein kurzes Aktionswort in Akzentfarbe** tragen, wenn die Aktion genau
zu dieser Zeile gehört und keine eigene Seite braucht. Das ist kein Textlink (§15.4), sondern ein Bedienteil der Zeile.

| Teil | Regel |
|---|---|
| Wort | ein Verb oder Zustand, höchstens zwei Wörter: „Erledigt“ (Pflege: Teil getauscht/gereinigt), „Pausieren“ / „Abspielen“ (Medien-Badge, Abschnitt „Läuft“), „Neu starten“, „Bestätigen“, „Aktivieren“ |
| Aussehen | 16/500 in Akzentfarbe (`actionTone: 'accent'`, `UI.group` Feld `action`), kein ›, kein Rahmen; läuft die Aktion, grau (`actionBusy`) |
| Allein | ersetzt Wert und Schalter der Zeile – nie Wort **und** Wert/Schalter (§6 „nie zwei Bedienteile“); ein Balken darunter ist erlaubt |
| Nicht rückholbar | zwei Schritte am selben Ort: das erste Tippen macht aus dem Wort die Rückfrage („Erledigt“ → „Zurücksetzen“, `confirm`), nach 4 s ohne zweites Tippen kehrt es zurück |
| Unterzeile | wie §6 (einzeilig, am Handy mit „…“); das Wort rechts wird nie gekürzt |

## 7. Diagramme

Grundlage ist Casoras eigene Diagrammkarte `custom:casora-chart` (`scripts/casora-chart.js`, Richtung A „ruhig“), in
Popups über `window._hpChartCfg(entity, titel, zeitraum, farbe, höhe)` (`01-basis.js`) und `HH.chart(titel, platte)`
(`02-devices.js`). Kein anderes Diagramm in Popups (keine apexcharts-Karte, kein eigenes SVG).

### 7.1 Wo ein Diagramm steht

| Rolle | Wann | Wo | Höhe |
|---|---|---|---|
| **Bühne** (S6) | Der Verlauf ist die Hauptsache: Messwert, Energie, Pflanze, Luftqualität, Diagramm-Kachel | in der Bühne, unter dem großen Wert | 160 (Handy 140) |
| **Abschnitt „Verlauf“** | Der Verlauf ergänzt eine andere Bühne: Temperatur bei Heizung/Thermostat, Leistung bei Waschmaschine, Trockner, Spüler, Drucker, Durchsatz beim Netzwerk | Desktop: **linke Spalte unter dem Rad** (nach den Monden bzw. der Schnellwahl), eigene Platte; rechts stehen nur Listen. Handy: Bühne → Verlauf → Listen | 120 |

- **Verlauf unter das Rad (Entscheidung 01.11.2026):** Hat ein Popup eine Bühne und einen Verlauf, steht der Verlauf links
  unter der Bühne, rechts nur Listen (Netzwerk: WLANs, Geräte, Internet). Bleibt rechts nichts, wird das Popup einspaltig
  (552). Die Layout-Bausteine machen das selbst (`HH.layout`, `_casoraSoftKit.layout`: Feld `chart` bzw. `metric` oder
  `history: '<feld>'`; `history: false` nur mit Grund). Ausnahme Bild-Bühne S5 (über beide Spalten). Regeltest
  `dev/unit/popup_v3_history_left.mjs`. Ventilator und Luftreiniger bauen ihr Raster selbst: Zustand ist ihr einziger
  Abschnitt. Mit höchstens 2 Zeilen einspaltig 552 (Bühne → Verlauf → Zustand); ab 3 Zeilen bleibt der Zustand rechts
  neben Bühne und Verlauf, 900 (wie Regel B in §2: einspaltig nur bei kurzer rechter Spalte; Entscheidung 07.12.2026,
  einspaltig rutschte die Liste bei 900 px Fensterhöhe unter den Rand). Test `fan_popup_one_column.mjs`.
- **Höchstens ein Diagramm** – entweder auf der Bühne (S6) oder als Abschnitt „Verlauf“, nie beides.
- **Nie** ein Diagramm über oder neben einer Bühne S1–S5; nie zwei Diagramme nebeneinander.
- **Mehrere Messgrößen** in einem Diagramm nur mit Legende und höchstens 4 Serien; sonst eine Serie und die Wahl über
  Auswahl-Zeilen in der Liste (v2 Entscheidung 3: Zeile tippen wechselt das Diagramm, gewählte Zeile hinterlegt, ohne ›).

### 7.2 Aussehen (Richtung A „ruhig“, gilt)

| Teil | Regel |
|---|---|
| Platte | Abschnitt: Fläche `--casora-popup-row-fill`, Radius 20 wie die Listen; Bühne: in der Bühnen-Platte ohne eigene Fläche |
| Kopf der Platte | links Titel 15/700 („Temperatur“, „Leistung“), rechts „Details ›“ zur Messwertseite; auf der Bühne kein Titel (der Wert darüber sagt es) |
| Linie | 2 px, Fläche darunter 12 % → 0, Hilfslinien gepunktet, Skala rechts mit 3 Werten (wie `casora-chart` heute) |
| Balken | für Summen je Zeitraum (kWh je Tag, Verbrauch je Monat); Linie für Zustandsgrößen (Temperatur, Leistung, Feuchte) |
| Ablesen | keine schwebende Blase: auf der Bühne liest die große Zahl mit (`readout: 'hero'`), im Abschnitt die Zahl im Plattenkopf (`readout: 'own'`) |
| Zeitraum | Abschnitt: fest 24 Std.; läuft ein Programm: 4 Std. **Ausnahmen** (Entscheidung 26.11.2026, d03-09), weil sich dort in 24 Std. kaum etwas bewegt: Batterien 30 Tage, Pflanzen 7 Tage, Energie-Sensoren 7 Tage. Ein Abschnitt hat **nie** einen Umschalter (3D-Drucker und Lüften hatten einen, entfernt; Tests `printer_plug.mjs`, `raumklima_popup_komfort.mjs`). Umschalter nur auf der Bühne (S6) und der Messwertseite, als Segment unter dem Diagramm: **24 Std. · 7 Tage · 30 Tage** (Diagramm-Kachel zusätzlich „Jahr“) – Wörter wie `27-chart.js`. Energie-Unterseiten (Solar, Haus, Netz, Akku): **4 Std. · 24 Std.** (#195, `20-energie-fokus.js`); Solar und Haus öffnen auf 4 Std., Netz und Akku auf 24 Std. (geglättet auf 15 Min.), eine Wahl gilt für alle vier Seiten bis zum Neuladen (nicht gespeichert), Test `r819_energy_focus_span.mjs` |
| Abstände | Kopf → Diagramm 8, Diagramm → Segment 16, Innenabstand der Platte 16 |

### 7.3 Farben

Nur Theme-Variablen, nie feste Farben im Aufruf (heute noch `#0A84FF`, `#8E8E93`, `#FF9F0A`, `#FF453A` – beim Umbau ersetzen):

| Messgröße | Farbe |
|---|---|
| eine Serie, die zum Gerät gehört (Leistung, Energie des Geräts, Helligkeit) | Gerätefarbe `--casora-popup-accent` |
| Temperatur | `--casora-color-orange` |
| Luftfeuchte, Wasser | `--casora-color-blue` |
| Luftqualität, CO₂ | `--casora-color-teal`; Grenzwerte als gepunktete Linie, Bereiche nie farbig füllen |
| Solar / Netz / Akku (Energie) | `--casora-color-yellow` / `--casora-color-neutral` / `--casora-color-green` |
| Spannung, Stromstärke, Nebenwerte | `--casora-color-neutral` |
| weitere Serien in einer Legende | `--casora-color-violet`, `--casora-color-pink`, `--casora-color-mint` in dieser Reihenfolge |

Linie gegen Platte mindestens 3 : 1, hell und dunkel (`popup-geo.mjs`). Ampelfarben (grün/orange/rot) nur für
Zustände, nie als Serienfarbe.

### 7.4 Zustände

- **Lädt**: Platte in Endhöhe, Fläche ruhig, keine Linie – das Popup springt nicht, wenn die Werte kommen
  (vorhandenes `data-casora-charts-ready`).
- **Keine Werte**: Leer-Zeile in derselben Höhe, „Noch keine Werte“ (DP-09) – keine leere Fläche, keine Achsen ohne Linie.
- **Nicht erreichbar**: letzte Werte grau, im Kopf „zuletzt 14:42“.
- **Fahrenheit, Einheiten, Dezimalstellen** wie die Wortliste und die Entität (`unit_of_measurement`, Anzeige-Genauigkeit).

### 7.5 Zugang

Jedes Diagramm hat einen Namen für die Sprachausgabe mit Zusammenfassung
(„Temperatur, letzte 24 Std., 19,8 bis 22,1 °C, jetzt 21,2 °C“); der Zeitraum-Umschalter ist ein Segment mit `role="tab"`.

### 7.6 Zustandsband

Für einen Zustand über die Zeit (Pulse-Status: Gut, Beobachten, Prüfen, Ausgefallen, Lernt) statt Linie oder Balken
ein **Band** (Entscheidung 03.11.2026, Variante A, r521):

- **eine Höhe** für jeden Zustand (14, Radius 7) – die Schwere sagt die Farbe, nicht die Höhe; Spur darunter
  `--casora-popup-row-fill`
- Abschnitte gerundet, 3 px Lücke zwischen Nachbarn; Prüfen und Ausgefallen leuchten weich (Schatten in ihrer Farbe)
- Farben wie Ring und Verlauf: Gut grün, Beobachten gelb, Prüfen orange, Ausgefallen rot, Lernt grau gestreift
- Achse darunter wie §7.2 (Beginn links, „Jetzt“ rechts); **Legende** (Punkt, Wort, Dauer) erst ab zwei Zuständen
  im Zeitraum – ein Zustand allein ist das ganze Band

## 8. Clean: keine Einstellungen, kein Mehr (Entscheidung 31.10.2026)

Ein Popup ist **die nächste Stufe nach der Kachel, keine Schaltzentrale**: etwas mehr Infos und etwas mehr Bedienung
als die Kachel, dann ist Schluss. Eingestellt wird im Studio.

- **Kein** Abschnitt „Einstellungen“, **kein** „Weitere Einstellungen ›“, **kein** „Mehr (n)“ – auch nicht für
  Fachwerte (Spannung, Firmware, Diagnose) und nicht für Automatik-Schalter („Beschattung“, „Heute aussetzen“).
- `UI.settings`, `UI.settingsRow` und `UI.more` liefern in v3 nichts (`UI.v3()` in `casora-core.js`); nur ein Aufklapper,
  der den Rest einer Liste zeigt, um die es im Popup geht, bleibt (`UI.more(id, html, { keep: true })`, „Alle 14 anzeigen“).
- Gilt für Kacheln, Badges, Chips und Unterseiten gleichermaßen. Was an diesen Stellen stand, entfällt ersatzlos
  (kein Umzug in die Liste), außer es ist die Bedienung oder Information, wegen der man das Popup öffnet.

**Ausnahme (Entscheidung 01.11.2026):** Was Nutzer ausdrücklich gewünscht haben (Issue), ist Inhalt, keine Einstellung –
es bleibt als Zeile, Abschnitt oder Unterseite („… ›“), im v3-Stil: kein „Mehr“-Aufklapper, kein „Weitere Einstellungen“.
Ein Aufräum-Umbau entfernt so etwas nie still; jede dieser Funktionen hat einen Test, der sie im v3-Popup verlangt
(`dev/unit/popup_v3_issue_features.mjs`, dazu `velair.mjs`, `smart_heating.mjs`, `klingel.mjs`).

| Issue | Popup | Was bleibt | Wo |
|---|---|---|---|
| #98 | Netzwerk | Abschnitt „Internet“: Anbieter (auch aus einem Attribut, Studio „Wert aus“), öffentliche IPv4/IPv6, Latenz je Ziel | `05-weich-mehr.js`, Teil `inet` |
| #81 | Jalousien (Raum, einzeln) | Zeile „Beschattungsautomatik“ als letzte Zeile der Jalousien-Liste, sofort aktualisierend; „Automatik heute“ als Unterzeile; Studio-Felder „Shade automation“ / „Automation today“ | Vorlagen `casora_popup_cover`, `casora_cover` |
| #32 | Velair | Zeile „Zeitplan ›“ → Unterseite mit der Woche (ansehen, bearbeiten, an/aus, Ziel je Block); Zeile „Velair-Modus“ | `31-velair.js`, Teil `rows`, Seite `velair-plan` |
| #240 | Smart Heating Control | Zeile „Zeitplan ›“ → Unterseite mit den Profilen (Tage, wechseln), der Woche und den Zeitfenstern je Tag (bearbeiten); Zeilen „Manuell“ (mit „Automatik“), „Modus“ des Hauses, „Entscheidung“ | `51-smart-heating.js`, Teil `rows`, Seite `shc-plan` (Test `smart_heating.mjs`) |
| #269 | TV-Fernbedienung | Bühne S8: die Karte Firemote (HACS), wenn sie installiert ist und ein ADB-Player da ist, sonst Casoras eigene Fernbedienung (Steuerkreuz, OK, Zurück, Startseite, Wiedergabe/Pause, Lautstärke); Abschnitt „Apps“ (App starten); Zeile „Firemote“ mit dem, was für die volle Fernbedienung fehlt | `53-tv-remote.js`, Teile `stage`, `apps`, `hint` (Test `tv_remote.mjs`) |
| #23 | Türklingel | Zeile „Ton ›“ → Unterseite mit den Lautstärke-Reglern (Klingelton, Sprechen, Lautsprecher) | `24-klingel.js`, Teil `tonrow`, Seite `klingel-ton` |
| #89 | Fahrzeug | Kilometerstand im Abschnitt „Zustand“ (auch BMW CarData) | `03-popups.js`, Teil `state_s3` |
| #56 | Wetter | „gefühlt“ in der Mitte des Rads, immer wenn die Quelle einen Wert hat (Attribut `apparent_temperature` oder Sensor, ohne Studio-Schalter); die gefühlte Kurve im Verlauf nach der Studio-Wahl; Zusätzliche Werte aus dem Studio (`weather_extras`: Taupunkt, Windböen, Bewölkung, Niederschlag, Sonneneinstrahlung …) als Zeilen in „Details“ nach Regen, Wind und UV (was Rad und diese drei zeigen, nicht doppelt) | Vorlage `casora_weather` (Popup), `00-finder.js` `weatherSources` |

Nicht zurück: #35 (Jalousie-Stufen bleiben die Monde Auf · Beschatten · Zu). Dazu kommt „Stopp“ wie im Schnellmenü (u05-06, 26.11.2026), sobald eine der Jalousien anhalten kann (Funktion 8): Auf · Beschatten · Stopp · Zu, ohne Beschatten Auf · Stopp · Zu; Stopp ist nie gewählt. Test `cover_popup_stop.mjs`.

## 9. Zustände des ganzen Popups

| Zustand | Verhalten |
|---|---|
| Lädt | Platten in Endgröße, Inhalt mit Fläche `--casora-soft-control-fill` statt Text; kein Spinner in der Mitte |
| Fehler beim Dienst | Wert springt auf den echten Zustand zurück, kurzer Hinweis in der Statuszeile (3 s) |
| Rückfrage | wie heute (`confirm`): der Knopf wird zu „Bestätigen“, kein eigener Dialog |
| Theme ohne Casora (Standard, Glas) | bleibt beim bisherigen Aufbau (v2); v3 gilt nur im Weich-Rahmen (`:host([soft])`) |

## 10. Bewegung

| Was | Wert |
|---|---|
| Popup öffnen | `--casora-ease-enter` / `--casora-dur-enter` (320 ms), nur `opacity` und `transform`, erst wenn alles sitzt |
| Wert auf der Bühne | Füllung 180 ms `cubic-bezier(.36,0,.16,1)`, beim Ziehen ohne Übergang |
| Schnellwahl wählen | Fläche 160 ms (`--casora-dur-feedback`), Druck `scale(var(--casora-press-scale))` |
| `prefers-reduced-motion` | alle Übergänge aus |

## 11. Handy (393, WebKit)

- Eine Spalte, Reihenfolge wie §2; Sheet-Rand 16, Kopf mit Griff.
- Bühne S1: Regler 88×200; S2: Wert 64; Schnellwahl 2 × 2 ab 4 Kacheln.
- Alles muss mit dem Daumen erreichbar sein: Bühne und Schnellwahl stehen im oberen Drittel des Sheets.
- **Immer in WebKit prüfen** (Safari/iPhone), nicht nur Chrome.

## 12. Zugang

- Trefferflächen mindestens 44 × 44 (Schnellwahl-Kachel und Zeilen ohnehin größer).
- Text auf Fläche mindestens 4,5 : 1, Symbole 3 : 1 – hell und dunkel (`dev/qa/popup-geo.mjs`).
- Symbol auf Gerätefarbe (Listen, Bühne, Kopf, Chips): immer weiß (Entscheidung 06.12.2026) – `inkOn(fill)`. Text auf der Farbe weiter nach Kontrast (`inkOn(fill, 4.5)`, dunkle Glyphe auf Gelb, Orange, Hellgrün).
- Offline: Knöpfe, deren Gerät nicht erreichbar ist (Kamera, Sirene), sind ausgegraut (Deckkraft .5) und tun nichts.
- Regler, Schalter und ± mit Namen für die Sprachausgabe (`aria-label`, `role`, Wert).
- Auswahl zusätzlich über Form (Hinterlegung, Schatten), nie nur über Farbe.

## 13. Texte

- Wörter aus [wortliste.md](wortliste.md). Aktionen sagen, was passiert („Jetzt starten“, „Alle verriegeln“).
- Neue sichtbare Texte deutsch im Code, englisch in `translations/dashboard/phrases/en.json`, dann `tools/i18ncheck.py`.
- Keine Gerätekennungen in Titeln (`casoraCleanName`).

## 14. Bausteine und Tokens

| Baustein | Aufruf | Zweck |
|---|---|---|
| Rahmen-Schalter | `casora_popup.variant: 'v3'` in der Vorlage bzw. `variant: 'v3'` in `casoraPopup.open(cfg)` | Host-Attribut `data-casora-pv="v3"`: Kopf ohne Kachel, Tokens aus §3–§6; Unterseiten erben |
| Bühne | `UI.stage(type, o)` | Platte mit Typ S1–S8 (Felder in §5 des Auftrags); S1–S4, S7, S6 mit Bereich als Dial (§4.8: `moons`, `segs`, `progress`, `heat`, `current`, `min`/`max`/`step`, `cover`) |
| Schnellwahl | `UI.quick(items, label?)` | `items: [{ icon, text, sub, active, svc, confirm }]` |
| Listen | `UI.section`, `UI.row.*`, `UI.group` | wie v2, Aussehen aus den `--casora-pv-*`-Tokens |
| Layout | `HH.layout({ …, stage: 'stage', quick: 'quick' })` und `_casoraSoftKit.layout` | Bühne + Schnellwahl links oben, Rest rechts |

| Token | Wert | Wofür |
|---|---|---|
| `--casora-v3-stage-radius` | 32 | Bühnen-Platte |
| `--casora-v3-stage-pad` | 20 | Innenabstand Bühne |
| `--casora-v3-stage-gap` | 16 | Teile in der Bühne |
| `--casora-v3-value-fs` / `-value-fs-big` | 56 / 72 | Wert S1/S3/S4/S6 / S2 |
| `--casora-v3-quick-h` / `-quick-radius` | 96 / 24 | Schnellwahl |
| `--casora-lps-knob` | weiß (dunkel: warmweiß) | Knopf des Dials |
| `--casora-dial-record` / `-record-deep` / `-groove` / `-cover-shadow` / `-hole-ring` | Vinyl, Rillen, Schatten und Loch der Schallplatte | Medien-Dial |
| `--casora-v3-head-title-fs` | 24 (Handy 22) | Titel im Kopf |
| `--casora-pv-*` | siehe `casora-core.js` (Variante B) | Listen, Segmente, Überschriften |

## 15. Was aus v2 weiter gilt

Kopf, Hauptbereich und Aktionen-Reihe von v2 sind durch §3 bis §5 ersetzt, „Weitere Einstellungen“ und „Mehr“ entfallen
(§8). Weiter gilt:

1. **Hauptschalter** schaltet, was die Kachel schaltet (Licht, Schalter, Lüfter, Fernseher, Frigate-Erkennung). Nie bei
   Schloss, Alarm, Tor, Sirene: dort eine Hauptaktion mit Rückfrage. Ist „Aus“ ein Modus (Heizung), bleibt es Modus.
   Mit Schalter gibt es kein zweites Aus/An; einen Modus antippen schaltet ein.
2. **Zeilen** (`UI.row.*`): Schalter-Zeile (echter Schalter; gesperrt grau mit Grund) · Wert-Zeile · Weiter-Zeile ›
   (öffnet eine Seite mit ‹) · Weg-Zeile ↗ (verlässt Casora) · Aktions- und Auswahl-Zeile ohne Pfeil (gewählt:
   hinterlegt) · Zeile mit Aktionswort rechts in Akzentfarbe (§6.3). In Sammel-Popups: Schalter schaltet, Zeile öffnet. **› heißt immer: öffnet eine Seite mit ‹.**
3. **Unterseiten** im selben Popup (`casoraPopup.sub`, `UI.page`): ‹ links, Etikett = Seite davor, kurzer Titel, kein
   fremder Hauptschalter, höchstens 2 Ebenen. Bearbeiten ist eine Unterseite mit „Speichern“.
4. **Lange Listen**: ab 12 Zeilen die ersten 12 und „Alle (n) ›“. Keine Textlinks, keine einzelnen Fuß-Pillen (ein
   Aktionswort in einer Zeile nach §6.3 ist kein Textlink).
5. **Leer, aus, offline** (ergänzt §4.5): eine Leer-Zeile (`UI.empty`) genau dort, wo Inhalt fehlt, mit höchstens einer
   Aktion. Nicht erreichbar: Statuszeile sagt es, Bedienung grau, letzte Werte mit „zuletzt …“.
6. **Breite**: 552 einspaltig, 900 bei zwei Spalten oder Bild, über `window.casoraPopupWidth('one' | 'two' | 'image')`.
7. **Symmetrie**: zwei Spalten beginnen auf derselben Höhe; das Layout meldet sein Paar mit `UI.colsMark(a, b)` an.
8. **Gefährliches** (Entriegeln, Sirene) nie gefüllt, immer mit Rückfrage; mehrere Schlösser: „Alle verriegeln“ gefüllt,
   „Alle entriegeln“ ungefüllt.
9. **Diagramm umschalten** (Batterien, Pflanze, Luftreiniger): Zeile tippen wechselt das Diagramm im selben Popup,
   gewählte Zeile hinterlegt, kein ›.
10. **Eigene Bühnen** behalten: Farbrad, Kaffee-Getränke, Fußball-Tabelle, Abfall-Kalender, Rezepte, Frigate-Videos,
    Kamera (900 breit, Player im Rahmen). Glocke und Halten-Menü bleiben Menüs mit denselben Wörtern.

## 16. Richtig und falsch

| Richtig | Falsch |
|---|---|
| Eine Bühne mit dem Wert, den man am häufigsten ändert | Zwei große Bereiche übereinander (Diagramm **und** Regler) |
| Temperaturverlauf als Abschnitt „Verlauf“ links unter dem Rad, 120 hoch | Temperaturverlauf über dem ±-Regler oder rechts zwischen den Listen |
| Spannung und Stromstärke gar nicht im Popup | Drei Diagramme untereinander in der rechten Spalte |
| Serienfarbe aus `--casora-color-*` bzw. Gerätefarbe | `#0A84FF`, `#8E8E93` im Aufruf |
| Szenen als 4 Schnellwahl-Kacheln | Szenen als Textlinks oder einzelne Fuß-Pillen |
| „Alle verriegeln“ gefüllt in der Bühne, „Alle entriegeln“ ungefüllt mit Rückfrage | Entriegeln als Schnellwahl-Kachel |
| Geräte als gruppierte Liste mit Schalter rechts | Jedes Gerät als eigene Platte mit 8 px Lücke |
| Überschrift „Leuchten · 2 von 4 an“ | Überschrift „Leuchten“ und darunter noch eine Zeile „2 von 4 an“ |
| Zustand als Wort in der Statuszeile, Wert groß auf der Bühne | Zustand dreimal (Statuszeile, Bühne, Liste) |
| Leere Bühne mit Leer-Zeile „Im Studio wählen ›“ | Popup ohne Bühne, weil ein Sensor fehlt |

## 17. Bilder (Mockups vom 28.10.2026)

| Licht (Raum) | Fußbodenheizung (Haus) | Jalousien (Raum) |
|---|---|---|
| ![Licht v3](bilder/popup-v3-licht.webp) | ![Heizung v3](bilder/popup-v3-heizung.webp) | ![Jalousien v3](bilder/popup-v3-jalousien.webp) |
| ![Licht v3 Handy](bilder/popup-v3-licht-handy.webp) | ![Heizung v3 Handy](bilder/popup-v3-heizung-handy.webp) | ![Jalousien v3 Handy](bilder/popup-v3-jalousien-handy.webp) |

Unterseite eines Raums aus der Fußbodenheizung (Desktop und Handy):

![Heizung Raum v3](bilder/popup-v3-heizung-raum.webp) ![Heizung Raum v3 Handy](bilder/popup-v3-heizung-raum-handy.webp)

Im Gruppen-Mockup oben steht noch „Durchschnitt im Haus“ neben ±; gebaut wird nach §4.4 (Ziel aller Räume).

Die Mockups zeigen Aufbau und Maße; Symbole und Farben im echten Popup kommen aus dem Rahmen.

## 18. Ein neues Popup bauen

**Dateien**

| Teil | Datei |
|---|---|
| Inhalt | Modul `scripts/local/NN-name.js` (`P.popup(states, hass, variables)`, Teile über `P.sec`) |
| Öffnen + Stil | Vorlage `casora_popup_<name>` in `dashboards/casora/button_card_templates.json`, `variant: 'v3'` in jedem `casora_popup` der Vorlage (tap und hold) |
| Kachel verbinden | Kachel-Vorlage erbt `"template": ["casora_entity", "casora_popup_<name>"]` |
| Texte | deutsch im Modul, englisch in `translations/dashboard/phrases/en.json`, danach `i18ncheck` |
| Test | `dev/unit/<name>.mjs`; mit Test-HA `dev/qa/regress/rNNN_<name>.mjs` |

Vorbilder: CO-Melder (`42-co.js`, ein kleines vollständiges v3-Popup), Pulse (`14-pulse.js`). Live bleibt nur, was eine
eigene Karte mit `triggers_update` ist (`_casoraSoftKit.secCard`): `content` wird einmal beim Öffnen ausgewertet.

**Checkliste**

- [ ] Kopf vom Rahmen (§3), Bühne nach §4 mit `UI.stage`, nichts doppelt (Zustand als Wort im Kopf, Wert auf der Bühne).
- [ ] Schnellwahl mit `UI.quick`, höchstens 4, nichts Gefährliches (§5).
- [ ] Höchstens ein Diagramm außerhalb der Bühne, Abschnitt „Verlauf“ 120 hoch, Farben aus Tokens statt Hex (§7).
- [ ] Listen über `UI.section`/`UI.row.*`, Folge Bedienung → Zustand → Verlauf (§6), keine Einstellungen, kein Mehr (§8).
- [ ] Aus, offline, leer, lange Namen, nicht verfügbar geprüft: Text statt `undefined`/`NaN`, keine Konsolenmeldung.
- [ ] `node dev/unit/popup_v3.mjs` grün.

