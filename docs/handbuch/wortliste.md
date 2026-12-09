# Wortliste

Verbindliche Wörter für Dashboard und Studio (Stand Feinschliff 1.3, 10.10.2026). Quelle: Wortlaut-Audit
(4 531 Übersetzungseinträge, 1 455 deutsche Code-Literale) und getroffene Entscheidungen, abgesichert in
`dev/unit/wortlaut.mjs`, `dev/unit/wortlaut_regeln.mjs`, `dev/unit/schloss_zustaende.mjs`, `dev/unit/oeffnungen.mjs`,
`dev/unit/phrasen_en.mjs`.

Mit **(V)** bzw. **(V1 … V9)** markierte Zeilen waren offen und sind seit 1.3 entschieden (Liste in §6).
Bis zur Wahl gilt der heutige Stand der Nachbarstellen, nicht die Empfehlung.

## 1. Grundregeln

| Regel | Deutsch | Englisch | Prüfung |
|---|---|---|---|
| Quellsprache | Dashboard-Code schreibt **Deutsch**, Englisch in `translations/dashboard/phrases/en.json`. Studio-Code schreibt **Englisch**, Deutsch in `translations/panel/de.json`. Integration: `translations/de.json` + `en.json` (gleiche Schlüssel). | – | `python3 tools/i18ncheck.py`, `tools/phrase-gaps.py --max 70`, `node dev/unit/wortlaut_regeln.mjs` |
| Anrede | **du** (klein, auch „dein“). Nie Sie-Form. | you | `wortlaut_regeln.mjs` |
| Name nach außen | „Studio“, „neues Studio“ – nie „Studio B“ | Studio | `wortlaut_regeln.mjs` |
| Gedankenstrich | „ – “ (Halbgeviert mit Leerzeichen) als Satztrenner; „-“ nur in Wörtern | „ – “ ebenso | – |
| Trenner in Unterzeilen | „ · “ (Mittelpunkt mit Leerzeichen); die Übersetzung arbeitet je Stück | gleich | – |
| Anführung | „…“ (deutsch) | “…” | – |
| Auslassung **(V9)** | **Studio:** „Suchen …“ (mit Leerzeichen). **Dashboard:** „Läuft …“ mit Leerzeichen (entschieden 06.11.2026; nachgezählt: alle deutschen Texte haben es schon) | **Studio:** „Search…“ (ohne). Dashboard: „Running…“ | – |
| Muster-Reihenfolge | In `phrases/en.json` gewinnt das **erste** passende Muster: Spezielles („^1 Tür entriegelt$“) immer **vor** Allgemeinem („^(.+) entriegelt$“) | – | – (Prüfwerkzeug des Audits liegt nicht im Repo, Kandidat für einen Regeltest) |
| Knopf vs. Zustand | Ein Wort, das auch ein Knopf ist („Zu“ = Close), nie als Zustand verwenden – die Übersetzung kennt keinen Zusammenhang | – | – |

## 2. Zustandswörter

| Begriff DE | EN | nicht verwenden | Beispiel |
|---|---|---|---|
| An / Aus | On / Off | Ein, Eingeschaltet/Ausgeschaltet als Zustand (als Verb im Satz ok: „Kachel eingeschaltet“) | Licht „An“, Steckdose „Aus“ |
| Zahl + Zustandswort | „1 an“, „3 an“, „2 offen“, „2 schwach“, „3 verfügbar“ (**klein**, Entscheidung 01.11.2026: Zählung ist eine Wortgruppe; allein stehend bleibt „An“/„Offen“ groß) | „3 An“, „2 Offen“ | Licht-Gruppenbadge, Batterie-Badge, Updates (EN „3 on“) |
| Alle an / Alle aus (klein wie „3 an“, Entscheidung 01.11.2026; eine Lampe: „An“/„Aus“) | All on / All off | „Alle An“; „Aus“/„An“ für mehrere Lampen (Badge und Kachel sagen dasselbe, 14.11.2026) | Licht-Kachel, Raum-Badge, Licht-Popup (`dev/unit/licht_sammelbadge.mjs`) |
| Zahl + aktiv | „2 aktiv“, „Keine aktiv“ (**klein**, Entscheidung 08.10. D13c) | „2 Aktiv“, „Keine Aktiv“ | Szenen-Badge |
| Geöffnet / Geschlossen | Open / Closed | „Zu“ als Zustand (= Knopf „Close“) | Jalousie, Tür, Fenster, Garage |
| „62 % geöffnet“, „3 von 5 geöffnet“, „Teilweise geöffnet“, „Alle geöffnet/geschlossen“ | „62% open“, „3 of 5 open“, „Partly open“, „All open/closed“ | – | Jalousie-Gruppe |
| Gekippt | Tilted | „Kipp“ | Fenster |
| *(Sammeltext)* „Tür offen“, „2 Fenster offen“, „Schloss offen“ | „Door open“, „2 windows open“ | „Tür geöffnet“ im Sammeltext | Sicherheits-Unterzeile (Test `oeffnungen.mjs`) |
| Offen (Einzelzustand Kontakt) **(V2)** | Open | – | heute gemischt mit „Geöffnet“ |
| Verriegelt / Entriegelt | Locked / Unlocked | „Offen“/„Zu“ für Schlösser (Ausnahme: Badges „Offen“ bei Nuki-open, Test B-TPL-06) | Schloss, Auto |
| Klemmt **(V2)** | Jammed | heute zusätzlich „Blockiert“ in 2 Badges | Schloss |
| Wird verriegelt … / Wird entriegelt … / Wird geöffnet … **(V9)** | Locking… / Unlocking… / Opening… | – | Schloss |
| Läuft | Running | „Aktiv“ für Geräteprogramme | Waschmaschine |
| Zahl + läuft | „1 läuft“ (klein) | – | Medien-Gruppenbadge |
| Bereit | Ready | „Leerlauf“, „Idle“ | Geräte im Leerlauf, Luftreiniger, Medien-Player (idle; Kopf und Popup dasselbe Wort, 01.11.2026) |
| Pausiert | Paused | „Angehalten“ | Medien, Geräte |
| Fertig / Fertig gegen 14:30 | Done / Done around 14:30 | „Beendet“ | Waschmaschine |
| Lädt / Entlädt | Charging / Discharging | – | Akku |
| Aktiv / Inaktiv | Active / Inactive | – | Netzwerk |
| Standby | Standby | „Bereitschaft“ (1× im Luftreiniger) | Medien, Energie |
| Offline | Offline | „Nicht verfügbar“, „Unavailable“ roh und „?“ an Unter-Badges | HA-Zustand unavailable im Zustandswort jeder Entität (Gerätezeilen in Popups, Suche; Entscheidung 07.12.2026, Upstream-Issue #362, Test `offline_word.mjs`); Lichtpopup: Lampenzeile und Text unter dem Dial bei unavailable und unknown, wie die gemeinsame Lampenzahl; Unter-Badges, deren Sensor unavailable/unknown ist: gedämpft, Symbol der Art, „Offline“ (Entscheidung 01.11.2026, Test `badge_offline.mjs`); Kacheln: „Offline · seit 2 Std.“ in Warnfarbe mit gestricheltem Rand (V2 14.11.2026, `casora_offline` in `casora_entity`, Test `tile_offline.mjs`) |
| Hat geklingelt / Bewegung erkannt / Ruhig | Someone rang / Motion detected / All quiet | „Klingel“ als Zustand (bleibt Popup-Titel) | Kamera-Hinweis auf Kachel und Badges |
| „<Name> erkannt“ (der Name gehört dem Auslöser in Home Assistant, z. B. ein Personenname) | „<name> detected“ (nl „<name> gedetecteerd“) | „Erkannt“ ohne den Namen davor | Kamera-Kachel, Kamera-Badges, Kamera-Popup und Glocke (immer Name + „erkannt“) |
| Nicht verfügbar | Unavailable | – | Entität fehlt; Module mit eigenem Wort für unavailable (noch nicht umgestellt) |
| Nicht erreichbar | Unreachable | – | Dienste/Integrationen (Abfall, Pulse) |
| Unbekannt | Unknown | – | HA-Zustand unknown |
| Zuhause / Unterwegs | Home / Away | „Daheim“, „Abwesend“ für Personen | Personen-Badge |
| Alle zuhause / Alle unterwegs / 2 unterwegs | All home / All away / 2 away **(V5)** | – | Personen-Gruppe |
| Abwesend | Away | – | nur Alarm-Modus („Aktiviert · Abwesend“) |
| Schwach / Fast leer / OK | Low / Almost empty / OK | – | Akku-Stufen (`casoraBattery`), gezählt „2 schwach“ klein |

## 3. Dinge in der Oberfläche

| Begriff DE | EN | nicht verwenden | Beispiel |
|---|---|---|---|
| Kachel | tile | Karte (für Casora-Kacheln), Widget | „Kachel bearbeiten“ |
| Karte | card | – | nur fremde Lovelace-Karten: „Eigene Karte“, „Karten aus anderen Quellen“, „Karten-Update“ |
| Kachelart **(V3)** | tile type | Kacheltyp (heute 12×), Vorlage (= button_card-Template, technisch) | „Kachelart wählen“ |
| Popup | popup | Fenster, Dialog, Einstellungsfenster | „Popup-Karte bearbeiten“ |
| Badge | badge | Chip, Plakette | „Reihenfolge der Badges“ |
| Raum | room | Zimmer; „Bereich“ nur wo HAs Area gemeint ist | „Raum hinzufügen“ |
| Zuhause | Home | „Startseite“ als Filtername | Filter „Zuhause“ |
| Studio | Studio | Studio B, Panel, Einstellungsfenster | „Im Studio öffnen“ |
| Glocke | bell | Benachrichtigungscenter | „Glocke & Meldungen“ |
| Erweitert | Advanced | Experte, Mehr Optionen (für seltene Einstellungen) | Einstellungen: „Erweitert“ in der Kachel |
| Jalousie | cover / blind | Rollladen, Rollo (außer als Suchwort) | „Jalousien und Tore“ |
| Meldung / Push-Meldung | alert / push notification | Benachrichtigung (nur HA-eigene) | „Keine Meldungen“ |
| Handy | phone | Telefon, Smartphone, Mobil | „Handy-Layout“ |
| Desktop / Tablet | desktop / tablet | Computer, PC | „Desktop-Einstellungen“ |
| Wandtablet | wall tablet | Wand-Tablet | „Was ein Wandtablet zeigt, wenn es niemand berührt“ (Mehrzahl Wandtablets) |
| Szene | scene | Stimmung | „Szene speichern“ |
| Lampe (Gerät) / Beleuchtung (Bereich) | lamp / lighting | Leuchte, Licht für ein einzelnes Gerät in Popups (Entscheidung 03.11.2026) | Licht-Popup: Titel „Beleuchtung“, Liste „Lampen im Raum · 2 von 5 an“, Rad „Ø von 3 Lampen“, Haus „Räume · 4 von 17 Lampen an“ |
| Design | design | Theme (nur „Hemma-Theme“ als Eigenname) | „Design wechseln“ |
| Symbol | icon | Icon | „Symbol festgelegt“ |
| Sicherung | backup (Casora) | – | „casora_sicherungen“; HAs eigenes heißt „Backup“ |
| Gerät / Entität | device / entity | – | „Entität“ nur in Studio-Feldern |
| Knopf | button | Schaltfläche, Button | „Szenen-Knöpfe“ (Oberfläche) |
| Taste | button | – | physische Taste am Gerät („Taste 1“) |
| Akku | battery | – | wiederaufladbar: Handy, Auto, Sauger, Solar, Akku-Stufen |
| Batterie **(V7)** | battery | – | Wegwerf-Batterie: Sensoren, Pulse |
| Entfernen / Löschen | Remove / Delete | – | Entfernen = aus Casora nehmen; Löschen = endgültig weg |
| Rückgängig / Fertig / Speichern | Undo / Done / Save | – | Studio-Leiste |
| KI | AI | – | „KI-Einschätzung“, „KI:“ |

## 4. Zahlen, Einheiten, Zeit

| Begriff DE | EN | nicht verwenden | Beispiel |
|---|---|---|---|
| Prozent „62 %“ (mit Leerzeichen) | „62%“ (ohne; macht `casora-i18n` automatisch) | „62%“ im Deutschen **(V1: heute 9 Stellen)**, „62 %“ im Englischen | „Akku 62 %“ / „Battery 62%“ |
| Temperatur „21,5 °C“, kurz „22°“ | „21.5 °C“, „22°“ | „21.5 °C“ im Deutschen | Thermostat „Heizt auf 22°“ |
| Thermostat-/Fußbodenheizungs-Kachel (jede Breite, auch Gruppe/Haus): Raum vorn, dann nur der Zustand – „21,4° · Heizt“, „25,1° · Kühlt“, am Ziel/Leerlauf „22° · Bereit“, „21° · Automatik“, „21° · Aus“ (ohne Messwert nur „Aus“); Symbol grau, Schalter aus und Fläche inaktiv nur bei Aus – Automatik gilt als „An“. Popup und Popup-Kopf: „Heizt auf 22°“ / „Kühlt auf 24°“, am Ziel „Bereit“ wie die Kachel (das Ziel steht auf der Bühne, 14.11.2026), „Automatik · 20–24°“ | Kachel „21.4° · Heating“, „Ready“, „Auto“; Popup „Heating to 22°“, „Ready“, „Auto · 20–24°“ | auf der Kachel „Heizt auf 22°“, „Ziel 22°“ oder eine Spanne; „An · 22°“ (Schalterwort neben zwei Zahlen), roher Modus („cool“) | Kachel, Kachel-Popup, Popup-Kopf (`dev/unit/thermostat_wording.mjs`, `dev/qa/regress/r483_thermostat_kachel_ruhig.mjs`) |
| „Zielwert“ als Rad-Beschriftung der Solltemperatur (eigene Phrase, Entscheidung 14.11.2026) | „Target“ (fr „Consigne“, es „Consigna“, it „Impostata“, nl „Doel“, pl „Zadana“, pt „Alvo“, nb „Mål“) | „Ziel“ allein als Rad-Beschriftung – das ist das Tagesziel des Haustiers („Goal“) | Velair, Wasserkocher (`dev/unit/i18n_setpoint_caption.mjs`) |
| Energie/Leistung | „3,2 kWh“, „850 W“ | „3,2 kWh“ im Englischen (Zahl kommt aus `casoraLocale`) | Energie-Popup |
| Dezimal / Tausender | „1,5“ / „1.234“ – immer `toLocaleString(casoraLocale())` bzw. `casoraNum` | `toFixed()` für Anzeige, `replace('.', ',')` | – |
| Uhrzeit | „14:30“, „um 8 Uhr“ | „14.30 Uhr“ | EN „7:00 PM“ kommt aus dem Browser-Format |
| Dauer | „1 Std. 30 Min.“, „vor 5 Min.“, „noch 25 Min.“ | „1h 30m“ | EN „1 h 30 min“, „5 min ago“, „25 min left“ |
| Tage | „vor 3 Tagen“, „in 3 Tagen“, „1 Tag“ | – | EN „3 days ago“ |
| Geld | „1,79 €“ (`style: 'currency'`) | „€ 1,79“ | Tanken |

## 5. Englisch

| Regel | Empfehlung | nicht verwenden | Beispiel |
|---|---|---|---|
| Schreibweise **(V4)** | amerikanisch (wie Home Assistant): color, favorites, analyze, canceled, gray | colour, recognised, fertiliser, levelling | „Color channels“ |
| Groß/klein **(V5)** | Studio: Titel und Knöpfe Title Case („Add Room“), Sätze/Hinweise Satzschreibung. Dashboard-Zustände: erstes Wort groß, Rest klein („All open“, „Due soon“) | „All Away“ neben „All away“ | – |
| Deutsche Reste | keine – Eigennamen ausgenommen (Tankerkönig, Deutscher Wetterdienst) | „Klappen open“ | `phrasen_en.mjs` |

## 5a. Spanisch

| Regel | Spanisch | Prüfung |
|---|---|---|
| Tabellen | `phrases/es.json` (Schlüssel wie `en.json` + englische Reste aus `phrases/de.json`), `panel/es.json` (wie `de.json`), `dashboard/es.json`, `translations/es.json` | `python3 tools/i18ncheck.py`, `node dev/unit/phrasen_es.mjs` |
| Begriffe | Kachel = tarjeta, Badge = insignia, Popup = ventana, Raum = habitación, Zuhause/Übersicht = Casa, Tonne = contenedor, Dashboard = panel | – |
| Anrede | tú (nie usted) | `i18ncheck.py` |
| Einzahl | Muster zählen in der Mehrzahl („{1} desbloqueadas“); die Einzahl steht als eigener exakter Eintrag davor („1 entriegelt“ → „1 desbloqueada“). Erlaubt nur, wenn ein Muster den Text abdeckt | `i18ncheck.py` |
| Länge | Kürzere Wörter vor Layout-Änderung („Muy húmeda“ statt „Demasiado húmeda“) | Bilder am Handy |

## 6. Entschiedene Punkte (1.3, vorher OFFEN)

| # | Frage | A | B | Empfehlung Audit |
|---|---|---|---|---|
| V1 | Prozent im Deutschen (heute 9× „62%“, ~45× „62 %“) | überall „62 %“ mit schmalem geschütztem Leerzeichen (U+202F) | Kacheln/Badges „62%“, Popups/Text „62 %“ | A |
| V2 | Schloss „Klemmt“/„Blockiert“, Kontakt „Geöffnet“/„Offen“ | „Klemmt“ + „Geöffnet“ überall | „Blockiert“ + „Offen“ überall | A (Sammeltexte „Tür offen“ bleiben) |
| V3 | Studio „Kachelart“ (23×) / „Kacheltyp“ (12×) | Kachelart | Kacheltyp | A |
| V4 | Englische Schreibweise | amerikanisch (wie HA) | britisch | A |
| V5 | Englisch Groß/klein bei Zuständen („All Away“ vs „All away“) | Satzschreibung | Title Case | A |
| V6 | Netzwerk WLAN aus: Unterzeile „Ausgeschaltet“ neben Knopf „Aus“ | „Aus“ | lassen (Ausnahme notieren) | B |
| V7 | Batterien-Popup: Titel „Batterien“, Kopf „Alle Akkus OK“ | Titel „Akkus“ | Kopf „Alle Batterien OK“ | **entschieden B, umgesetzt 1.3** |
| V8 | Integrations-Anzeigenamen mit Bindestrich („Casora Kamera-KI“) | mit Bindestrich | lassen | A (entity_id bleibt) |
| V9 | Auslassung im Dashboard („Läuft…“ 19× / „Läuft …“ 39×) | wie Studio: DE „Läuft …“, EN „Running…“ | überall ohne Leerzeichen | A |

**Entschieden 1.3:** V1 A (die Übersetzungs-Laufzeit setzt U+202F in allen button-card-Texten, Test
`prozent_de.mjs`), V2 A, V3 A, V4 A (auch „gas station“), V5 A, V6 B (Ausnahme), V7 B, V8 A, V9 A.
