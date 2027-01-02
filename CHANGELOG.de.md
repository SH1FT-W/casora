# Changelog

Casora ist aus [Hemma](https://github.com/willsanderson/Hemma) 2.1.2 (MIT) entstanden und wird seit
dem 26.09.2026 eigenständig weiterentwickelt. Hemmas frühere Einträge stehen in der Git-Historie.
Die englische Fassung steht in [CHANGELOG.md](CHANGELOG.md).

## 27.1.3 – 02.01.2027

### Behoben
- **Einstellungen:** Abfallkalender, Sensor „Du bist dran“, Briefkasten, die Lautstärke eines Players und die Felder mit „Automatisch“ lassen sich mit × wieder leeren.
- **Zeile unter der Begrüßung:** Fallen mehrere Termine auf einen Tag, nennt die Zeile sie gemeinsam, zum Beispiel „Heute Feiertag, Hochzeitstag“. Bisher erschien nur der Termin aus dem Kalender, der zuerst in der Liste steht. Neben einem ganztägigen Termin steht jetzt auch der nächste mit Uhrzeit am selben Tag.

## 27.1.2 – 01.01.2027

### Behoben
- **Neustart nötig:** Ab Home Assistant 2027.1 meldet der Marketplace einen ausstehenden Neustart auf anderem Weg. Casora liest ihn jetzt, „Neustart nötig“ erscheint nach einem Update also weiterhin.
- **TV-Fernbedienung:** Casora findet den passenden Player von Android Debug Bridge für Firemote wieder. Home Assistant führt inzwischen je Integration ein eigenes Gerät, deshalb vergleicht Casora die MAC-Adresse, danach Hersteller und Modell. Bei zwei gleichen Fernsehern wählst du den Player im Studio.

## 27.1.1 – 01.01.2027

### Behoben
- **Home Assistant 2027.1:** Home Assistant speichert seine Energie-Einstellungen in einem neuen Format. Der Strompreis aus dem Energie-Dashboard, der Solar-Tipp und der Energie-Coach lesen es jetzt; ohne dieses Update fänden sie dort keine Quellen mehr.

## 26.12.50 – 31.12.2026

### Neu
- **Studio, Kachelliste:** Steht am Handy zusätzlich die automatische Kachel „Kameras“, sagt die Liste das jetzt und führt zu ihren Kameras im Badge „Sicherheit“.

### Behoben
- **Handy, Kachel „Kameras“:** Casora legt die automatische Kachel nicht mehr an, wo alle diese Kameras schon eine eigene Kachel haben. Eine Kamera-Kachel mit Bedingung, zum Beispiel „nur wenn ich weg bin“, bleibt damit wirklich ausgeblendet.

## 26.12.49 – 31.12.2026

### Geändert
- **Popup von Geschirrspüler, Waschmaschine und Trockner:** „Programm abbrechen“ sitzt jetzt unter dem Ring. Beim Geschirrspüler steht die Prognose für Strom und Wasser dafür rechts oben.

### Behoben
- **Update von Home Assistant Operating System:** Das Update-Popup zeigt wieder, was neu ist, und nicht nur den Hinweis auf den nötigen Neustart. Auch der KI-Check liest diese Änderungen.
- **Geschirrspüler mit Home Connect Direct:** Störungen und Pflegehinweise aus dem Meldungssensor des Geräts stehen wieder im Popup.
- **Kacheln mit „Nur ansehen“:** Das Menü beim Halten bietet keine Gerätesteuerung und keine Nachrichten mehr an. Links, Kameras und Verlauf bleiben.
- **Position im Player:** Die Positionslinie springt nicht mehr unter dem Finger weg, wenn du sie kurz nach Vor oder Zurück festhältst.
- **Energie-Kachel:** Nach einem Ausfall des Messwerts ist die Kachel unterhalb ihrer Grenze nicht mehr fälschlich aktiv.
- **Handy:** Die Kacheln springen beim Laden nicht mehr, wenn die Kopfzeile ausgeblendet wird oder „Aktuelle Wiedergabe“ dazukommt.
- **Tablet:** Die Kacheln springen beim Laden nicht mehr, wenn das Theme oder die Seitenleiste später kommt.

## 26.12.48 – 31.12.2026

### Behoben
- **Große Uhr am Tablet:** Steht die Uhr auf „Groß“, sitzt sie jetzt wie am Computer auf einer Höhe mit der Raumleiste statt etwas tiefer.

## 26.12.47 – 31.12.2026

### Behoben
- **Medienzeile (#475, #495):** Sie öffnet sich auf Home wieder, nachdem du in einem Raum mit demselben Foto warst, und kommt zurück, wenn du bei laufender Musik eine Badge-Zeile schließt. Danke an @ejetzass.
- **Player (#486):** Ziehst du im Lied an der Position und hältst still, bleibt sie unter deinem Finger. Danke an @ejetzass.
- **Mediathek (#482):** Lässt sich ein Lied nicht abspielen, kommt nur noch eine Meldung statt zwei. Danke an @ejetzass.
- **Kamera-Bildschirmschoner (#496):** Ein Tipp auf eine Kamera zeigt wieder das Livebild statt eines schwarzen Bildschirms, und ein Tipp irgendwohin führt zurück zu den Kameras. Danke an @ejetzass.
- **Energie-Kachel (#484):** Auch bei Sensoren in kW, MW, GW oder mW leuchtet die Kachel jetzt bei der richtigen Leistung. Danke an @ejetzass.
- **Verlaufslisten (#491):** Die Punkte stehen in einer Linie, auch mit „Gestern“ oder AM und PM. Danke an @ejetzass.
- **Updates (#490):** Eine laufende Prüfung zeigt „läuft seit 5 Min.“ statt „läuft seit vor 5 Min.“. Danke an @ejetzass.
- **12 oder 24 Stunden (#483, #492):** Die automatischen Läufe im Studio richten sich nach dem Zeitformat in deinem Profil, und die Uhr im Raum zeigt beim Laden der Seite keinen Fehler mehr. Danke an @ejetzass.

## 26.12.46 – 26.12.2026

### Verbessert
- **Mediathek (#481):** Tippst du in einem Album oder einer Playlist auf ein Lied, spielt die Musik von dort bis zum Ende weiter (Music Assistant, ab Home Assistant 2026.11). Danke an @ejetzass.
- **Mediathek (#480):** Bei Suchergebnissen steht jetzt dabei, ob es ein Song, Album, Künstler, eine Playlist oder ein Podcast ist. Danke an @ejetzass.
- **12 oder 24 Stunden (#476):** Auch die übrigen Uhrzeiten im Dashboard richten sich nach dem Zeitformat in deinem Home-Assistant-Profil. Danke an @ejetzass.

### Behoben
- **„Seit …“ (#477):** Nach 36 Stunden steht dort „seit 1 Tag“ statt „seit 2 Tagen“, und das Netzwerk-Popup zeigt in der ersten Stunde Minuten statt 0 Stunden. Danke an @ejetzass.
- **Studio (#478):** „Zuletzt geprüft“ und die Szenen-Vorschau zählen Stunden und Tage wie das Dashboard. Danke an @ejetzass.

## 26.12.45 – 26.12.2026

### Verbessert
- **Seitenaufbau (#472):** Die Kacheln erscheinen beim Laden, sobald sie fertig und sortiert sind. Am Handy wartet die Seite dabei auf „Aktuelle Wiedergabe“, damit darunter nichts mehr nach unten springt. Danke an @ejetzass.
- **Aktuelle Wiedergabe (#470):** Ein Lautsprecher, der über Sonos und über Music Assistant in Home Assistant ist, erscheint nur noch einmal, auch im Medien-Badge. Danke an @ejetzass.

### Behoben
- **Mäher-Popup (#474):** Vier Texte am Rad sind am Handy auf Französisch, Italienisch, Norwegisch und Slowakisch nicht mehr abgeschnitten. Danke an @ejetzass.

## 26.12.44 – 26.12.2026

### Neu
- **Details auf laufenden Kacheln (#425):** Waschmaschine, Trockner und Geschirrspüler zeigen Status, Programm, Restzeit und Ende jetzt im Wechsel in einer Zeile, auch auf kleinen Handy-Kacheln. Unter Studio › Einstellungen › Bedienen kannst du stattdessen mehrere Zeilen oder nur den Status wählen, für das ganze Dashboard oder je Kachel.
- **Musik auf einen anderen Lautsprecher (#464):** „Hierher“ im Player-Popup schickt die laufende Musik an einen anderen Lautsprecher (Music Assistant). Danke an @ejetzass.
- **Raumwechsel animieren (#455):** Neuer Schalter im Studio unter Bedienen. Ausgeschaltet ist der Raum sofort da. Danke an @ejetzass.

### Verbessert
- **Erstes Laden (#460):** Wer Casora nicht auf Deutsch nutzt, sieht beim Laden keine deutschen Texte mehr aufblitzen. Danke an @ejetzass.
- **Schnellerer Seitenaufbau (#467):** Casora kopiert die Kartenvorlagen nicht mehr für jede Karte neu. Danke an @ejetzass.
- **Mediathek (#463):** Beim Zurückgehen bleiben Suche, Ergebnisse und Position in der Liste erhalten. Danke an @ejetzass.
- **Zeitangaben (#466):** „vor 5 Min.“, „gestern“ und Ähnliches folgen überall denselben Regeln. Danke an @ejetzass.

### Behoben
- **Geschirrspüler:** Bei „Pausiert“ oder „Eingriff nötig“ steht genau das auf der Kachel, nicht mehr die Phase, in der er stehen blieb.
- **Thermostat-Rad (#461):** Mit großer Schrift am Android-Handy ist „Zieltemperatur“ in anderen Sprachen nicht mehr abgeschnitten.
- **Läuft gerade (#469):** In Designs ohne den Casora-Look öffnet ein Tipp auf die einzige oder letzte Karte am Handy wieder ihr Popup. Spiele und Discord öffnen am Handy und im Wellen-Menü jetzt das Spiele-Popup statt eines Players mit „Lautstärke 0 %“. Danke an @ejetzass.
- **Mäher-Popup (#468):** Der nächste Start steht nicht mehr abgeschnitten im Rad, sondern nur noch vollständig in der Zeile darunter. Danke an @ejetzass.
- **Haustier-Popup (#450):** Der Marker auf der Karte hat wieder seinen runden Hintergrund. Danke an @ejetzass.
- **Gaming-Kachel (#465):** Auf Slowakisch und Norwegisch steht dort jetzt das richtige Wort für ein Videospiel. Danke an @ejetzass.

## 26.12.43 – 25.12.2026

### Neu
- **Player-Popup (#440):** Tasten für Zufall und Wiederholen, bei Playern, die das können. Eine aktive Taste ist farbig gefüllt. Danke an @ejetzass.

### Behoben
- **Läuft gerade (#462):** Ein Tipp auf einen Player öffnet überall dessen eigenes Popup, mit Mediathek. Auf Home kam bisher die Medienliste, am Handy und im Wiedergabe-Menü ein Popup ohne Mediathek. Danke an @ejetzass.

## 26.12.42 – 25.12.2026

### Verbessert
- **Agenda-Kachel (#454):** Eine schmale Kachel zeigt die ganze Startzeit, statt sie abzuschneiden. Danke an @ejetzass.
- **Zeitangaben (#441)** im Personen- und Kamera-Popup und in sieben Kacheln zählen wie die Glocke: gerundete Stunden und Kalendertage. Danke an @ejetzass.
- **Uhrzeiten im Studio (#452)** folgen der 12- oder 24-Stunden-Einstellung deines Profils. Danke an @ejetzass.
- **Mediathek (#437):** Während einer Suche steht dort „Wird geladen …“, und sie sagt, wenn die Mediathek nicht antwortet. Danke an @ejetzass.
- **Unter der Haube:** aufgeräumt und Tests zuverlässiger gemacht (#443, #444, #445, #453, #457, #458). Danke an @ejetzass.

### Behoben
- **Fahrenheit (#461):** Das Thermostat-Popup zeigte °C, obwohl Home Assistant auf Fahrenheit steht. Auch Grenzen, Schrittweite und Starttemperatur eines Thermostats, das keine meldet, passen jetzt zu Fahrenheit, und die Aquarium-Kachel zeigt die Einheit ihrer Sensoren. Danke an @domemshur.
- **Handy (#459):** Kein leerer Streifen mehr über dem Titel auf dem iPhone, wenn die untere Leiste spät lädt. Danke an @ejetzass.
- **Personen-Popup (#442):** Die Markierung auf der Karte hat wieder ihren runden Hintergrund. Danke an @ejetzass.
- **Einheiten:** Die Energie-Kachel liest Milliwatt (#448), das Wetter auf dem Raumfoto liest Wind in Beaufort (#447). Danke an @ejetzass.
- **Diagramme (#446):** An den Tagen der Zeitumstellung ist jeder Balken der 24-Stunden-Ansicht eine echte Stunde. Danke an @ejetzass.
- **Anordnung (#451):** Karten bleiben an ihrem Platz, wenn sich die Liste nicht geändert hat. Danke an @ejetzass.
- **Übersetzungen:** Keine deutschen Wörter mehr im Schalter- und Netzwerk-Popup (#456) und auf der Haustier-Kachel (#439), im Fußball-Popup steht „Match“ statt „Game“ (#438), und die Studio-Vorschau nutzt dieselben Wörter wie das Dashboard (#449). Danke an @ejetzass.

## 26.12.41 – 23.12.2026

**Frohe Feiertage!** Danke für ein großartiges Jahr, für jedes Issue, jede Idee und jeden Pull Request. Im neuen Jahr geht es richtig los, mit vielen neuen Ideen. Wir wünschen dir schöne Feiertage und einen guten Rutsch ins neue Jahr!

![Frohe Feiertage von Casora](https://raw.githubusercontent.com/SH1FT-W/casora/main/docs/images/news-26.12.36-holidays.webp)

### Neu
- **Waschmaschine, Trockner und Geschirrspüler (#425):** Läuft ein Programm, zeigt die Kachel auch Programm, Phase, Restzeit und wann es fertig ist. Im Ruhezustand bleibt sie so ruhig wie bisher. Danke an @andreasgoetzke.
- **Großes Kamerabild (#399):** Zoomen mit zwei Fingern oder dem Mausrad, Verschieben durch Ziehen. Doppeltippen oder Doppelklick wechselt zwischen nah und dem ganzen Bild. Danke an @carsten862.

### Verbessert
- **Kurze Datumsangaben in der Sprache des Dashboards (#435)** in der To-do-Liste, der Begrüßungszeile und beim Fußball. Danke an @ejetzass.
- **Schwacher Akku (#434):** Mähroboter, Klingel, Haustier und Wetterstation richten sich nach der Grenze aus dem Studio. Danke an @ejetzass.
- **Bildschirmschoner:** Ein Kalender hat überall dieselbe Farbe (#432), und in der Tageslinie wächst eine Platte in den freien Platz rechts, so wird weniger Text abgeschnitten (#431). Danke an @ejetzass.
- **Müll-Prüfung, Müll-Kachel und Essensplan (#428)** folgen den Live-Kalenderdaten von Home Assistant. Danke an @ejetzass.

### Behoben
- **Klingel (#399):** Eine Kamera namens „Doorbell“ meldet bei bloßer Bewegung nicht mehr „Hat geklingelt“, weder auf der Kachel noch im Badge oder in der Glocke. Danke an @carsten862.
- **Kamera-Popup (#399):** Die große Ansicht zeigt das ganze Bild, statt es oben und unten abzuschneiden. Auch ein Klick auf das Bild der Klingel öffnet es groß, und am Handy führt ein Tipp aufs Bild nicht mehr zurück zur Übersicht.
- **Netzwerk (#426):** Sensoren in kB/s, MB/s oder anderen Einheiten werden umgerechnet. Kachel, Popup und Verlauf zeigen jetzt alle Mbit/s. Danke an @carsten862.
- **Glocke (#427):** Eine einzelne Kamera-Erkennung lässt sich antippen, und „3 Akkus schwach“ öffnet die Batterie-Übersicht auch ohne Batterie-Kachel auf dem Dashboard. Danke an @carsten862.
- **Energiefluss (#429):** Die Linien bewegen sich auch bei 5 Watt und weniger. Danke an @carsten862.
- **Verlauf (#430):** 7 und 30 Tage eines Zählers ergeben genau die Summe der Tage in den Balken. Danke an @ejetzass.
- **Pollenwarnung (#433):** Sortiert werden nur noch die Pollensensoren. Danke an @ejetzass.

## 26.12.40 – 23.12.2026

**Frohe Feiertage!** Danke für ein großartiges Jahr, für jedes Issue, jede Idee und jeden Pull Request. Im neuen Jahr geht es richtig los, mit vielen neuen Ideen. Wir wünschen dir schöne Feiertage und einen guten Rutsch ins neue Jahr!

![Frohe Feiertage von Casora](https://raw.githubusercontent.com/SH1FT-W/casora/main/docs/images/news-26.12.36-holidays.webp)

### Behoben
- **Handy-Leiste und Raumleiste im Dunkeln:** Das Symbol der Seite, auf der du bist (Zuhause, der offene Raum), ist wieder weiß wie alle anderen. Seit 26.12.38 war es schwarz. Das gilt für alle Casora-Designs; bei Salbei, Marine, Dämmerung und Farbe ist der Kreis dahinter etwas kräftiger, damit das Weiß gut zu sehen ist.

## 26.12.39 – 23.12.2026

**Frohe Feiertage!** Danke für ein großartiges Jahr, für jedes Issue, jede Idee und jeden Pull Request. Für dieses Update haben wir Casora so benutzt wie ihr: am Handy, am Wandtablet, nur mit der Tastatur und im Studio zum ersten Mal. Das meiste hier kommt daher. Im neuen Jahr geht es richtig los, mit vielen neuen Ideen. Wir wünschen dir schöne Feiertage und einen guten Rutsch ins neue Jahr!

![Frohe Feiertage von Casora](https://raw.githubusercontent.com/SH1FT-W/casora/main/docs/images/news-26.12.36-holidays.webp)

### Verbessert
- **Bildschirmschoner, alle dreizehn durchgesehen** auf liegenden und stehenden Tablets, bei Tag und Nacht, in mehreren Sprachen:
  - Eine neue Minute ändert nur noch die Ziffern, statt das ganze Bild neu aufzubauen, und ein Bildschirmschoner blendet weich in den nächsten über. Das nächste Raumfoto wird vorher geladen.
  - **Kalender:** Ein stehendes Tablet zeigt unter dem Monat die nächsten vier Termine. Wie viele Termine ein Tag noch hat, steht neben der Zahl.
  - **Woche:** Jeder Tag sagt, wie viele Termine er noch hat, mehrtägige Termine stehen an jedem ihrer Tage, und jeder Kalender hat seine Farbe.
  - **Musik:** größeres Cover auf einem hohen Tablet. **Kameras:** breitere Bilder auf einem stehenden Tablet.
  - Leise graue Texte sind aus der Entfernung besser lesbar.

### Behoben
- **Bildschirmschoner Himmel:** Sonne und Mond sind auf jedem Bildschirm rund, und die Zeiten darunter sind auch am Tag lesbar.
- **Bildschirmschoner Kalender:** Titel werden nicht mehr an der Linie darunter abgeschnitten.
- **Bildschirmschoner Tageslinie:** kein „Heute nichts mehr“ mehr über einem Termin, der noch kommt.
- **Bildschirmschoner Wetter:** Die Uhr ist auch auf einem stehenden Tablet da.
- **Bildschirmschoner Woche:** kein „0 Abholungen“ mehr, und lange Tagesnamen laufen nicht mehr in die Zahl (Französisch, Portugiesisch).
- **Bildschirmschoner Haus in Ruhe:** Eine lange Liste reicht nicht mehr bis an den unteren Rand, und die Anzahl zählt alles mit.
- **Bildschirmschoner Energie und Kameras:** Uhr und Überschrift stehen in einer Flucht mit dem Rest.

## 26.12.38 – 22.12.2026

**Frohe Feiertage!** Danke für ein großartiges Jahr, für jedes Issue, jede Idee und jeden Pull Request. Für dieses Update haben wir Casora so benutzt wie ihr: am Handy, am Wandtablet, nur mit der Tastatur und im Studio zum ersten Mal. Das meiste hier kommt daher. Im neuen Jahr geht es richtig los, mit vielen neuen Ideen. Wir wünschen dir schöne Feiertage und einen guten Rutsch ins neue Jahr!

![Frohe Feiertage von Casora](https://raw.githubusercontent.com/SH1FT-W/casora/main/docs/images/news-26.12.36-holidays.webp)

### Neu
- **Wandtablet (#337):** Uhr und Datum gibt es auch groß, und die Raumleiste lässt sich ausschalten, wenn ein Tablet immer im selben Raum bleibt. Studio: Einstellungen, Aussehen. Danke an @KBringloe.
- **Universalkachel (#337):** Der große Status lässt sich ausschalten, und darunter kann ein eigener Text stehen, zum Beispiel wie lange der Zustand schon anhält. Danke an @KBringloe.
- **Manipulation (#369):** Meldet eine Klingel, ein Fenstersensor, ein Tastenfeld oder ein Schloss eine Manipulation, steht das in der Glocke. Handys, die unter „Alarm aufs Handy“ gewählt sind, bekommen eine gewöhnliche Mitteilung. Danke an @carsten862.
- **Erschütterung am Fenster (#369):** Meldet ein Fenstersensor auch Erschütterungen, zählt das unter Sicherheit wie Bewegung, nur wenn niemand zuhause ist. Eingeschaltet wird es mit dem Schalter für Bewegungsmelder. Danke an @carsten862.
- **Mediathek:** Musik im Popup des Players aussuchen, nicht mehr nur fortsetzen. „Mediathek“ öffnet Playlists, Alben und Radiosender des Lautsprechers, mit Covern, Suche und Warteschlange. Sie erscheint bei jedem Player, den Home Assistant durchsuchen kann, zum Beispiel Sonos, Music Assistant oder Plex.
- **Kalender zeigen ihr eigenes Symbol (#423):** Ein Kalender mit Symbol in Home Assistant zeigt es in seiner Farbe anstelle des Punkts, im Kalender-Popup und im Bildschirmschoner „Tageslinie“. Danke an @ejetzass.
- **Kaffeemaschine am Zwischenstecker (#421):** Die Kachel der Kaffeemaschine hat ein neues, freiwilliges Feld „Zwischenstecker“. Ist es gesetzt, schaltet die Kachel den Stecker statt der Maschine. Danke an @ejetzass.
- **Bedienbar mit der Tastatur:** Badges, Glocke, Menü und die Bedienelemente in Popups sind mit Tab erreichbar und mit Enter oder Leertaste bedienbar, und Screenreader lesen ihre Namen.
- **Termine sind sofort da (#420):** Kalender-Popup, Agenda-Kachel, Begrüßung und Bildschirmschoner folgen den Live-Meldungen von Home Assistant, statt alle fünf Minuten nachzufragen. Danke an @ejetzass.

### Verbessert
- **Alle Designs besser lesbar:** Knöpfe auf den Seiten von Home Assistant, der heutige Tag im Kalender, Schalter auf aktiven Kacheln und „Alle entfernen“ in der Glocke heben sich jetzt in jedem Design ab, hell und dunkel. In Casora Dämmerung und Casora Farbe sieht ein Alarm nicht mehr aus wie die Akzentfarbe, Casora Marine behält am Tag seinen warmen Sand, und Casora Glas wirkt über dunklen Fotos ruhiger.
- **Schloss:** Die Ansicht nennt auch die eigenen Warnungen des Schlosses: Manipulation, Erschütterung und Probleme (#369).
- **Glocke:** Ein beendeter Rauch-, Wasser- oder Gasalarm steht jetzt auch dann mit Beginn und Ende in der Glocke, wenn gerade kein Dashboard offen war.
- **Nach einem Neustart:** Popups sagen, dass Home Assistant startet, statt um eine neue Zuordnung des Geräts zu bitten.

### Behoben
- **Zeitzonen (#356):** Heizpläne, Diagramme, Tageszähler, Fälligkeiten und Spieltage richten sich nach der Zeitzone von Home Assistant, auch wenn Browser oder Tablet eine andere eingestellt haben. Angezeigte Uhrzeiten und „Gestern“ folgen der Zeitzone aus deinem Benutzerprofil, auch im Studio. Frigate-Aufnahmen bleiben in der Zeitzone des Browsers. Danke an @ejetzass.
- **Player auf Zuhause (#373):** Ein Player, den eine Szene startet, erscheint jetzt sofort, auch wenn schon etwas anderes läuft oder die Szenen-Reihe offen ist. Bisher kam er oft erst nach einem Wechsel in einen Raum und zurück. Eine zugeklappte Wiedergabeliste öffnet sich wieder, wenn dieselbe Musik neu gestartet wird.
- **Studio, Handy-Ansicht überschrieben:** War das Handy-Dashboard woanders geändert worden, zum Beispiel im Editor von Home Assistant, ersetzte das Speichern im Studio diese Änderung ohne Nachfrage. Jetzt fragt das Studio vorher, wie schon beim Desktop-Dashboard.
- **Studio, fehlgeschlagenes Speichern:** „Speichern fehlgeschlagen“ verschwand nach einer Sekunde, stattdessen stand dort „Übernommen“. Der Fehler bleibt jetzt stehen, bis du etwas tust, und ⌘S/Strg+S speichert auch, was du gerade erst getippt hast.
- **Studio am Handy:** Die Vorschau zeigt den Raum, den du bearbeitest, ein Tipp auf Titel oder Wetter öffnet deren Einstellungen, und die kurze Tour schließt nicht mehr die Kachel, die du bearbeiten wolltest. Die Temperatur ist dieselbe wie auf dem Dashboard.
- **Zweite und dritte Alarmanlage:** Ihre Badges öffneten „Türen & Fenster“, jetzt öffnen sie die Alarmanlage.
- **Thermostat:** Lehnt Home Assistant die neue Temperatur ab, springt die Kachel auf die echte zurück.
- **Timer und Rezepte:** Starten und Stoppen von Timern beachtet die Rechte des angemeldeten Nutzers.
- **Kacheln bleiben stehen:** Nach einem Tipp behalten die Kacheln ein paar Sekunden ihre Reihenfolge, in der Reihe und in den Räumen am Handy. So trifft der nächste Tipp nicht mehr die Nachbarkachel.
- **Name am Handy:** Ein langer Name auf Zuhause läuft nicht mehr ins Wetter.
- **Kalender in deiner Sprache (#419):** Die Wochenansicht zeigt die Wochentage in der Sprache des Dashboards, und Uhrzeiten folgen dem 12-Stunden-Format, wenn dein Profil es nutzt. Danke an @ejetzass.
- **Energie (#424, #356):** Tag, Woche und Monat beginnen um Mitternacht am Ort des Home-Assistant-Zuhauses, auch auf einem Gerät in einer anderen Zeitzone. Danke an @ejetzass.
- **Bildschirmschoner Fotos (#422):** Das Raumfoto springt nicht mehr jede Minute zurück. Danke an @ejetzass.
- **Kleinigkeiten:** Neue Kaffeemaschinen-Kacheln heißen wie die Maschine, Ergebnisse vergangener Fußballspiele folgen deiner Sprache, Hinweise im Studio sind besser lesbar, und Animationen beachten „Bewegung reduzieren“.

### Leistung
- **Studio:** Auf langsameren Geräten fror das Studio nach dem Öffnen mehrere Sekunden ein; diese Suche ist weg.
- **Dashboard:** Die Prüfung auf Wetterwarnungen und der Kalender brauchen viel weniger Rechenzeit, das hilft vor allem Wandtablets und Handys.

## 26.12.37 – 20.12.2026

**Frohe Feiertage!** Noch ein Geschenk vor Jahresende: Dieses Update bringt fünf Neuerungen, und alles aus 26.12.36 steht unten auch noch einmal, falls du es übersprungen hast. Danke für ein großartiges Jahr!

![Frohe Feiertage von Casora](https://raw.githubusercontent.com/SH1FT-W/casora/main/docs/images/news-26.12.36-holidays.webp)

### Neu
- **Bildschirmschoner, wenn jemand im Raum ist:** Unter Bildschirmschoner › „Aufwecken bei“ gibt es die neue Wahl „Wenn jemand im Raum ist“: „Bildschirmschoner zeigen“. Solange der Raum-Sensor jemanden sieht, läuft der Bildschirmschoner; eine Berührung oder der neue Sensor „Aufwecken beim Näherkommen“ (zum Beispiel der Kamera-Bewegungssensor der Home-Assistant-App auf dem Tablet) zeigt das Dashboard. Ist niemand im Raum, wird das Display dunkel: Fully Kiosk schaltet den Bildschirm aus, ein iPad zeigt Schwarz.
- **„Nicht aufwecken, wenn“:** Ein Player oder Schalter hält den Aufweck-Sensor zurück, zum Beispiel solange ein Film läuft. Eine Berührung weckt das Tablet trotzdem.
- **Wäsche noch drin:** Du wählst, wie lange die Kachel von Waschmaschine und Trockner ans Ausräumen erinnert: bis „Ausgeräumt“ (wie bisher), 2, 4 oder 8 Stunden, oder nie.
- **Lass die KI das Studio einstellen:** Die API „Casora“ in Home Assistant hat zwei neue Werkzeuge, `casora_studio_read` und `casora_studio_propose`. Eine KI in Assist oder dein eigener Assistent über den MCP-Server von Home Assistant liest die Einstellungen eines Dashboards und schlägt Änderungen vor. Sie erscheinen im Studio als Entwurf; gespeichert wird erst mit „Einstellungen speichern“. Nur für Admins. Siehe [Anleitung](https://github.com/SH1FT-W/casora/blob/main/docs/guide.md#let-an-ai-change-casora-studio-settings).
- **Versionshinweise für Home Assistant:** Das Updates-Popup zeigte bei Home Assistant Core, Supervisor und dem Betriebssystem „Keine Versionshinweise“, weil Home Assistant dafür nur auf seinen Blog verlinkt. Casora liest ihre Versionshinweise jetzt von GitHub, aufgeräumt, die Änderungen an deinen Integrationen zuerst. Der KI-Check bekommt sie auch.

**Auch in diesem Update, aus 26.12.36:**
- **Agenda-Kachel zählt herunter (#413):** Weniger als zwei Stunden vor dem nächsten Termin zeigt die Kachel „in 40 Min.“; ein laufender Termin zeigt, wie lange er noch dauert. Danke an @ejetzass.
- **Kalender (#412):** Kalender-Popup, Agenda-Kachel, Begrüßung und Bildschirmschoner teilen sich einen Speicher für Termine. Danke an @ejetzass.
- **Abfall-Kachel (#356, #415):** „heute“ und „morgen“ richten sich nach der Zeitzone des Home-Assistant-Zuhauses. Danke an @ejetzass.
- **Glocke (#417):** Meldungen wie „Haustür verriegelt“, „… klemmt“ und „… fertig“ folgen jetzt der Sprache deines Profils.
- **Kalenderdaten (#416):** Wochentage und Daten erscheinen in deiner Sprache. Danke an @ejetzass.
- **Diagramm (#414):** Screenreader lesen den Wert, sobald die Daten da sind. Danke an @ejetzass.

## 26.12.36 – 20.12.2026

**Frohe Feiertage!** Das ist das letzte große Update 2026. Danke für ein großartiges Jahr, für jedes Issue, jede Idee und jeden Pull Request. Im neuen Jahr geht es richtig los, mit vielen neuen Ideen. Wir wünschen dir schöne Feiertage und einen guten Rutsch ins neue Jahr!

![Frohe Feiertage von Casora](https://raw.githubusercontent.com/SH1FT-W/casora/main/docs/images/news-26.12.36-holidays.webp)

### Neu
- **Agenda-Kachel zählt herunter (#413):** Ist der nächste Termin weniger als zwei Stunden entfernt, zeigt die Kachel „in 40 Min.“ statt der Uhrzeit; ein laufender Termin zeigt, wie lange er noch dauert. Die Tageslinie nutzt dieselben Worte. Danke an @ejetzass.

### Geändert
- **Kalender (#412):** Kalender-Popup, Agenda-Kachel, Begrüßung und Bildschirmschoner teilen sich einen Speicher für Termine, jeder Kalender wird einmal statt einmal pro Ansicht abgefragt. Danke an @ejetzass.
- **Abfall-Kachel (#356, #415):** „heute“ und „morgen“ richten sich nach der Zeitzone des Home-Assistant-Zuhauses, auch auf einem Gerät in einer anderen Zone. Danke an @ejetzass.

### Behoben
- **Glocke (#417):** Meldungen wie „Haustür verriegelt“, „… klemmt“ und „… fertig“ erschienen in jeder Sprache auf Deutsch. Sie folgen jetzt der Sprache deines Profils.
- **Kalenderdaten (#416):** Wochentage und Daten im Agenda-Popup, auf der Agenda-Kachel und in den „Als Nächstes“-Zeilen erschienen in jeder Sprache auf Deutsch. Danke an @ejetzass.
- **Diagramm (#414):** Screenreader behielten den Ladetext statt des Werts, sobald die Daten da waren. Danke an @ejetzass.

## 26.12.35 – 18.12.2026

### Neu
- **Räume statt Favoriten am Handy (#410):** ein Schalter im Studio unter Handy. Zuhause zeigt dann alle Räume mit bis zu vier Kacheln, in der Reihenfolge des Raummenüs, wie in Apple Home. Ein Tipp auf den Namen öffnet den Raum.
- **Eigene Timer-Längen im Schnellmenü (#411):** Im Studio unter „Kacheln halten und sortieren“ legst du bis zu vier Längen fest, z. B. 1h, 2h, 4h, 8h. Leer bleibt es bei 15 und 30 Minuten, 1 und 2 Stunden.

## 26.12.34 – 17.12.2026

### Neu
- **System als Kachel, Popup und Badge:** eine Kachel für den Zustand deines Home Assistant: offene Updates, Reparaturen (nur für Admins), schwache Batterien, Geräte, die länger als eine Stunde offline sind, und das letzte Backup, mit System Monitor auch Speicherplatz, Prozessor und Arbeitsspeicher. Jeder Bereich lässt sich im Studio abschalten. Das Badge zählt Reparaturen und Updates und verschwindet, wenn nichts zu tun ist.
- **„Nur bei Erkennung“ für jede Kamera (#399):** Die Wahl unter „Bild auffrischen“ gibt es jetzt auch bei Kamera- und Frigate-Kacheln, nicht nur bei der Türklingel.

### Geändert
- **Updates (#379):** Kachel, Badge und Popup „Updates“ zeigen nur noch Updates. Die Reparaturen von Home Assistant stehen in der neuen Kachel „System“.
- **Türklingel-Kachel (#399):** Zwei Minuten nach dem Klingeln sagt die Kachel wieder, wer vor der Tür steht, statt zehn Minuten lang „Geklingelt“.

### Behoben
- **Kameras im Sicherheits-Badge (#399):** Die Zeile blieb bei „Ruhig“, obwohl die Kamera eine Person, ein Tier oder Bewegung erkannte. Jetzt zeigt sie, was die eigenen Sensoren der Kamera melden, zum Beispiel bei Reolink. Das gilt auch für die Kachel „Kameras“ am Handy.
- **Zahnrad im Kameras-Popup (#399):** Aus dem Sicherheits-Badge geöffnet, führte es immer zur ersten Kamera. Jetzt öffnet es das Sicherheits-Badge im Studio.
- **Kalender-Popup (#405):** Tage und ganztägige Termine richten sich nach der Zeitzone aus dem Profil. Danke an @ejetzass.
- **Energie-Badge eines Raums (#408):** Solar-, Batterie- und Netzquellen und Statistikwerte wie Spitze oder Durchschnitt zählen nicht mehr als Verbraucher. Danke an @ejetzass.
- **Tageslinie (#401):** Die Bänder ganztägiger Termine halten Abstand zur Überschrift und zu den Karten. Danke an @ejetzass.
- **Übersetzungen (#406, #407):** Die leere Einkaufsliste im Rezept-Popup und sieben weitere Zeilen standen in jeder Sprache auf Deutsch da. Danke an @ejetzass.
- **Popup-Kopf:** Im Energie-Popup konnte „Aus“ stehen, weil es das Wort der Kachel übernahm, die es geöffnet hat.

## 26.12.33 – 15.12.2026

### Neu
- **Eigene Namen für Entitäten in Popups (#402):** Jede Entität, die du unter „Entitäten im Popup“ hinzufügst, bekommt im Studio ein Feld „Name“. Die Zeile im Popup und die Seite, die sie öffnet, zeigen diesen Namen, leer bleibt der Name aus Home Assistant. Eigene Badges zeigen die Entitäten in ihrem Popup jetzt auch an.
- **Türklingel-Bild „Nur bei Erkennung“ (#399):** eine neue Wahl unter „Bild auffrischen“ auf der Türklingel-Kachel. Wie „Nie“ holt sie keine Bilder nach Zeit, aber ein neues Bild, wenn jemand klingelt oder die Klingel eine Person oder Bewegung erkennt. Gut für Akku-Klingeln.
- **Tageslinie: ganztägige und mehrtägige Termine (#401):** Der Bildschirmschoner „Tageslinie“ zeigt sie als Bänder über der Linie. Danke an @ejetzass.

### Behoben
- **Kamera-Popup am Handy (#399):** „Aufnahmen“ ragte über den Rand der Ereignis-Fläche, und die Seite ließ sich seitlich schieben. Die Uhrzeit wird jetzt gekürzt, der Link bleibt ganz.
- **Türklingel Bewegung und Person (#399):** Die Seiten eines Geräts mit mehreren Bewegungs-Sensoren hießen alle wie das Gerät. Jetzt steht der Sensor im Titel, zum Beispiel „Doorbell Person“.
- **Hauptschalter im Licht-Popup (#403):** In einem Raum ohne Lichtgruppe schaltete er nur die erste Lampe ein. Jetzt schaltet er alle Lampen des Raums ein. Danke an @ejetzass.
- **Heizplan (#400):** „Heute“, „Jetzt“ und der aktive Abschnitt richten sich nach der Zeitzone von Home Assistant. Danke an @ejetzass.
- **12- oder 24-Stunden-Uhr (#397):** Tanken, das Schloss-Popup und die Stunden in Diagrammen folgen der Einstellung im Profil. Danke an @ejetzass.
- **Screenreader (#404):** Die Beschriftung des Schalters im Popup-Kopf wird übersetzt.

## 26.12.32 – 14.12.2026

### Neu
- **Wetterstation (#383):** Deine eigene Wetterstation bekommt eine Kachel und ein Popup, egal von welcher Marke. Die Kachel zeigt Temperatur und Wind mit einem Pfeil, der sich mit dem Wind dreht. Bei Regen steht der Regen vorn, bei starken Böen die Böen. Im Popup findest du einen Kompass, den Regen der letzten 24 Stunden Stunde für Stunde, Woche und Monat, die Messwerte und ihren Verlauf. Du fügst sie im Studio als „Wetterstation“ hinzu, die Sensoren findet Casora selbst. Was deine Station nicht misst, fehlt einfach.

### Behoben
- **Verlauf eines nicht verfügbaren Sensors:** Die Zahl über der Kurve hieß „Jetzt“, obwohl sie der letzte bekannte Wert war. Dort steht jetzt „Zuletzt“.
- **Statuszeile auf Kacheln:** War eine Zeile nur ein kleines bisschen zu breit, endete sie mit „…“, statt ihre Kurzform zu nehmen.

## 26.12.31 – 14.12.2026

### Neu
- **Ladesäulen auch ohne Auto (#375):** Die Liste der Ladesäulen hat jetzt eine eigene Kachel, zum Beispiel für Besuch. Du fügst sie im Studio als „Ladesäulen in der Nähe“ hinzu. Die Kachel zeigt, wie viele es rund um dein Zuhause gibt, ein Tipp öffnet dieselbe Liste wie im Auto-Popup. Wie bisher braucht sie deinen eigenen Schlüssel für Open Charge Map. Ob eine Säule gerade frei ist, steht nicht in diesen Daten.
- **Badge öffnet das Popup einer Kachel (#376):** Eigene Badges haben unter „Beim Antippen“ die neue Wahl „Popup einer Kachel“. Du suchst die Kachel aus, und das Badge öffnet ihr Popup, auch mit eigenem Inhalt. Verschieben oder Bearbeiten der Kachel ändert daran nichts.
- **Slowakisch (#395):** Casora spricht eine zehnte Sprache. Danke an @Hardo12.

### Verbessert
- **Verständlichere Wörter (#389):** Das Licht-Popup nennt den Weißton („Warm“) statt 3000 K, und Datumsangaben hinter „seit“ stehen mit kurzem Monatsnamen. Danke an @ejetzass.

### Behoben
- **Räume mit kyrillischen oder griechischen Namen auf dem Handy (#396):** Nur der erste Raum ging auf, und es erschienen Fehlerkarten. Jetzt öffnet sich wieder jeder Raum, Dashboards müssen nicht neu gespeichert werden.
- **Punkt im Fortschrittsbalken des Medien-Popups:** In der großen Ansicht war der Punkt ganz am Anfang und am Ende des Balkens abgeschnitten.
- **Scharf schalten ohne Code (#390):** Verlangt die Alarmanlage einen Code, öffnet sich jetzt das Popup mit dem Tastenfeld, statt dass nichts passiert. Anlagen mit Standard-Code in Home Assistant schalten weiter direkt scharf. Danke an @ejetzass.
- **Raumtemperatur fürs Klima-Badge (#393):** Der Vorschlag richtet sich jetzt danach, was Home Assistant über einen Sensor weiß, nicht nach Wörtern im Namen. Danke an @ejetzass.
- **Ladesäulen auf dem Handy:** Lange Texte in der Empfehlung brechen um, und die Uhrzeit der Daten folgt der Zeitzone, die du fürs Dashboard gewählt hast.

## 26.12.30 – 13.12.2026

### Neu
- **Spiele im Medien-Popup groß:** Läuft auf einer PlayStation, Xbox oder Nintendo ein Spiel mit Bild, füllt es jetzt wie bei Filmen und Musik oben die ganze Breite des Popups. Bisher steckte es klein in einem leeren Lautstärkering. Ohne Bild oder ausgeschaltet bleibt die ruhige Scheibe mit dem Symbol der Konsole.

### Behoben
- **Eine gemeinsame Regel für 12 oder 24 Stunden (#394):** Glocke, Küchen-Timer, Diagramme, Bildschirmschoner und Medien entscheiden jetzt an einer Stelle, wie die Uhrzeit aussieht, statt jeweils mit einer eigenen Kopie. Zu sehen ist davon nichts, künftige Korrekturen wirken aber überall. Danke an @ejetzass.

## 26.12.29 – 13.12.2026

### Neu
- **Medien-Popup wie im Kino:** Läuft ein Film, eine Serie oder Musik mit Cover, füllt das Cover oben die ganze Breite des Popups, statt klein und rund in der Scheibe zu stecken. Darunter stehen Titel, Fortschritt, Tasten, ein Lautstärkebalken und die Quellen. Ohne Cover und bei Spielekonsolen bleibt die runde Ansicht. Welche Ansicht erscheint, entscheidet sich beim Öffnen, damit die Tasten im offenen Popup nicht verrutschen.

### Behoben
- **Alarm-Popup zeigt die angetippte Anlage (#391):** Eine Kachel für eine andere Alarmanlage als Alarmo öffnete trotzdem das Popup von Alarmo, ohne Alarmo stand dort „nicht verfügbar“. Jetzt zeigt das Popup die Anlage der Kachel. Wer dort weiter Alarmo möchte, wählt es im Studio im Feld für die Alarmanlage des Popups. Danke an @ejetzass.
- **Solar-Tipp rechnet richtig mit Akku (#392):** Speiste ein Akku ohne Leistungssensor nachts ins Netz ein, hielt der Tipp das für Solarüberschuss. Außerdem blieb ein Tipp stehen, wenn die Energie-Einstellungen keine Quelle mehr nannten. Dafür reicht jetzt der Leistungssensor am Netzanschluss, die Solaranlage selbst braucht keinen mehr. Hat ein Netzanschluss oder Akku in den Energie-Einstellungen keinen Leistungssensor, erscheint der Tipp in den meisten Häusern nicht mehr; trage den Sensor dort nach. Danke an @ejetzass.

## 26.12.28 – 13.12.2026

### Behoben
- **Nur die ausgewählten Küchen-Timer (#381):** Sind in der Kachel Küchen-Timer bestimmte Timer ausgewählt, beachten auch Bildschirmschoner, Glocke und Fertig-Popup nur noch diese. Bisher zeigte der Bildschirmschoner jeden sichtbaren Timer, auch die von Automationen; lief so einer ab, beendete er den Bildschirmschoner, öffnete das Popup und meldete sich in der Glocke. Ohne Auswahl bleibt es wie bisher.
- **Seitenleiste im Handy-Browser (#382):** In Safari und anderen Browsern wechselt das Wischen vom Rand die App oder die Seite, die Seitenleiste von Home Assistant war so nicht erreichbar. Das Menü „⋯“ hat dort wieder den Eintrag „Home Assistant“, der sie öffnet. In der Home-Assistant-App, im Kioskmodus und wenn die Seitenleiste schon zu sehen ist, erscheint er nicht.
- **Kalender-Popup in der richtigen Zeitzone (#388):** Das Popup fragt Termine jetzt nach den Tagen der in Home Assistant eingestellten Zeitzone ab. War der Browser in einer anderen Zeitzone, konnten am Rand des Zeitraums Termine fehlen. Danke an @ejetzass.

## 26.12.27 – 12.12.2026

### Behoben
- **Bildschirmschoner mit hellem Streifen am Rand:** Bei Landschaften und Fotos konnte an ein oder zwei Bildschirmrändern ein schmaler, nicht abgedunkelter Streifen zu sehen sein. Die dunkle Abschattung hinter der Uhr wanderte mit, wenn sich der Inhalt gegen Einbrennen um ein paar Pixel verschiebt. Sie deckt jetzt immer das ganze Bild ab.

## 26.12.26 – 12.12.2026

### Neu
- **Textgröße pro Gerät (#359):** Ein Wandtablet kann Casora in größerer Schrift zeigen. Im Studio unter Einstellungen › Allgemein › Geschwindigkeit „Textgröße auf dem Dashboard wählbar“ einschalten, dann erscheint auf Tablets und am Desktop ein Knopf „Aa“ im Raumkopf. Er bietet Normal, Größer und Am größten (100, 115 und 130 %). Die Wahl bleibt im Browser dieses Geräts, andere Geräte behalten ihre eigene Größe. Begrüßung, Badges und Popups wachsen mit; Kacheln wachsen höchstens auf 115 %, die Kopfleiste und Home Assistants eigene Dialoge behalten ihre Größe. Standardmäßig aus. Danke an ejetzass.
- **Eigene Tonnenarten im Studio (#342):** Unter Einstellungen › Haus & Geräte › Abfall lassen sich jetzt eigene Tonnenarten anlegen: die Wörter, die der Titel einer Abholung enthalten muss, eine Farbe und ein Symbol. Sie werden vor Casoras eingebauter Tabelle geprüft, so bekommt eine Tonne, die bei dir anders heißt, auf der Abfall-Kachel und im Abfall-Popup die richtige Farbe und das richtige Symbol. Danke an ejetzass.

### Behoben
- **CO₂-Sensor als Luftqualität (#384):** War als Luftqualität eines Raums ein CO₂-Sensor in ppm gewählt, zeigte die Badge nur die rohe Zahl, und ein Tipp öffnete das Klima-Popup mit der Temperatur, ohne CO₂. Die Badge bewertet den Wert jetzt in Wort und Farbe (bis 1000 ppm ausgezeichnet, bis 1500 mäßig, bis 2000 schlecht, darüber sehr schlecht), und das Popup öffnet mit dem CO₂-Wert im Rad und seinem Verlauf. Dasselbe gilt für einen dort gewählten Feinstaub-, VOC-, NO₂- oder CO-Sensor. Gemeldet von carsten862.

## 26.12.25 – 12.12.2026

### Verbessert
- **Cookidoo-Knopf öffnet das Rezept:** Bringt Claudes Rezeptidee ein Cookidoo-Rezept mit, heißt der grüne Knopf im Rezepte-Popup jetzt „Rezept in Cookidoo öffnen“ und öffnet genau dieses Rezept in der Cookidoo-App; fehlt die App oder nimmt sie den Link nicht an, öffnet das Rezept auf cookidoo.de. Der eigene Knopf „Rezept öffnen“ entfällt. Ohne bekanntes Rezept öffnet der Knopf wie bisher die Cookidoo-Einkaufsliste. Die Begründung unter der Idee sagt jetzt nur noch, warum das Gericht passt, nicht mehr, ob ein Link gefunden wurde.

## 26.12.24 – 11.12.2026

### Neu
- **Alarm-Push bei Rauch, Gas, CO und Wasser (#377):** Casora schickt jetzt auf Wunsch einen kritischen Push aufs Handy, wenn ein Rauch-, Gas-, CO- oder Wassermelder anschlägt oder eine Alarmanlage auslöst. Er kommt sofort, klingelt auch bei Nicht stören (iPhone: kritische Hinweise für die Home-Assistant-App erlauben; Android: Alarmkanal) und nennt den Raum, etwa „Rauch erkannt: Küche“. Ein Tipp öffnet das Casora-Dashboard. Ist der Melder eine Minute wieder ruhig, ersetzt eine Entwarnung wie „Rauch vorbei: Küche, 11:05 bis 11:09“ den Alarm auf dem Sperrbildschirm. Ein Alarm je Melder, keine Wiederholungen, und ein Neustart von Home Assistant bei schon anschlagendem Melder alarmiert nicht noch einmal. Die Handys wählst du unter Studio › Einstellungen › Glocke & Meldungen › Alarm aufs Handy; keins gewählt heißt aus.
- **Beendete Alarme bleiben in der Glocke (#377):** Beruhigt sich ein Rauch-, Gas-, CO- oder Wassermelder oder eine Alarmanlage wieder, behält die Glocke einen Eintrag mit Beginn und Ende, etwa „Rauch erkannt, 11:05 bis 11:09“ unter dem Namen des Melders, in ruhiger Farbe statt Rot. Er bleibt, auch nach dem Neuladen der Seite, bis du ihn wegwischst oder „Alle entfernen“ tippst. Solange der Alarm andauert, steht nur der laufende Eintrag da. Die Einträge merkt sich der Browser bis zu 30 Tage.

### Behoben
- **Glocke ohne Punkt bei erneutem Alarm (#377):** Schlug ein Rauch-, Gas-, CO- oder Wassermelder oder eine Alarmanlage innerhalb von zwei Stunden nach einem früheren Alarm erneut an, stand der Alarm in der Glocke, aber ohne Punkt: Der neue Alarm übernahm die Zeit des ersten, der schon gelesen war. Jeder neue Alarm zählt jetzt als neu. Ein Alarm, der über einen Neustart von Home Assistant andauert, bleibt gelesen.

## 26.12.23 – 11.12.2026

### Neu
- **HA-Reparaturen im Updates-Popup und in der Glocke (#379):** Offene Reparaturen aus Home Assistant, etwa der Hinweis „Update Home Assistant Core to address orjson vulnerabilities“, stehen jetzt im Updates-Popup in einer eigenen Gruppe „Reparaturen“, die kritischen zuerst, und jede als Eintrag in der Glocke, kritische Reparaturen und Fehler hervorgehoben. Ein Tipp öffnet die Reparaturen in Home Assistant. Jede offene Reparatur zählt auf der Updates-Kachel und am Badge mit. Ignorierte Reparaturen bleiben ausgeblendet, und ein Eintrag verschwindet, sobald die Reparatur erledigt oder ignoriert ist. Die neue Kategorie „Reparaturen“ der Glocke lässt sich unter Studio › Einstellungen › Benachrichtigungen ausschalten. Reparaturen sehen nur Administratoren, wie in Home Assistant.

## 26.12.22 – 11.12.2026

### Behoben
- **Sensorverlauf in der Farbe des Augenblicks (#377):** Ein Fenster, Präsenz- oder Rauchmelder, geöffnet über seine Sicherheits-Badge, zeigte alle früheren Einträge und das Band in der Farbe seines jetzigen Zustands. Dieselbe Öffnung wurde so nachträglich rot oder grün, neben einem grünen Halbkreis. Jeder Eintrag behält jetzt die Farbe seines eigenen Zustands: offenes Fenster, offene Tür oder Garage orange, Rauch, Gas, CO und Wasser rot, Bewegung und Präsenz neutral in Teal. Der Halbkreis nimmt dieselbe Farbe, solange der Sensor aktiv ist, ein offenes Fenster wirkt also nicht mehr „in Ordnung“. Präsenz- und Bewegungsmelder in der Sicherheit zeigen ihr eigenes Symbol statt einer Tür.

## 26.12.21 – 10.12.2026

### Behoben
- **Energie-Popup abgedunkelt und nicht antippbar (#308):** War der Haus-Leistungssensor kurz nicht verfügbar, wurde der ganze Energiefluss abgedunkelt, und die Kreise ließen sich nicht antippen. Der Fluss bleibt jetzt bedienbar, solange einer seiner Sensoren einen Wert hat, und die große Zahl zeigt den Hauswert aus dem Fluss. Nur wenn gar nichts einen Wert hat, zeigt das Popup „Offline“.
- **Punkte im Energiefluss neben der Linie (#308):** Auf schmalen Handys wie dem iPhone SE und in Safari mit Zoom liefen die bewegten Punkte neben ihren Linien. Sie bleiben jetzt in jeder Größe auf der Linie.

## 26.12.20 – 10.12.2026

### Verbessert
- **Wettereffekte pro Raum (#374):** „Wettereffekte auf dem Dashboard“ ist jetzt eine Auswahl: Aus, Nur Zuhause oder Überall. Jeder Raum hat unter Darstellung einen eigenen Schalter „Wettereffekt in diesem Raum“. So nimmst du bei „Nur Zuhause“ einen Raum dazu (Terrasse, Garten) und bei „Überall“ einen aus. Bestehende Dashboards behalten ihr Verhalten. Am Handy zeigt wie bisher nur Zuhause den Effekt.
- **Cover mit Rahmen:** Ein Albumcover mit einem einfarbigen, eingebrannten Rand an allen vier Seiten wird ohne diesen Rand gezeigt, damit die runden Ecken nicht mehr abgeschnitten wirken. Das gilt für Medien-Kacheln, Popups, den Raumkopf, das Medien-Badge, „Aktuelle Wiedergabe“ am Handy und den Musik-Bildschirmschoner. Cover ohne solchen Rand bleiben genau wie bisher.

### Behoben
- **Albumfarbe in jedem Browser gleich:** Der Farbton aus einem Cover konnte sich zwischen Safari und Chrome unterscheiden, am deutlichsten bei Covern mit feinen Mustern oder dunklem Rand. „Aktuelle Wiedergabe“ und der Bildschirmschoner lesen das Cover jetzt überall gleich, große Cover außerdem schneller.

## 26.12.19 – 10.12.2026

### Verbessert
- **Müllkalender in der Begrüßung (#368):** Ein Kalender, dessen Termine überwiegend Abholungen sind, gilt als Müllkalender, auch wenn er in den Abfall-Einstellungen nicht gewählt ist; die Begrüßungszeile überspringt ihn. Das Studio kennzeichnet einen solchen Kalender in der Kalenderliste. Danke an @ejetzass.

### Behoben
- **Einzelne Sicherheits-Badges (#369):** Ein Bewegungs-, Anwesenheits-, Manipulations-, Vibrations- oder Sicherheitssensor in einem Sicherheits-Platz spricht jetzt nach seiner Art („Erkannt“, „OK“, „Manipuliert“) statt „Geschlossen“, im Dashboard und in der Studio-Vorschau gleich.
- **Studio (#369):** Ein Klick auf ein eigenes Badge in der Vorschau öffnet den Editor an diesem Badge.

## 26.12.18 – 09.12.2026

### Neu
- **Küchen-Timer:** Timer aus Home Assistant (Timer-Helfer) bekommen eine eigene Kachel mit großem Countdown und Ring, ein Popup mit Rad zum Einstellen und Schnelltasten sowie einen Fertig-Zustand. Ein fertiger Timer beendet den Bildschirmschoner, öffnet sein Popup, spielt einen kurzen Ton (abschaltbar) und erscheint in der Glocke; „OK“ räumt ihn auf allen Geräten ab. Läuft ein Timer, zeigt ihn der Bildschirmschoner oben.
- **Räume saugen:** Im Popup des Saugroboters wählst du einen oder mehrere Räume und startest sie zusammen (ab Home Assistant 2026.3, Räume beim Roboter in Home Assistant zugeordnet). Die Kachel zeigt den Raum, der gerade gesaugt wird, Stopp schickt den Roboter zur Station, und die Glocke meldet „Wohnzimmer gesaugt“.
- **Warnungen und Pollen auf Zuhause:** Warnungen von DWD und NINA (und GeoSphere Austria) stehen in einer Zeile unter der Begrüßung und im Bildschirmschoner; eine NINA-Kopie einer DWD-Warnung erscheint nur einmal. Pollen erscheinen ab „mittel“ für die Arten, die du im Studio wählst. Ein Tipp öffnet den ganzen Text.

### Verbessert
- **Tageslinie im Bildschirmschoner (#364):** Termine erscheinen in der Farbe ihres Kalenders, bei Tag und Nacht, auf einer neutralen Linie, und ein Termin, der über den Rand hinausläuft, endet dort gerade. Danke an @ejetzass.

### Geändert
- **„Offline“ für nicht erreichbare Geräte (#370, #362):** Gerätezeilen, Suche und das Licht-Popup sagen jetzt „Offline“ für ein Gerät, das nicht erreichbar ist, wie die Zahl im Kopf des Popups. Danke an @ejetzass.

### Behoben
- **NINA-Warnungen seit Home Assistant 2026.11:** Die Wetterwarn-Kachel und die Glocke zeigten eine NINA-Warnung nur als allgemeine Warnung der niedrigsten Stufe. Sie lesen Überschrift und Stufe wieder.

### Qualität
- **Bildschirmschoner-Arten (#371):** Eine gelistete Art kann ihre eigene Zeichnung mitbringen, eine neue Art braucht so keine Änderung am Kern des Bildschirmschoners. Am Bildschirm ändert sich nichts. Danke an @ejetzass.

## 26.12.17 – 07.12.2026

### Neu
- **Eigene Tonnenarten für die Abfall-Kachel (#366):** Eigene Einträge (Stichwörter, Farbe, Symbol) werden vor der eingebauten Tonnenliste geprüft, so bekommt etwa eine „Textilsammlung“ ihre eigene Farbe und ihr eigenes Symbol auf der Kachel und im Popup. Sie werden beim Speichern bereinigt und gehen beim Teilen eines Dashboards mit. Das Bearbeiten im Studio folgt. Danke an @ejetzass.

### Verbessert
- **Lesbare blasse Schrift (#367):** Die blasse Untertitelfarbe von Dämmerung (dunkel) und Salbei (dunkel und hell) erreicht jetzt 4,5:1 Kontrast. Danke an @ejetzass.

## 26.12.16 – 07.12.2026

### Behoben
- **Licht-Popup (#363):** Eine Lampe, die nicht erreichbar ist, wird im Popup nicht mehr geschaltet oder gedimmt. Ihre Seite zeigt „Nicht verfügbar“ mit gesperrtem Regler, und der Raumregler steuert nur die Lampen, die funktionieren. Danke an @ejetzass.

### Qualität
- **Prüfung der Anzeige-Zeitzone (#365):** Ein Test schlägt jetzt an, wenn neuer Code Datum oder Uhrzeit in der Zeitzone des Browsers statt der Anzeige-Zeitzone liest. Danke an @ejetzass.

## 26.12.15 – 07.12.2026

### Verbessert
- **Licht-Kacheln mit mehreren Lampen (#361):** Eine Kachel ist erst offline, wenn alle Lampen ihrer Liste es sind, und sagt dann „Alle offline“; fällt eine aus, zeigt sie die Zählung, zum Beispiel „3 an · 1 offline“. Ein Tipp auf ihr Symbol oder ihren Schalter schaltet jetzt die ganze Liste wie das Licht-Badge: Ist eine Lampe an, gehen alle aus, sonst gehen alle an. Danke an @ejetzass.

### Behoben
- **Personen-Popup am Handy (#358):** Stand mindestens eine Person im Personen-Badge, ließ das Popup alle Geräte-Tracker weg, auch die, die für andere Leute stehen. Jetzt fallen nur noch die Tracker weg, die einer gelisteten Person gehören.
- **Sicherheit:** Die Handy-Erkennung am User-Agent wird durch einen präparierten Header nicht mehr langsam, und das Studio öffnet nur noch Dashboards auf demselben Host.

## 26.12.14 – 07.12.2026

### Verbessert
- **Anzeigezone überall (#355):** Die „Seit“-Texte (Alarm, Person, Haustier, Schloss, Smart Meter, Ziele, Heizung, Medien, Schalter, Kontakte), die Besuchs- und die Schloss-Ereignisliste, der Heizplan und die Uhr in der Studio-Vorschau folgen jetzt der Anzeigezone wie Kachel und Bildschirmschoner. Mit dem Profil „server“ und einem Tablet in einer anderen Zone ist „heute“ im Heizplan der Tag von Home Assistant. Sind beide Zonen gleich, ändert sich nichts. Danke an @ejetzass.
- **Sicherheits-Jalousien (#357):** Sicherheits-Jalousien und Jalousie-Kachel entscheiden „offen“ jetzt nach einer Regel. Eine Jalousie, die ohne Positionsangabe schließt, gilt in beiden als geschlossen, und „X von Y geöffnet“ zählt nur erreichbare Jalousien; sind alle nicht erreichbar, steht „Nicht verfügbar“ da. Danke an @ejetzass.
- **Energie-Popup:** Tag, Woche und Monat lesen jetzt dieselben Stunden der Statistik, und auch Woche und Monat sagen, bis zu welcher Stunde („Diese Woche · Stand 13:00 Uhr“).
- **Popup-Spalten (#352):** Die Spalten von Kalender, Fußball und Medien entstehen an derselben Stelle wie alle anderen Popup-Spalten; am Aussehen ändert sich nichts. Danke an @ejetzass.

### Behoben
- **Tippen auf dem Android-Tablet (#353):** Im Querformat machte die Bildschirmtastatur das Fenster so niedrig, dass das Dashboard aufs Handy-Layout umschaltete und das Popup schloss. Solange ein Textfeld den Fokus hat, passiert das nicht mehr; Drehen schaltet weiter um. Danke an @ejetzass.
- **Klingel auf der Kamera-Kachel (#354):** Eine einfache Kamera-Kachel verpasste ein Klingeln in den ersten Sekunden nach dem Laden. Sie zeichnet sich jetzt einmal neu, sobald ihre Daten da sind. Danke an @ejetzass.
- **Energie-Popup, Tag größer als die Woche:** Eine kurz vor der vollen Stunde geladene Woche und ein kurz danach geladener Tag konnten einen Tag zeigen, der größer war als seine Woche.

## 26.12.13 – 07.12.2026

### Verbessert
- **Ventilator- und Luftreiniger-Popups am breiten Bildschirm (#350):** Bei kurzer Zustandsliste (bis zwei Zeilen) ist das Popup einspaltig und 552 breit: Rad, Verlauf, Zustand, wie am Handy. Ab drei Zustandszeilen bleibt es zweispaltig. Ein Gerät nur mit PM2,5 bekommt keinen leeren Zustand-Block mehr. Danke an @ejetzass.

### Behoben
- **Ventilatoren und Luftreiniger ohne Drehzahl (#349):** Ein Gerät mit Voreinstellungen, aber ohne Drehzahl zeigte im Popup „Aus“, obwohl es an war, und bot Stufen und einen Regler an, die Home Assistant ablehnt. Das Popup zeigt jetzt ein Zustandsrad mit der Voreinstellung („Schlafen“) und die Voreinstellungen daneben. Ein Filter, der in Stunden zählt, steht als „718 h“ statt „718 %“ da. Danke an @ejetzass.

## 26.12.12 – 07.12.2026

### Verbessert
- **Tankempfehlung (#347):** Bei einer langsamen Preisquelle (Integration Fuel Prices mit ihren 24 Stunden) zählt die Empfehlung zur Tageszeit nicht mehr ihre Lerntage herunter, um dann wortlos zu verschwinden: Die Kachel sagt, dass die Preise für eine Empfehlung zu selten kommen. Tankerkönig behält seine Empfehlung wie bisher. Danke an @ejetzass.
- **Popups öffnen schneller (#348):** Beim Öffnen eines Popups wird nicht mehr etwa zehnmal die ganze Seite durchsucht, sondern nur das Popup. Danke an @ejetzass.
- **Popup-Spalten (#345):** Alle Popup-Spalten entstehen an einer Stelle; am Aussehen ändert sich nichts. Danke an @ejetzass.
- **Solar und Akku im Studio (#308):** Die Felder der Energie-Kachel sagen, was sie tun: meist leer lassen, denn die Energie-Einstellungen von Home Assistant werden zusammengezählt, und ein Sensor hier ersetzt sie. „Akku heute“ heißt jetzt „Akku heute entladen“. Für einen Speicher mit nur getrennten Sensoren für Laden und Entladen verweist der Hinweis auf „Zwei Sensoren“ in den Akku-Einstellungen von Home Assistant.

### Behoben
- **Energie-Seiten mit mehreren Quellen (#308):** Ist im Diagramm die zweite Solaranlage oder der zweite Akku gewählt, zeigt das Ablesen jetzt den Wert dieser Quelle; vorher blieb die große Zahl auf dem aktuellen Gesamtwert.

## 26.12.11 – 06.12.2026

### Verbessert
- **Tageslinie (#333):** Die Tageslinie im Bildschirmschoner sagt in einfachen Worten, wann: „beginnt jetzt“, „noch 55 Min.“, „endet in 5 Min.“, „um 18:00“, „Morgen um 09:00“. Termine, die sich überschneiden, bekommen eigene Spuren, statt übereinander zu liegen. Danke an @ejetzass.
- **Kamera-Bildschirmschoner (#344, #346):** Der Kopf sagt, dass ein Tipp auf eine Kamera das Livebild öffnet und ein Tipp woanders das Dashboard, und das Livebild zeigt „‹ Zurück zu den Kameras“. Freie Felder eines nicht vollen Rasters zeigen ein Haus und „Dashboard“. Im abwechselnden Bildschirmschoner schließt ein Livebild nicht mehr auf eine andere Art. Danke an @ejetzass.
- **Bildschirmschoner im Studio (#341):** Die Chips über der Vorschau sind jetzt die einzige Auswahl für die Art des Bildschirmschoners; die zweite Auswahl „Bildschirmschoner“ ist weg. Die Chips behalten den Tastaturfokus. Danke an @ejetzass.
- **Müll-Kachel (#340):** Einrichtung, Studio und Kachel entscheiden mit einer Regel, was als Müllquelle zählt; die Einrichtung legt keine Müll-Kachel mehr an, die leer bleibt. Ein in Home Assistant versteckter Müllkalender wird nicht mehr von selbst gefunden: Unter Einstellungen › Müllabfuhr eingetragen zählt er immer. Danke an @ejetzass.
- **Kamera-Kachel am Handy (#339):** Liegen die Kameras des Sicherheits-Badges von Zuhause in mehreren Räumen, steht die Kamera-Kachel jetzt auf Zuhause statt im Raum der ersten Kamera.
- **Tankpreise (#336, #343):** Die Kachelliste im Studio zeigt bei der Tankpreise-Kachel die Preise statt „Nicht festgelegt“, und niederländische Tankstellen (TinQ, BP, Tango, OK, Argos, Pin & Drive) zeigen ihr Logo. Danke an @ejetzass.
- **Wettereffekte:** Nebel legt keinen grauen Schleier mehr über das Hausfoto; Regen, Schnee und Wind bleiben.

### Behoben
- **Desktop ohne Hover (#338):** Auf einem breiten Bildschirm, der kein Hover meldet (etwa ein Windows-PC mit Touch oder Stift), fehlte die Raumleiste, die Uhr stand links auf halber Höhe und die Wiedergabe-Karte lag unter der Seitenleiste. Ab 1601 px gilt jetzt immer das Desktop-Layout.
- **Abgeschnittene Überschriften im Bildschirmschoner (#335):** Eine auf zwei Zeilen gekürzte Überschrift zeigt nicht mehr den Anfang der nächsten Zeile, und Buchstaben wie g, p und y werden nicht mehr abgeschnitten. Danke an @ejetzass.
- **Tippflächen-Test (#334):** Der Test prüft jetzt alle Skripte, nicht nur die lokalen. Danke an @ejetzass.

## 26.12.10 – 06.12.2026

### Verbessert
- **Lampen offline in Popups (#318):** Die Licht-Popups und die Studio-Vorschau zählen Lampen jetzt wie Licht-Badge und Kachel und sagen, wenn Lampen offline sind, etwa „4 von 7 an · 1 offline“. Danke an @ejetzass.

### Behoben
- **Warnung beim Scharfschalten (#321):** Beim Scharfschalten der Alarmanlage fragt Casora jetzt nach allen offenen Türen und Fenstern, die das Sicherheits-Badge zählt, nicht nur nach den Sicherheitsgeräten der Räume. Im Studio ausgeblendete oder ausgeschlossene Türen und Fenster bleiben außen vor. Danke an @ejetzass.
- **Kamera-Verlaufsleiste (#332):** Die Leiste baut nicht mehr jede Minute ein neues Zeitformat, das auf Wandtablets nach und nach Speicher belegte. Ein neuer Test prüft alle Timer darauf. Danke an @ejetzass.
- **Kachelreihe auf Tablets:** Direkt nach dem Laden konnte eine Reihe, deren Kacheln alle passen, zwei Seitenpunkte und einen ausgeblendeten rechten Rand behalten. Die Reihe misst jetzt noch einmal, wenn die Kacheln eingeschoben sind.

## 26.12.9 – 06.12.2026

### Verbessert
- **Besser lesbare Designs:** Alle sieben Designs wurden auf Kontrast gemessen, hell und dunkel, am Desktop und am Handy. Zweitschrift, Zustandstext auf leuchtenden Kacheln und Warntexte in Popups sind tagsüber dunkler und nachts heller, wo sie schwer zu lesen waren; Casora Glas hat eine eigene Zweitschrift über dem Foto. In Casora Farbe behalten die Kacheln ihre kräftigen Farben, und die Schrift darauf wird auf hellen Farben wie Gelb, Orange und Türkis dunkel.
- **Symbole immer weiß:** Symbole auf einem farbigen Kreis sind überall weiß, in der Glocke, auf Kacheln, Badges und in Popups. Wo Weiß schwer lesbar wäre, nimmt die Glocke einen tieferen Ton der Farbe. Auch der Hauptknopf eines Popups, etwa „Verriegeln“ im Schloss-Popup, ist weiß auf tieferem Akzent.

### Behoben
- **Verbraucher im Energie-Popup (#331):** Sensoren eines Wechselrichters oder einer Batterie aus dem Energie-Dashboard erscheinen nicht mehr als Hausverbraucher, und eine im Studio gewählte Verbraucherliste wird nicht mehr durch die automatische Suche ersetzt.
- **Agenda-Kachel im englischen Studio:** Die Studio-Vorschau zeigte den nächsten Termin der Agenda-Kachel auf Deutsch („Morgen 11:00“).
- **Kalender:** Die Tage der Nachbarmonate in der Monatsansicht waren zu blass.

## 26.12.8 – 06.12.2026

### Neu
- **Tankpreis-Kachel ohne Auto (#274, #328):** Unter Studio › Tanken › In der Nähe schaltest du E5, E10 und Diesel ein, gemessen wird von Zuhause aus. Eine neue Kachel Tankpreise zeigt sie nebeneinander (oder den günstigsten Preis mit Anzahl, wenn sie nicht passen), und ihr Popup öffnet die bekannte Tankpreis-Ansicht mit einer Sortenwahl darüber. Danke an @ejetzass.

### Verbessert
- **Agenda-Kachel in der automatischen Einrichtung (#322):** Die automatische Einrichtung legt jetzt die Agenda-Kachel an, wenn das Haus einen Kalender mit Terminen hat. Danke an @ejetzass.
- **Pulse- und Fußball-Kachel in der automatischen Einrichtung (#329):** Automatische Einrichtung, Studio und Kacheln entscheiden jetzt nach derselben Regel, ob es Daten gibt. Ein Haus mit Pulse-Geräten ohne Problem-Sensor bekommt jetzt die Pulse-Kachel, und das Studio bietet die Pulse-Kachel nur an, wenn sie Daten fände. Danke an @ejetzass.
- **Tankstellen-Logos aus dem Namen (#327):** Liefert die Quelle keine Marke, wie die Integration Fuel Prices, liest Casora sie aus dem Namen der Tankstelle; bekannte Marken zeigen dann ihr Logo statt der Zapfsäule. Danke an @ejetzass.
- **Ein Suchfenster im Studio (#289, #325):** Kachel hinzufügen, die Suche im Studio und die Ignorierliste der Glocke nutzen jetzt ein gemeinsames Suchfenster, mit denselben Tasten und demselben Verhalten. Danke an @ejetzass.

### Behoben
- **Tankstellen-Logos in der Liste (#330):** In der Liste der Tankstellen saßen die Logos ein paar Pixel versetzt und wurden abgeschnitten. Jetzt passen sie in ihren Platz. Danke an @ejetzass.

## 26.12.7 – 06.12.2026

### Neu
- **Community-Karte TV-Fernbedienung (#269):** Eine Kachel für Fernseher und Boxen der Home-Assistant-Integration Android TV Remote zeigt An/Aus und die laufende App. Im Popup sitzt die Firemote-Karte, wenn sie installiert ist; sonst bringt Casora eine eigene Fernbedienung mit Steuerkreuz, Zurück, Home, Wiedergabe, Lautstärke und den Apps mit. Hinzufügen im Studio unter Community.
- **Bildschirmschoner Uhr:** Ein neuer Bildschirmschoner zeigt die Zeit als Zifferblatt mit gleitendem Sekundenzeiger oder in großen Ziffern, mit 12 oder 24 Stunden wie in Home Assistant eingestellt.
- **Akku des Wandtablets:** Unter Studio › Einstellungen › Bedienen › Wandtablet zeigt ein kleiner Akku unter der Kapsel oben rechts den Ladestand des Wandtablets, aus einem Akku-Sensor, Fully Kiosk Browser oder der Fully-Kiosk-Integration. Wird er knapp und lädt nicht, meldet es die Glocke. Standardmäßig aus.

### Verbessert
- **Raumliste auf Tablet und Display (#224):** Ein Tipp auf Home, während Home schon offen ist, öffnet jetzt die Raumliste wie der Räume-Knopf am Handy. Auf allen Geräten ist die Raumliste nach den Etagen aus Home Assistant gruppiert, wenn Räume auf mehr als einer Etage liegen.
- **Knöpfe im Musik-Bildschirmschoner:** Wiedergabe/Pause, weiter, zurück und Lautstärke gehen direkt im Bildschirmschoner, ohne dass das Dashboard aufwacht. Ein dort pausierter Player bleibt 10 Minuten zu sehen, damit du ihn wieder starten kannst.

### Behoben
- **Mehrere Akkus oder Solaranlagen (#308):** Bei mehr als einem Akku oder einer Solarquelle öffnen ihre Kreise im Energiefluss jetzt die Akku- bzw. Solarseite statt des ersten Sensors, und der Kopf der Akkuseite zeigt die Leistung der Akkus statt der des Hauses.

## 26.12.6 – 05.12.2026

### Neu
- **Kalenderfilter nur für die Bildschirmschoner (#310, #315):** Unter Studio › Einstellungen › Kalender blendet ein zweiter Titelfilter Termine nur auf den Bildschirmschonern aus; Agenda-Kachel, Begrüßung und Kalender-Popup zeigen sie weiter. Danke an @ejetzass.

### Verbessert
- **Tipp auf den Ring eines Drehreglers (#316):** Auf Touch-Geräten setzt ein Tipp auf den Ring, abseits des Knopfes, jetzt den Wert an dieser Stelle, wie ein Mausklick. Ein Berühren am Knopf greift ihn weiter, und ein Tipp direkt nach dem Scrollen ändert nichts. Danke an @ejetzass.
- **Bildschirmschoner und „seit“-Zeiten in der Zeitzone deines Profils (#320):** Nutzt dein Home-Assistant-Profil die Zeitzone des Servers, folgen ihr jetzt auch Uhr, Datum und Termine des Bildschirmschoners und die „seit“-Zeile einer Kachel, wie die Uhr in der oberen Leiste. Danke an @ejetzass.

### Behoben
- **Jalousie-Popup (#317):** Die Worte unter dem Drehregler („3 von 5 geöffnet“) folgen jetzt den Rollläden wie die Überschrift, statt die Zahl vom Öffnen des Popups zu behalten. Danke an @ejetzass.
- **Anleitung und README (#319):** Sie sagen jetzt genau, wann der Alarm vor dem Scharfschalten und Ausschalten nachfragt. Danke an @ejetzass.

## 26.12.5 – 05.12.2026

### Behoben
- **Versionshinweise im Update-Popup:** Seit Home Assistant 2026.12 zeigte das Update-Popup bei jedem Update „Keine Versionshinweise“, weil Home Assistant die Hinweise jetzt in einem anderen Format liefert. Casora liest wieder beide Formate.
- **Gleichnamige Geräte in der automatischen Einrichtung (#313):** Hatten zwei Geräte in einem Bereich denselben Namen, etwa Lautsprecher und Fernseher nach dem Raum benannt, schlug die automatische Einrichtung nur eins davon vor. Jetzt kommen beide; ein Gerät, das über zwei Integrationen kommt (Hersteller-Integration und WashData), erscheint weiter nur einmal. Danke an @ejetzass.
- **Abfall-Kachel in der automatischen Einrichtung (#314):** Beim Anlegen eines weiteren Dashboards fehlte die Abfall-Kachel, wenn die im Studio eingerichteten Abfalldaten nicht zur automatischen Erkennung passten. Kalender und Sensoren aus Casoras Abfall-Einstellungen zählen jetzt mit. Danke an @ejetzass.

## 26.12.4 – 05.12.2026

### Neu
- **Mondphase im Bildschirmschoner „Himmel“ (#305):** Nachts zeigt der Mond seine echte Phase statt einer vollen Scheibe, zunehmend rechts beleuchtet (südlich des Äquators gespiegelt). Danke an @ejetzass.
- **Mehrere Akkus und Solaranlagen (#308):** Jeder Akku und jede Solarquelle aus den Energie-Einstellungen von Home Assistant zählt jetzt. Energiefluss und Akku-Kachel zeigen einen gemeinsamen Ladestand (nach Kapazität gewichtet, wenn Home Assistant sie kennt), die Seiten „Akku“ und „Solar“ listen jeden einzeln mit Leistung und Ladestand. Der Ladestand-Sensor aus den Energie-Einstellungen hat Vorrang.

### Verbessert
- **Seite „Tanken“ (#311):** Die Karte ist jetzt das quadratische Herzstück der Seite mit dem Umkreis in der Mitte, Tankstellen ohne Logo zeigen ein Zapfsäulen-Symbol statt Initialen, die günstigsten behalten ihren vollen Namen, und lange Listen öffnen sich mit „Alle anzeigen“. Danke an @ejetzass.

### Behoben
- **Fingertipps in Popups (#306, #307):** Auf Touch-Geräten reagierten einige Bedienelemente nur auf einen Mausklick: der Schalter „Rausgestellt“ im Abfall-Popup, der Hinzufügen-Knopf der Einkaufsliste, die Aktionen im Personen-Popup, die Zeile „Gerät“ einer Messwert-Seite, das Live-Bild einer Frigate-Kamera und die Zeitleiste der Kamera. Sie reagieren wieder auf den Finger, genau einmal je Tipp. Danke an @ejetzass für Meldung und Analyse.
- **Kopf der Seite „Tanken“ (#312):** Solange die Tanken-Seite im Auto-Popup offen war, konnte der Kopf auf Titel und Status des Autos zurückspringen. Er bleibt jetzt, bis du zurückgehst. Danke an @ejetzass.
- **Handy-Kopf ohne untere Leiste (#309):** Auf einem Handy-Dashboard ohne untere Navigationsleiste verdeckte die Kapsel mit Glocke und Assist Titel und Wetter. Der Kopf hält jetzt Platz für sie frei. Die Anzeige-Diagnose meldet, wo die Kapsel sitzt und ob sie etwas verdeckt. Danke an @Tokisuve.

## 26.12.3 – 04.12.2026

### Behoben
- **Überschrift der Tageslinie (#303):** Ein laufender Termin galt manchmal als nächster, und die Überschrift zählte ins Minus („in -12 Min.“), in anderen Sprachen auf Deutsch. Sie zeigt ihn jetzt als laufend („jetzt · bis …“). In der Minute, in der ein Termin endet, gehen Kalender-Kachel, Begrüßungszeile und Bildschirmschoner zum nächsten über. Danke an @ejetzass.
- **Sonne vor Sonnenaufgang im Bildschirmschoner „Himmel“ (#304):** Kurz vor Sonnenaufgang konnte die Sonne auf drei Viertel ihres Bogens springen. Tag und Nacht richten sich jetzt nach den Sonnenzeiten statt nach dem Zustand, den Home Assistant einen Moment versetzt umstellt. Danke an @ejetzass.

### Qualität
- Das Studio nimmt seine Symbole aus derselben Tabelle wie die Dashboards und wird dadurch rund 277 KB kleiner (#297). Danke an @ejetzass.

## 26.12.2 – 04.12.2026

### Behoben
- **Doppelte Gerätenamen:** Seit Home Assistant 2026.11 steht vor einer selbst benannten Entität der Gerätename, ein Thermostat „Fußbodenheizung Flur“ am Gerät „Flur“ hieß deshalb „Flur Fußbodenheizung Flur“. Kacheln, Badges, Popup-Titel und -Zeilen, die Suche, Rückfragen und Benachrichtigungen zeigen wieder den eigenen Namen, wenn er den Gerätenamen schon enthält; die Raumliste einer Heizungsgruppe zeigt den kurzen Namen („Flur“). Ein Name ohne den Gerätenamen bleibt, wie Home Assistant ihn liefert („Flur Thermostat“).
- **Speicher des Bildschirmschoners auf Wandtablets (#302):** Der Bildschirmschoner baute bei jedem Neuzeichnen neue Datumsformate, deren Speicher der Browser erst spät freigab. Er behält jetzt eines je Sprache. Danke an @ejetzass.

### Qualität
- Die Tageswörter (Heute, Morgen, Wochentag, Datum) stehen an einer Stelle (#301). Danke an @ejetzass.

## 26.12.1 – 04.12.2026

### Neu
- **Entitätslisten per Ziehen sortieren (#279):** Die Entitäts-Chips im Studio, zum Beispiel „Entitäten im Popup“ in den Popup-Einstellungen einer Kachel, lassen sich in eine neue Reihenfolge ziehen. Mit der Maus einen Chip ziehen; am Handy oder Tablet einen Chip gedrückt halten, bis er sich hebt, dann ziehen; mit der Tastatur einen Chip fokussieren und Alt mit Pfeil links oder rechts drücken. Listen, deren Reihenfolge Casora selbst bestimmt (zum Beispiel die Energieliste), bleiben wie sie sind.
- **Termine mit Uhrzeit zuerst auf der Agenda-Kachel (#272):** Ein neuer Schalter „Agenda-Kachel: Termine mit Uhrzeit heute zuerst“ in den Studio-Einstellungen für Kalender. Ist er an, zeigt die Agenda-Kachel zuerst einen laufenden Termin mit Uhrzeit, dann einen späteren Termin heute und erst danach einen laufenden ganztägigen Termin. Standardmäßig aus. Danke an @ejetzass.
- **Drei Nachkommastellen bei Fuel Prices (#285):** Preise aus der Fuel-Prices-Integration behalten überall in Tanken ihre echte dritte Nachkommastelle, sodass zwei Tankstellen mit 2,082 und 2,079 nicht mehr beide 2,08 zeigen. Tankerkönig und andere Quellen bleiben bei zwei Stellen. Danke an @ejetzass.

### Behoben
- **Cover ohne Position (#266, #281):** Ein Garagentor oder ein anderes Cover, das nur Auf und Zu kennt, bekam das Jalousie-Popup mit Positionsrad, und die Tasten schickten eine Position, die Home Assistant ablehnte. Das Popup zeigt jetzt den Zustand mit Auf und Zu (und Stopp, wenn das Cover stoppen kann). In einer Gruppe aus Jalousien und Garagentoren bewegen Rad und Prozent-Tasten nur die Jalousien mit Position.
- **Verlorene Mausklicks in Popups (#282):** Am Desktop reagierten die Modus-Tasten einer Auswahl-Seite (zum Beispiel Abwesend und Urlaub bei Smart Heating Control) und die Tasten 24 Std / 7 Tage / 30 Tage oft nicht, während Tippen in der App funktionierte. Der obere Bereich des Popups wurde bei jeder Änderung im Haus neu gezeichnet; ein Mausklick, der auf so ein Neuzeichnen fiel, ging verloren. Er wird jetzt nur noch neu gezeichnet, wenn sich seine eigene Entität ändert.
- **Auswahllisten in Popups (#279):** Die aufgeklappte Liste einer Auswahl-Zeile im Popup (zum Beispiel das Programm einer Waschmaschine) war durchsichtig und schwer lesbar. Sie hat jetzt den deckenden Hintergrund des Themes.
- **Raum in der Popup-Vorschau des Studios (#279):** Die Popup-Vorschau im Studio zeigte über dem Titel „Zuhause“ für eine Kachel in einem Raum. Sie nennt jetzt den Raum, der bearbeitet wird.
- **Gekürzte Namen beginnen groß (#283):** Schneidet Casora das Raumwort oder ein gemeinsames Wort ab („Kitchen cooking“ in der Kitchen), behielt der Rest in Englisch und anderen Sprachen seinen kleinen Anfangsbuchstaben. Er beginnt jetzt groß; Namen wie iPad oder eBike bleiben unverändert. Danke an @ejetzass.
- **Eingetragener Klingelsensor (#276):** Der Klingelsensor einer Kamera, der als Auslöser eingetragen ist, heißt jetzt am Kamera-Badge und in der Glocke gleich „Hat geklingelt“. Danke an @ejetzass.
- **Ignorieren-Auswahl der Glocke und die Seitenleiste (#296):** Das Fenster „Welches Gerät soll die Glocke ignorieren?“ im Studio lag halb unter der angedockten Seitenleiste von Home Assistant. Es beginnt jetzt rechts davon. Danke an @ejetzass.
- **Escaping auf langsamen Geräten (#292):** Zwei Ausweich-Funktionen, die nur laufen, wenn Casoras Kern spät lädt, zeigen Namen mit <, & oder Anführungszeichen jetzt als Text. Danke an @ejetzass.

### Qualität
- Der Hero steht nach einem Tab-Wechsel nach wenigen Durchläufen statt nach etwa 40 (#284), Kamera-Alarme, der Karten-Lader und die Lampen-Regel des Halte-Menüs liegen je an einer Stelle (#275, #280, #286), ungenutzter Code und Dateien sind entfernt, darunter das einmalige Aufräumen des früheren Selbst-Updaters (#290, #295), dazu mehrere Werkzeuge und Tests für Mitwirkende (#277, #278, #291, #298, #299, #300). Danke an @ejetzass.

## 26.11.39 – 30.11.2026

### Verbessert
- **Niederländische Texte (#273):** Viele niederländische Texte, die wie wörtlich aus dem Deutschen übersetzt klangen, sind umformuliert, zum Beispiel „Zonnestroomtip“ statt „Zonnetip“, „Kiepstand“ für ein gekipptes Fenster und „Automatische rolluiken“. Danke an @ejetzass.

## 26.11.38 – 30.11.2026

### Behoben
- **Ein/Aus für Media-Player (#239):** Ein Media-Player, der sich ein- und ausschalten lässt (zum Beispiel ein AV-Receiver), hat jetzt den Ein/Aus-Schalter im Kopf seines Popups, auf Desktop und Handy, und lässt sich so auch während der Wiedergabe ausschalten. Welche Player ihn bekommen, richtet sich jetzt nach dem, was der Player kann, nicht mehr nach seiner Geräteklasse. Ein eingeschalteter Player, der nur bereitsteht, zeigt seinen Kachelschalter nicht mehr als aus.

## 26.11.37 – 29.11.2026

### Verbessert
- **Suche auf dem Handy:** Das Suchfeld gleitet von seinem Platz unter dem Titel nach oben, die Treffer hängen direkt darunter und reichen bis zur Tastatur, und die Seite dahinter wird abgedunkelt wie bei den Handy-Menüs. Die Zeilen zeigen Symbol und Farbe der Kachel, eine zweite Zeile zeigt, warum ein Treffer passt (zum Beispiel ein anderer Name des Geräts), und bei ein oder zwei Buchstaben zählen nur Treffer am Wortanfang.

## 26.11.36 – 29.11.2026

### Neu
- **Tankpreise außerhalb Deutschlands (#262):** Tanken kann die Preise aus der Integration Fuel Prices lesen (ha-fuelprices, HACS), zum Beispiel in den Niederlanden. Casora nimmt sie, wenn weder die Tankerkönig-Integration noch ein Tankerkönig-Schlüssel eingerichtet ist; der Tipp zur Tageszeit zählt nur frische Preise. Danke an @ejetzass.
- **Kalenderfilter (#198):** Im Studio lassen sich Wörter eintragen; Termine mit diesen Wörtern im Titel erscheinen nicht mehr auf der Agenda-Kachel, in der Begrüßung und auf den Bildschirmschonern. Das Kalender-Popup zeigt weiter alle Termine. Danke an @ejetzass.
- **Bildschirmschoner-Auswahl im Wechsel (#258):** Kameras, Kalender und Fotos der Bildschirmschoner lassen sich auch im Wechsel auswählen, jeweils hinter einer Zeile, die die aktuelle Wahl zeigt. Danke an @ejetzass.

### Behoben
- **Raumleiste neben „Läuft gerade“ (#268):** Mit Maus lief die Raumleiste während einer Wiedergabe ein Stück unter den runden Wiedergabe-Knopf. Jetzt endet sie mit Abstand davor. Danke an @srsly88.

### Geändert
- **Badge-Symbole (#267):** Im Design Casora ist das Symbol im farbigen Kreis eines Badges immer weiß, eine Kopfzeilen-Reihe mischt also keine weißen und dunklen Symbole mehr. Danke an @srsly88.
- **Weniger Merge-Konflikte (#263, #265):** Die gebauten Vorlagen und Studio-Texte stehen mit einem Eintrag pro Zeile statt in einer langen Zeile, Zweige mit Änderungen an verschiedenen Einträgen lassen sich so sauber zusammenführen. Danke an @ejetzass.

## 26.11.35 – 29.11.2026

### Behoben
- **Akku-Kameras (#261):** „Bild auffrischen“ an Kamera-, Klingel- und Frigate-Kachel lässt sich auf „Nie“ stellen. Die Kachel holt dann ein Bild, wenn sie erscheint, und lässt die Kamera danach in Ruhe, eine Akku-Klingel wird also nicht mehr ständig geweckt.
- **Klingeln auf der einfachen Kamera-Kachel (#260):** Eine Kamera ohne eingetragene Erkennung zeigt nach einem Druck auf ihre eigene Klingel „Hat geklingelt“ statt des üblichen Zustands. Danke an @ejetzass.
- **Standardnamen im Studio (#259):** Eine Kachel ohne Gerät zeigt ihren Standardnamen im Studio in dessen Sprache, wie im Dashboard. Danke an @ejetzass.

## 26.11.34 – 28.11.2026

### Behoben
- **Tankpreis-Karte ohne WebGL2 (#253):** In einem Browser ohne WebGL2 (Hardwarebeschleunigung aus, kein Grafikchip) blieb die Karte leer und wich nach ein paar Sekunden auf die einfache Punktkarte aus. Seit Home Assistant 2026.10 zeichnet die Karte dort anders, Casora findet sie jetzt. Danke an @ejetzass.
- **Klingel-Ereignisse (#250):** Ein Klingel-Ereignis wird auch an seiner Art erkannt (Geräteklasse „doorbell“), nicht nur an Wörtern wie „ding“ oder „doorbell“ im Namen. Danke an @ejetzass.
- **Uhr in der Studio-Vorschau (#252):** Die Vorschau zeigt die Zeit des Zeitsensors so wie die Uhr im Dashboard. Danke an @ejetzass.
- **Assist nach einem Neustart (#255):** Die Sätze, die Casora-Popups öffnen, werden nach dem Start von Home Assistant wie vorgesehen aufgefrischt. Danke an @ejetzass.
- **Hinweise am Wandtablet (#256):** Die Hinweise zum Zurückkehren zu „Zuhause“ und zum Schließen von Popups bei Inaktivität sagen, wie beide zusammenspielen: Das Zurückkehren wartet, solange ein Popup offen ist, und schließt sich das Popup, geht es danach zurück zu „Zuhause“. Danke an @ejetzass.
- **Niederländisch (#257):** Das Studio nennt ein Popup überall „venster“, dazu ein paar weniger wörtliche Formulierungen. Danke an @ejetzass.

## 26.11.33 – 27.11.2026

### Behoben
- **Französisch (#248):** Casora duzt auf Französisch durchgehend („tu“), fünf Texte siezten noch („vous“): der Hinweis zum Antippen der Räume, das Codefeld der Alarmanlage, die Studio-Meldung bei nicht lesbaren Vorlagen, die Grenze im Diagramm und der Hinweis zur Suche. Jetzt duzen auch sie. Danke an @ejetzass.

## 26.11.32 – 27.11.2026

Drei Korrekturen: eigene Karten bekommen den Kachel-Hintergrund, die Türklingel-Knöpfe gehen am Tablet, und die Tablet-Uhr bleibt stehen.

### Behoben
- **Eigene Karten (#247):** Eine Karte, die im Studio über „Eigene Karte (YAML)“ eingefügt wurde, hatte keinen Hintergrund und lag direkt auf dem Raumfoto, während die Casora-Kacheln daneben ihre Fläche hatten. Die Kachel, die die Karte trägt, zeichnet jetzt dieselbe Fläche, Rundung und denselben Schatten wie jede andere Casora-Kachel; die Karte darin bleibt durchsichtig, es gibt also keinen zweiten Hintergrund. Danke an @domemshur.
- **Türklingel-Popup am Tablet (#23):** Auf einem Touchscreen taten die Knöpfe auf und unter dem Livebild (Vollbild, Kamera-Umschalter, Mithören und Sprechen) beim Antippen nichts, mit der Maus gingen sie. Jetzt reagieren sie auf den Finger wie jeder andere Knopf im Popup. Danke an @vitidron für die geduldigen Meldungen.
- **Uhr am Tablet im Hochformat:** Zu manchen Uhrzeiten verschwand die Uhr neben der Raumleiste am hochkant gehaltenen Tablet, abhängig von den Ziffern der Uhrzeit. Jetzt bleibt sie stehen.

## 26.11.31 – 26.11.2026

Hotfix für 26.11.30.

### Behoben
- **Symbole auf Kacheln:** Auf manchen Geräten (zum Beispiel in der Home-Assistant-App auf dem iPhone) blieben die farbigen Kreise der Kacheln leer, ohne Symbol. Das dunkle Symbol auf orangen und gelben Kreisen nutzte eine Farbberechnung, die diese Browser nicht auflösen konnten. Kacheln zeigen ihr Symbol wieder überall weiß; Badges, Popups und die Glocke behalten das dunkle Symbol.

## 26.11.30 – 27.11.2026

Vorneweg vier Neuheiten: die Türklingel kommt beim Klingeln nach vorn, das Wetter zieht über das Raumfoto, Assist öffnet das passende Casora-Popup, und ein Wandtablet wacht auf, wenn jemand hereinkommt. Drumherum der größte Feinschliff, den Casora bisher hatte. Vor diesem Release haben 20 KI-Tester jede Funktion auf Testinstallationen durchgeklickt: Einrichtung, das Studio mit allen Einstellungen, Handy, Tablet und Desktop, jede Kachel und jedes Popup, Sicherheit, alle Sprachen und das Update von älteren Versionen. Sie haben mehr als 190 Funde gemeldet, rund 150 davon sind in diesem Release behoben. Dazu kommen sieben Betas mit einer Karte für Smart Heating Control, eigenen Badges nach Bedingung, einem Raumklima-Verlauf für den Garten, neuen Wahlmöglichkeiten beim Bildschirmschoner und den Korrekturen aus euren Meldungen.

### Neu
- **Die Türklingel kommt nach vorn:** klingelt es, beendet jedes offene Casora-Dashboard (Wandtablet, Desktop, Handy) den Bildschirmschoner und öffnet die Kamera der Klingel mit Livebild; eine Reolink-Klingel bringt ihr Popup mit Ton, Sprechen und Schnellantworten. Ohne Berührung schließt es sich nach anderthalb Minuten wieder, und das Dashboard steht wieder da, wo es war. Ein späteres Klingeln öffnet es wieder, ein schneller zweiter Druck nicht. Solange jemand tippt oder bearbeitet, öffnet sich nichts, und eine Klingel, die unter „Wer sieht das?“ für die angemeldete Person ausgeblendet ist, bleibt still. Studio › Einstellungen › Glocke & Meldungen › „Türklingel nach vorn holen“, an, sobald es eine Klingel mit Kamera gibt.
- **Wettereffekte auf dem Dashboard:** Regen, Schnee, Nebel und Wind aus dem Wetter ziehen leicht über das Raumfoto von Zuhause und den Räumen, am Desktop, am Tablet und am Handy. Klares oder bewölktes Wetter zeigt nichts, und der Raumtitel bleibt lesbar obenauf. Es ruht, wenn das Gerät weniger Bewegung wünscht, im Leistungsmodus, auf einer verborgenen Seite und solange der Bildschirmschoner läuft. Studio › Einstellungen › Aussehen › „Wettereffekte auf dem Dashboard“, standardmäßig an.

  ![Regen über dem Raumfoto](https://raw.githubusercontent.com/SH1FT-W/casora/main/docs/images/news-26.11.30-photo-weather.webp)

- **Assist öffnet das passende Popup:** frag Assist „Wo ist es gerade am wärmsten?“, „Zeig mir die Kamera an der Tür“ oder nach den Lichtern eines Raums, und neben der gesprochenen Antwort öffnet Casoras Assist-Chat das passende Popup: das Raumklima eines Raums, die Lichter eines Raums oder des Hauses, eine Kamera, das Wetter, die Sicherheit, die Energie eines Geräts oder eine Raumseite. Das klappt mit Home Assistants eigenem Assist ohne KI-Modell, mit Sätzen auf Deutsch und Englisch, und mit KI-Agenten, in denen die API „Casora“ gewählt ist. Casora nimmt nur Entitäten, die für Assist freigegeben sind, und nur, was „Wer sieht das?“ dieser Person zeigt. Studio › Einstellungen › Aussehen › Kopfzeile und Badges (Erweitert) › „Assist zeigt das passende Popup“, standardmäßig an; auf allen Dashboards aus nimmt es auch Casoras Sätze aus Assist.
- **Das Tablet wacht auf, wenn du kommst:** wähle unter Studio › Einstellungen › Bildschirmschoner › „Aufwecken bei“ einen Bewegungs-, Belegungs- oder Anwesenheitssensor, und ein Wandtablet beendet den Bildschirmschoner, sobald der Sensor jemanden sieht: am Tag mit Zuhause, nachts (22 bis 5 Uhr) mit einer gedimmten Uhr. Mit Fully Kiosk Browser schaltet „Bildschirm einschalten“ auch den Bildschirm des Tablets im Raum des Sensors ein, nachts nur gedimmt. Ein Tablet, das gerade jemand benutzt, bleibt in Ruhe. Standardmäßig aus und nur auf Tablets. Der Sensor gilt je Dashboard, also wachen alle Tablets mit diesem Dashboard beim selben Sensor auf.
- **Smart Heating Control (#240):** eine neue Community-Karte für die Integration [Smart Heating Control](https://github.com/sandreialexandru/Smart-Heating-Control), eine Kachel je Raum, benannt nach dem Raum. Die Kachel zeigt Raumtemperatur und Ziel („20,4° · Heizt auf 21°“). Das Popup hat ein Rad für das Ziel, „Automatisch“ für die Rückkehr zum Zeitplan, die Stufen (Zuhause, Eco und mehr) als Schnellwahl, dazu Zeitplan, Hausmodus, die aktuelle Entscheidung und die letzten 24 Stunden. „Zeitplan“ zeigt die Woche auf einen Blick, wechselt das Tagesprofil und bearbeitet die Zeitfenster eines Profils; Profilnamen stehen als Wörter da (Werktag, Wochenende, Homeoffice). Kann die Integration ihren gespeicherten Plan nicht lesen, zeigt die Karte ihn nur an, damit sie deinen Plan nie überschreibt. Danke an @gekberlin.
- **Eigene Badges mit „Anzeigen, wenn“ (#238):** jedes eigene Badge bekommt den Bedingungs-Editor der Kacheln (Studio › Raum › Eigene Badges). Wähle alle, eine oder keine der Bedingungen; das Badge erscheint nur, solange sie erfüllt sind, und folgt dem Zustand ohne Neuladen, am Desktop und am Handy. Danke an @stalakerob.
- **Raumklima im Garten (#235):** das Raumklima-Popup eines Außenraums (Garten, Terrasse, Balkon) bekommt den Verlauf über 24 Stunden, 7 oder 30 Tage mit höchster und tiefster Temperatur. Es nimmt die Außensensoren des Hauses und jeden Temperatursensor im Home-Assistant-Bereich des Raums, bis zu vier in einem Diagramm mit Legende. Das neue Feld „Weitere Außensensoren“ der Kachel nimmt weitere dazu, etwa einen Teich- oder Gewächshaussensor. Danke an @stalakerob.
- **Kalender-Bildschirmschoner, zwei Wochen (#231):** Studio › Einstellungen › Bildschirmschoner › „Kalender zeigt“ bietet Monat (wie bisher) oder Zwei Wochen, mit dieser und der nächsten Woche und der Uhrzeit jedes Termins. Danke an @ejetzass.
- **Bei Inaktivität Popups schließen (#216):** unter Studio › Einstellungen › Bedienen kann ein Wandtablet ein offenes Popup nach einer Weile ohne Bedienung schließen (standardmäßig aus). „Bei Inaktivität zu Zuhause zurückkehren“ wartet jetzt, solange ein Popup offen ist. Danke an @ejetzass.
- **Szenen-Badge am Handy (#243):** stehen die Szenen als Badge auf Zuhause, setzt der neue Schalter „Auch auf dem Handy zeigen“ das Szenen-Badge auch in die Badge-Reihe von Zuhause am Handy. Der Szenen-Knopf unten bleibt. Standardmäßig aus. Danke an @daxy01.
- **Melder einzeln:** Studio › Einstellungen › Haus & Geräte › Sicherheit hat zwei Schalter, „Rauchmelder“ (mit Gas und Kohlenmonoxid) und „Wassermelder“, und eine Liste „Zählt nicht“, die einzelne Melder überall weglässt.
- **Einbrennschutz als Schalter (#230):** die Bildschirmschoner-Einstellungen haben einen Schalter „Einbrennschutz“, standardmäßig an. Ein LCD braucht ihn nicht. Danke an @ejetzass.
- **Stopp im Jalousie-Popup:** Jalousien, die anhalten können, bekommen im Popup einen Stopp-Knopf wie im Schnellmenü, für eine einzelne Jalousie und für eine Gruppe.
- **Tastatur in Popups (#246):** ein Tipp auf eine Kachel setzt den Tastaturfokus ins Popup, Tab bleibt darin, ein langes Popup scrollt mit der Tastatur und zeigt einen Fokusring. Touch und Screenreader arbeiten wie bisher. Danke an @ejetzass.
- **Kameraerkennung (#232):** wähle je Kamera die Sensoren und Ereignisse, die als Erkennung zählen (Studio › Einstellungen › Haus & Geräte › Kameras › „Kameraerkennung“). Schlägt einer an, sagen die Kamerakachel, die Frigate-Kachel und die Kamera- und Sicherheits-Badges den Namen des Auslösers mit „erkannt“ („Einfahrt Person erkannt“), auch während die Kamera aufzeichnet, und die Glocke bekommt eine Zeile dafür; wiederholte Erkennungen eines Auslösers stapeln sich zu einer Zeile mit Anzahl. Ein Klingeln derselben Kamera geht weiter vor, und eine Änderung direkt nach einem Neustart von Home Assistant zählt nicht. Danke an @ejetzass.

### Verbessert
- **Die Zurück-Taste am Handy:** Androids Zurück-Taste oder -Geste (und Zurück im Browser) schließt jetzt zuerst ein offenes Popup, geht von einer Popup-Unterseite eine Ebene zurück und führt aus einem Raum zurück nach Zuhause. Erst danach verlässt sie das Dashboard. Das gilt auch, nachdem Home Assistants eigener Detaildialog offen war.
- **Schneller mit vielen Räumen:** Zuhause am Handy baut die Überschriften und Kachelreihen der Räume erst nach dem Laden, in ruhigen Momenten oder sobald du einen Raum öffnest. Am Desktop baut ein Raum „Aktuelle Wiedergabe“ und seine zugeklappten Badge-Reihen erst, wenn sie zu sehen sind; nach einem Gang durch 31 Räume sinkt der Speicher von 231 auf 103 MB. Raumfotos laden erst, wenn die Seite steht, eins nach dem anderen: 1 Bildanfrage statt 48 in den ersten drei Sekunden.
- **Weniger Arbeit im Ruhezustand (#227):** Kacheln aktualisieren sich nur, wenn sich etwas ändert, das sie zeigen, eine Kachelreihe prüft sich nicht mehr bei jeder Zustandsänderung im Haus, ein Diagramm ohne Neues zeichnet nicht neu, und eine Kühlschrank-Kachel ohne Entität beobachtet nicht mehr das ganze Haus. In unserer Messung sank die Arbeit des Dashboards um ein Drittel bis die Hälfte. Danke an @stalakerob.
- **Die Studio-Vorschau zeigt, was das Dashboard zeigt:** Fernseher, Apple TV, PlayStation und Kameras tragen in der Handy-Vorschau ihre eigenen Symbole, eine Raumseite zeigt die Szenen des Raums unter „Szenen“ und „Geräte“ wie am Handy, ein entriegeltes Schloss ist orange, Jalousien sagen „Alle geöffnet“, Pflanzen, Thermostate und das Vereinslogo sehen aus wie im Dashboard, ein Gerät ohne Verbindung bekommt den gestrichelten Warnrand, Badge-Texte nutzen die Übersetzung des Dashboards, und „Ansehen als“ lässt die Räume weg, die diese Person nicht sieht.
- **Popups sagen alles einmal und gleich:** die Statuszeile im Kopf eines Popups bleibt einzeilig; Kamera-Kachel und Popup nennen denselben Zustand, und eine Kamera ohne Bild bietet „Erneut versuchen“; das Fahrzeug-Popup nennt das Schloss einmal; das Klima-Popup sagt „Feuchte gut“; das Wetter heißt überall „Teilweise bewölkt“; das Rezept-Popup zeigt Speiseplan und Einkaufsliste auf je einer Platte; das Medien-Popup markiert die gewählte Quelle, Video-Apps bekommen eigene Symbole, und die Kachel schreibt „Künstler · Titel“.
- **Eine Regel für Farben:** Symbole auf Orange und Gelb sind überall dunkel (Kacheln, Badges, Szenen, Glocke, Popups); offene und gekippte Türen und Fenster sind orange, rot nur in der Alarmstufe; ein pausierter Player behält am Kopf-Schalter seine Gerätefarbe; „1 offline“ auf der Kameras-Kachel steht in der Offline-Warnfarbe; die Szenen-Pille hebt sich im hellen Design vom Raumfoto ab; die Symbole in den Glocken-Einstellungen sind blasse Kreise wie in den anderen Einstellungslisten.
- **Wetter aus einer Quelle:** Raumkopf, Rad, „Jetzt“ in der Stundenvorschau und das Diagramm zeigen den Außensensor, wenn es einen gibt, sonst den Wetterdienst. Ein im Studio gewählter Sensor geht weiter vor.
- **Einstellungen in einer Form:** eine Speicherleiste je Änderung statt bis zu drei Knöpfen, „Erweitert“ sieht auf jeder Seite gleich aus, jede Zeile hat Titel, einen Satz darunter und das Feld darunter oder den Schalter rechts, und Zahlenfelder sagen direkt am Feld, was nicht stimmt.
- **Einrichtungsassistent:** der Umzug von vorhandenen Dashboards zählt eigene Schritte („Umzug 1 von 3“), „Dashboard erstellen“ aus dem Studio bleibt ein Fenster mit ✕, Zurück und Escape und zeigt seine drei Wahlmöglichkeiten nebeneinander, „Als Standard-Dashboard verwenden“ steht über der Vorschau, ein schon vorhandener Raumname wählt diesen Raum und sagt es, ohne gewählten Raum steht da, dass nur Zuhause angelegt wird, die Begrüßung zählt die gefundenen Hemma-Dashboards, und „Studio-Rundgang“ und „Willkommensseite“ haben klar verschiedene Namen, mit Symbolen im Hilfe-Menü.
- **Tageslinien-Bildschirmschoner (#233):** ein laufender Termin führt („jetzt · bis 19:30“), die Linie zeigt 3 Stunden zurück und 15 voraus, die Farbe markiert, was noch kommt, nahe beieinanderliegende Termine teilen sich eine Platte, und jede Zeile hat einen Punkt in der Farbe ihres Kalenders. Danke an @ejetzass.
- **Tablets:** bei genau 768 px (ein klassisches iPad hochkant) sind Raumleiste, Uhr und Player da, und auf schmalen Bildschirmen steht die Uhr neben der Raumleiste statt darunter.
- **Badge-Reihen:** eine aufgeklappte Badge-Reihe wird je Gerät gemerkt; ein Tipp auf einem Bildschirm klappt sie nicht mehr auf allen anderen auf.

### Behoben
- **Benutzer ohne Admin-Rechte aus Home Assistant ausgesperrt (#244):** die Szenen-Kacheln fragten Home Assistant nach der Konfiguration jeder Szene, auch im Browser eines Benutzers ohne Admin-Rechte. Home Assistant zählte die abgewiesenen Anfragen als fehlgeschlagene Anmeldungen, mit IP-Sperre wurden so Handys von Familienmitgliedern gesperrt. Casora fragt jetzt nur im Browser eines Admins. Ist ein Gerät schon gesperrt, entferne es aus `ip_bans.yaml` und starte Home Assistant einmal neu. Danke an @daxy01 für die genaue Meldung.
- **Wetterstationen unter Sicherheit (#220):** der Regensensor einer Wetterstation zählt nicht mehr als Wassermelder. Casora erkennt Regensensoren am Namen, am Gerät (Wetterstation, Ecowitt, Davis, Bresser und andere) oder an einem Gerät, das auch Wind oder Regen misst; echte Lecksensoren zählen weiter. Danke an @stalakerob.
- **Handy-Leiste nach „Zurück“ (#221):** wer mit Androids Zurück-Taste zu Casora zurückkommt, während ein Raum offen war, findet die Leiste wieder mit Glocke und Menü. Danke an @stalakerob.
- **Energie heute und diesen Monat (#223):** mit einem Zähler, der immer weiter zählt (etwa ein Shelly-3-Phasen-Zähler), zeigten Energie-Popup und Hausseite den Gesamtstand. Casora nimmt den Verbrauch von heute und diesem Monat jetzt aus der Langzeitstatistik von Home Assistant. Danke an @Strako80.
- **Netzwerk-Popup mit udr7 (#226):** WLAN-Zeilen heißen nach ihrer SSID, Router und Switches ohne Client- oder CPU-Werte (etwa Flex Mini) stehen in der Liste, der Power-Cycle-Knopf eines PoE-Ports gilt nie als „Gerät neu starten“, und nur Datenraten zählen als Durchsatz. Danke an @srsly88.
- **Melderlisten (#225):** ein Melder, der nach seinem Raum heißt, nennt den Raum nur einmal. Danke an @srsly88.
- **Klingeln und Glocke (#215, #242):** eine Reolink-Besucherklingel zeigt „… hat geklingelt“ ohne zweite Zeile beim Loslassen, und ein neuer Eintrag erscheint sofort in der offenen Glocke. Danke an @ejetzass.
- **Kamera-Hinweise (#237):** „Es hat geklingelt“ und „Bewegung erkannt“ enden pünktlich, auch wenn der Sensor für Uhrzeit und Datum keinen Wert hat. Danke an @ejetzass.
- **Bildschirmschoner und Uhren (#228, #229, #230, #207, #179, #214):** die obere Leiste zeigt die Uhr des Geräts, wenn `sensor.time` nicht verfügbar ist, der Himmel nennt nachts Sonnenuntergang und den kommenden Sonnenaufgang, die Schritte des Einbrennschutzes fallen nicht mehr auf den Minutenwechsel, die Uhr-Vorschau im Studio gleicht dem Dashboard, und der Studio-Hinweis nach einer Vorlagen-Aktualisierung ist übersetzt. Danke an @ejetzass.
- **Raumgruppen am Handy (#245):** die Hilfe zu „Räume am Handy nach Kategorien gliedern“ nennt die Regel (mindestens vier Kacheln von zwei Arten), und die Handy-Vorschau im Studio weist auf einen Raum hin, der ohne Überschriften bleibt. Danke an @domemshur.
- **Energie-Bildschirmschoner:** die Werte unter der Linie stehen mittig wie der Fluss darüber.
- **Aufräumen nach einem Neustart:** das einmalige Aufräumen der Skripte früherer Versionen wartet auf einem frisch gestarteten Home Assistant nicht mehr bis zu zwei Minuten.

Aus der Prüfrunde, nach Bereichen:

- **Studio:**
  - Eine Kachel namens „Auto“ heißt nicht mehr plötzlich „Automatisch“, und ein geleerter Kachelname wird wieder der eigene Name der Kachel.
  - Raum umbenennen prüft auf leere und doppelte Namen wie Raum hinzufügen.
  - Rückgängig bleibt an seinem Platz, wenn Wiederholen erscheint, und ⌘Z in einem unberührten Feld macht die letzte Studio-Änderung rückgängig.
  - Das Community-Fenster ist neben der Seitenleiste von Home Assistant nicht mehr abgeschnitten.
  - Eine ausgeblendete Kachel sagt unter Sichtbarkeit „Ausgeblendet“, und die Zusammenfassung der Sichtbarkeit ist ganz lesbar.
  - Einen schon ausgeblendeten Raum zu löschen fragt die einfache Frage.
  - Die Vorschau bleibt nach dem Verlassen einer Kachel nicht abgedunkelt.
  - Die Gerätesuche findet Pflanzen.
  - Aus einem Bereich gefüllte Badges zählen als eine Änderung je Raum, und die Änderungsliste nennt Einstellungen beim Namen.
  - Am Tablet hat der Inspektor wieder seine Überschrift; am Handy schiebt sich „Bearbeitet“ nicht mehr über den Suchknopf.
  - „Wer sieht das“ nennt Licht-Badges, die das Licht einer ausgeblendeten Kachel weiter zeigen, mit „Dort auch ausblenden“.
  - Das Bild des CO-Melders im Community-Katalog ist im dunklen Design sauber.
- **Einstellungen:**
  - Ausgeblendete Szenen bleiben auch von den Raumseiten am Handy fern.
  - „Favoriten auf Zuhause“ lässt sich wieder ausschalten.
  - „Alle Kacheln auf Automatisch“ ist übersetzt und antwortet auch beim zweiten Klick.
  - Ein falscher Strompreis oder Suchradius wird an seinem Feld erklärt, und der behaltene Wert bleibt sichtbar.
  - Der Zeitsensor bietet nur Sensoren an, die eine Uhrzeit zeigen, und das Zusatz-Feld der Uhr ist erklärt.
  - Die Glocke auszuschalten erscheint in der Änderungsliste als Änderung der Glocke, und die Hilfe der Glocke kommt ohne Programmierbegriffe aus.
  - Je ein Wort für Zuhause, Wandtablet und „Keine gewählt“, und die Hinweise passen zu ihren Feldern.
  - Das Einstellungsblatt am Handy ist im hellen Design deckend.
  - Beim Speichern einer Einstellung bleiben Abschnitte erhalten, die eine andere Casora-Version gespeichert hat; Raumarten überstehen so ein Zurückgehen und das Update danach.
  - Der Bildschirmschoner folgt der 12-Stunden-Uhr, der Foto-Bildschirmschoner schreibt Raumnamen wie die Raumleiste, und der Kalender-Bildschirmschoner blendet die Tage des Vormonats ab.
- **Handy:**
  - Ein Raum ohne Kacheln zeigt den Leer-Hinweis statt einer leeren Seite, ebenso eine leere Favoriten-Reihe.
  - Der ⋯-Knopf ist markiert, solange sein Menü offen ist.
  - Der Räume-Knopf zeigt nie ein zweites Haus neben Zuhause.
  - Szenennamen auf schmalen Bildschirmen werden an einer sinnvollen Stelle gekürzt, nicht mitten im Wort.
  - „Neu laden“ im ⋯-Menü klingt nicht mehr nach einem Software-Update (Englisch, Französisch).
  - Die Handy-Ansicht eines neuen leeren Dashboards heißt Zuhause.
  - Benutzer ohne Admin-Rechte sehen „Noch keine Geräte“ ohne Verweis ins Studio.
- **Kacheln und Popups:**
  - Der Schalter der Thermostat-Kachel heizt auf das Ziel des Rads, nicht auf den Frostschutz von 5 °C.
  - Ein Heizkörper zeigt die Temperatur seines eigenen Raums, nicht den Hausdurchschnitt.
  - Licht-Kachel und Licht-Badge auf Zuhause nennen dieselbe Zahl, und unerreichbare Lampen heißen „Offline“, nie „Alle aus“.
  - Das Jalousie-Popup sagt nicht mehr „6 von 6 geöffnet“ unter „Teilweise geöffnet“.
  - Ein Lautsprecher-Popup nimmt die Wiedergabe-Farbe an, wenn die Wiedergabe gleich nach dem Öffnen weitergeht.
  - Mit Alarm-Code ist das Code-Feld nicht mehr verdeckt und sagt „Erst Code eingeben“, wenn ein Modus ohne Code angetippt wird.
  - Das Luftqualitäts-Popup zeigt kein leeres Rad „Unbekannt“ mehr, und der Modus des Luftreinigers steht in Worten da.
  - Lüfterstufe 2 setzt 66 %, wie Home Assistant es bei drei Stufen erwartet; Popup und Schnellmenü zeigen dieselbe Stufe, denselben Lichtton und dieselbe Helligkeit.
  - Eine Kachel ohne eigenes Symbol bekommt das Symbol ihrer Geräteart statt „?“, und das PlayStation-Symbol ist im hellen Design zu sehen.
  - Das Schnellmenü zeigt die Restzeit eines Zeitschalters ganz.
  - Die Dienstmonate im Abfall-Popup folgen einem Sensor für „Du bist dran“, und Auswahlseiten zeigen ihre Optionen mit dem Wort der Zeile.
  - Der Lautstärke-Ring im Medien-Badge nimmt den Akzent des Covers wie das eigene Popup des Players.
- **Sicherheit und Kameras:**
  - Nach einem Update sagt das Sicherheits-Badge nie „Alles sicher“, solange seine Zählung noch fehlt.
  - Eine gekippte Tür, deren Kippsensor zu ihrem Kontakt gehört, zählt als gekippt.
  - Die Zeitleiste einer Offline-Kamera sagt „Keine Daten“ statt „Heute keine Bewegung“, und die Kameras-Kachel sieht offline aus, wenn alle Kameras es sind.
  - Home Assistants eigener Jalousie-Dialog nutzt Casoras Jalousie-Farbe statt Blau.
  - Mit geteilter Glocke heißt die Aktion für Benutzer ohne Admin-Rechte „Für alle ausblenden“.
  - Das Licht-Badge auf Zuhause lässt Räume weg, die der Betrachter nicht sieht.
- **Wetter und Klima:**
  - Die Warnungs-Kachel nennt eine Warnung genauso wie die Glocke.
  - Das Ende einer Warnung folgt der 12/24-Stunden-Uhr.
- **Sprachen:**
  - Die Glocke lässt Namen aus Home Assistant in jedem Satz, wie sie sind (Zonen, Saugroboter, Geräte, Pflanzen, Alarm).
  - Wetterwarnungen und ihre Zeitspanne sind in Glocke und Warnungs-Popup übersetzt.
  - Englisch schreibt durchgehend amerikanisch (color, recognize, canceled).
  - „%“ rutscht nie allein in die nächste Zeile, und der Knopf in „Wie geht …?“ sagt „Öffnen“.
  - Home-Assistant-Benachrichtigungen mit HTML zeigen sauberen Text, einfache Formatierung bleibt im Popup, und ein langer Titel ist ganz lesbar.
  - Der Hinweis „Casora hat aufgeräumt“ nennt Skripte und Dashboards beim Namen.
  - Nummerierte Feldnamen wie „Bewegungsmelder 1“ sind übersetzt.
- **Update und Einrichtung:**
  - Der Update-Hinweis listet nur echte Neuerungen aus den Notizen, ohne abgeschnittene Sätze, und kennzeichnet englische Notizen.
  - Der Geräte-Assistent zählt Lampen in einer Lichtgruppe als schon benutzt.
  - Die Einrichtungsvorschau zählt nur Geräte ohne Home-Assistant-Bereich als raumlos.
- **Doku:** Anleitung, README und Website nennen alle sieben Designs, den Bildschirmschoner, die neun Einstellungskacheln, alle elf Community-Karten und `casora.setup_plan`, mit den richtigen Einstellungspfaden.

## 26.11.29 – 20.11.2026

Neu gezeichnete Bildschirmschoner, Rauch- und Wassermelder unter Sicherheit, Müll als rausgestellt bestätigen, Energie über Tag, Woche und Monat, eine Smart-Meter-Karte und Korrekturen aus drei Betas.

### Neu
- **Bildschirmschoner neu gezeichnet:** alle zwölf sind quer durch den Raum lesbar. Jeder hat eine große Sache (Uhrzeit, Temperatur, Wörter, nächster Termin oder Monat) und eine eigene Farbe statt grauer Flächen, hell am Tag und tief in der Nacht. Der Himmel bekommt nachts Sterne und den Mond, der Energiefluss zeigt, in welche Richtung der Strom fließt, „Haus in Ruhe“ steht in der Mitte, solange nichts ansteht, und die Landschaften haben weicheres Licht und eine Mondsichel. 4:3-Tablets und Hochformat haben eigene Größen.

  ![Die neu gezeichneten Bildschirmschoner](https://raw.githubusercontent.com/SH1FT-W/casora/main/docs/images/news-26.11.29-screensavers.webp)

- **Rauch- und Wassermelder unter Sicherheit (#209):** Rauch-, Wasser-, Gas- und CO-Melder zählen im Sicherheits-Badge auf Zuhause und in ihrem Raum. Das Popup des Badges hat eigene Zeilen „Rauchmelder“ und „Wassermelder“; ein Melder, der auslöst, führt das Badge rot mit seinem Raum. Auch Melder, die eine Integration als Diagnose-Entität führt (etwa wM-Bus über wmbusmeters), zählen. Bewegungsmelder lassen sich unter Studio › Einstellungen › Haus & Geräte › Sicherheit einschalten und zählen dann nur, wenn niemand zu Hause ist. Danke an @Strako80.
- **Müll rausgestellt (#211):** am Abholtag oder am Abend davor bestätigt ein Tipp auf das Symbol der Abfall-Kachel, dass die Tonnen draußen sind. Kachel und Glocken-Eintrag ruhen bis zur nächsten Abholung, auf allen Geräten und für alle Konten. Danke an @Birdy2019.
- **Energie je Tag, Woche und Monat (#210):** das Energie-Popup des Hauses zeigt Hausverbrauch, Netzbezug, Einspeisung und Solarerzeugung in kWh für heute, diese Woche oder diesen Monat. Danke an @Westerloer.
- **Community-Karte „Smart Meter“ (#208):** Kosten oder Verbrauch von Strom und Gas heute auf der Kachel; Tag, Woche und Monat als gestapelte Balken im Popup, berechnet aus der Langzeitstatistik der Tagessensoren. Danke an @Tokisuve.
- **Voreinstellungen für Heizthermostate (#219):** ein Thermostat, das nur heizt und Voreinstellungen meldet, bekommt die Zeile „Voreinstellung“ im Popup. Danke an @vitidron.

### Behoben
- **Gruppierte Lautsprecher (#212):** „Zusammen abspielen“ im Medien-Popup listet auch den eigenen Lautsprecher, und jede Zeile sagt „Läuft“ oder „Pausiert“. Danke an @Birdy2019.
- **Licht-Kachel auf Zuhause (#206):** eine selbst angelegte Licht-Kachel zählt die Lampen ihrer eigenen Liste, die in keinem Raum stehen, und „Lichter im Popup“ im Studio wirkt jetzt. Die Popup-Vorschau im Studio zeigt, was das Dashboard zeigt. Danke an @Westerloer.
- **Tonnen auf Niederländisch (#218):** „drankenkartons“ zählt nicht mehr als Papier, niederländische Tonnennamen (GFT, PMD, groente, tuinafval und mehr) werden erkannt, ein Countdown von 99 heißt „kein Termin bekannt“, und Monat und Datum in Abfall- und Kalender-Popup folgen der Dashboard-Sprache. Danke an @ejetzass.
- **Übersetzungen (#175):** das Updates-Popup ist vollständig übersetzt. Danke an @daxy01.
- **Studio (#217):** „Zwischen Räumen wischen“ zeigt nicht mehr zweimal denselben Satz. Danke an @ejetzass.
- **Energie-Popup:** ein geschlossenes Popup bleibt nicht mehr im Speicher, und seine zwei Spalten bleiben mit dem neuen Abschnitt ausgeglichen.

## 26.11.28 – 18.11.2026

Raumklima nach Raumart, ein klareres Sicherheits-Badge, Casora folgt umbenannten Entitäten, Rückgängig in der Glocke und eine durchgehend übersetzte Oberfläche. Dazu viele kleine Korrekturen aus dreizehn Betas.

### Neu
- **Raumklima nach Raumart (#202):** Temperatur und Luftfeuchte werden je Raum bewertet, ein Schlafzimmer mit 21 °C ist „Warm“, ein Wohnzimmer mit 21 °C angenehm. Casora erkennt die Art am Raumnamen oder am Home-Assistant-Bereich (Wohnen, Schlafen, Bad, Küche, Flur, Keller, draußen); ändern lassen sich Art und Richtwerte unter Studio › Einstellungen › Haus & Geräte › Raumklima. Die Werte folgen dem Umweltbundesamt (UBA) und DIN EN 16798-1. In Bad und Küche wird hohe Feuchte erst nach mehr als einer Stunde über 70 % rot. Das Raumklima-Popup nutzt dieselben Wörter („Optimal“, wenn beide Werte passen) und zeigt je Raum den Verlauf über 24 Stunden, 7 oder 30 Tage mit dem Wohlfühlbereich. Danke an Robert für die Idee.

  ![Das Raumklima-Popup bewertet jeden Raum nach seiner Art](https://raw.githubusercontent.com/SH1FT-W/casora/main/docs/images/news-26.11.28-room-climate.webp)

- **Umbenannte Entitäts-IDs (#206):** Änderst du eine Entitäts-ID in Home Assistant, zieht Casora sie in allen Dashboards und Einstellungen nach, auch bei Szenen. Vorher legt es eine Version an, die sich in der Zeitreise im Studio (die Uhr neben Rückgängig) zurückholen lässt. Danke an Niels für die Meldung.
- **Sicherheits-Badge:** Bei mehreren Funden steht der wichtigste ausgeschrieben da („Tür offen“, „Schloss blockiert“), der Rest bleibt als Symbol. Ein blockiertes Schloss steht vorn und färbt das Badge rot. Eine ausgeschaltete Alarmanlage erscheint als kleines Schild hinter den echten Funden.
- **Rückgängig in der Glocke:** Nach „Alle entfernen“ bleibt die Glocke offen mit „Alle Meldungen entfernt“, einem Rückgängig-Knopf und einem 10-Sekunden-Balken.
- **Wetterwarnungen (#196):** Eine Wetterwarnungs-Kachel sammelt alle Warnplätze ihres Geräts selbst ein, das Popup listet jede aktive Warnung, und die Glocke zeigt eine Zeile je Warnung mit einer grünen Entwarnung, wenn keine mehr übrig ist. Danke an Niels.
- **Lautstärke-Schritt (#194):** Studio › Einstellungen › Haus & Geräte › Aktuelle Wiedergabe › Lautstärke-Schritt bietet 1, 2, 5 oder 10 %. Danke an Robert.
- **Energie-Diagramme (#195):** Die Seiten Solar, Haus, Netz und Akku bekommen einen Umschalter 4 h / 24 h. Danke an Niels.
- **Jalousien-Badge immer auf Home (#199):** Der neue Schalter „Immer zeigen“ unter Sicherheit lässt das Jalousien-Badge auch tagsüber auf Home stehen. Danke an @vitidron.
- **Raumleiste:** Deine Startseite steht auf Desktop und Tablet als kleines rundes Symbol da, so passt ein Raum mehr hinein. „Alle“ unter Studio › Einstellungen › Aussehen › Raumleiste bringt den Namen zurück.
- **Nächster Termin und Müll beim Raumnamen (#189):** Die Zeile unter dem Home-Titel geht auch, wenn der Titel der Raumname ist.
- **Kamera-Schoner:** Saugroboter-Karten und 3D-Drucker-Kameras bleiben standardmäßig draußen; wähle Automatisch oder eine eigene Liste.
- **Offline-Kacheln:** Ein nicht erreichbares Gerät zeigt die Warnfarbe, einen gestrichelten Rand und „Offline · seit 2 Std.“.
- **Diagnose:** Der Casora-Eintrag in Home Assistant bietet einen Diagnose-Download für Fehlermeldungen, ohne private Daten.

### Geändert
- **Eine Kalender-Regel:** Kalender-Kachel, Zeile unter der Begrüßung und Bildschirmschoner nehmen dieselben Kalender. Der Müllkalender zählt in der Begrüßung nicht mehr als nächster Termin, eine Abholung steht also nur einmal da (#205).
- **Verbrauch je Gerät:** Messen die Geräte mehr als der Hauszähler, zählt das Haus als der größere Wert, die Summen gehen immer auf.
- **Bedienung per Finger:** Badges, die Knöpfe der Glocke, die Pfeile der Raumleiste und die Seitenpunkte sind auf Handy und Tablet 44 px groß.
- **Home auf dem Handy:** Die Begrüßung scrollt einfach weg; keine Pille rutscht mehr über die Badges.
- **Popups und Wortlaut:** schmales Medien-Popup für einfache Player, „Alle aus“ im Haus-Licht-Popup auf dem Handy, „Bereit“ und „Ziel“ im Thermostat-Popup, Warnring bei Pflanzen, kurze Effektnamen, Zähler-Pille beim Müll, lesbare Rohwerte und eigene Szenennamen so, wie du sie geschrieben hast.
- **Einrichtung:** „Schritt n von 6“ von Anfang an, klarere Vorschauen, und eine abgebrochene Einrichtung räumt ihre Schritte wieder ab.
- **Schneller:** Karten zeichnen beim bloßen Verschieben nicht neu, Design-Schalter werden einmal pro Bild gelesen. Home steht am Desktop etwa 20 % früher, Raumwechsel sind etwa ein Viertel schneller.

### Behoben
- **Übersetzungen (#175):** Zeitleiste der Glocke, Menüs, Suche, Dialoge, Hinweise und Bildschirmschoner werden als Ganzes übersetzt, wie Kacheln und Popups. Danke an @daxy01.
- **Badges mit Markup (#204):** Bewegungs-, Discord- und Steam-Badges auf Handy-Raumseiten zeigten rohes Markup. Danke an Robert.
- **Glocke per Finger:** „Löschen“ und „Für mich ausblenden“ bei Home-Assistant-Mitteilungen gehen per Tipp; der Müll-Eintrag öffnet das Müll-Popup.
- **Begrüßung auf dem Handy (#197):** Sie wird kleiner, statt in den Wettertext zu laufen. Danke an @ejetzass.
- **Rückgängig im Studio (#149):** Strg+Z nach „Karussell teilen“ und in der Handy-Vorschau macht, was es soll. Danke an WhiteFawkes.
- **Handy-Vorschau im Studio:** Die Kameras-Kachel aus Home › Sicherheit öffnet Home › Sicherheit (#204).
- **Weißton in gemischten Räumen (#183):** Warm, Neutral und Kalt erreichen jede Lampe, die es kann. Danke an @ejetzass.
- **Kamera-Hinweise (#190), 12-Stunden-Uhr (#191), Klingel-Zeiten (#180):** Die Klingel- und Bewegungszeile verschwindet auch ohne „Uhrzeit & Datum“, Studio- und Schoner-Uhr folgen der 12/24-Stunden-Einstellung, Klingel-Zeiten bleiben aktuell. Danke an @ejetzass.
- **Energiefluss:** Die Punkte stocken nicht mehr, wenn neue Werte kommen.
- **Müllnamen** für zwei Tonnen am selben Tag werden übersetzt.
- **Home Assistant:** keine Nutzung der Geräteregistrierung mehr, vor der Home Assistant warnt.
- **Härtung:** strengere Prüfung von Symbolnamen, Bildadressen und weitergeleiteten Bildern.

## 26.11.27 – 13.11.2026

Mehr Bildschirmschoner, Verbrauch je Gerät, ruhigere Mitteilungen und Kacheln, die nur zeigen. Dazu Tumble für Waschmaschine und Trockner.

### Neu
- **Bildschirmschoner:** zwei neue, Kameras (Raster mit Standbildern, ein Tipp zeigt das Livebild) und Kalender (der Monat wie ein Wandkalender, Termine als Punkte). Unter „Abwechselnd“ wählst du, welche Schoner sich abwechseln; Schoner ohne Daten, etwa Wetter ohne Wetter-Entität, werden übersprungen, und Musik ist nur dabei, solange etwas läuft. „Bildschirmschoner starten“ im ⋯-Menü des Dashboards startet einen von Hand auf dem Tablet, auch ohne Startzeit. Auf Wunsch nehmen die Schoner beim Musikhören eine leichte Tönung in der Farbe des Covers an.

  ![Die neuen Schoner Kalender und Kameras](https://raw.githubusercontent.com/SH1FT-W/casora/main/docs/images/news-26.11.27-screensavers.webp)

- **Verbrauch je Gerät:** Das Energie-Popup hat eine Seite „Verbrauch je Gerät“ mit Tag, Woche und Monat, gestapelten Balken je Gerät, einer Durchschnittslinie und der Liste mit dem Anteil jedes Geräts. Ein Tipp auf ein Gerät zeigt es allein. Ist der Hausverbrauch bekannt, ist die Summe das Haus, der Rest steht als „Nicht erfasst“. Die Geräte kommen aus den Energie-Einstellungen von Home Assistant.

  ![Verbrauch je Gerät, diese Woche](https://raw.githubusercontent.com/SH1FT-W/casora/main/docs/images/news-26.11.27-energy.webp)

- **Mitteilungen:** Wiederholungen derselben Quelle sind eine Karte mit Zähler; ein Tipp klappt den Stapel als Zeitleiste auf (Uhrzeit, farbiger Punkt, Zustand), Löschen löscht ihn. Ein ausgelöster Alarm bleibt oben, solange er läuft. Neu im Studio: eigenes Kommen und Gehen ausblenden und „Gelöscht für alle Benutzer“, das Gelöschte für alle teilt (deine bisherigen Löschungen kommen mit).
- **Nur ansehen:** Das „Tippverhalten“ jeder Kachel bietet Normal, Vorher fragen und Nur ansehen. Eine Kachel mit „Nur ansehen“ öffnet ihr Popup, schaltet aber nichts. Bisherige Einstellungen „Vor dem Schalten fragen“ bleiben erhalten.
- **Bewegungsmelder:** „Zuletzt vor 11 Std.“ statt „Frei“ auf Kachel, Badge und Popup (auf schmalen Handy-Kacheln „vor 11 Std.“).
- **Zusammen abspielen:** Das Medien-Popup eines gruppierbaren Lautsprechers listet die anderen Lautsprecher seines Systems; ein Tipp nimmt einen dazu oder heraus.
- **Kamera-Zeitleiste:** Das Kamera-Popup zeigt die heutigen Bewegungs-, Personen- und Klingel-Ereignisse der kameraeigenen Melder auf einem Streifen von Mitternacht bis jetzt.
- **Tumble:** Waschmaschinen und Trockner der Integration Tumble werden wie die von WashData erkannt: Zustand, „Wäsche ist noch drin“ mit „Ausgeräumt“, Pflege mit „Erledigt“, Statistik und die Notiz des Laufs als Programm.

### Geändert
- **Handy quer:** Es zählt nicht mehr als Wand-Tablet, also kein Bildschirmschoner und keine Rückkehr zu Zuhause ohne Bedienung.

### Behoben
- **Leere Reihe am Handy:** Eine leere Favoriten-Reihe blitzt nicht mehr bei jeder Zustandsänderung auf und schiebt die Seite nicht mehr nach unten.
- **Nächster Termin unter der Begrüßung (#189):** Es zählen nur die Kalender, die unter Einstellungen › Haus & Geräte › Kalender gewählt sind, wie auf der Kalender-Kachel; auch die Bildschirmschoner nehmen diese Auswahl, wenn sie keine eigene haben. Danke an @stalakerob.
- **Übersetzungen (#175):** Im Updates-Popup blieben KI-Urteile („KI: Unkritisch“) und Zusammenfassungen deutsch. Danke an @daxy01.
- **Solar-Tipp:** Ein Gerät mit „tumble“ im Namen gilt nicht mehr als Trockner.

## 26.11.26 – 13.11.2026

Das große November-Update: Bildschirmschoner für Wand-Tablets, vier neue Designs, Ladesäulen in der Nähe deines E-Autos, eine Wärmepumpen-Kachel, Norwegisch als neunte Sprache, eine Landkarte und viele Fixes aus euren Meldungen.

### Neu
- **Bildschirmschoner für Wand-Tablets (#171):** Nach einer Weile ohne Berührung zeigt ein Wand-Tablet einen Schoner statt des Dashboards, eine Berührung holt das Dashboard zurück. Es gibt zehn: Himmel, Landschaften, Fotos (deine Raumfotos), Wortuhr, Wetter, Tageslinie, Woche (deine Kalender und Abfuhrtermine), Musik, Energiefluss und Hausruhe. „Abwechselnd“ wechselt sie alle paar Minuten. Einrichten im Studio unter Einstellungen › Bildschirmschoner: wann er startet (ab Werk aus), welcher kommt (Chip unter der Vorschau antippen) und bei Fotos, welche Raumfotos. Schoner starten nur auf Tablets, nie am Handy oder Computer.

  ![Die zehn Bildschirmschoner auf einem Wand-Tablet](https://raw.githubusercontent.com/SH1FT-W/casora/main/docs/images/news-26.11.26-screensavers.webp)

- **Vier neue Designs:** Casora Salbei (Salbeigrün), Casora Marine (Sand mit Marineblau, im Dunkeln Nachtblau), Casora Dämmerung (Graulila mit Koralle) und Casora Farbe (eingeschaltete Kacheln in der Farbe ihres Geräts). Auswahl im Studio unter Einstellungen › Aussehen › Design.

  ![Casora Salbei, Marine, Dämmerung und Farbe, hell und dunkel](https://raw.githubusercontent.com/SH1FT-W/casora/main/docs/images/news-26.11.26-designs.webp)

- **Ladesäulen in der Nähe (#168):** Das Popup jedes Autos mit Ladestand-Sensor, Plug-in-Hybride eingeschlossen, bekommt eine Zeile „Ladesäulen“. Sie öffnet eine Seite mit einer Empfehlung aus dem Akkustand, den Säulen in der Umgebung nach Leistung, der nächsten, schnellsten und kostenlosen, einer kleinen Karte und der Liste. Ein Tipp öffnet die Säule in Apple Karten auf iPhone und iPad, sonst in Google Maps. Dafür einen kostenlosen Open-Charge-Map-Schlüssel im Studio unter Einstellungen › Wetter, Strom & Tanken › Ladesäulen in der Nähe eintragen; ohne Schlüssel ändert sich nichts und Casora fragt niemanden. Daten: Open Charge Map (CC BY 4.0), ohne Live-Belegung.
- **Wärmepumpen-Kachel (#132):** Soll der Heizung und ob die Pumpe arbeitet, etwa „Soll 19° · Läuft“. Das Popup hat ein Stellrad für das Soll mit den Programmen drumherum, Warmwasser mit Soll und Einmal-Ladung, den Verlauf der Vorlauftemperatur und einen Abschnitt für Verdichter, Pumpen und Frostschutz. Nötig ist nur die Klima-Entität.
- **Norwegisch (Bokmål):** Dashboard, Studio, die Texte der Integration, Live-Aktivitäten und Push-Nachrichten. Korrekturen sind sehr willkommen.
- **Karten-Kachel (#159):** eine Community-Karte mit der Karte direkt auf der Kachel; ein Tipp öffnet sie groß. Personen, Zonen, Geo-Quellen, Verlauf und Zoom stellt man im Studio ein.
- **Lamellen für Jalousien (#173):** Jalousien, die ihre Lamellen kippen, bekommen im Popup eine Zeile „Lamellen“ in fünf Stufen von zu bis offen, für eine und für mehrere. Danke an @Westerloer.
- **Update-Badge (#167):** ein optionales Badge auf Zuhause, das nur erscheint, solange Updates warten, sie nach Art zählt und die Liste öffnet. Studio › Zuhause › Badges. Danke an @Birdy2019.
- **Datum unter der Uhr (#179):** Studio › Uhrzeit › „Datum anzeigen“ setzt Wochentag und Datum klein unter die Uhrzeit. Danke an @Birdy2019.
- **Nächster Termin und Abfuhr unter der Begrüßung (#157):** einschalten unter Darstellung des Raums Zuhause.
- **Mehrere Bewegungsmelder pro Raum (#150):** bis zu vier; der Punkt in der Navigation leuchtet, solange einer an ist.
- **Erkannten Player entfernen (#151):** Die Liste „Aktuelle Wiedergabe“ unter Haus & Geräte nimmt einen Player aus allen Dashboards und holt ihn auch zurück.

### Geändert
- **Uhr ohne „Uhrzeit & Datum“ (#172):** Home Assistant legt die Integration bei Neuinstallationen nicht mehr an. Auf „Automatisch“ zeigt die Uhr oben jetzt die Zeit des Geräts, in der Zeitzone von Home Assistant, wenn dein Profil Serverzeit nutzt. Danke an @ejetzass.
- **Termin hinzufügen (#146):** Der Knopf im Kalender-Popup steht über den Terminen des Tages.
- **Velair (#170):** „Verlauf auf der Kachel“ gibt es jetzt auch für die Velair-Kachel.
- **Zwischen Räumen wischen (#186):** Die Einstellung steht jetzt unter Studio › Einstellungen › Bedienen statt unter Handy, weil sie für Handy und Tablet gilt. Danke an @Birdy2019.

### Behoben
- **Zählung der Rollläden (#177):** Ein Rollladen innerhalb „gilt als geschlossen bis“ zählte bei „X von Y offen“ als offen; Kachel, Popup-Kopf, Stellrad und Handy-Übersicht stimmen jetzt überein. Danke an @Birdy2019.
- **Diagramm-Popup mit mehreren Sensoren (#178):** Die Zahl zeigte den Wert des ersten Sensors, obwohl ein anderer gewählt war. Danke an @stalakerob.
- **Universal-Kachel am Handy (#158):** Eine zweite Kachel derselben Art am selben Gerät oder ohne Gerät kommt wieder im Handy-Layout an, jede mit eigenem Inhalt.
- **Benachrichtigungen am Handy (#156):** Arten, die du im Studio ausgeschaltet hast, bleiben auch in der Handy-Glocke aus.
- **Seitenleiste (#154):** Live-Vorschauen im Studio konnten die Seitenleiste von Home Assistant dauerhaft ausblenden. Casora fasst sie nicht mehr an; ist deine noch aus, einmal wieder einschalten.
- **Studio › Updates (#153):** „Installieren“ direkt nach einem Release scheiterte manchmal mit „Kein Update verfügbar“.
- **Sicherheits-Badge (#152):** Ein entferntes Gerät hinterlässt keine Lücke mehr in der Nummerierung.
- **LG-ThinQ-Waschmaschine und -Trockner (#162):** Der Fortschritt wird aus Gesamt- und Restzeit berechnet.
- **Velair (#170):** Die nächste Änderung nennt den Block, der wirklich etwas ändert, und Thermostate in einer Raumgruppe von Velair 1.9 zeigen den Plan ihrer Gruppe.
- **Begrüßung (#157):** Ausgeblendete Kalender, etwa der des Arbeitstag-Sensors, erscheinen nicht mehr als nächster Termin.
- **Wetter-Kachel (#169):** Nebel hieß in jeder Sprache „Nebel“. Danke an @ejetzass für den Fix.
- **Übersetzungen (#175):** Abfall-Kachel und Benachrichtigungen hatten deutsche Reste. Danke an @daxy01.
- **Saugroboter mit Fehler (#185):** Die Meldung „[Name] braucht Aufmerksamkeit“ blieb in jeder anderen Sprache deutsch. Danke an @DarkWing982.
- **Handy-Startseite im Dunkelmodus:** Sie lädt nicht mehr das Tagesfoto, das sie nie zeigt.

## 26.11.25 – 08.11.2026

Einstellungen dort, wo du sie brauchst, eine neue Aufgaben-Kachel und neue Termine direkt aus dem Kalender.

### Neu
- **Kachel Aufgaben:** alle To-do-Listen in einer Kachel. Das Popup filtert nach Liste, sortiert nach Fälligkeit, hakt ab und legt neue Einträge an, mit Notiz und Fälligkeit, wo die Liste das kann. Der Filter gilt pro Browser.
- **Termin hinzufügen (#146):** Das Kalender-Popup legt Termine mit Ort und Beschreibung an, in jedem Kalender, der das erlaubt.
- **Seitenleiste der Kachel in Reitern:** Ein Klick auf eine Kachel im Studio zeigt Kachel, Popup und, wo es gemeinsame Einstellungen gibt, einen Reiter wie „Alle Jalousien“. Popup-Felder sind einen Klick entfernt, gemeinsame Werte wirken mit „Einstellungen speichern“.
- **Zahnrad in jedem Popup:** Admins springen direkt auf den Reiter „Popup“ dieser Kachel im Studio. Popups ohne Kachel öffnen ihre Stelle in den Einstellungen.
- **Prozent als geschlossen (#145):** Unter Einstellungen › Haus & Geräte › Jalousien und Tore lässt sich jede Jalousie als Prozent geschlossen anzeigen. Stellrad, Knöpfe, Zeilen, Kachel und Halten-Menü folgen. Bei Markisen tauschen Ausfahren und Einfahren, und die Kachel leuchtet nur, solange sie nicht ganz offen ist. Home Assistant bekommt weiter seine eigene Position. Auf, Zu und die Zählungen bleiben gleich.

### Geändert
- **Handy-Leiste:** Zuhause, Räume und Szenen sind ein Segment mit gleitender Markierung, die Werkzeuge dahinter flache Symbole, und der Punkt an der Glocke hat die Warnfarbe.
- **Haus & Geräte:** ein Abschnitt pro Geräteart, der sich an seiner Überschrift öffnet, nichts mehr unter „Erweitert“. Die Batterie-Ausnahmen sind aus der Glocke hierher umgezogen, gespeicherte Werte bleiben.
- **Kachelreihe:** Bei „Sofort“ hält ein ruhender Mauszeiger das Sortieren nicht mehr endlos auf.

### Behoben
- **Lange Benachrichtigungen (#147):** Der Text bricht im Popup um, statt rechts herauszulaufen.

## 26.11.24 – 08.11.2026

Ein Fix für Szenen im falschen Raum.

### Behoben
- **Szene in einem fremden Raum (#142):** Ein Raum ohne gleichnamigen Bereich in Home Assistant, etwa „Wartung“, übernahm den Bereich einzelner Kacheln und zeigte dessen Szenen. Jetzt zählt ein Bereich nur, wenn mehr als die Hälfte der Kacheln des Raums darin liegt.

## 26.11.23 – 08.11.2026

Klimaanlagen im Thermostat, Fenster, die nur bei Abwesenheit zählen, klarere Sicherheits-Badges, und das Beschatten lässt sich einstellen.

### Neu
- **Klimaanlagen im Thermostat-Popup (#144):** Das Popup bietet die Modi an, die das Gerät meldet, auch Kühlen, Heizen/Kühlen, Entfeuchten und Nur Lüfter. Geräte, die kühlen, bekommen zusätzlich Lüfter, Voreinstellung und Lamellen. Für eine Heizung, die Kühlmodi nur meldet, gibt es an der Kachel „Kühlen ausblenden“.
- **Tür oder Fenster nur bei Abwesenheit zählen (#141):** Im Studio unter Türen und Fenster. Solange jemand zu Hause ist, bleibt so ein Fenster sichtbar, gilt aber nicht als unsicher. Sind alle weg oder steht die Alarmanlage auf abwesend, warnt es wieder.
- **Eigener Wert pro Tor (#138):** Unter Einstellungen › Haus & Geräte › Erweitert › Jalousien in der Nacht hat jedes Garagentor sein eigenes „Gilt als geschlossen bis … %“.
- **Beschatten einstellbar (#145):** Der Knopf im Jalousie-Popup fährt auf eine Position, die du festlegst, zeigt sie an und lässt sich ausblenden.
- **Eigene Karten (#143):** Eine neue Anleitung erklärt, wie eigene Kacheln Updates überstehen. Zeigen könnt ihr sie jetzt unter Discussions.

### Geändert
- **Sicherheits-Badge:** Eine einzelne Meldung steht in Worten („Fenster offen“). Die Unterbadges Türen und Fenster zählen („Alle geschlossen“, „2 geöffnet“, „2 gekippt“), und Türen und Fenster stehen in der üblichen Reihenfolge nebeneinander.
- **Kamera ohne Meldung** heißt jetzt „Ruhig“ statt „Sicher“.
- **Jalousien (#145):** Die Knöpfe passen zum Gerät („Heben/Senken“, „Ausfahren/Einfahren“), das Popup sagt, wenn sie mehrere Geräte bewegen, und nicht ganz offene Gruppen heißen „Teilweise geöffnet“.
- **Kachelreihe:** Die Pfeile links und rechts sind im Ausblend-Look wieder weg.
- **Diagnose (#136):** „Diagnose kopieren“ zeigt jetzt Batterien und ob der Browser noch alten Code ausführt.

### Behoben
- **Batterien doppelt (#136):** Mit Battery Notes stand jedes Gerät weiterhin doppelt im Popup, der Filter aus 26.11.21 galt nur für die Kachel.
- **Laufende Szene unlesbar (#142):** In deutscher Sprache hatte die Szene am Handy eine durchsichtige Fläche mit dunkler Schrift.
- **Szene im falschen Raum (#142):** Eine Szene mit eigenem Bereich erscheint nur noch dort, nicht mehr in jedem Raum, in dem sie ein Gerät schaltet.

## 26.11.22 – 07.11.2026

Mealie kommt in die Rezept-Kachel, Rollos bekommen ihren eigenen „Gilt als geschlossen“-Wert, und ein Fix für HAs Integrationsprüfung.

### Neu
- **Mealie in der Rezept-Kachel (#140):** Mit der Mealie-Integration von Home Assistant zeigt die Rezept-Kachel das Gericht von heute („Heute · Kürbissuppe“) mit Zeit, Portionen und Tags. Das Popup zeigt das Gericht mit Bild, Beschreibung und Tags, den Speiseplan der nächsten 7 Tage mit jeder Mahlzeit, die Zutaten, die Zubereitungsschritte und die Mealie-Einkaufsliste zum Abhaken. Ohne Mealie bleibt die Kachel wie bisher (Cookidoo, Idee der Woche).
- **Geschlossen pro Rollo (#138):** Im Studio unter Sicherheit hat jedes ausgewählte Rollo sein eigenes „Gilt als geschlossen bis … %“ (0–99 %). Leer gilt der allgemeine Wert; ein Rollo in Bewegung zählt weiter als offen.

### Geändert
- **Meldungen › Zu überwachende Geräte (#139):** Das Feld erklärt, was es tut: Die Glocke meldet „… fertig“, wenn ein Gerät von „läuft“ auf aus, idle oder fertig wechselt; andere Sensoren, etwa eine Temperatur, melden dort nichts.

### Behoben
- **Integrationsprüfung:** Die Beschreibung von `casora.setup_plan` enthält keine geschweiften Klammern mehr, die hassfest von Home Assistant als Platzhalter las.

## 26.11.21 – 07.11.2026

Dein eigener Assistent kann jetzt den Aufbau vorschlagen, die Energie im Raum wird zum Ring, und ein Garagentor mit Lüftungsspalt zählt nicht mehr als offen.

### Neu
- **Assistent schlägt den Aufbau vor (#131):** Mit dem neuen Dienst `casora.setup_plan` nennt dein Assistent über MCP Geräte pro Raum und ihre Namen; Casora prüft den Vorschlag, und das Studio zeigt ihn als „Vorschlag von deinem Assistenten“. Übernommen wird über den Geräte-Assistenten, gespeichert erst mit Speichern.
- **Eigener Assistent (MCP) als KI (#131):** neue Wahl in den KI-Einstellungen. Pflanzen-Doktor, Coaches, Kamera, Update-Prüfung und Rezepte werden zu Aufträgen, die dein Assistent mit `casora.ai_jobs` abholt und mit `casora.ai_answer` beantwortet. Aufträge verfallen nach 6 Stunden und beim Neustart.
- **Raum-Energie als Ring:** Das Energie-Popup eines Raums zeigt einen Ring statt der großen Zahl. Mit Leistungssensoren in den HA-Energieeinstellungen ist es der Anteil des Raums am Haus; sonst lernt der Ring den üblichen Bereich des Raums aus den letzten 30 Tagen („Üblich bis 500 W“).
- **Geschlossen bis zu einer Position (#138):** Im Studio unter Sicherheit lässt „Gilt als geschlossen bis … %“ ein Garagentor oder eine Jalousie mit Lüftungsspalt als geschlossen gelten. Während es fährt, zählt es weiter als offen.
- **3D-Drucker:** 7 und 30 Tage zeigen den Verbrauch pro Tag als Balken mit Ø-Linie.

### Geändert
- **Studio:** Felder und Karten nutzen Casoras Rundungen.
- **Diagramme:** Das Ablesen im Verlauf folgt dem Finger flüssiger; das Netzwerk-Diagramm liest Download und Upload zusammen.
- **Handy-Leiste:** Szenen zeigen wieder die Farbpalette.
- **Schlösser-Popup:** Unter jedem Schloss steht der Raum, wie bei Türen und Fenstern.

### Behoben
- **Batterien mit Battery Notes (#136):** Jedes Gerät erscheint im Batterie-Popup und in der Kachel nur noch einmal.
- **Abfall-Kachel (#137):** Auf schmalen Kacheln stehen die Tage vorn („In 3 T. · Bio“, „Bio +1“ bei mehreren Tonnen) und werden nicht mehr abgeschnitten.
- **Licht:** Die Haus-Licht-Kachel zählt wie das Licht-Badge der Übersicht und öffnet das ganze Haus.
- **Thermostat:** Rad und Verlauf zeigen denselben Sensor.
- **Kontrast:** Fehlerschrift auf aktiven Kacheln, der Popup-Akzent und der Pfeil der Kachelreihe sind im dunklen Design besser lesbar.
- **Wetter:** kein „0 % Regen“ mehr auf der Startseite; das Tagesband im Rad füllt den ganzen Ring.
- **Pflanzen-Popup:** Die Gieß-Zeile bleibt in der Statuszeile stehen.
- **CO-Melder (#124):** Das Popup baut sich bei einem neuen ppm-Wert nicht mehr neu auf.

## 26.11.20 – 06.11.2026

Ein Melder für Kohlenmonoxid, ein Design, das auf Wunsch nur Casora gestaltet, und Verläufe, die beim Antippen ihren Wert zeigen.

### Neu
- **Kohlenmonoxid-Melder (#124):** neue Community-Kachel für CO-Sensoren. Die Kachel zeigt die ppm, ab 30 ppm gelb, ab 50 orange, ab 100 rot. Das Popup hat einen Ring mit den Schwellen, den Verlauf über 24 Std. oder 7 Tage, „Was tun“ passend zur Stufe und die Zeilen des Melders wie Batterie und Selbsttest.
- **Design nur auf Casora-Dashboards (#129):** im Studio unter Design lässt sich einstellen, dass das Casora-Design nur auf Casora-Dashboards gilt. Andere Dashboards behalten dann Abstände, Rundungen und Schrift von Home Assistant.
- **Einrichten mit dem eigenen Assistenten (#131):** der neue Dienst `casora.setup_overview` gibt einem Assistenten über MCP die Übersicht des Hauses: Räume, Geräte ohne Raum und Geräte ohne Kachel. Die Anleitung beschreibt den Weg, der Einrichtungs-Assistent weist darauf hin, wenn keine KI-Aufgabe eingerichtet ist.

### Geändert
- **Heizung:** unter dem Rad steht jetzt der Temperaturverlauf.
- **Einheitliche Popups:** jeder Verlauf unter einem Rad zeigt 24 Std., jeder hat dieselbe Überschrift, der Abschnitt mit dem Zustand heißt überall „Zustand“.
- **Temperaturverläufe** umfassen mindestens 1 °C, eine fast gerade Linie wirkt nicht mehr wie ein Ausschlag.
- **Schneller:** Kachelreihen, Szenen, Raumleiste und Uhren brauchen weniger Arbeit beim Laden, das Studio liest Einstellungen und Verläufe nur noch einmal.

### Behoben
- **Verlauf antippen:** zeigt jetzt immer Wert und Uhrzeit, auch in Popups mit Rad und in Kacheln ohne Tippaktion, wo er vorher gar nicht reagierte.
- **Pulse-Popup (#133):** zeigte bei kritischen Geräten Formatierungstext in der Zeile.
- **Hervorgehobene Kacheln (#134):** der Verlauf in einer aktiven Kachel war kaum zu sehen, er nimmt jetzt die Farbe der Kachel.
- **Türen und Fenster im Sicherheits-Popup (#135):** die Zeilen tragen den Namen des Sensors, darunter Raum und Gerät. Ein kombinierter Sensor ohne eigenen Raum zeigt den Raum seiner Sensoren.
- **Rad:** der Schein unter dem aktiven Modus endete in einer geraden Kante.

## 26.11.19 – 05.11.2026

Ein ruhigerer Popup-Kopf und eine Lampe, die für sich steht.

### Geändert
- **Eine Lampe ist eine Lampe (#126):** Jede einzelne Lampe öffnet jetzt ihre eigene Seite wie Thermostat oder Jalousien: das Rad mit der Helligkeit, Warm, Neutral, Kalt und Farbe, und ihre Effekte, wenn sie welche hat. Keine Liste aller Lampen und keine Raum-Szenen mehr; „Zurück“ führt aus einer Liste immer in diese Liste.
- **3D-Drucker:** Der Abschnitt „Material“ heißt jetzt „Filament“.

### Behoben
- **Popup-Kopf:** Über jedem Titel steht jetzt der Raum, bei Popups für mehrere Räume „Zuhause“; Pflanze und Klima zeigten keins. Der Kopf ist immer gleich hoch, das Rad beginnt in jedem Popup an derselben Stelle.

## 26.11.18 – 05.11.2026

Steckdose und Stromverlauf im 3D-Drucker, ein ruhigeres Fußball-Popup und ein Verlauf, der bei schnellen Sensoren lädt.

### Neu
- **3D-Drucker mit Steckdose (#130):** Unter dem Rad steht der Stromverlauf mit 24 Std., 7 Tagen und 30 Tagen, direkt darunter die Steckdose mit Schalter und aktueller Leistung. Ausschalten fragt vorher nach, damit kein Druck verloren geht.

### Geändert
- **README und Projektseite:** kürzer, die Popups als eine Bilderreihe und ein neues Titelbild ohne nachgebautes Fenster.
- **Fußball-Popup:** Auf Tablet und Desktop steht die Tabelle jetzt rechts, Spiel und Form links, in derselben Reihenfolge wie am Handy.

### Behoben
- **Verlauf über 7 und 30 Tage:** Bei Sensoren, die oft melden (Feinstaub, CO₂, Luftfeuchtigkeit), blieb „Wird geladen …“ stehen und das Diagramm leer.
- **Update-Popup:** Beim Überfahren der Knöpfe erscheint kein zweiter Rahmen mehr.

## 26.11.17 – 05.11.2026

Ein kleines Fix-Release für die Universal-Kachel.

### Behoben
- **Universal-Kachel ohne Gerät (#128):** Das Gerät ist optional, deshalb zeigt das Popup im Dashboard ohne Gerät keinen Einrichtungshinweis mehr; Werte, Verlauf und eigene Karten stehen für sich. Der Hinweis erscheint nur noch in der Vorschau im Studio.
- **Gerät wieder entfernen:** Das Gerätefeld im Studio hat bei Kacheln mit optionalem Gerät jetzt ein ✕, mit dem ein gewähltes Gerät wieder entfernt werden kann.

## 26.11.16 – 05.11.2026

Ein kleines Fix-Release: ganze Prozent bei der Lautstärke und ein ruhigeres Update-Popup.

### Behoben
- **Lautstärke mit endlosen Nachkommastellen (#127):** Das Medien-Popup konnte „14.000000000000002 %“ zeigen, bevor es „14 %“ wurde; der Live-Wert steht jetzt immer als ganze Prozent da.
- **Update-Popup:** „Zuletzt gesucht“ klebt nicht mehr am runden Suchen-Knopf.

## 26.11.15 – 05.11.2026

Casora ist im Marketplace: Raum-Energie als Rad, Updates nach Art gruppiert und ruhigere Popups für Konsolen und Drucker.

### Neu
- **Raum-Energie als Rad:** Das Energie-Popup eines Raums zeigt seine Leistung auf einem Rad, das sich mit dem Anteil am Haus füllt („18 % vom Haus“), live. Ohne bekannten Hausverbrauch bleibt es eine Platte.
- **Updates nach Art gruppiert:** Verfügbare Updates stehen unter Home Assistant, Marketplace und Geräte; eine Geräte-Firmware und eine gleichnamige Integration sehen nicht mehr gleich aus.

### Geändert
- **Überall Marketplace:** Casora schreibt in allen Texten Marketplace statt HACS, und die Installation beginnt mit „Casora im Marketplace suchen“.
- **Spielkonsolen:** Das Popup einer Konsole zeigt das Spielbild oder ein Konsolensymbol statt einer Schallplatte und ausgeschaltet keine Lautstärkezeile.
- **Leuchten bei allen Status-Ringen:** Pulse, Netzwerk und andere Status-Ringe leuchten in ihren Farben wie die übrigen Räder.

### Behoben
- **Titel der Raum-Energie:** zeigt den Raumnamen statt „Zuhause“.
- **3D-Drucker mit ausgeschalteter Kamera:** zeigt „Kamera aus“ statt eines Fehlers zu einer fehlenden Entität.
- **KI-Freigabe von Updates:** Ein Update, das die KI-Prüfung als Breaking einstuft, installiert sich nicht mehr per Tipp in der Liste, bevor es freigegeben ist.

## 26.11.14 – 04.11.2026

Ein 3D-Drucker-Popup mit echtem Inhalt, Licht-Kacheln, die leuchten, und Namen unter Home Assistant 2026.11.

### Geändert
- **3D-Drucker-Popup:** Beim Drucken zeigt es Temperaturen (Düse, Bett, Druckraum mit Ziel, Aufheizen), Lüfter in einer Zeile, den Auftrag mit Modellvorschau, Startzeit, Platte, Objekte (mit übersprungenen) und die Geschwindigkeit als Auswahl; das AMS mit jedem Slot (Farbe, Typ, Rest) und seine Luftfeuchte als trocken, in Ordnung oder feucht. Im Leerlauf: letzter Druck, Druckstunden gesamt, Düse und Platte, Firmware-Hinweis.

### Behoben
- **Licht-Kachel von Hand angelegt (#126):** Die Kachel leuchtet, sobald eine ihrer Popup-Lampen an ist (auch ohne eigenes Gerät), und eine aus dem Popup geöffnete Lampe behält ihren Platz in der Liste.
- **AMS-Luftfeuchte:** Der Feuchte-Index von Bambu-Lab-Druckern wurde verkehrt herum gelesen („Trockenmittel tauschen“ bei trockenem AMS).
- **Namen unter Home Assistant 2026.11:** Selbst umbenannte Entitäten behalten in Casora ihren kurzen Namen (Tonnen, Auswahl im Studio), obwohl 2026.11 den Gerätenamen davorsetzt.

## 26.11.13 – 04.11.2026

Ruhigere Tablets, eine Anzeige-Diagnose auf jedem Gerät und keine Studio-Hinweise mehr im Dashboard.

### Neu
- **Anzeige-Diagnose:** `?casora_diag` an die Dashboard-Adresse hängen oder fünfmal schnell auf den Seitentitel tippen. Casora zeigt die Bildschirmwerte dieses Geräts (Größe, Pixeldichte, Textzoom, Layout, Höhen von Kopf, Badges und Kacheln, App und Browser) mit „Kopieren“, fertig zum Einfügen in ein Issue. Private Daten sind nicht dabei.

### Geändert
- **Kurze Tablet-Bildschirme (#123):** Im Querformat bis etwa 880 px Höhe (z. B. 1280×800, 1024×768) rückt der Kopf mit Wetter, Titel und Badges näher an die Raumleiste, der freie Platz verteilt sich gleichmäßig. Größere Bildschirme und Handys bleiben gleich. Die automatische Textvergrößerung von Android macht Badge-Texte nicht mehr unterschiedlich groß.

- **Update-Hinweis:** Das Popup zu einer neuen Casora-Version zeigt den Einleitungssatz des Releases und bis zu vier Neuerungen mit je einer kurzen Zeile, dazu „Alle Änderungen“; wirkt ab dem nächsten Update.

### Behoben
- **KI mit Home Assistant 2026.11:** Ohne bevorzugte KI-Aufgabe in Home Assistant nutzen Casoras KI-Funktionen wieder die erste passende KI-Aufgabe (2026.11 meldet die fehlende Vorgabe anders).
- **Universal-Kachel (#125):** Der Hinweis „Im Studio kannst du Werte, Verlauf, Bedienung und eigene Karten ergänzen“ erscheint nur noch in der Studio-Vorschau, nicht mehr im Dashboard.

## 26.11.12 – 04.11.2026

Küche und Wäsche mit echtem Inhalt, Pflege mit einem Tipp bestätigen, ein ruhiges Licht-Rad und sichereres Teilen.

### Neu
- **Backofen:** Kacheltyp „Backofen“ im Studio (auch im Geräte-Assistenten) für Home Connect und Home Connect Local, mit eigenem Popup: Garraum-Temperatur im Rad, Fortschritt und Fertigzeit, Programm als eine Zeile, Optionen (Schnelles Vorheizen, Bratenthermometer) und das Gerät in einer Platte. Start nur bei erlaubtem Fernstart und mit Rückfrage.
- **Waschmaschine und Trockner:** Die Popups zeigen Pflege (fällige Aufgaben mit „Erledigt“, die nächste vorab), „Wäsche ist noch drin“ mit „Ausgeräumt“, Statistik (Durchgänge, dieser Monat, Ø Energie, Zeit und Kosten), Programme und bei WashData „Programm nicht erkannt“, Programme beibringen und empfohlene Einstellungen. Home Connect i-Dos und Miele TwinDos stehen ebenfalls bei der Pflege.
- **Pflege der Kaffeemaschine:** Fällige Pflege (Entkalken, Filter, Brühgruppe, Satzbehälter, Milchsystem, Wasser, Bohnen) lässt sich im Popup als erledigt bestätigen, wie die Verschleißteile des Saugroboters.
- **Cookidoo:** Das Rezept-Popup hat wieder „Cookidoo-App öffnen“, in Cookidoo-Grün; am iPhone und unter Android öffnet es die Einkaufsliste der App, sonst cookidoo im Browser.
- **KI-Modelle im Studio:** Ein erkanntes Modell zeigt „Modell ändern“ und öffnet die KI-Aufgabe in Home Assistant; ein unbekanntes wählt man aus einem Menü statt es einzutippen.

### Geändert
- **Wasserkocher-Popup** im neuen Design: Rad mit Ziel- und Wassertemperatur, Warmhalten und Heizen in einer Platte, Verlauf.
- **„Tippen auf Badges: Schalten“ (#119):** Ein Licht-Badge mit mehreren Lampen klappt sie beim Tippen auf; jede Lampe schaltet beim Tippen. Ein Badge mit einer Lampe schaltet weiter direkt.
- **Wischen zwischen Räumen (#121):** Ein Wischen, das im Kopf beginnt (Titel, Badges, Unter-Badges, Raumleiste am iPad), wechselt nie den Raum; die Räume laufen im Kreis (Home ↔ letzter Raum).
- **Pulse-Statusbalken:** ein durchgehender Balken mit weichen Farbübergängen statt einzelner Stücke; kurze Ereignisse bleiben sichtbar.
- **Dashboard teilen:** Der Import einer .casora-Datei übernimmt nur Daten (Räume, Kacheln, Einstellungen); Vorlagen und Code aus der Datei fallen weg, die Vorschau sagt es. Casora nutzt nur noch seine mitgelieferten Vorlagen; eine Installation ohne Integration wird nicht mehr unterstützt.

### Behoben
- **Licht-Rad:** Beim Greifen springt der Wert nicht mehr, und eine Meldung der Lampe während des Ziehens setzt ihn nicht mehr zurück; zwischen etwa 63 und 70 % liegt der Ring genau auf der Spur. Gilt für alle Räder.
- **Studio (#122):** „Kachel bearbeiten“ bei offener Einstellungsseite schließt die Seite und öffnet den Editor; ungespeicherte Einstellungen bleiben.
- **Kaffeemaschine:** Ein Pflege-Knopf („Unit done“) erscheint nicht mehr als Getränk.
- **Backofen auf anderen Kacheln:** Ein Ofen auf einer Spüler- oder Gerätekachel öffnet das Ofen-Popup statt einer Liste einzelner Karten.
- **Sicherheit:** Namen, Titel und Texte aus Home Assistant laufen in Kacheln und Popups nie als Code und sind im HTML immer geschützt.

## 26.11.11 – 04.11.2026

Neue Studio-Einstellungen in acht Kacheln mit einem ruhigen Raster, und Casora ist bereit für den Marketplace in Home Assistant 2026.11.

### Geändert
- **Studio-Einstellungen in acht Kacheln:** Aussehen, Bedienen, Handy, Glocke & Meldungen, Haus & Geräte, Wetter, Strom & Tanken, KI sowie Updates & Einrichtung ersetzen die bisherigen Themen und Unterseiten. Jede Einstellung hat einen kurzen Satz; Live-Aktivitäten stehen unter Handy, Tankpreise unter Wetter, Strom & Tanken. Frühere Links, die Glocke und die ⌘K-Suche führen zur richtigen Kachel. Die Dashboard-Einstellungen gehören zu den Kacheln und werden mit einer Leiste gespeichert.
- **Ein Raster auf allen Einstellungsseiten:** Überschriften, Sätze, Platten und Hinweise stehen auf Desktop, Tablet und Handy bündig auf einer Kante; „Erweitert“ klappt ohne Karte in der Karte auf, und jeder Abschnitt hat eine Überschrift.

### Neu
- **Marketplace in Home Assistant 2026.11:** Casora erkennt den eingebauten Marketplace (früher HACS): Casora steht unter Updates nicht mehr doppelt, und „In HACS öffnen“ führt zur Marketplace-Seite. Mit Home Assistant 2026.10 und HACS bleibt alles wie bisher.
- **Neustart nach Marketplace-Updates:** Über den Marketplace installierte Updates zeigen in Glocke, Updates-Kachel und -Popup wieder „Neustart erforderlich“.
- **Marketplace beim ersten Start:** Hat man die Erststart-Warnung des Marketplace noch nicht bestätigt, öffnet die Casora-Installation den Marketplace.
- **Hemma entfernen unter 2026.11:** „Hemma entfernen“ deinstalliert Hemma über den Marketplace.
- **Nach Updates suchen:** frischt Marketplace-Repos auf, wenn ein GitHub-Konto verbunden ist.

### Behoben
- **Einstellungen der Live-Aktivitäten:** Während eine Aktivität lief, baute sich die Kachel Handy alle paar Sekunden neu auf; jetzt aktualisiert sich nur der Live-Block.

## 26.11.10 – 03.11.2026

Wischen zwischen Räumen, ein Geräte-Assistent, der nur Angehaktes einbaut, weiche Popup-Seiten und die Community in Spalten.

### Neu
- **Wischen zwischen Räumen (#114):** eine Einstellung „Zwischen Räumen wischen“ für alle Touch-Geräte (Handy, Tablet, iPad). Home ist die erste Seite: auf Home nach links wischen öffnet den ersten Raum, auf dem ersten Raum nach rechts geht zurück zu Home. Die Seite folgt dem Finger, die Raumfotos der Nachbarn werden vorgeladen und der Hintergrund blendet über. Eine Reihe, die seitlich scrollt, behält das Wischen bis zu ihrem Ende.
- **Geräte-Assistent mit Häkchen:** jedes vorgeschlagene Gerät hat ein Häkchen; Räume sind aufklappbare Gruppen („Raum · 3 von 5“, Alle/Keine), Chips nach Art und eine Suche grenzen ein. Eingebaut werden nur angehakte Geräte mit Raum. Teile einer Lampe (Segmente, Zonen) und Geräte ohne Raum starten abgehakt; beim Öffnen sind nur Räume mit angehakten Geräten aufgeklappt.

### Geändert
- **Popup-Seiten:** eine Unterseite im offenen Popup gleitet von rechts herein, ‹ zurück schiebt sie hinaus; der Kopf blendet über und die Höhe folgt der neuen Seite. Zurück landest du an der Stelle, an der du warst, eine neue Seite beginnt oben. Mit reduzierter Bewegung ohne Gleiten.
- **Community-Dialog:** auf Tablet und Desktop stehen die Einträge in zwei Spalten, ab 1500 px in drei; das Handy behält die Liste.

### Behoben
- **Tablet-Vorschau im Studio:** die Vorschau „Tablet“ von Home schnitt die Kachelreihe unten ab; die Kacheln bleiben jetzt ganz im Rahmen.

## 26.11.9 – 03.11.2026

Schalten per Tipp auf Badges, ein ruhigeres Aquarium-Popup mit Dosierung, ein klarerer Pulse-Verlauf und aufgeräumte zweispaltige Popups.

### Neu
- **Tippen auf Badges (#119):** Im Studio unter Bedienung › Kacheln legt „Tippen auf Badges“ fest, was ein Tipp auf das Badge „Beleuchtung“ und seine Lampen-Chips tut: „Popup öffnen“ (wie bisher, Halten schaltet) oder „Licht schalten“ (Halten öffnet das Popup). Andere Badges bleiben, wie sie sind.
- **Dosierung im Aquarium-Popup:** Ein Becken mit Dosierpumpe zeigt eine Zeile „Dosierung“ („4 Kanäle · alles in Ordnung“, eine Warnung, wenn ein Behälter unter 20 % ist oder weniger als 7 Tage reicht). Sie öffnet eine Seite je Kanal mit Füllstand, Restdauer und „Jetzt dosieren“ mit wählbarer Menge nach Rückfrage. Im Studio füllt „Dosierpumpe“ die Felder aus der Pumpe; Casora schlägt eine Pumpe nur vor und setzt sie nie selbst.

### Geändert
- **Aquarium-Kanäle:** Die Lichtkanäle sind eine ruhige Liste mit Farbpunkt, Wert rechts und schmaler Spur, wie die anderen Casora-Listen.
- **Pulse-Verlauf:** Der Verlauf über 24 Std. / 7 / 30 Tage ist ein gleich hohes Band mit runden Abschnitten in den Zustandsfarben; die Legende erscheint ab zwei Zuständen.
- **Zweispaltige Popups:** Auf Tablet und Desktop wandern ganze Abschnitte unter das Rad, wenn die rechte Spalte viel länger ist, damit kein großes leeres Feld bleibt; eine Liste wird nie geteilt. Popups mit langer linker und kurzer rechter Seite werden ab dem zweiten Öffnen einspaltig. Licht-Popups bleiben, wie sie sind.
- **Sensor-Seiten:** Eine Sensor-Seite aus einer Geräteliste heißt wie das Gerät („Waschmaschine“) statt wie die Messart („Pulse-Status“); die Messart steht im Rad.

### Behoben
- **Aquarium-Dosierung fehlte:** Becken mit eingerichteter Dosierung zeigten im aktuellen Popup keine Dosierung.
- **Wassertemperatur-Diagramm:** Ein Sensor, der zwischen zwei Werten hin und her springt, zeichnete ein Zickzack; das Diagramm nutzt jetzt Stundenmittel wie die anderen, hält mindestens 2 °C Spanne und überspringt Lücken.
- **Frigate-Streams am Handy (#120):** Ein Tipp auf einen Stream-Knopf im Frigate-Popup kam auf Android und iPhone nicht an; jetzt wechselt er den Stream wieder.
- **Updates, die auf einen Neustart warten:** Bei offenen Updates zeigt das Updates-Popup jetzt auch, was auf einen Neustart wartet; „1 neues Update gefunden“ unter dem Rad zählt keine schon installierten Updates mehr.

## 26.11.8 – 03.11.2026

Aufgeräumte Licht-Popups, Abfall am Handy und Fixes aus euren Meldungen.

### Geändert
- **Abfall am Handy (#117):** Oben steht, was heute abgeholt wird, darunter die nächsten Termine der Tonnen und Rausstellen, der Kalender ganz am Ende. Ein Tipp auf einen Tag zeigt dessen Abholung direkt unter dem Kalender, ohne Sprung nach oben.
- **Licht im Haus (#118):** Hat ein Raum nur eine Lampe, öffnet der Tipp im Popup „Beleuchtung“ gleich diese Lampe; Zurück führt direkt zur Liste. Ein Raum-Badge, dessen Lichtgruppe nur eine Lampe hat, öffnet sie ebenfalls direkt.
- **Licht-Popups überall gleich:** Egal wo du sie öffnest (Zuhause, Raum, Raum-Chip, Lampe): Die kleine Zeile nennt den Raum, der Titel heißt „Beleuchtung“, die Lampenseite zeigt die Lampe ohne Raumnamen. Gezählt wird nur einmal in der Listenüberschrift („Lampen im Raum · 2 von 5 an“), das Rad springt zwischen den Seiten nicht mehr. Zeilen sind kurz („Aus“, „An · 80 %“).
- **Szenen in einem Knopf:** Neben dem Rad sitzt ein Knopf „Szenen“ mit Menü (leuchtet, solange eine Szene gilt) und „Effekte“, wenn die Lampe Effekte kann; nie mehr ein dritter Knopf unter dem Rad.
- **Schalter auf der Lampenseite:** Die Lampenseite hat oben rechts ihren eigenen Schalter.
- **Lichtgruppen im Raum:** Eine Gruppe wie „Spots“ ist überall eine Zeile, auch im Popup des Raums.
- **Lampen-Chips ohne Raumnamen:** Im Raum lassen die Lampen-Chips unter „Beleuchtung“ den Raumnamen weg („Stehlampe“ statt „Stehlampe Wohnzimmer“).
- **Licht-Badge auf Zuhause:** Früher eingerichtete Dashboards führten die Hausgruppe und bis zu zehn ihrer Lampen. Beim Öffnen stellt das Studio das Badge auf die Gruppe allein um (oder auf die Räume, wenn die Gruppe mehr enthält als die Räume); speichern, damit es bleibt, der Stand davor bleibt unter Versionen. Die Reihenfolge der Räume im Popup „Beleuchtung“ folgt dann deiner Lichtgruppe in Home Assistant.

### Behoben
- **Abfall-Kachel:** Am Abholtag sagt Kachel und Kopf „Heute Restmüll“, auch wenn der Countdown-Sensor schon weiterzählt; das Datum hat Vorrang.
- **Licht im Haus nach der Einrichtung:** Mit einer Lichtgruppe für das ganze Haus und mehr als zehn Lampen fehlten Räume im Popup „Beleuchtung“; neu eingerichtete Dashboards zeigen jetzt alle.
- **Diagramm-Popup:** Werte, Höchster/Tiefster Wert und Durchschnitt behalten ihre Nachkommastellen, statt zwischen „44,38“ und „47,4“ zu springen.
- **Pulse-Status:** Der Ring folgt dem Zustand (grün Gut, gelb Beobachten, orange Prüfen, rot Ausgefallen, grau Lernt), statt immer grün zu bleiben.
- **Esc im Menü:** Ist das Menü „Szenen“ oder „Effekte“ offen, schließt Esc nur das Menü.

## 26.11.7 – 02.11.2026

Ruhigere Thermostat-Kacheln, ein Wetter-Popup mit Verlauf hinter jedem Wert und Fixes aus euren Meldungen.

### Geändert
- **Thermostat- und Fußbodenheizungs-Kacheln ruhiger:** Die Kachel zeigt nur noch Raumtemperatur und Zustand („21,4° · Heizt“, „Bereit“, „Automatik“, „Aus“), das Ziel steht im Popup. Automatik gilt als an; grau ist das Symbol nur bei Aus.
- **Wetter-Details mit Verlauf:** Hat deine Wetterstation eigene Sensoren (Taupunkt, Windböen, Bewölkung, Regen, Wind, Luftdruck, Sichtweite …), zeigen die Zeilen deren Werte und führen mit › zur Seite mit Verlauf.
- **Eindeutige Namen in Haus-Popups (#116):** Gäbe es einen gekürzten Gerätenamen mehrfach (z. B. „Links“ in Wohnzimmer und Schlafzimmer), setzt Casora den Raum davor: „Wohnzimmer Links“, „Schlafzimmer Links“. Eindeutige Namen und Raum-Popups bleiben, wie sie sind.

### Behoben
- **Eigener Temperatursensor im Wetter-Diagramm (#115):** Rad, Temperaturkurve, „Jetzt“-Wert und Legende nutzen alle den im Studio gewählten Sensor, auch wenn die gefühlte Temperatur als zweite Kurve mitläuft.
- **Schwarzer Ring im Licht-Popup:** Meldet eine Lampe die Farbe Schwarz (z. B. Govee in einer Szene oder einem Effekt), bleibt der Ring in der Akzentfarbe; ebenso Farbrad und Helligkeitsregler.
- **Nur eine An/Aus-Lampe an:** Brennt im Raum nur eine Lampe ohne Dimmer (z. B. eine Status-LED), zeigt das Licht-Rad „An“ statt „Aus“, passend zum Kopf.
- **Studio-Vorschau:** Die Popup-Vorschau neben dem Kachel-Editor zeigt Diagramme, Pflanzen-Doktor, Coaches und andere nachgeladene Teile wie auf dem Dashboard.
- **Unterseiten aus Haus-Popups:** Eine Jalousie oder Lampe, aus dem Haus-Popup geöffnet, heißt wie ihre Zeile („Küche“) statt nur „Jalousie“.
- **Diagramm-Popup:** Das Diagramm wird bei neuen Messwerten nicht mehr jedes Mal neu aufgebaut (kein Flackern).

## 26.11.6 – 02.11.2026

Fixes aus euren Meldungen zu 26.11.5, vor allem am Handy.

### Neu
- **Saugroboter-Karte groß (#113):** Ein Tipp auf die Karte im Saugroboter-Popup zeigt sie groß; Verkleinern-Knopf, Esc, Wischen nach unten oder Zurück führen zurück.

### Geändert
- **Fußball am Handy (#107):** Spiel und Form stehen über der Tabelle.
- **Bestätigen sagt, was passiert (#108):** Rückfragen nennen die Aktion („Neu starten“, „Installieren“, „Alarm beenden“, „Unscharf schalten“, „Löschen“) statt „Einschalten“ oder „Ausschalten“.
- **Einstellungsmenü:** Der Eintrag „Home Assistant“ ist weg (in der App öffnet ein Wischen vom Rand die Seitenleiste); wer kein Admin ist, sieht nur „Aktualisieren“.
- **Gerätenamen in Popups:** Ein gemeinsamer Namensanfang wird einmal je Popup gekürzt, nicht je Liste; ein Gerät heißt in allen Listen gleich.
- **Kacheln sortieren:** Standard ist wieder „Sofort“; „Nach kurzer Ruhe“ und „Nur beim Öffnen“ bleiben im Studio wählbar.
- **Updates suchen:** Der Mond dreht sich während der Suche, ohne zusätzlichen Text.

### Behoben
- **Alarm unscharf schalten (#109):** „Alarm beenden“ und „Unscharf schalten“ fragen wieder nach und schalten den Alarm aus.
- **Popup schließen am Handy (#110):** Tippen neben das Popup und der Schließen-Knopf schieben es wie beim Wischen nach unten weg.
- **Platte ohne Cover (#111):** Die Note sitzt mittig, ohne Loch darüber.
- **Kameras (#112):** Der Zurück-Chip „Alle Kameras“ wird nicht mehr abgeschnitten.
- **Unschärfe am Handy:** Nach einem Neuaufbau des Dashboards (z. B. auf einem anderen Gerät gespeichert) oder einem Wischen über den Schließen-Knopf bleibt die Seite nicht mehr verschwommen und gesperrt.
- **Gekippte Fenster und Türen:** Kopf, Rad und Kachel sagen „gekippt“ statt „offen“.
- **Übersetzungen:** 19 Wendungen je Sprache blieben deutsch (z. B. „Ø von 8 Lampen“, „Regen ab 12 Uhr“), jetzt sind sie übersetzt.
- **KI-Update-Prüfung:** Ein Neustart nach der Installation gilt als Hinweis, nicht mehr als „Handeln nötig“.
- **Home Assistant 2027.10:** Casora liest den Config-Eintrag eines Geräts auf dem neuen Weg; die Warnung im Log ist weg.

## 26.11.5 – 02.11.2026

Eine große Runde aus euren Rückmeldungen: Schalter und Farbe in den Popups, ein klarerer Verlauf, ein schnellerer Start und ein ruhiger Update-Hinweis.

### Neu
- **Großes Kamerabild:** Ein Tipp auf das Kamerabild im Popup zeigt es groß über dem Popup (das Livebild läuft weiter); Verkleinern-Knopf, Esc, Wischen nach unten oder Zurück führen zur Vorschau zurück.
- **Update-Hinweis auf dem Dashboard:** Gibt es eine neue Casora-Version, sehen Admins ein paar Sekunden nach dem Öffnen einmal ein ruhiges Popup mit den wichtigsten Neuerungen und „Installieren“, „Später“ (fragt nach 24 Stunden wieder) oder „Diese Version überspringen“. Abschalten je Benutzer im Studio unter Updates („Update-Hinweis beim Öffnen“).
- **Schalter in Popups (#105):** An/Aus-Entitäten (Kühlschrank-Modi wie SuperFrost, Steckdosen, Aquarium-Technik, Thermostat-Optionen, Kamera-, Klingel- und Netzwerk-Schalter, Geräteseite) zeigen einen Schalter statt des Textes „An“/„Aus“.
- **Spulen im Medien-Popup:** Der Fortschrittsbalken hat einen Knopf und lässt sich verschieben (ziehen, antippen oder Pfeiltasten), bei Playern, die das können.
- **Gemischte Lichtfarben:** In einem Raum mit Lampen in verschiedenen Farben zeigt der Ring die Mischung.

### Geändert
- **Wetter-Popup am Desktop und Tablet:** Der Verlauf der Außentemperatur (48 Std.) steht unter dem Rad, die nächsten Stunden unter den 7 Tagen.
- **3D-Drucker am Desktop und Tablet:** Das Kamerabild steht links unter dem Rad, der KI-Knopf darunter.
- **Mehr (n) am Rad:** Räder mit mehr als vier Möglichkeiten nennen den letzten Mond „Mehr (n)“, sein Menü zeigt nur, was nicht schon als Mond am Rad steht; das Menü passt immer ins Popup.
- **Kamerabilder ohne Rahmen:** Kamera, Klingel, Frigate und Spielbilder stehen frei, ohne zusätzlichen Rahmen drumherum.
- **Schnellerer Start:** Die optionale Einstellungsdatei wird nur noch geladen, wenn es sie gibt, und dann zwischengespeichert, die Module warten nicht mehr auf die Einstellungen, das Handy zeigt die Räume, sobald die Kernmodule bereit sind, Casoras Kernskripte laden parallel zum Home-Assistant-Frontend, das Layout-Skript durchsucht nicht mehr die ganze Seite (am Desktop etwa halb so viele Durchläufe), die Startseite am Handy lädt nur das Foto, das sie zeigt, und das Studio lädt seine Schrift einmal und alle Skripte aus dem Cache.
- **Verlauf (#104):** Aktive Zustände haben einen gefüllten Punkt, ruhende einen leeren Ring, das Band färbt nur die aktive Zeit, der Ring bleibt bei Aus leer, und jede Zeile sagt, wie lange genau dieser Zustand dauerte („für 1 Std. 32 Min.“). Gilt für Licht, Schalter, Türen, Bewegung, Personen, Schlösser und andere An/Aus-Entitäten.
- **Klima-Kopf in Worten (#103):** Die Zeile unter „Klima“ nennt das Raumklima in jeder Ansicht in Worten (z. B. „Angenehm · etwas feucht“) und wiederholt keinen Messwert aus Rad oder Liste.
- **Wetter-Rad:** Der Ring reicht vom heutigen Tiefst- zum Höchstwert, der Knopf steht bei der aktuellen Temperatur.
- **3D-Drucker-Rad:** Restzeit mit Einheit in eigener Zeile, darunter ein Fakt und die Endzeit; lange Einheiten und Zeiten laufen in keinem Rad mehr in den Ring.
- **Medienfarben:** Ring, Fortschrittsbalken und Play-Knopf haben eine gemeinsame Farbe aus dem Cover.
- **Licht-Segmente:** Nur eines von Warm, Neutral, Kalt und Farbe ist hervorgehoben, keines, solange die Lampen unterschiedlich sind; Warm, Neutral und Kalt erreichen jede eingeschaltete Lampe, auch reine Farblampen.
- **Personen-Popup:** zeigt nur Personen, keine Gerätetracker als zusätzliche Zeilen.
- **Thermostat-Popup:** zeigt den Temperaturverlauf unter dem Rad, wie die Fußbodenheizung.
- **Zählungen klein:** „3 an“, „Alle an“, „Alle aus“, „2 schwach“.
- **Listen:** Popup-Listen lassen einen Namensanfang weg, den alle Zeilen teilen (aus „Jalousie Bad“ und „Jalousie Küche“ wird „Bad“ und „Küche“).
- **Gerade eben:** Relative Zeiten unter einer Minute heißen überall „gerade eben“.
- **Auto-Popup:** Reichweite und Tank bzw. Akku nur im Rad, nicht noch einmal in der Liste.

### Behoben
- **Player-Namen im Medien-Popup:** Ein Player behält in jeder Liste des Popups denselben kurzen Namen.
- **Alarm-Popup:** Der Kopf zeigt wieder seine Zeit, auch wenn sich der Alarm seit dem Start von Home Assistant nicht geändert hat.
- **Zeiten in Popups:** Casoras eigene Helfer und der Start von Home Assistant erscheinen nicht mehr als „Seit“- oder „Zuletzt“-Zeit; die älteste Verlaufszeile heißt „Früher“ statt des Beginns des 24-Std.-Zeitraums; der Kopf des 3D-Druckers folgt wie das Rad dem Druckstatus.
- **Szenen in der Raumseite:** Räume zeigen ihre Szenen auch auf Dashboards ohne Szenenreihe (z. B. aus dem Einrichtungsassistenten).
- **Studio: „Fertig“ mit ungespeicherten Einstellungen:** „Fertig“ und das Verlassen des Studios verwerfen ungespeicherte Einstellungen nicht mehr still, sondern fragen „Einstellungen speichern?“ (Speichern, Verwerfen, Zurück).
- **Fenster-, Tür- und Schloss-Seiten (#106):** keine zwei verschiedenen „Seit“-Zeiten mehr, über dem Titel steht der Raum statt noch einmal der Titel, und Verlauf und 24-Std.-Zahlen enden immer auf dem aktuellen Zustand, auch wenn der Verlauf von Home Assistant hinterherhängt.
- **KI-Update-Prüfung:** Sie holt die Release-Notes jetzt selbst (vom Update, aus den GitHub-Releases oder von der Changelog-Seite), statt bei fast jedem Update „Unklar“ zu melden; ohne Notes schätzt sie nach dem Versionssprung.
- **VOC-Index-Sensoren (#95):** Sensoren ohne Einheit und Geräteklasse lassen sich im Klima-Badge wählen und werden auf der Index-Skala gelesen (100 = übliche Raumluft); CO₂-, Feinstaub- und CO-Sensoren ohne Einheit werden auch über ihren Namen gefunden.
- **Szenen im Licht-Popup:** Eine Szene gilt nicht mehr als aktiv, sobald eine Lampe im Raum danach verändert wurde.

## 26.11.4 – 01.11.2026

Das Licht-Popup, überarbeitet nach euren Rückmeldungen zu 26.11.3.

### Neu
- **Farbe im Licht-Popup:** Farbfähige Lampen bekommen „Farbe“ neben Warm, Neutral und Kalt, das öffnet das Farbrad (Räume und Gruppen: sobald eine Lampe Farbe kann).
- **Der Kreis zeigt das Licht:** Im Farbmodus nimmt der Kreis die Farbe der Lampe an; Warm, Neutral und Kalt färben ihn von Bernstein bis Blauweiß.

### Geändert
- **Lichtgruppen als eine Lampe:** Eine Lichtgruppe im Raum (etwa Deckenspots) öffnet sich wie eine einzelne Lampe, mit einem Rad für die ganze Gruppe, statt in ihre einzelnen Lampen zu zerfallen.
- **Die geöffnete Lampe ist markiert:** In „Leuchten im Raum“ ist die Lampe, die das Rad steuert, wie eine aktive Kachel gefüllt.
- **Kein zweites Zustandswort:** Das Popup einer Lampe zeigt unter dem Namen kein „An“ oder „Aus“ mehr, das sagt das Rad.

### Behoben
- **Einzelne Lampen öffnen wieder sich selbst:** Ein Tipp auf eine Lampe im Licht-Popup eines Raums öffnete wieder das Raum-Popup statt das der Lampe.
- **Effekt beenden:** Ein laufender Effekt lässt sich immer mit „Ohne Effekt“ beenden, auch bei Lampen ohne Aus-Eintrag in der Effektliste (Govee, Tuya-Szenen); Weißton oder Farbe beenden ihn ebenfalls.

## 26.11.3 – 01.11.2026

Fixes aus euren Rückmeldungen zu 26.11.2 – vor allem für iPad und iPhone – und ein schnelleres Studio.

### Neu
- **Filme und Serien im Medien-Popup:** Läuft ein Film oder eine Serie, füllt das Cover den ganzen Kreis statt als kleine Schallplatte; bei Musik bleibt die Platte.

### Geändert
- **Schneller laden:** Das Studio prüft eure Dashboards über Home Assistant, statt alle komplett zu laden, und Übersetzungen kommen nur noch in eurer Sprache. Das Studio öffnet dadurch deutlich schneller, das Dashboard lädt weniger und zeichnet beim Start seltener neu.
- **„Geräte“ als Überschrift:** Ohne Gruppierung steht in einem Raum mit Szenen „Geräte“ über den Kacheln; ohne Szenen gibt es keine Überschrift.
- **Raumsuche:** Zustände in Casoras Worten („An“, „Bereit“), deckender Kopf, lange Namen brechen um, Räume mit ihrem Symbol.
- **Saugroboter:** Das Rad zeigt den Raum vollständig („Küche“), „Reinigt“ steht nur oben; die Raumauswahl erklärt sich selbst.

### Behoben
- **iPad und iPhone: Regler drehen wieder.** Rad und Regler (Thermostat, Jalousie, Licht …) ließen sich am iPad nicht ziehen, die Seite scrollte stattdessen. Der Knopf ist jetzt auch an den Enden greifbar.
- **Eckiger Kasten hinter Überschriften:** „Favoriten“, „Szenen“ und andere Überschriften am Handy hatten einen sichtbaren Kasten.
- **Licht im Raum:** Das Raum-Badge zählt dieselben Lampen wie die Licht-Kachel.
- **HomePod & Co.:** Kachel und Popup sagen „Bereit“ statt „Inaktiv“.
- **iPad und iPhone: −/+ am Rad reagieren wieder** (Fußbodenheizung und Thermostat).
- **Raumsuche am Handy:** Antippen öffnet die Suche jetzt wirklich (iPhone und Android, #102); das Feld erscheint beim Herunterziehen auf Zuhause, flüssig und ohne leere Blase darunter.
- **Raumsuche am Desktop (#102):** findet Szenen aus dem Szenenmenü und dem Zuhause-Badge, das Wetter (auch als „Wetter“) und Geräte unter ihrem Namen in Home Assistant, nicht nur unter dem Kachelnamen.
- **iPhone: Das Popup bewegt sich beim Drehen nicht mehr.** Beim Drehen am Rad einer einzelnen Jalousie oder eines Thermostats zog das ganze Popup mit.
- **Szenen im Raum:** Auf einem ausgelasteten Handy konnte sich ein Raum ohne seine Szenen öffnen, bis man ihn erneut aufrief.
- **Mond-Menü:** „Alle (n)“ und „Effekte“ bleiben im Popup und verdecken den Titel nicht mehr.
- **Kameras:** überall „Offline“ statt „nicht erreichbar“.
- **Export:** eigene Raum-Symbole kommen mit.

## 26.11.2 – 01.11.2026

Feinschliff für die neuen Popups aus 26.11.1, dazu drei Wünsche aus euren Rückmeldungen. Danke für alles, was ihr schon gemeldet habt – sagt weiter Bescheid, wenn in einem Popup etwas fehlt.

### Neu
- **Fahrzeugbild (#89):** Das Auto-Popup zeigt dein Auto in der Mitte des Rads. Liefert die Integration ein Bild (z. B. BMW CarData), nimmt Casora es automatisch; sonst lädst du im Studio bei der Fahrzeug-Kachel unter „Fahrzeugbild“ ein eigenes Foto hoch. Ohne Bild bleibt alles wie bisher.
- **Sicherheit sortieren:** Im Studio unter Sicherheit → „Reihenfolge“ ziehst du Alarm, Türen, Tore, Schlösser, Fenster, Jalousien und Kameras in die Reihenfolge, die du willst. Sie gilt für Unterzeile, Unter-Badges, Handy und Popup gleich.
- **Kacheln sortieren:** Aktive Kacheln rücken jetzt nach kurzer Ruhe (30 Sekunden ohne Bedienung) an ihren Platz, nichts springt unter dem Finger. Im Studio unter Bedienung → Kacheln: „Nach kurzer Ruhe“, „Nur beim Öffnen“ oder „Sofort“.
- **Heizungsgruppen drehen:** Fußbodenheizungs- und Thermostat-Gruppen haben am Rad einen Knopf. Drehen setzt alle eingeschalteten Räume auf einmal.
- **Aquarium-Licht:** Profile der Lampe als Monde am Rad, dazu „Programm ›“ (Home Assistant oder Programm der Lampe).

- **Raumsuche:** Am Handy steht auf „Zuhause“ oben ein Suchfeld für Räume, Geräte und Szenen – Geräte mit Schalter direkt in der Liste, Szenen mit Start; „kuche“ findet „Küche“. Am Desktop öffnet ⌘K bzw. Strg+K dieselbe Suche. Im Studio unter Bedienung → Handy abschaltbar.
- **Dashboard exportieren und importieren:** Im Studio über ⋯ → „Exportieren …“ bzw. „Neu → Aus Datei importieren …“ – als Datei sichern oder weitergeben, wahlweise mit Fotos und Einstellungen. Beim Import zeigt Casora eine Vorschau, ordnet fehlende Geräte zu und fragt vor dem Ersetzen nach; der alte Stand bleibt in der Zeitreise.
- **Klima sortieren:** Wie bei der Sicherheit lässt sich im Studio die Reihenfolge der Einträge im Klima-Badge ziehen.
- **Licht-Effekte:** Lampen mit Effekten (z. B. Hue, WLED) haben im Popup einen Mond „Effekte“ mit kleinem Menü am Rad.

### Geändert
- **Handy-Räume ohne Kategorien:** Räume zeigen ihre Geräte am Handy wieder in einer Liste, ohne automatische Gruppen (Licht, Klima …). Wer Gruppen möchte, schaltet sie im Studio unter Design & Bedienung → Handy ein. Keine Kachel nimmt am Handy mehr die ganze Breite ein.
- **KI-Check auf der Update-Seite:** „Jetzt prüfen“ bzw. „Neu prüfen“ startet die KI-Prüfung auch direkt auf der Detailseite eines Updates.
- **Kopfzeilen in Worten:** Jedes Popup sagt oben, was los ist, statt Rohwerte wie „An“, „Aus“ oder „0 kWh“ zu zeigen und ohne zu wiederholen, was im Rad steht – z. B. Fenster „Schlafzimmerfenster · seit 14:20“, Kalender „Als Nächstes: Morgen 11:00 · Müllabfuhr“, Netzwerk „2 WLANs an · 66 Geräte“, Fußball die Form der letzten fünf Spiele.
- **Wetter:** Das Rad hat eine feste Skala von −10 bis 35 °C; 10 °C sieht jetzt kühl aus, nicht heiß. Tagestief und -hoch stehen als Marken auf dem Ring. Die „Zusätzlichen Werte“ aus dem Studio (#56) stehen wieder in den Details.
- **„Zuhause“ über Gruppen:** Gruppen über mehrere Räume (Jalousien, Schlösser, Fenster, Licht im Haus) heißen oben „Zuhause“ statt nach einem einzelnen Raum.
- **Gleich große Räder:** Das Rad ist am Desktop in allen Popups gleich groß.
- **Glocke:** Alle Symbole weiß, Grün und Orange dafür etwas dunkler. Wetterwarnungen kommen nur noch aus der Quelle, die deine Wetterwarn-Kachel zeigt.
- **Titel:** Popups heißen wie ihre Kachel (z. B. „Abschäumer“ statt „Universal-Kachel“).
- **Einheitliche Wörter:** „Automatik“ und „Schlafen“ überall gleich, Messwerte in ihrer Farbe (Temperatur orange, Feuchte blau).

### Behoben
- **Energie:** Die Kachel zeigte den Akku in die falsche Richtung („entlädt“ statt „lädt“).
- **Licht im Raum:** Der Raum-Chip zählte die Lampen des ganzen Hauses statt die des Raums.
- **„Seit …“ nach einem Neustart:** Die Uhrzeit des Home-Assistant-Starts erscheint nicht mehr als „Seit“.
- **Updates-Popup:** Ein Update, das bei offenem Popup gefunden wird, zeigt gleich seine Liste.
- **YAML-Import im Studio:** Namensfeld und „Importieren“ fehlten.
- **Glocke und Pulse:** Pulse-Meldungen zählen als neu, auch wenn der Ausfall vor dem letzten Öffnen der Glocke begann (mit Pulse ab 26.11).
- **Popups springen nicht:** Schlösser- und Medien-Popup verschoben sich kurz nach dem Öffnen bzw. beim Start der Wiedergabe.
- Viele kleine Korrekturen an Texten, Abständen und Übersetzungen.

## 26.11.1 – 01.11.2026

Die Popups sind neu: ruhiger, aufgeräumter und überall gleich aufgebaut. Sie zeigen mehr als die Kachel, aber nicht alles – Einstellungen gehören ins Studio. Die neuen Popups werden in den nächsten Versionen weiter verfeinert. Fehlt dir etwas, das du im Alltag wirklich brauchst, sag es gern in einem Issue – Ziel bleibt, die Popups clean zu halten und nicht zu überfüllen.

### Neu
- **Neue Popups im Rad-Design:** Jedes Popup hat oben einen schlanken Kopf (Raum, Name, Zustand) und eine Hauptsache, meist ein großes Rad.
  - **Drehen:** Licht (Helligkeit), Heizung, Thermostat und Fußbodenheizung (Zieltemperatur mit − / +), Jalousien (Position), Lüfter, Luftreiniger, Befeuchter, Velair, Kühlschrank, Medien (Lautstärke, das Cover dreht sich als Schallplatte in der Mitte).
  - **Fortschritt:** Waschmaschine, Trockner, Spüler, 3D-Drucker, Saug- und Mähroboter, Kaffee, Wasserkocher, Auto und E-Bike (Tank/Akku), Pflanze, Messwerte.
  - **Abschnitte:** Sicherheit, Türen und Fenster, Schlösser, Alarm, Updates, Batterien, Anwesenheit, Pulse, Lüften – jedes Ding ein Abschnitt im Ring, grün oder rot.
  - **Monde:** Szenen, Modi und Programme sitzen als runde Knöpfe um das Rad; sind es mehr als vier, öffnet „Alle (n)“ ein kleines Menü direkt am Mond.
  - **Ein Verlauf**, wo er hilft, steht unter dem Rad, rechts nur noch Listen.
  - Kamera, Klingel, Frigate, Kalender, Abfall, Fußball und Listen behalten ihr Bild bzw. ihre Tabelle.
- **Wetter:** neues Popup – das Rad zeigt die Temperatur zwischen Tagestief und -hoch, in der Mitte immer die gefühlte Temperatur (#56), darunter die nächsten Stunden, daneben 7 Tage und der Verlauf mit Temperatur, Feuchte und Luftdruck.
- **Klima:** das Rad folgt dem angetippten Badge – Temperatur, Luftfeuchtigkeit (mit Wohlfühlbereich 40–60 %) oder Luftqualität; bei Luftqualität zeigt der Verlauf alle Messwerte als umschaltbare Kurven.
- **Rezepte (Cookidoo):** das Gericht von heute bzw. die Idee der Woche steht groß und vollständig lesbar im Popup, daneben Speiseplan und Einkaufsliste.
- **Einkaufsliste (Bring!, #82):** eigene Casora-Liste mit Hinzufügen, Abhaken und „Erledigte löschen“.
- **Alarm:** alle Modi deiner Alarmanlage (auch Urlaub und Bypass) als Monde, „Unscharf schalten“ immer mit Rückfrage.
- **Hilfe im Studio:** „Wie geht …?“ mit kurzen Anleitungen (Abfall, Foto, Gerät, Reihenfolge, Handy) und „Zeig es mir“.
- **Zurück zu Home Assistant:** neuer Eintrag „Home Assistant“ im ⋯-Menü, auch mit kiosk-mode. Im Halten-Menü öffnet „Gerät in Home Assistant“ die Geräteseite von HA.

### Geändert
- **Popups ohne Ballast:** kein „Mehr“, keine „Weiteren Einstellungen“ und keine Fachwerte mehr im Popup. Was ihr euch in Issues gewünscht habt, bleibt: Internet-Abschnitt beim Netzwerk (#98), Beschattungsautomatik bei den Jalousien (#81), Zeitplan und Modus bei Velair (#32), Lautstärken bei der Klingel (#23), Kilometerstand beim Auto (#89), gefühlte Temperatur (#56).
- **Gleiche Zahlen überall:** Badge, Kachel, Popup und Studio-Vorschau zählen dasselbe – Licht zählt Lampen („2 An“), Schlösser nennen jeden Zustand („2 entriegelt · 1 klemmt · 1 offline“), Jalousien und Sicherheit stimmen überein.
- **Offline statt verschwunden:** Unter-Badges mit fehlendem Sensor bleiben sichtbar, gedämpft mit „Offline“ (z. B. „Netz“ bei der Energie).
- **Kopfzeile in Worten:** oben steht, was gerade passiert („Bezug aus dem Netz · Akku bereit“, „Seit 14:42“), die Zahl steht groß im Popup – nichts doppelt.
- **Szenen:** jede Szene mit ihrem eigenen Symbol.
- **Symbole:** auf Gelb, Orange und Hellgrün dunkel statt weiß – besser lesbar.
- **Handy:** Kacheln springen beim Bedienen nicht mehr um (sortiert wird beim Öffnen), die Leiste zeigt ihre Symbole sofort, Überschriften auf Raumfotos sind besser lesbar, im Glas-Design sind Menüs und Glocke deckend.
- **Familienkonten (kein Admin):** keine Wartungsmeldungen, keine Studio-Hinweise, kein „Dashboard bearbeiten“; Meldungen lassen sich nur für sich selbst ausblenden.
- **Studio:** Abfall findet man über „Abfall“ oder „Müll“, die Abfall-Kachel fragt zuerst nach dem Abfallkalender, der Einrichtungsassistent merkt sich Schritt und Auswahl und schlägt eine Abfall-Kachel vor, Szenen heißen „Szene“, Fotos laden ohne Namensfrage hoch, neue Diagramme fragen gleich nach dem Sensor, die Vorschau zeigt dieselben Werte wie das Dashboard, Esc schließt die Einstellungen.
- **Lüften:** ein Fenster, das seit 12 Stunden oder länger offen ist, heißt „Lange offen“ statt „Raumluft gut“.
- **Diagramm:** Zähler-Rücksetzer verfälschen Balken, Heatmap und Summen nicht mehr; dazu höchste und niedrigste Stunde, Tag bzw. Monat.

### Behoben
- **Schloss-Kachel:** Entriegeln über den Schalter fragt immer nach; bei mehreren Schlössern wirkt der Schalter auf alle, „klemmt“ wird angezeigt.
- **Zwei Studio-Fenster:** Speichern über eine Änderung aus einem anderen Fenster fragt vorher, statt sie still zu überschreiben.
- **Licht-Popup:** ein Raum aus der Haus-Liste öffnet sich als eigene Seite mit ‹ zurück.
- **Sicherheit:** ein selbst gesetztes Türen- oder Fenster-Badge ersetzt Casoras automatisches, statt doppelt zu erscheinen.
- **Energie:** der Akku zeigt seinen eigenen Wert, nicht den einer anderen Solarbank.
- **Luftqualität:** CO₂ eines VOC-Sensors (eCO2) galt schon bei 400 ppm als „sehr schlecht“.
- **Segment-Leisten mit vielen Optionen** (z. B. Saugstärke) brechen sauber als Raster um.
- **Raumfotos:** keine Fehlermeldungen mehr beim Laden fehlender Nachtfotos.
- Viele kleine Korrekturen an Texten, Kontrasten, Abständen und Übersetzungen.

## 26.10.69 – 31.10.2026

### Neu
- **Heatmap für die Diagramm-Kachel (#100):** neben Linie und Balken als dritte Darstellung, eine Zeile je Tag, eine Spalte je Stunde, die Farbe zeigt den Wert. Im Studio unter „Darstellung“ der Diagramm-Kachel oder im Popup über „Linie | Balken | Heatmap“. Für 24 Stunden, 7 und 30 Tage und als Jahresübersicht (Monate × Tage); Zähler zeigen den Verbrauch je Stunde. Antippen zeigt Wert und Uhrzeit, darunter die Skala mit tiefstem und höchstem Wert; die Kachel zeigt die letzten 7 Tage als kleines Raster.

### Geändert
- **Netzwerk-Kachel und Popup (#98):** Geräteliste und Pulse bewerten ein Gerät gleich (zuerst sein eigener Zustand, sonst Pulse mit Pulses Wörtern, „Pulse: Gut“); NAS- und Server-Plattformen stehen nicht mehr in der Geräteliste. Beim Hinzufügen kommt der Router zuerst; nach dem Download-Sensor füllen sich Upload, Internetstatus und Ping vom selben Gerät, Anbieter, Verbindungsname und öffentliche IP findet Casora dort ebenfalls (FRITZ!Box, FRITZ!Portal, UPnP, UniFi, Synology). Jedes Entitätsfeld einer Kachel zeigt zuerst die Entitäten der Geräte, die die Kachel schon nutzt. Anbieter, Verbindungsname und IP können ihren Wert aus einem Attribut nehmen („Wert aus“).

### Behoben
- **Handy „Aktuelle Wiedergabe“ (#101):** die Liste folgt dem Filter dieses Geräts und bleibt nicht mehr leer, wenn ein anderes Handy oder Tablet den Filter geändert hat; die Überschrift erscheint nur mit Player darunter.
- **Eigene Entitäten in Popups (#97):** stehen immer unter dem Inhalt und überdecken am Handy nicht mehr Lautstärke oder Quelle; das Popup scrollt als Ganzes.
- **Medientitel:** Titel, die ein Player mit HTML-Codes schickt (z. B. „&apos;“), zeigen das normale Zeichen.

## 26.10.68 – 29.10.2026

### Behoben
- **Auto-Kachel mit BMW CarData (#89):** die Gesamtreichweite statt der elektrischen Reichweite eines Plug-in-Hybrids, der Tankfüllstand in % (die Liter zählen als Tankinhalt), der Ladestand der Hochvoltbatterie statt ihres 100-%-Ziels, dazu Türen und Fenster mit ihren CarData-Namen.

## 26.10.67 – 29.10.2026

### Neu
- **Kachel duplizieren (#92):** Im Studio hat das ⋯-Menü einer Kachel „Duplizieren“: Die Kopie landet direkt dahinter im selben Raum, so sind mehrere Lampen oder Jalousien schnell angelegt. „In Raum kopieren …“ bleibt für andere Räume.
- **Dashboard kopieren (#92):** Das ⋯-Menü des Dashboards im Studio hat „Kopieren …“: ein neues Dashboard mit allen Räumen, Kacheln und Badges, samt Handy-Ansicht. Links in die eigenen Räume zeigen auf die Kopie; das Original bleibt, wie es ist. Vorher speichern.

## 26.10.66 – 29.10.2026

### Neu
- **Klima auf Zuhause aus den Räumen (#96):** Ohne Sensor für das ganze Haus zeigt Zuhause als Temperatur und Luftfeuchtigkeit den Durchschnitt der Raumsensoren (dieselben, die die Klima-Badges der Räume nutzen, je bis zu fünf). Das Studio listet sie beim Klima-Badge auf und sagt, dass sie automatisch gewählt wurden; einen entfernen lässt ihn weg.
- **Mehrere Luftfeuchtigkeitssensoren:** Wie bei der Temperatur nimmt das Klima-Badge bis zu fünf Luftfeuchtigkeitssensoren und zeigt ihren Durchschnitt.
- **Kohlenmonoxid (#95):** Das Luftqualitäts-Popup nimmt einen CO-Sensor auf (Studio: Klima-Badge › CO), mit eigenen Grenzen (gut bis 9 ppm, Warnung ab 35 ppm, schlecht ab 100 ppm).

### Behoben
- **Klima-Badge auf Zuhause beim Einrichten (#96):** Eine NAS-Festplattentemperatur („durchschnittliche Festplattentemperatur“) gilt nicht mehr als Haustemperatur; Festplatten, Volumes, Router und Server zählen nie als Raumsensor. Eine Wärmepumpe steht nicht mehr an erster Stelle der Thermostate von Zuhause.
- **CO₂-Grenzen für CO:** Ein Kohlenmonoxid-Sensor bekam die CO₂-Grenzen und war deshalb immer „gut“.
- **Studio:** Die Felder Temperatur und Luftfeuchtigkeit im Luftqualitäts-Popup sagen, dass leer der eigene Sensor des Badges ist.

## 26.10.65 – 29.10.2026

### Behoben
- **WashData 0.5.9:** Heißluftfritteusen und Brotbackautomaten (macht WashData seit 0.5.9 zu „Other“) und „Generic“-Geräte gelten nicht mehr als Waschmaschine, weder bei Kacheln noch bei Live-Aktivitäten. Casora fragt WashData nach dem Gerätetyp, statt nur nach dem Symbol zu gehen.

## 26.10.64 – 29.10.2026

### Neu
- **Skripte, Szenen und Knöpfe mit einem Tipp (#86, #90):** Die Kachel-Option „Tippen führt aus“ und ein eigenes Badge starten sie sofort; „Mit Bestätigung“ (bei neuen Kacheln an) fragt vorher. Kacheln und Badges zeigen „Bereit“/„Läuft“; eigene Badges haben ihr eigenes „Wer sieht das?“.
- **Community-Karte „Bring! Einkaufsliste“ (#82):** für jede To-do-Liste; die Kachel zeigt die offenen Einträge. Ein Tipp öffnet vorerst die To-do-Karte von Home Assistant.
- **Community-Karte „Wasserkocher“ (#87):** für Xiaomi-Wasserkocher und ähnliche. Ein Tipp öffnet vorerst die Karte von Home Assistant.
- **Entitäten im Popup (#32, #83):** Im Studio gewählte Entitäten („Entitäten im Popup“) stehen unter dem Inhalt eines Popups, z. B. Skripte oder Quellen beim Mediaplayer.
- **Velair (#32):** Die Woche zeigt das Ziel jedes Blocks im Balken; das Popup zeigt den globalen Velair-Modus als Zeile, die ihn öffnet.
- **„Mehr“-Kachel mit Kacheln (#59):** Ein Tipp öffnet das Popup dieser Kachel mit ‹ zurück zu Mehr.

### Geändert
- **E-Bike-Kachel (#88):** liest den Live-Akku der eBike Bridge; meldet die Bridge „unbekannt“, bleiben der letzte bekannte Akkustand und Kilometerstand stehen. Am Handy zeigt die Kachel nur den Akku.
- **Auto-Kachel (#89):** zeigt die ihr gegebene Entität, auch ohne Schlossdaten.
- **Energie-Popup (#91):** zeigt den Ladestand des Akkus auch ohne SoC-Feld.
- **Karussell:** Eine Kachel im großen Karussell am Handy baut sich groß auf; die Punkte folgen der Textfarbe.
- **Raumseiten am Handy:** Sicherheits- und Klima-Badge öffnen ihr Popup (für diesen Raum) wie auf Zuhause.
- **Glas:** Das Popup macht das Dashboard dahinter unscharf.

### Behoben
- **Entity-Liste am Handy (#85):** Auswahl-, Zeit- und Datumsfelder lassen sich wieder bedienen.
- **Energie-Badge in Safari:** Das Symbol hat die richtige Größe.
- **Energiefluss:** Die laufenden Punkte springen nicht mehr, wenn sich die Leistung ändert.
- **Sicherheit:** Eine geschlossene Tür- oder Fenstergruppe mit einem Mitglied, das nicht antwortet, sagt „1 Sensor nicht erreichbar“ statt „Geschlossen“.
- **Popups** öffnen immer oben; der Wochenstreifen der Rezepte trennt keine Silben mehr; das Haustier-Popup hat seinen Titel; die Diagramm-Platte wirft denselben Schatten wie andere Karten.
- **Universal-Kachel** hat ihr Symbol in der Kachelauswahl des Studios.
- **Rückfrage vor dem Öffnen eines Schlosses** sagt „Tür öffnen“.

## 26.10.63 – 27.10.2026

### Geändert
- **Badges am Handy öffnen ein Popup:** Ein Tipp auf ein Badge auf Zuhause filtert die Seite nicht mehr. Sicherheit und Klima öffnen eine Übersicht mit ihren Unter-Badges als Zeilen (Schlösser, Kameras, Türen, Fenster, Jalousien / Temperatur, Luftfeuchtigkeit, Jalousien als letzte Zeile). Eine Zeile öffnet das Popup des Badges oder Geräts mit ‹ zurück und schaltet nie etwas. Was Aufmerksamkeit braucht (Schloss offen, Tür oder Fenster offen oder gekippt, Kamera offline, Jalousien offen, solange sie zählen), zeigt sein Symbol in der Warnfarbe. Beleuchtung und Energie öffnen ihre eigenen Popups; auf Raumseiten klappen die Sammel-Badges weiter ihre Unter-Reihe auf. Ohne Casora-Popups filtert die Seite wie bisher.
- **Sicherheits-Badge ohne eigene Einträge (auch Desktop und Tablet):** Ein Tipp öffnet dieselbe Sicherheits-Übersicht wie am Handy statt direkt „Türen & Fenster“ (#39).
- **Jalousien im Klima:** Die Unter-Reihe des Klima-Badges auf Zuhause hat ein Unter-Badge „Jalousien“ (als letztes, wie unter Sicherheit); es öffnet das Popup der Jalousien-Kachel des Dashboards. Im Studio unter Klima-Badge › „Jalousien anzeigen“ (standardmäßig an). HA-Jalousiegruppen werden nie als einzelne Jalousie mitgezählt.
- **Klima-Unter-Badges:** Temperatur und Luftfeuchtigkeit nehmen die Farben der Luftqualität an, mit passenden Worten: grün im Wohlfühlbereich (19–24 °C, auch bei °F-Sensoren; 40–60 %), orange knapp daneben (Kühl, Warm / Etwas trocken, Etwas feucht), rot darüber hinaus (Kalt, Heiß / Sehr trocken, Sehr feucht).
- **Beleuchtungs-Badge mit HA-Gruppe (#80):** Im Badge gewählte Lampen oder Räume gehen vor seiner Gruppe; das Handy zeigt genau diese („N von M Räumen an“).
- **Energie-Unter-Popups „Haus“, „Solar“, „Netz“ und „Akku“:** der Energiefluss des großen Energie-Popups (bei Haus und Solar statt des Balkens), wenn seine Quellen da sind.
- **⋯-Menü am Handy:** Die Seite dahinter tritt zurück wie bei der Glocke.

### Behoben
- **Popups springen nicht mehr:** Der Inhalt erscheint erst, wenn Statuszeile, Diagramme und Spalten stehen; Überschriften rutschen nach dem Öffnen nicht mehr. Das Schließen-Kreuz blieb in Safari halb durchsichtig.
- **Popups am Handy so hoch wie ihr Inhalt:** Nach dem Licht-Popup ging jedes weitere Popup bis ganz oben auf.
- **Raum-Unter-Badge im Licht-Popup:** Ein Raum mit einer verschachtelten Gruppe listete jede Lampe als eigenen „Raum“ mit dem Raumnamen.
- **Jalousien-Popup aus dem Unter-Badge:** in voller Breite wie das der Kachel (Namen wurden abgeschnitten); das Unter-Badge einer Jalousie unter Sicherheit trägt das Jalousien-Symbol statt einer Tür.
- **Energie-Popups: „heute“ unter 1 kWh in Wh:** 0,02 kWh Solar am Morgen standen als „0 kWh“ (und „0 %“ Solaranteil) neben der fließenden Leistung; jetzt „20 Wh“ und „< 1 %“.
- **Sicherheits-Badge auf Zuhause (#76):** „Türen & Fenster“ listet auch die mitgezählten Jalousien, mit „Schließen“ und „Alle schließen“.

## 26.10.62 – 26.10.2026

Fasst alles aus den Betas 26.10.62b1 bis b6 zusammen, dazu einheitliche Popups.

### Neu
- **Einstellungen nach Themen im Studio:** Ein Knopf „Einstellungen“ öffnet eine Startseite mit Suche, sechs Themen (Aussehen, Meldungen, Haus & Geräte, Wetter & Klima, Bedienung, Extras) und System (Updates). Was nur für dieses Dashboard gilt, ist markiert. Das bisherige Studio ist entfernt.
- **Energiefluss (#62):** Das Energie-Popup zeigt den Fluss wie das Energie-Dashboard von Home Assistant: Netz, Solar, Haus und Akku (und CO₂, wenn vorhanden) mit ruhigen Punkten in Richtung der aktuellen Leistung. Darunter die fünf größten Verbraucher und „Alle N anzeigen“.
- **Kacheln Entity-Liste und „Mehr“ (#59):** eine Kachel, deren Popup Entitäten zum direkten Schalten und Einstellen zeigt (Schalter, Zeiten, Zahlen, Auswahl), aus einer Gruppe (auch Gruppen-Helfer), einer eigenen Auswahl oder einem Home-Assistant-Label; und eine Kachel für Listen und Diagramme ohne eigene Kachel.
- **Home-Assistant-Meldungen in der Glocke (#70):** Meldungen von `persistent_notification.create` und Home Assistants eigene Hinweise erscheinen in der Glocke; Wegwischen löscht sie auch in Home Assistant, Antippen zeigt den ganzen Text mit „Löschen“.
- **Jalousien in der Sicherheit (#76):** wählbar, welche Jalousien für die Sicherheit zählen (Einstellungen › Haus & Geräte oder am Sicherheits-Badge). Ist eine offen, steht auf Zuhause „Jalousien · N geöffnet“, standardmäßig nur von Sonnenuntergang bis Sonnenaufgang, mit Popup zum Schließen.
- **Geschirrspüler (#77):** Home-Connect-Spüler werden über die Kennungen von Home Assistant erkannt; Hygiene+ und Intensivzone; das Programm als eine Zeile; Startverzögerung als Uhrzeit.
- **Farbrad im Licht-Popup** und ein **Szenen-Badge in jedem Raum**.
- **Einzelne Türen und Fenster ausblenden oder umbenennen (#69).**
- **Energie-Badge zurück auf Automatisch (#78)** mit einem Knopf im Studio.

### Geändert
- **Einheitliche Popups:** Jedes Popup folgt demselben Muster: Kopf mit Raum, Name und Status; höchstens eine Hauptbedienung; Abschnitte in fester Reihenfolge (Bedienung, Zustand, Verlauf, Einstellungen); › öffnet immer eine Unterseite mit ‹ zurück; „Weitere Einstellungen“ mit den Geräte-Infos am Ende jedes Geräte-Popups; ein Knopfstil; eine Breite. Zweispaltige Popups sind symmetrisch.
- **Pulse-Popup** neu geordnet: kurzer Status, Anzahl am Abschnitt, Akkustand am Symbol.
- **Medien-Popups:** Fernseher und Receiver schalten über den Schalter im Kopf (die Extra-Zeile ist weg); der Wiedergabe-Knopf nimmt die Farbe des Covers an; die Zeile „Apple Music öffnen“ hat das einfarbige Symbol aus iOS 27.2.
- **Energieliste im Raum (#79):** alle Verbraucher des Raums, 0 W blass nach den aktiven. Am Handy öffnet das Energie-Badge auf Zuhause das Popup.
- **Beleuchtungs-Badge am Handy (#80):** Hat das Badge eigene Lampen, zeigt das Handy genau diese, wie der Desktop.
- **Energie:** Die Quellen aus dem Energie-Dashboard von Home Assistant haben Vorrang (auch vor Anker Solix), und der Anteil aus Solar und Akku erscheint auch ohne die Solarfelder der Kachel.
- **Strompreis** nur noch aus den Einstellungen bzw. dem Energie-Dashboard; das Feld an der Kachel ist weg.
- **Studio:** Abschnitte aus den Einstellungen behalten ihre Breite; die Vorschau flackert nicht mehr bei Änderungen, die sie nicht zeigt; größere Tippflächen am Handy; der Glocken-Schalter ist eine eigene Zeile.
- **Tablets quer:** Berühren die Badges die Kacheln (etwa bei offener Unterreihe), rückt der Kopf etwas hoch, statt hinter die Kacheln zu rutschen.
- **Sprechen an der Klingel (#23):** eine Verbindung für Bild und Mikrofon; mit Home Assistant 2026.11 spricht Casora über Home Assistants eigenen Player.
- **Diagnose** mit anonymem Energie-Abschnitt.

### Behoben
- **Speichern gesperrt nach eigener Karte (#75).**
- **Beschattungsautomatik im Jalousien-Popup (#81):** Der Schalter zeigt den neuen Zustand sofort, ohne das Popup neu zu öffnen.
- **Diagramme in Popups** sind nach dem Zurückgehen von einer Unterseite (Einstellungen, „Details“) wieder da.
- **Licht-Popup in Firefox (#74):** Der letzte Raum-Knopf war unsichtbar.
- **Wetter-Popup (#67, #68):** Werte aller Kurven, Diagramm nach ‹ zurück.
- **Studio „Kachel hinzufügen“ (#71)** und **Bezeichnung des ersten Diagramm-Sensors (#72).**
- **Energie-Prüfung:** kW als W gelesen im Standard-Look, negative Leistung in W auf Badges, leeres Zuhause-Popup mit nur einem Haussensor.
- **Smart Sort:** Eine inaktiv gewordene Kachel konnte zwischen den aktiven stehen bleiben.
- Kleineres: Haustier-Werte liefen am Handy ineinander, „526 Std.“ in Tagen, „vor 3w“ ausgeschrieben, „connected“ übersetzt, das CO₂-Feld zeigt die echte Vorgabe 1800 ppm.

## 26.10.61 – 25.10.2026

Enthält alles aus 26.10.60 und drei Fehlerbehebungen. Wer von 26.10.59 oder älter kommt, bitte zuerst den Hinweis unten lesen.

**Bitte vor dem Update lesen:** Diese Version baut Teile von Casoras Unterbau um, damit Casora in den offiziellen HACS-Store kann. Zurück auf 26.10.59 geht danach nicht.

### Neu
- **Kühlschrank-Karte:** Temperatur je Zone, Sollwerte als Schnellwahl, SuperCool, SuperFrost, Nacht- und Partymodus, offene Tür und Alarme, 24-Stunden-Verlauf je Zone. Für Liebherr (Kern und HACS), Home Connect (Kern, lokal, Alt) und jedes Gerät, das wie ein Kühl- oder Gefrierschrank heißt; das Studio schlägt sie selbst vor.
- **Mähroboter und Kaffeevollautomat sind normale Gerätekarten:** Das Studio schlägt sie vor wie andere Geräte. Der Mäher liest Husqvarna Automower, Gardena, Worx Landroid, Segway Navimow, Ecovacs GOAT und Mammotion (Akku, nächster Start, Messer, Regenpause, Schnitthöhe, Zonen, Parken). Der Kaffeevollautomat liest Home Connect (Kern, lokal, Alt), Miele, De'Longhi, Jura (Bluetooth und WLAN), Melitta, La Marzocco, Philips und eine einfache Steckdose.
- **Velair-Community-Karte (#32):** ein Thermostat mit dem Velair-Zeitplan: an/aus, die Woche, die Zeitfenster von heute und deren Bearbeitung. Dein normales Thermostat bleibt unverändert.
- **Eigenes Popup für eigene Badges (#60):** Ein eigenes Badge kann ein eigenes Popup öffnen, mit Werten, 24-Stunden-Verlauf, Bedienung und eigenen Karten, im Studio zusammengestellt wie bei der Universal-Kachel.
- **Wetter (#56):** die gefühlte Temperatur als zweite Kurve, und im Studio wählst du, welche Werte ins Diagramm kommen (bis zu vier, z. B. Taupunkt oder Böen) und welche Zusatzzeilen das Popup zeigt (Taupunkt, Böen, Bewölkung, Regen, Sonne, UV). Die gefühlte Temperatur braucht eine Quelle, die sie liefert, z. B. Wetter & Warnungen 26.10.10.
- **Frigate: Stream wählbar (#61):** Stream für Kachel und Popup wählen, am Handy standardmäßig der Unterstream, im Popup umschaltbar.
- **Live-Aktivitäten in allen acht Sprachen,** und der Titel zeigt die Geräteart („Saugroboter“), wenn der Gerätename nur der Produktname ist.

### Geändert
- **Updates nur noch über HACS:** Casora installiert nicht mehr selbst. Der Knopf „Installieren“ im Studio lässt HACS das Update laden, und eine Beta installierst du direkt aus ihrer Zeile in der Versionsliste. Releases bringen eine casora.zip mit, HACS lädt damit nur noch die Integration statt des ganzen Repos, und das Update hängt nicht mehr bei 50 %.
- **Private Raumfotos:** Eigene Raumfotos ziehen von /config/www/casora nach /config/casora_photos und werden nur noch angemeldet über signierte Links ausgeliefert. Gespeicherte Dashboards funktionieren weiter.
- **Nichts mehr in deine Konfiguration geschrieben:** Casoras Hilfsskripte sind jetzt Casora-Aktionen, und die Designs kommen aus der Integration statt aus einer Datei im themes-Ordner. Die Design-Wahl im Studio wirkt sofort, steht in deinem Home-Assistant-Profil, und HAs Profil-Auswahl zeigt die Casora-Designs. Alte Casora-Skripte und die alte Theme-Datei entfernt Casora einmal selbst (nur unbenutzt und unverändert), eine Mitteilung sagt, was entfernt wurde.
- **KI nur über Home Assistants öffentliche Schnittstelle:** Casora ruft KI-Aufgaben über ai_task auf und fasst die Clients anderer Integrationen nicht mehr an. Das Modell wird am Gerät erkannt oder im Studio eingetippt.
- **Sichere Textausgabe:** Jeder Name und Text wird maskiert, bevor er ins Dashboard kommt.
- **Aufräumen:** Alte Programmsicherungen des früheren Selbst-Updaters (casora_sicherungen/casora_<version>_<zeit>.zip) werden entfernt, die neueste bleibt. Dashboard-Sicherungen und die Zeitreise bleiben unberührt.

### Behoben
- **Wetterwarnungen in der Glocke (#66):** Antippen öffnet jetzt immer das Warnungs-Popup mit dem Warntext, auch ohne Wetterwarnungs-Kachel auf dem Dashboard. Vorher kam ohne Kachel nur das allgemeine Popup des Sensors („An · seit …“).
- **Studio am Handy:** Gerätefelder mit Entfernen-Knopf zeigen nur noch ein Kreuz. Vorher lag das Kreuz zum Leeren des Werts doppelt daneben.
- **„In Home Assistant öffnen“ am Handy:** Der Eintrag auf der Geräteseite öffnet jetzt auch am Handy den Dialog von Home Assistant. Vorher passierte beim Antippen nichts, nur am Desktop ging es.
- **Beleuchtungs-Badge auf Zuhause (#64):** Tippen klappt die Raum-Badges jetzt auch ohne Home-Assistant-Lichtgruppe über das Haus auf. Vorher zählte das Badge die Lichter der Räume, die Reihe blieb aber verborgen.
- **Updates-Kachel und -Popup:** „Neustart ausstehend“ erscheint jetzt zuverlässig und live, auch in einem Popup, das ohne offene Updates geöffnet wurde, und „Jetzt neu starten“ kommt erst, wenn keine Installation mehr läuft.
- **3D-Drucker-Live-Aktivität:** ein Druck direkt nach dem vorigen zählt jetzt ab seinem eigenen Start statt ab dem alten Auftrag, zeigt beim Vorbereiten nicht mehr die alten 100 % und zeigt die Restzeit, sobald der Drucker sie kennt.
- **Flüssigeres Dashboard in großen Häusern:** Badges hängen nicht mehr an jeder Entität im Haus, und am Handy zeichnet der Raumfilter bei fremden Änderungen nicht mehr rund 30 Karten neu. In einem Haus mit 4.700 Entitäten sank die Zeichenzeit je Zustandsänderung am Desktop von etwa 14 auf 1 ms und am Handy von etwa 19 auf 1 bis 4 ms.
- **Jalousien (#63):** Kachel und Popup zählen und mitteln dieselben Jalousien („4 von 6 geöffnet · Ø 50 %“, „Alle geöffnet · Ø 70 %“); ohne eigene Liste nimmt die Kachel die Mitglieder der Home-Assistant-Gruppe.
- **Medien-Badge (#64):** Antippen öffnet immer das Medien-Popup, laufende Geräte oben; ein Fernseher, der nur an ist, zählt in Badge und Popup gleich.
- **Badges im neuen Raum (#57):** Ein neuer Raum übernimmt die Standard-Badges aus dem gleichnamigen Home-Assistant-Bereich, und am Handy zeigt ein Raum mit nur eigenen Badges seine Badge-Reihe.
- **Diagramm-Karte am Handy (#58):** Sensor-, Zeitraum- und Linie/Balken-Knöpfe reagieren am Handy, nach „Zurück“ ist das Diagramm wieder da, die Sensorwahl bleibt, lange Namen enden mit „…“.
- **Energie (#44):** Verbraucher, deren Zähler in Home Assistant deaktiviert ist, erscheinen nicht mehr.
- **Studio hing beim Hinzufügen einer Kühlschrank-Kachel** in Häusern mit vielen Geräten; jede Kachelart braucht jetzt Millisekunden.
- **Leerer Raum:** Der Hinweis „Noch keine Geräte – im Studio hinzufügen“ flackert nicht mehr.
- **Wiedergabe:** Nach ⏮ springt der Fortschrittsbalken zurück an den Anfang, wenn derselbe Song neu startet, und die Kreise hinter ⏮ und ⏭ sitzen mittig auf ihren Symbolen.
- **Wetterwarnung in der Glocke:** Die DWD-Vorwarnung erscheint nicht mehr als aktuelle Warnung, und die Warnarten werden richtig geschrieben.
- **E-Bike, Kaffee, Mäher, Kühlschrank:** mehrere Zustands- und Zählerfehler aus der Durchsicht dieser Karten.

## 26.10.60 – 25.10.2026

**Bitte vor dem Update lesen:** Diese Version baut Teile von Casoras Unterbau um, damit Casora in den offiziellen HACS-Store kann. Zurück auf 26.10.59 geht danach nicht.

### Neu
- **Kühlschrank-Karte:** Temperatur je Zone, Sollwerte als Schnellwahl, SuperCool, SuperFrost, Nacht- und Partymodus, offene Tür und Alarme, 24-Stunden-Verlauf je Zone. Für Liebherr (Kern und HACS), Home Connect (Kern, lokal, Alt) und jedes Gerät, das wie ein Kühl- oder Gefrierschrank heißt; das Studio schlägt sie selbst vor.
- **Mähroboter und Kaffeevollautomat sind normale Gerätekarten:** Das Studio schlägt sie vor wie andere Geräte. Der Mäher liest Husqvarna Automower, Gardena, Worx Landroid, Segway Navimow, Ecovacs GOAT und Mammotion (Akku, nächster Start, Messer, Regenpause, Schnitthöhe, Zonen, Parken). Der Kaffeevollautomat liest Home Connect (Kern, lokal, Alt), Miele, De'Longhi, Jura (Bluetooth und WLAN), Melitta, La Marzocco, Philips und eine einfache Steckdose.
- **Velair-Community-Karte (#32):** ein Thermostat mit dem Velair-Zeitplan: an/aus, die Woche, die Zeitfenster von heute und deren Bearbeitung. Dein normales Thermostat bleibt unverändert.
- **Eigenes Popup für eigene Badges (#60):** Ein eigenes Badge kann ein eigenes Popup öffnen, mit Werten, 24-Stunden-Verlauf, Bedienung und eigenen Karten, im Studio zusammengestellt wie bei der Universal-Kachel.
- **Wetter (#56):** die gefühlte Temperatur als zweite Kurve, und im Studio wählst du, welche Werte ins Diagramm kommen (bis zu vier, z. B. Taupunkt oder Böen) und welche Zusatzzeilen das Popup zeigt (Taupunkt, Böen, Bewölkung, Regen, Sonne, UV). Die gefühlte Temperatur braucht eine Quelle, die sie liefert, z. B. Wetter & Warnungen 26.10.10.
- **Frigate: Stream wählbar (#61):** Stream für Kachel und Popup wählen, am Handy standardmäßig der Unterstream, im Popup umschaltbar.
- **Live-Aktivitäten in allen acht Sprachen,** und der Titel zeigt die Geräteart („Saugroboter“), wenn der Gerätename nur der Produktname ist.

### Geändert
- **Updates nur noch über HACS:** Casora installiert nicht mehr selbst. Der Knopf „Installieren“ im Studio lässt HACS das Update laden, und eine Beta installierst du direkt aus ihrer Zeile in der Versionsliste. Releases bringen eine casora.zip mit, HACS lädt damit nur noch die Integration statt des ganzen Repos, und das Update hängt nicht mehr bei 50 %.
- **Private Raumfotos:** Eigene Raumfotos ziehen von /config/www/casora nach /config/casora_photos und werden nur noch angemeldet über signierte Links ausgeliefert. Gespeicherte Dashboards funktionieren weiter.
- **Nichts mehr in deine Konfiguration geschrieben:** Casoras Hilfsskripte sind jetzt Casora-Aktionen, und die Designs kommen aus der Integration statt aus einer Datei im themes-Ordner. Die Design-Wahl im Studio wirkt sofort, steht in deinem Home-Assistant-Profil, und HAs Profil-Auswahl zeigt die Casora-Designs. Alte Casora-Skripte und die alte Theme-Datei entfernt Casora einmal selbst (nur unbenutzt und unverändert), eine Mitteilung sagt, was entfernt wurde.
- **KI nur über Home Assistants öffentliche Schnittstelle:** Casora ruft KI-Aufgaben über ai_task auf und fasst die Clients anderer Integrationen nicht mehr an. Das Modell wird am Gerät erkannt oder im Studio eingetippt.
- **Sichere Textausgabe:** Jeder Name und Text wird maskiert, bevor er ins Dashboard kommt.
- **Aufräumen:** Alte Programmsicherungen des früheren Selbst-Updaters (casora_sicherungen/casora_<version>_<zeit>.zip) werden entfernt, die neueste bleibt. Dashboard-Sicherungen und die Zeitreise bleiben unberührt.

### Behoben
- **Beleuchtungs-Badge auf Zuhause (#64):** Tippen klappt die Raum-Badges jetzt auch ohne Home-Assistant-Lichtgruppe über das Haus auf. Vorher zählte das Badge die Lichter der Räume, die Reihe blieb aber verborgen.
- **Updates-Kachel und -Popup:** „Neustart ausstehend“ erscheint jetzt zuverlässig und live, auch in einem Popup, das ohne offene Updates geöffnet wurde, und „Jetzt neu starten“ kommt erst, wenn keine Installation mehr läuft.
- **3D-Drucker-Live-Aktivität:** ein Druck direkt nach dem vorigen zählt jetzt ab seinem eigenen Start statt ab dem alten Auftrag, zeigt beim Vorbereiten nicht mehr die alten 100 % und zeigt die Restzeit, sobald der Drucker sie kennt.
- **Flüssigeres Dashboard in großen Häusern:** Badges hängen nicht mehr an jeder Entität im Haus, und am Handy zeichnet der Raumfilter bei fremden Änderungen nicht mehr rund 30 Karten neu. In einem Haus mit 4.700 Entitäten sank die Zeichenzeit je Zustandsänderung am Desktop von etwa 14 auf 1 ms und am Handy von etwa 19 auf 1 bis 4 ms.
- **Jalousien (#63):** Kachel und Popup zählen und mitteln dieselben Jalousien („4 von 6 geöffnet · Ø 50 %“, „Alle geöffnet · Ø 70 %“); ohne eigene Liste nimmt die Kachel die Mitglieder der Home-Assistant-Gruppe.
- **Medien-Badge (#64):** Antippen öffnet immer das Medien-Popup, laufende Geräte oben; ein Fernseher, der nur an ist, zählt in Badge und Popup gleich.
- **Badges im neuen Raum (#57):** Ein neuer Raum übernimmt die Standard-Badges aus dem gleichnamigen Home-Assistant-Bereich, und am Handy zeigt ein Raum mit nur eigenen Badges seine Badge-Reihe.
- **Diagramm-Karte am Handy (#58):** Sensor-, Zeitraum- und Linie/Balken-Knöpfe reagieren am Handy, nach „Zurück“ ist das Diagramm wieder da, die Sensorwahl bleibt, lange Namen enden mit „…“.
- **Energie (#44):** Verbraucher, deren Zähler in Home Assistant deaktiviert ist, erscheinen nicht mehr.
- **Studio hing beim Hinzufügen einer Kühlschrank-Kachel** in Häusern mit vielen Geräten; jede Kachelart braucht jetzt Millisekunden.
- **Leerer Raum:** Der Hinweis „Noch keine Geräte – im Studio hinzufügen“ flackert nicht mehr.
- **Wiedergabe:** Nach ⏮ springt der Fortschrittsbalken zurück an den Anfang, wenn derselbe Song neu startet, und die Kreise hinter ⏮ und ⏭ sitzen mittig auf ihren Symbolen.
- **Wetterwarnung in der Glocke:** Die DWD-Vorwarnung erscheint nicht mehr als aktuelle Warnung, und die Warnarten werden richtig geschrieben.
- **E-Bike, Kaffee, Mäher, Kühlschrank:** mehrere Zustands- und Zählerfehler aus der Durchsicht dieser Karten.

## 26.10.59 – 24.10.2026

### Neu
- **Diagramm-Kachel (#50):** eine Community-Karte mit dem aktuellen Wert und einer 24-Stunden-Linie auf der Kachel; das Popup zeigt Casoras eigenes Diagramm für 24 Stunden, 7 Tage, 30 Tage oder ein Jahr mit bis zu 4 Reihen, als Linie oder Balken (Umschalter im Popup, Vorgabe im Studio: Automatisch, Linie oder Balken; Zähler wie Energie oder Regen bekommen Balken je Stunde, Tag oder Monat), Höchst- und Tiefstwert mit Uhrzeit und dem Durchschnitt aus der Statistik von Home Assistant. Im Studio stellst du auch ein, mit welchem Zeitraum sich das Popup öffnet. Geht mit jedem Zahlen-Sensor, z. B. CPU-Last, Temperatur, Leistung oder einem Zähler.
- **Universal-Kachel (#52, Forum-Wunsch):** eine Kachel mit Titel, Symbol und einem beliebigen Gerät. Im Studio stellst du ihr Popup aus Werten (bis zu 8 Geräte), einem 24-Stunden-Verlauf, der Bedienung des Geräts und eigenen Karten zusammen. Eine eigene Kachel öffnet beim Antippen endlich etwas.
- **Eigene Badges (#53, Forum-Wunsch):** je Raum und auf Zuhause beliebig viele Badges, jedes aus dem Zustand eines Geräts oder aus einer Vorlage von Home Assistant, mit Symbol, Farbe und Aktion beim Antippen. Neue Option „Badges umbrechen“ statt seitlich zu scrollen, auf Desktop, Tablet und Handy.
- **Im Popup sichtbar (#54):** Bei Popups, die ihre Zeilen selbst sammeln (Raumklima, Batterien), listet das Studio jede Zeile mit einem Schalter. So blendest du aus, was dort nicht hingehört.
- **Fünf neue Sprachen:** Casora spricht jetzt auch Französisch, Italienisch, Niederländisch, Polnisch und Portugiesisch (Dashboard, Studio, Benachrichtigungen, Integrationstexte). Casora folgt der Sprache deines Home-Assistant-Profils; die Live-Aktivitäten am Handy bleiben für diese fünf vorerst Englisch.
- **Wetterwarnung vom DWD (#55):** Die Wetterwarnung-Kachel nimmt den Sensor „aktuelle Warnstufe“ der Integration Deutscher Wetterdienst Weather Warnings, neben NINA, Meteoalarm und Warnwetter. Kachel, Popup und Glocke lesen die Warnungen aus seinen Attributen; das Studio schlägt den Sensor automatisch vor.

### Behoben
- **Raumklima im Garten (#54):** Eine Raumklima-Kachel in einem Raum zeigte alle Innenräume. Sie folgt jetzt ihrem Raum: nur dessen Werte, draußen nur die Außenluft, und ein Raum ohne Klimasensoren sagt das.
- **Haus-Licht ohne Lichtgruppe:** Ohne eine „alle Lampen“-Gruppe in Home Assistant zählte das Beleuchtungs-Badge auf Zuhause höchstens 10 Lichter, das Haus-Popup hatte keine Raumleiste und der Hauptschalter fragte nicht. Das Badge folgt jetzt den Räumen und zählt jedes Licht, das Popup zeigt die Räume, und „Alle N Lichter ausschalten?“ fragt vorher. Bestehende Dashboards werden beim Öffnen des Studios umgestellt.
- **Räume mit kyrillischen Namen (#51):** Alle solchen Räume bekamen dieselbe Adresse, nur einer ließ sich öffnen. Sie bekommen jetzt eine eigene Adresse; gespeicherte Dashboards repariert das Studio beim Öffnen.
- **E-Bike-Kachel mit der aktuellen Bosch-eBike-Integration (Forum-Meldung):** Seit Version 1.18 benennt die Integration ihre Entitäten in der Sprache deines Home Assistant, Casora kannte nur die alten englischen Namen, deshalb zeigte das Popup nur Diebstahl und einen leeren Service. Casora findet das Rad jetzt über sein Gerät und liest jeden Wert über seinen Schlüssel; der Service-Countdown wird aus Datum und Kilometerstand gerechnet, wenn die Integration nur die liefert. Der Popup-Titel ist der Gerätename des Rads.
- **Energie auf Zuhause (#44):** Ein neu eingeschaltetes, leeres Energie-Badge übernimmt jetzt ebenfalls die Energie-Einstellungen von Home Assistant. Sind im Energie-Dashboard von Home Assistant unter „Einzelne Geräte“ Verbraucher eingetragen, zeigt das Popup genau diese statt der automatischen Top 5. Die Akku-Zeile zeigt den Ladestand („Lädt · 78 %“), wenn der Akku einen Prozent-Sensor hat.
- **Klingel, Sprechen (#23):** Bleibt die Sprechverbindung ein paar Sekunden still, beendet die Karte sie und versucht es einmal von selbst neu.
- **Studio-Handyvorschau:** Eine Raum-Kachel mit derselben Lampe wie die Licht-Kachel auf Zuhause zeigte auf die Kachel von Zuhause.
- **Speiseplan-Wochenleiste:** In der Woche der Zeitumstellung stand statt Montag ein zweiter Sonntag.

## 26.10.58 – 23.10.2026

### Neu
- **Casora auf Spanisch:** Dashboard, Studio und Einrichtung gibt es auf Spanisch (die Sprache folgt Home Assistant).
- **Warum gewählt:** Im Studio steht unter einem Wert, den Casora selbst gewählt hat, jetzt der Grund, z. B. „Automatisch gewählt: der Name enthält ‚Hausbedarf‘“, „aus dem Energie-Dashboard“ oder „Automatisch gefunden am selben Gerät (Home Connect)“. So fällt eine falsche Wahl sofort auf.
- **Energie aus dem Energie-Dashboard von Home Assistant:** Wer dort Leistungssensoren für Netz, Solar und Akku eingetragen hat, bekommt sie jetzt zuerst im Energie-Badge auf Zuhause. Mit nur dem Netz zeigt es diesen Sensor, mit Solar oder Akku den Hausverbrauch als Netz + Solar + Akku. Das Popup zeigt „Woher kommt der Strom“ mit Netz, Solar und Akku, die Energie-Popups nutzen diese Sensoren auch ohne Unter-Badges. Ein Wechselrichter, der nachts schläft, zählt als 0 W. Nur wenn dort nichts eingetragen ist, sucht Casora weiter nach Namen. Ein selbst gewählter Sensor wird nie ersetzt.
- **Diagnose kopieren:** Studio → ⋯ → Hilfe → „Diagnose kopieren …“ sammelt Zahlen, Versionen und Integrationen (keine Namen von Geräten, Räumen oder Personen) für ein GitHub-Issue, „Problem melden“ öffnet ein neues Issue mit einem Feld dafür.
- **Miele-Geschirrspüler** werden erkannt.

### Behoben
- **Später hinzugekommene Lampen** in Home Assistant erscheinen jetzt auch im Beleuchtungs-Badge des Raums.
- **Erste Einrichtung:** Wer eine Klingel oder Kaffeemaschine hat, bekommt in „Was soll aufs Dashboard?“ die passende Kachel angeboten.
- **„Neu beginnen“:** Der Filter für Status-LEDs wirft keine echten LED-Streifen mehr raus.
- **Studio-Vorschau:** Ein Raum nur mit Thermostat bekommt kein Klima-Badge mehr.
- **Kaffee-Kachel:** Beim Anlegen werden nur echte Kaffeemaschinen vorgeschlagen (auch De'Longhi und Krups), keine Thermometer oder Steckdosen.
- **Räume mit kyrillischen Namen (#51):** Alle solchen Räume bekamen dieselbe Adresse, nur einer ließ sich öffnen. Kyrillische Raumnamen bekommen jetzt eine eigene Adresse; so gespeicherte Dashboards repariert das Studio beim Öffnen (einmal speichern).
- **Studio-Handyvorschau:** Eine Raum-Kachel mit derselben Lampe wie die Licht-Kachel auf Zuhause zeigte auf die Kachel von Zuhause; Tippen öffnete die falsche Kachel.
- **Speiseplan-Wochenleiste:** In der Woche der Zeitumstellung stand statt Montag ein zweiter Sonntag mit dem Rezept vom Sonntag.
- **Klingel, Sprechen (#23):** Die Karte schaltet erst auf den Ton der Sprechverbindung um, wenn dort echter Ton ankommt; Stille schaltet den Player nicht mehr stumm. Mehr Angaben zur Fehlersuche in der Browser-Konsole.
- **Home Connect aus HACS:** Waschmaschinen, Trockner und Geschirrspüler von Home Connect Alt wurden nie erkannt. Home Connect Alt und Home Connect Local werden jetzt erkannt.
- **Geschirrspüler-Vorschläge:** Das Studio schlägt einen Backofen oder eine Kaffeemaschine von Home Connect nicht mehr als Geschirrspüler vor, in jeder Sprache.
- **Die zweite Kartenansicht eines Saugroboters** wird nicht mehr als Überwachungskamera vorgeschlagen.
- **Studio-Felder finden, was die Kachel findet:** Geschirrspüler, Waschmaschine/Trockner (z. B. SmartThings, Miele), Saugroboter und 3D-Drucker nutzen im Studio dieselbe Erkennung wie ihre Kacheln.
- **Live-Aktivitäten für Dreame- und Ecovacs-Saugroboter** bekommen Fläche, Dauer und Fortschritt.

## 26.10.57 – 23.10.2026

### Behoben
- **Energie auf Zuhause (#44):** Der Hausverbrauch ist nie ein Spitzen-, Mittel- oder Zeitraumwert (z. B. „Netzbezugs-Spitze heute“, „Grundlast“, „Überschuss letzte Stunde“ einer PV-Auswertung) und nie die Erzeugung eines Wechselrichters: SMA nennt seine aktuelle Erzeugung „Grid power“, Casora behandelt sie jetzt als Solar. Ein Stromzähler ohne Umlaut in der Entitäts-ID (`stromzahler`) wird erkannt. Ein Haussensor, den Casora selbst gewählt hat und der nicht mehr passt, wird beim Öffnen des Studios neu gewählt. Wird der Haussensor im Studio gelöscht, zeigt Zuhause die Summe der Räume, statt das Badge auszublenden.
- **Energie-Popup „Woher kommt der Strom“:** SMA „Grid power“ zählt als Solar, der SMA-Energiezähler als Netz, ein Stromzähler (`stromzahler`) als Netz.
- **Klingel: Sprechen (#23):** Der Ton der Sprechverbindung wird nur genutzt, solange dort wirklich Ton ankommt, sonst bleibt der Player hörbar (26.10.56 wurde still, wenn die Sprechverbindung keinen Ton brachte). In der Browser-Konsole stehen Zeilen mit `casora klingel` zur Diagnose.

## 26.10.56 – 23.10.2026

### Behoben
- **Klingel: Sprechen (#23, Vorab-Fix):** Wer mithört und spricht, hört die Klingel jetzt über die Sprechverbindung selbst, der Ton bricht beim Sprechen nicht mehr weg. Nach „Beenden“ kommt der Player mit Ton zurück. Das Mikrofon regelt seine Lautstärke nicht mehr selbst, die mitten im Satz schwankte.
- **Helfer-Skripte nicht angelegt:** Casora verlässt sich nicht mehr darauf, die Zeile `script: !include scripts.yaml` in der configuration.yaml zu erkennen. Es trägt seine vier Skripte ein, lädt die Skripte neu und prüft, ob Home Assistant sie angelegt hat; nur wenn nicht und die Zeile wirklich fehlt, stellt es scripts.yaml wieder her. Schon vorhandene Einträge schreibt es nicht doppelt.

## 26.10.55 – 23.10.2026

### Behoben
- **Energie auf Zuhause (#44):** Zuhause zeigt nicht mehr den Gesamtsensor eines einzelnen Geräts oder Raums als Hausverbrauch. Eine Messklemme gilt auch einphasig als Haussensor (am Gerät nichts zu schalten, dazu Rückspeisung, Spannung mit Leistungsfaktor oder ein Zähler-Modell) und nie als Raumleistung oder Summand. Ohne echten Haussensor (Hausverbrauch, Netz oder Zähler) zeigt Zuhause die Summe der Räume, also dieselben Werte wie die Raum-Badges, und geht mit, wenn sich die Räume ändern. Ein selbst gewählter Sensor wird nie ersetzt. Bestehende Dashboards: Studio einmal öffnen und speichern, dann ist eine falsche Auswahl korrigiert. Die automatische Liste im Popup heißt jetzt „Top 5 Verbraucher“.
- **Sicherheit auf Zuhause (#39):** Neben Kameras, Schlössern oder Alarm im Badge zeigt die Unter-Reihe jetzt auch „Türen“ und „Fenster“ mit den Türen und Fenstern des Hauses; ein Tipp öffnet die Liste. Weg bleibt nur die Art, die das Badge selbst einträgt; Rauch- oder Wassermelder im Badge blenden sie nicht mehr aus, neue Kontakte erscheinen ohne Neuladen.
- **Geschirrspüler mit Home Connect aus Home Assistant (#48):** Die Restzeit kommt aus der Endzeit (war „33:46 Std. übrig“). Aktives und gewähltes Programm, Tür, Fortschritt und Abbrechen werden selbst gefunden; im Studio lassen sich Programm (Select) und Tür (Sensor) auch von Hand wählen. Programmnamen sind lesbar.
- **KI über OpenRouter oder Ollama:** KI-Aufgaben dieser Integrationen werden erkannt (Modell anders gespeichert, Anbieter davor), KI-Funktionen und KI-Kachelarten laufen damit.
- **Hinweis zu den Helfer-Skripten:** Der Hinweis verschwindet, sobald alle Helfer und Skripte da sind, und nennt die Zeile `script: !include scripts.yaml` nur noch, wenn sie wirklich fehlt.

## 26.10.54 – 22.10.2026

### Behoben
- **Player in der Studio-Vorschau:** In Casora, Casora Glas und Casora Nebel zeigte die Vorschau an der Welle wieder den alten Player, sobald im Dashboard nichts lief, ein Player länger pausiert war oder die Dashboard-Skripte noch luden. Jetzt zeigt sie immer den Player des Dashboards. Läuft dort nichts, fehlen Welle und Player auch in der Vorschau, am Handy die „Aktuelle Wiedergabe“.

## 26.10.53 – 22.10.2026

### Behoben
- **Sicherheit auf Zuhause am Tablet und Desktop (#39):** Ohne eigene Einträge zählte das Badge Sicherheit auf Zuhause die Türen und Fenster des Hauses nur am Handy, am Tablet und Desktop fehlte es ganz. Jetzt erscheint es auf allen Geräten. Ohne eigene Einträge öffnet ein Tipp die Liste aller Türen und Fenster, statt eine leere Zeile aufzuklappen oder am Handy ins Leere zu filtern. Das Studio zeigt im Badge, wie viele Türen und Fenster automatisch erkannt sind.
- **Zurück zur Leuchtenliste nach „Weitere Einstellungen“ (#43):** Öffnete man eine Leuchte aus der Beleuchtungsliste, dann „Weitere Einstellungen“ und ging wieder zurück, fehlte in der Leuchte der Pfeil zurück zur Liste. Er bleibt jetzt erhalten.

## 26.10.52 – 22.10.2026

### Neu
- **Pflanzenmonitor Plus:** Casora erkennt die Pflanzen von Pflanzenmonitor Plus wie die des Plant Monitor. Pflanzen-Kachel, Pflanzen-Popup mit Messwerten und Grenzwerten, Pflanzen-Doktor, Hinweise in der Glocke, Kachelvorschläge und der Import im Studio funktionieren mit beiden. Lüften und Raumklima lassen die Pflanzensensoren aus. Mit dem Plant Monitor bleibt alles wie bisher.

### Behoben
- **Studio: Badges in der Handy-Vorschau zu hoch, Personen-Badge niedriger als die anderen (#41):** Im Look Casora zeigte die Handy-Vorschau die Badges höher als auf dem Handy, und das Personenbild war kleiner als die Farbkreise daneben. Jetzt haben alle Badges die Maße vom Handy, und das Bild einer Person ist so groß wie ein Farbkreis, auch in der Desktop-Vorschau.

## 26.10.51 – 22.10.2026

### Behoben
- **Handy: Personen-Badge auf Zuhause setzte den Filter statt das Popup zu öffnen (#40):** Mit „Personen als eigene Badges“ oder nur einer ausgewählten Person zeigte das Badge am Handy zwar den Namen, Antippen wechselte aber in die Ansicht „Personen“. Jetzt hat am Handy wie am Desktop jede Person ihr eigenes Badge, und Antippen öffnet ihr Popup. Bei zwei oder mehr Personen ohne den Schalter bleibt das Sammel-Badge mit dem Filter.
- **Studio: Personen-Badge fehlte in der Handy-Vorschau (#41):** Mit „Personen als eigene Badges“ oder nur einer Person fehlte das Badge oben auf Zuhause in der Handy-Vorschau. Jetzt steht es dort wie auf dem Handy. Auch Klima mit einzelnen Werten zeigt die Handy-Vorschau wie das Handy als ein Badge.

## 26.10.50 – 21.10.2026

### Behoben
- **Jalousie: Pfeil ohne Funktion in der Detailansicht (#35):** Tippte man im Jalousien-Popup eine einzelne Jalousie an, stand rechts noch einmal genau diese Jalousie mit „›“, und Antippen öffnete nur dasselbe Popup. Jetzt zeigt die Detailansicht Position und Voreinstellungen ohne diese Zeile; ist eine Beschattungsautomatik eingerichtet, steht rechts die Automatik. Das gilt auch für Kacheln mit nur einer Jalousie.
- **Beleuchtung: erste Leuchte und Leuchten mit Raum-Kachel öffneten ihre Detailansicht nicht (#37):** Ohne Lichtgruppe in Home Assistant öffnete die erste Leuchte der Liste wieder dasselbe Popup, und eine Leuchte aus einem Raum mit mehreren Leuchten öffnete die Liste dieses Raums statt ihrer Detailansicht. Jetzt öffnet jede Leuchte ihre eigene Detailansicht. Das gilt ebenso für Jalousie- und Schloss-Gruppen.
- **Beleuchtung: Leuchte ohne eigene Kachel öffnete das Raum-Popup ihres Badges (#37):** Jetzt öffnet sie ihre Detailansicht. Im Popup genau einer Leuchte öffnet die eigene Zeile nicht noch einmal dasselbe Popup.
- **Schloss-Gruppe: Schloss-Zeile öffnete wieder die Gruppe:** Jede Zeile öffnet jetzt ihr Schloss.
- **Leuchtengruppe mit eigener Tippaktion öffnete die Geräteseite:** Hat eine Kachel eine eigene Tippaktion (z. B. „Mehr-Infos“), öffnet die Zeile in einer Liste trotzdem das Licht-Popup und nicht die Geräteseite ohne Steuerung.
- **Kalender-Kachel zeigte versteckte Kalender (#38):** Ohne eigene Auswahl im Studio bleiben Kalender, die in Home Assistant versteckt sind, draußen – wie im Kalender von Home Assistant.
- **Sicherheit: Fenster oder Tür öffnete alle Türen und Fenster (#39):** Ein einzelnes Fenster und eine einzelne Tür öffnen ihre eigene Seite, auch aus der Glocke. Ein Badge für die Türen oder Fenster eines Raums zeigt nur diese, über die volle Breite und mit dem Titel „Fenster“ bzw. „Türen“.
- **Sicherheit auf Zuhause ohne Türen und Fenster (#39):** Das Badge auf Zuhause zählt jetzt alle Türen und Fenster im Haus mit.
- **Wetterwarnung in der Glocke immer rot:** Die Glocke zeigt Warnungen in der Farbe der Kachel je Stufe (gelb, orange, rot, lila). Die Kachel erkennt eine extreme Warnung jetzt auch als solche.
- **Studio: Karussell-Seite verlor Kachelart und Popup:** Eine Seite für ein Gerät, das im Raum schon eine Kachel hat, übernimmt diese Kachel (z. B. Fußbodenheizung mit Temperaturverlauf).

## 26.10.49 – 21.10.2026

### Behoben
- **Warnungen-Popup wirkte wie ein Popup im Popup:** Die Warnung stand als schmale Karte mittig im breiten Popup, rundherum blieb viel Fläche leer. Jetzt nutzt sie die ganze Breite, und mehrere Warnungen stehen auf großen Bildschirmen nebeneinander statt untereinander.

## 26.10.48 – 21.10.2026

### Behoben
- **Thermostat-Kachel zeigte „An“ zwischen zwei Zahlen:** Am Ziel stand „22,2° · An · 22°“, und welche Zahl was ist, war nicht zu erkennen. Jetzt steht dort „22,2° · Ziel 22°“, beim Heizen „22,2° · Heizt auf 22°“. Auf schmalen Kacheln wie am Handy wird daraus „22,2° · Heizt“ statt „22,2° +1“, das Wort bleibt also sichtbar. Mit einem Zielbereich heizt sie auf die untere und kühlt auf die obere Grenze. Beide Popups sagen jetzt dasselbe, und das Kachel-Popup zeigt bei Kühlen, Automatik, Entfeuchten und Nur Lüfter nicht mehr den rohen Modus („cool“).
- **Saugroboter: Tank- und Stationshinweise bei Dreame (#33):** Wenig oder kein Frischwasser, ein voller oder fehlender Schmutzwassertank, ein fehlender Staubbeutel und wenig Reinigungsmittel erscheinen jetzt im Popup, wie bei Roborock.
- **Saugroboter: weitere Verschleißteile bei Dreame (#33):** Räder, Wasserauslassfilter und der Schmutzwassertank im Roboter, jeweils mit Reset-Taste. Teile, die der Roboter in Tagen zählt, zeigen „noch 3 Tage“ statt Stunden.
- **Saugroboter: Hinweis unter dem Fehler (#33):** Unter dem Grund zeigt das Popup auch den Hinweis der Integration, bei Dreame zum Beispiel „Möglicherweise ist der Roboter blockiert oder steckt fest.“
- **Saugroboter-Zustände:** Raum- und Zonenreinigung, Kantenreinigung, Kartierung und Fernsteuerung haben bei Dreame eigene Bezeichnungen, und ein Roboter auf dem Rückweg zum Dock zeigt „Kehrt zurück“ statt des rohen Worts.

## 26.10.47 – 21.10.2026

### Behoben
- **Kalender-Kachel ließ sich nicht hinzufügen (#31):** Kalender-Kachel und Popup gab es, aber „Kachel hinzufügen“ im Studio bot sie nicht an. Jetzt steht „Kalender“ in der Liste. Welche Kalender sie zeigt, mit Namen und Farben, stellst du unter Einstellungen → Kalender ein; die Seitenleiste der Kachel führt dorthin.
- **Ausgeblendete Badges blieben am Handy sichtbar:** Ein im Studio ausgeschaltetes Badge (zum Beispiel Energie) verschwand am Desktop, blieb aber auf der Startseite am Handy. Die Startseite folgt jetzt den Schaltern des Desktops und „Wer sieht das?“, sofort und ohne erneutes Speichern.
- **„Wer sieht das?“ wirkte beim Energie-Badge nicht:** Es gilt jetzt auch für das Energie-Badge wie für die anderen, am Desktop und am Handy.
- **Studio-Vorschau: Tag und Nacht wechselten nur das Foto:** Mit dem Schalter über der Vorschau wechseln jetzt auch Kacheln, Badges, Leiste, Player und die Popup-Vorschau zwischen hell und dunkel, egal in welchem Modus Home Assistant steht.
- **Studio-Vorschau zeigte einen alten Player:** An der Welle zeichnete die Vorschau den Player noch wie Anfang Oktober. Jetzt zeigt sie, was das Dashboard zeigt: die Cover-Bühne im Fenster der Welle und am Handy die Cover-Streifen.
- **Thermostat-Kachel ohne ihren Temperatursensor (#32):** Der im Studio eingestellte Sensor erschien nur im Popup. Die Kachel stellt die Raumtemperatur jetzt voran, zum Beispiel „21,3° · Heizt auf 24,5°“.
- **Überschrift über deinen eigenen Popup-Karten (#32):** Die Überschrift wird schon beim Tippen übernommen, nicht erst beim Verlassen des Feldes, die Vorschau zeigt sie also sofort, und sie bleibt über den Karten.
- **Saugroboter zeigte „error“ ohne Grund (#33):** Das Popup zeigte „error“ und nicht, warum. Jetzt steht dort „Fehler“ und der Grund vorn, auch auf der Kachel, zum Beispiel bei Dreame „Der Roboter steckt fest oder kann nicht vorwärts fahren“ in der Sprache deines Home Assistant. Ohne Fehler erscheint nichts zusätzlich.
- **Saugroboter über Roborock hinaus:** Das Saugroboter-Popup findet jetzt auch bei Dreame-Robotern Fortschritt, gereinigte Fläche, Reinigungsdauer, Ruhezeiten, Trocknungsrestzeit, Reinigungs-, Wasser- und Wischmodus, Absaugmodus, Verlauf, Summen, Verschleißteile und ihre Reset-Tasten, und vieles davon auch bei Ecovacs und iRobot Roomba. Zeiten werden in der Einheit gelesen, die der Roboter meldet.
- **Reihenfolge der Badges am Handy:** In Zeilen mit zweiter Zeile („4 festgelegt“) stehen Symbol, Schalter und Pfeil wieder mittig statt oben.

### Geändert
- **Kalender hat eine eigene Seite in den Einstellungen:** Die Kalender sind von „Haus & Geräte“ auf die neue Seite „Kalender“ umgezogen, auch im Einstellungsmenü und in der Suche.

## 26.10.46 – 20.10.2026

### Behoben
- **Community ließ sich nicht scrollen:** Am Handy und auf kleineren Bildschirmen war die Community-Seite oben und unten abgeschnitten, Titel, „Kartenwunsch einreichen …“ und „Schließen“ waren nicht erreichbar. Jetzt bleiben Kopf und „Schließen“ stehen, und nur die Liste der Karten scrollt. Auch andere lange Dialoge im Studio passen jetzt auf den Bildschirm.
- **Community-Karten ohne Rahmen:** Die Einträge der Liste lagen in einem ungewollten Kasten.
- **Letzter Wechsel fehlte im Verlauf:** In der Messwert-Seite eines Popups fehlte ein gerade erfolgter Zustandswechsel manchmal in „Änderungen“ und „Verlauf“, bis sich der Zustand wieder änderte. Home Assistant speichert den Verlauf erst nach einigen Sekunden; Casora lädt jetzt so lange nach, bis der Wechsel da ist.

### Geändert
- **Community am Handy:** Im Studio am Handy fehlte der Weg zur Community, außer ganz unten in „Kachel hinzufügen“. Jetzt steht „Community-Karten …“ im ⋯-Menü.
- **„Als Nächstes“ entfernt:** Die Karte mit drei Schritten in „Inhalt“ gibt es nicht mehr.

## 26.10.45 – 20.10.2026

### Behoben
- **OK und Speichern in Popups von Home Assistant am Handy abgeschnitten:** Seit der Installation von Casora begannen Popups von Home Assistant selbst (Einstellungen, Reparaturen, Integration hinzufügen) in der App und im Handy-Browser rund 110 px zu tief, die Knöpfe unten lagen außerhalb des Bildschirms. Casora verschiebt jetzt nur noch Popups auf dem Dashboard und im Studio, und nie solche, die den Bildschirm füllen.
- **Nach dem Entfernen bleiben keine Skripte zurück:** Wird die Integration gelöscht, trägt sie jetzt auch ihre Dashboard-Ressourcen aus, nicht nur ihre Theme-Datei. Vorher konnte die App das alte Skript weiter ausführen, bis sie neu installiert wurde.

## 26.10.44 – 20.10.2026

### Behoben
- **Haustier-Popup: Licht und Ton zeigten nicht, dass sie an sind (#25):** Die Knöpfe Licht und Ton lasen ihren Zustand aus einem älteren Stand als Live-Tracking. War das Licht in Home Assistant an, blieb der Knopf aus, bis sich etwas anderes änderte. Jetzt zeigen alle drei Knöpfe ihren Zustand sofort.
- **Haustier-Popup: Licht, Ton und Live-Tracking taten im Energiesparmodus nichts (#25):** Tractive schaltet diese Schalter im Energiesparmodus ab, und Home Assistant übergeht einen Tipp darauf ohne Meldung. Die Knöpfe sind dann gedimmt, und darunter steht, warum.

## 26.10.43 – 20.10.2026

### Geändert
- **Abfall-Popup zeigt den Monatskalender jetzt von Anfang an:** „Kalender im Abfall-Popup“ (Einstellungen → Haus & Geräte → Abfall) ist jetzt standardmäßig eingeschaltet, auch in bestehenden Installationen. Wer ihn nicht möchte, schaltet ihn dort aus.

### Behoben
- **Design „Weich“: drei Farben des Players und des Handy-Menüs wirkten nicht:** Die Fortschrittsleiste des Players, ihr aktiver Punkt und die aktive Schrift im Handy-Menü bekommen wieder ihre vorgesehene Farbe.
- **Haustier-Kachel: Feld „Tier“ blieb leer, kein Tracker gefunden (#25):** Home Assistant markiert jeden Tracker (Handy, Router, Tractive …) als Diagnose-Entität, und Casora blendete Diagnose-Entitäten in Gerätelisten aus. Tracker erscheinen jetzt wieder im Feld „Tier“, als Vorschlag beim Anlegen, unter „Was soll aufs Dashboard?“, in den Anwesenheits-Feldern der Personen-Badges und bei „Mit KI vervollständigen“. Ein Tipp auf die Handy-Zeile im Personen-Popup öffnet wieder die Geräteseite statt des Verlaufs, und auf der Geräteseite steht der Tracker wieder unter „Gehört dazu“.
- **Studio: Gerätefeld holt seine Liste beim Öffnen neu:** Kommen Geräte erst nach dem Zeichnen des Inspektors (z. B. kurz nach einem Neustart), erscheinen sie ohne die Kachel neu zu wählen; getippter Text wird nicht mehr als Gerät gespeichert.
- **Licht-Popup der Kachel „Beleuchtung“ auf „Zuhause“ hieß wie der Raum der ersten Leuchte (#30):** Ohne Lichtgruppe über alle Leuchten stand im automatisch eingerichteten Dashboard z. B. „Ankleide“ über allen Leuchten des Hauses. Das Popup heißt jetzt „Beleuchtung“, ohne Raum-Etikett, und die Liste „Leuchten“ statt „Leuchten im Raum“ – auch in bestehenden Dashboards. Raum-Kacheln behalten ihren Raum, ein eigener Popup-Titel geht weiter vor.
- **Abfall mit Waste Collection Schedule (#27):** Tonnen heißen ohne den Ort davor („Grüne Tonne“ statt „<Ort> Grüne Tonne“), wenn das Gerät in Home Assistant auf den Ort umbenannt ist. Die Kachel zählt die Tage jetzt auch bei den Standard-Sensoren („on Thu, 12.11.2026“) statt „Keine Daten“ zu zeigen. Ein eingestellter Abfallkalender, den es nicht mehr gibt, wird durch den erkannten ersetzt, und ein nicht erreichbarer Kalender wird nicht mehr bei jedem Zeichnen neu abgefragt. Im Studio fällt eine Tonne ohne Namen beim Speichern nicht mehr weg, und der Schalter „Kalender im Abfall-Popup“ steht zusätzlich in den Popup-Einstellungen der Abfall-Kachel.
- **Haustier-Kachel: Tier im Feld „Tier“ nicht zu finden (#25):** Home Assistant benennt den Tractive-Tracker nach der Hardware („Tracker 1A2B3C4D“, auf Spanisch „Rastreador …“), den Namen des Tiers trägt nur ein zweites Gerät dahinter. Die Suche nach dem Tiernamen ergab deshalb „Keine Treffer“. Das Studio zeigt Tractive-Tracker jetzt mit dem Namen des Tiers – im Feld „Tier“ (darunter der Tracker), beim Anlegen der Kachel, im Kachelnamen und unter „Was soll aufs Dashboard?“ – und die Suche nach dem Tiernamen findet sie.

## 26.10.42 – 20.10.2026

### Behoben
- **Haustier-Kachel zeigte „Gerät fehlt“ (#25):** Eine neue Haustier-Kachel hat ihren Tractive-Tracker nicht selbst gewählt, und das Feld „Tier“ listete alle Tracker (Handys, Router), während Tractive seinen Tracker nur nach dem Tier benennt. Die Kachel findet den Tractive-Tracker jetzt selbst, und das Feld „Tier“ zeigt nur Tractive-Tracker.
- **Klingel: Mithören schaltete sich selbst ab (#23):** Beim Mithören konnte ein kurzer Neuaufbau des Streams den Knopf „Mithören“ nach ein paar Sekunden ausschalten, und ein erneuter Tipp zeigte den Knopf an, aber ohne Ton. Die Karte schaltet jetzt nur noch stumm, wenn der Browser den Ton wirklich verweigert, und erneutes Mithören baut einen Player mit Ton auf.

## 26.10.41 – 19.10.2026

### Neu
- **Haustier-Kachel (Tractive):** Neue Community-Karte aus Kartenwunsch #25. Die Kachel zeigt, wo dein Tier ist, wie weit es von zuhause weg ist und den Akku des Trackers, mit „Live“, solange Live-Tracking läuft. Das Popup zeigt die Karte, Knöpfe für Live-Tracking, Ton und Licht, den Tracker-Zustand, die Aktivität von heute gegen das Tagesziel mit Ruhe und Schlaf und die Orte der letzten Tage. Hinzufügen unter Studio → Community-Karten.

### Behoben
- **Abfallkalender ohne Tonnen-Sensoren (#27):** Liefert Waste Collection Schedule nur einen Kalender, baut Casora die Tonnen jetzt aus dessen Terminen (je Termintitel eine Tonne, Farbe aus der Art oder einem Farbwort wie „Grüne Tonne“). Die Kachel meldet nicht mehr „Keine Tonnen gefunden“, das Popup zeigt die Abholtage.
- **Wetter-Popup zeigte den Taupunkt als Temperatur (#28):** Bei einer Wetterstation, die auch den Taupunkt meldet, konnte der Reiter „Temperatur“ den Taupunkt zeigen. Taupunkt, gefühlte Temperatur, Hitzeindex, Windchill und Tages-Min/Max zählen jetzt nur, wenn es draußen keinen echten Temperatursensor gibt.
- **Fehlende Lampen nach dem Einrichten:** Lampen hinter einem Hub (Hue-Bridge, Zigbee, Matter) wurden beim Einrichten eines Dashboards und im Geräte-Assistenten übersprungen. Jetzt werden sie gefunden. Ein Gerät mit mehreren Lampen (Dimmer mit zwei Kanälen, WLED) bekommt je Lampe eine Kachel, jeweils im Raum ihres eigenen Bereichs, und das Licht von Deckenventilator oder Garagentor wird zusätzlich angeboten. Eine Lampe, deren Strom-Sensor schon in der Energie-Liste des Raums steht, gilt nicht mehr als verwendet. Das Beleuchtungs-Badge zählt jetzt alle zehn Lampen eines Raums statt acht.
- **„Was soll aufs Dashboard?“ im Studio:** Tasten und Schalter von Mähroboter, Kaffeemaschine oder Haustier-Tracker stehen nicht mehr zusätzlich einzeln neben ihrer Karte. Die Liste bricht nicht mehr ab, wenn eine andere Integration ihre Auswahl als Text statt als Liste meldet.

## 26.10.40 – 19.10.2026

### Behoben
- **Nachtfoto ersetzte das Tagfoto:** Im Studio landete „Eigenes hochladen“ beim Raumfoto immer auf dem Platz „Tag“; ein danach hochgeladenes Nachtfoto überschrieb so das Tagfoto. Der Knopf fragt jetzt zuerst „Tag“ oder „Nacht“, und das Foto landet genau dort. Klicken oder Ziehen direkt auf einen Platz funktioniert wie bisher.

## 26.10.39 – 18.10.2026

### Behoben
- **Keine Programmphase bei Home Connect Local** ([#24](https://github.com/SH1FT-W/casora/issues/24)): Waschmaschinen und Trockner über `homeconnect_ws` melden die Phase unter einem eigenen Sensor (`laundry_process_phase` bzw. `dryer_process_phase`). Casora findet ihn jetzt; Popup und Live-Aktivität zeigen jetzt Waschen, Spülen, Schleudern usw.

## 26.10.38 – 18.10.2026

### Behoben
- **Diagramme endeten am verzögerten Mittel:** Verläufe über 7 und 30 Tage (z. B. Bodenfeuchte im Pflanzen-Popup) kommen aus der Langzeitstatistik, die bis zu einer Stunde hinterherhinkt und sechs Stunden mittelt. Frisch gegossen stand oben 77 %, die Linie endete aber bei etwa 49 % und die Skala bei 50. Jetzt endet die Linie am aktuellen Wert, und die Skala passt sich an.

## 26.10.37 – 18.10.2026

### Behoben
- **Live-Aktivitäten, Saugroboter:** Nach der Reinigung kam „Fertig“ zweimal mit Ton und dazwischen „Mopp waschen“, weil der Sauger kurz lädt und danach den Mopp wäscht. Jetzt wartet Casora, bis der Sauger 90 Sekunden in der Station ruht, und meldet genau ein „Fertig“. Mopp waschen, Staub entleeren und Andocken nach „Fertig“ (auch nach einem HA-Neustart) ändern nichts mehr, ein Abdocken ohne Reinigung und unbekannte Zustände (z. B. Trocknen) starten keine Aktivität.
- **Live-Aktivitäten, Geschirrspüler:** „Fertig“ verschwand nach einer Minute, weil Home Connect kurz nach dem Ende auf „Bereit“ springt. Jetzt bleibt es die eingestellte Fertig-Dauer stehen.
- **Live-Aktivitäten, Waschmaschine/Trockner:** Ein kurzer Stromstoß nach dem Ende (z. B. Knitterschutz) löste ein lautes „Läuft“ oder ein zweites „Fertig“ aus. Erst „läuft“ zählt jetzt als neuer Lauf.
- **Live-Aktivitäten, Startzeitvorwahl:** Ohne Startzeit vom Gerät stand dort die Endzeit. Die Startzeit erscheint sofort und wandert nicht mehr mit jeder Aktualisierung nach hinten.
- **Live-Aktivitäten, Programmende während eines HA-Neustarts:** „Fertig“ kommt danach mit Ton statt leise.
- **Live-Aktivitäten, hängende Aktivitäten:** Verschwindet ein Gerät aus Home Assistant, endet seine Aktivität nach 30 Minuten. Ausschalten während einer Sendung kann nicht mehr von der Lauf-Meldung überholt werden.
- **„Fertig“ kam bis zu 10 Minuten zu spät,** weil es auf den Takt der Zwischenstände wartete.
- **Pulse-Popup:** Neue Pulse-Gründe (funkt ohne Werte, Batteriewert fehlt, Cloud antwortet nicht, wartet seit dem Neustart, erreichbar) hatten keinen eigenen Text und standen als „Bald fällig“ da, z. B. ein Lecksensor mit 91 %. Jetzt mit eigenem Text und Symbol; unbekannte Gründe heißen „Beobachten“.

### Geändert
- **Live-Aktivitäten ruhiger:** Fortschritt, Schichten und Routine-Schritte des Druckers (z. B. Filamentwechsel beim Mehrfarbdruck) kommen im Takt statt bei jeder Änderung; Pause, Eingriff, Fehler und Fertig weiter sofort. Mehrere Änderungen eines Geräts in derselben Sekunde ergeben eine Meldung. Weiterlaufen nach einer Pause und der Start nach einer Startzeitvorwahl kommen ohne Ton.
- **Fertig-Dauer jetzt 10 statt 30 Minuten** als Standard. Wer 30 möchte, stellt es unter Einstellungen › Live-Aktivitäten je Gerät ein (auch wer 30 vorher bewusst gewählt hatte, weil der Standard nicht gespeichert wird).

## 26.10.36 – 18.10.2026

### Neu
- **Kaffee-Kachel für Integrationen mit Stromerkennung:** Integrationen, die Getränke am Stromverlauf einer Steckdose erkennen (Status aus/bereit/läuft, letztes Programm, angelernte Programme), werden jetzt erkannt, im Studio und auf der Kachel. Die Kachel zeigt Bereit, Läuft und was fällig ist; das Popup zeigt das letzte Getränk mit Uhrzeit, die Pflege mit Litern und Tagen (Entkalken, Wasserfilter, Brühgruppe), Hinweise zu Wassertank, Bohnen, Trester und Milchsystem sowie die Statistik für heute, gesamt und je Getränk. Der Einschalter geht über das Symbol und das Halten-Menü. Getränke wählt man weiter an der Maschine.

## 26.10.35 – 17.10.2026

### Behoben
- **Kopfschalter bei einer einzelnen Lampe, zweiter Anlauf:** 26.10.34 nahm ihn nur weg, wenn die Lampe über ihre Badge geöffnet wurde. Tippte man im Licht-Popup eines Raums auf eine Lampe, stand oben weiter der Schalter des Raums und schaltete den ganzen Raum. Jetzt hat kein Popup einer einzelnen Lampe mehr einen.

### Geändert
- **Zurück von der Lampe in den Raum:** Eine Lampe, die aus dem Licht-Popup eines Raums geöffnet wurde, hat oben links ‹ und führt zurück in den Raum.

## 26.10.34 – 17.10.2026

### Geändert
- **Licht-Popup einer einzelnen Lampe ohne Kopfschalter:** Der Schalter oben im Kopf schaltete aus einem Raum heraus den ganzen Raum. Bei einer einzelnen Lampe ist er weg, sie schaltet der Ein/Aus-Knopf im Popup. Gruppen und Räume behalten ihn.

## 26.10.33 – 17.10.2026

### Neu
- **Live-Aktivitäten:** Waschmaschine, Trockner, Geschirrspüler, Saugroboter und 3D-Drucker melden sich live auf dem Sperrbildschirm des Handys (iOS Live Activities, Android Live Updates über die Home-Assistant-App): Start, Fortschritt, Restzeit, Pause, Eingriff, Fertig – ohne eigene Automationen. Einschalten unter Studio › Einstellungen › Live-Aktivitäten: Empfänger (HA-App) wählen, Geräte an, Fertig-Dauer, leise Zwischenstände und Takt je Gerät, „Probe senden“ und ein Protokoll „Zuletzt gesendet“. Erkannt werden dieselben Geräte wie bei den Kacheln (Home Connect, WashData, Saugroboter sehr gut getestet; Miele, SmartThings, LG, Whirlpool, Bambu nach Doku). Laufende Aktivitäten überleben einen HA-Neustart, Ausschalten beendet sie sofort.
- **Reolink-Klingel: großes Bild und zweite Kamera:** Ein Knopf oben rechts im Live-Bild öffnet es groß über dem Popup; Mithören und Sprechen laufen dabei ohne Unterbrechung weiter, schließen mit ×, Esc oder Wischen nach unten. Beim Mithören/Sprechen öffnet sich das große Bild auf Wunsch von selbst (Studio-Option, Standard an). Neues Feld „Zweite Kamera“: Dann schaltet ein Umschalter oben links im Bild zwischen Klingel und zweiter Kamera um, Sprechen geht nur über die Klingel (#23).
- **Live-Aktivitäten: Farbe je Gerät** wählbar (Automatisch oder Casora-Palette). Fertig, Pause und Eingriff behalten ihre Signalfarben.

### Geändert
- **Casora Glas deutlich glasiger:** Inaktive Kacheln, Badges, Leisten und Menüs lassen das Raumfoto jetzt viel stärker durchscheinen (hell 50 %, dunkel 32 % Deckkraft statt ~60 %), mit kräftigerem Weichzeichner, feiner Lichtkante und einem Hauch Glanz. Aktive Kacheln bleiben deckend und damit gut lesbar, die Zustandsschrift ist eine Spur kräftiger. Casora und Casora Nebel sind unverändert.
- **Klima-Popup:** Öffnest du es vom Luftfeuchtigkeits-Badge aus, startet das Diagramm mit der Luftfeuchtigkeit statt immer mit der Temperatur. Umschalten geht wie bisher.
- **Studio-Auswahlfelder** klappen bei einem zweiten Klick aufs Feld wieder zu (vorher nur über eine Auswahl oder einen Klick daneben).
- **Popups flackern nicht mehr:** Bereiche wie „Verlauf“ (z. B. Pulse › Gerät) wurden bei jeder Attributänderung neu aufgebaut und blitzten kurz leer auf. Jetzt aktualisiert sich jeder Bereich für sich. Dazu zählen „Änderungen“ und „Verlauf“ auf Messwert-Seiten einen gerade erfolgten Wechsel nach wenigen Sekunden mit.

## 26.10.32 – 17.10.2026

### Behoben
- **„JSTemplate error“ auf Kamera-Kacheln:** Meldet Home Assistant ein unübliches Sprachkürzel (z. B. mit Unterstrich), brachen die Uhrzeiten der Klingel- und Frigate-Kachel mit einem Fehler ab und button-card zeigte „JSTemplate error“. Casora nutzt jetzt immer ein gültiges Sprachkürzel – das sichert alle Zeit- und Zahlenformate ab.
- **Reolink-Türklingel:** Die Tag/Nacht-Auswahl im Popup fehlte bei echten Klingeln (Reolink nennt den Schlüssel `day_night_mode`).
- **Fremde Skripte mit gleichem Namen:** Setzte ein eigenes Skript `window._casoraKlingel` (oder `_casoraFrigate`, `_casoraCoffee`) nur als Marker, lud Casoras Modul nicht und die Kachel zeigte „JSTemplate error“. Jetzt zählt nur das echte Modul.

## 26.10.31 – 16.10.2026

**Neue Versionsnummern:** Casora zählt ab jetzt Jahr.Monat.Nummer – 26.10.31 ist das 31. Release im Oktober 2026. Der Sprung von 1.6.0 ist gewollt; HACS und das Casora-Update erkennen die neue Version ganz normal.

### Neu
- **Frigate-Kamera:** Live-Kamera mit dem, was Frigate zuletzt erkannt hat. Im Popup Live-Bild, Alarme und Erkennungen mit Clip, Herunterladen, Teilen und Favorit, Filter, die Aufnahmen der letzten Tage mit Zeitleiste, Objekte und die Schalter der Kamera. Auf Wunsch zeigt die Kachel das stumme Live-Bild.
- **Reolink-Türklingel:** Live-Bild, das sagt, wann jemand geklingelt hat. Im Popup Mithören, Schnellantworten, Sirene, wer zuletzt geklingelt hat (Zeitleiste) und die Einstellungen der Klingel. „Sprechen“ gibt es als Versuch im Studio – viele Reolink-Klingeln nehmen es nicht an.
- **Kaffeevollautomat:** Bereit, heizt auf oder bezieht mit Fortschritt – und was die Maschine braucht (Wasser, Bohnen, Schale, Entkalken). Im Popup Getränke mit Stärke und Menge starten, Pflege und wie viele Kaffees du gemacht hast. Für Home Connect, Miele, De'Longhi, Jura, Melitta, La Marzocco oder eine Steckdose.
- **Casora Glas:** Ein drittes Design – Casora mit Milchglas über den Raumfotos, hell und dunkel, auch in der Studio-Vorschau. Im Leistungsmodus werden die Glasflächen deckend.

### Geändert
- **Hemma-Designs entfernt:** „Hemma 1“ und „Hemma 2“ gibt es nicht mehr. Wer sie als Standard- oder Profil-Design hatte, wird einmal auf Casora Glas umgestellt und bekommt dazu einen Hinweis.
- **Desktop und Handy angleichen:** Das Fenster zeigt eine Zeile je Sache („Unter-Badge 5 · …“ statt drei Einzelzeilen), sagt „Nur am Handy“ bzw. „Nur am Desktop“, ist vollständig übersetzt, und der Knopf heißt „Auf beiden übernehmen“, wenn nur eine Seite etwas hat.
- **Studio-Vorschau:** Die Raumleiste in der Tablet- und Desktop-Vorschau ist so breit wie im Dashboard und endet vor der Medien-Welle.
- **Hemma entfernen** räumt auch die alten YAML-Dashboards und -Vorlagen einer Hemma-Installation ohne HACS weg (dashboards/hemma, dashboards/templates; mit Sicherung, nur wenn keine YAML-Konfiguration sie noch nennt).
- **Pulse-Verlauf:** Zustände mit Farbe und Höhe, Legende ab drei Zuständen.

### Behoben
- **Hemma entfernen bot sich endlos an,** wenn eine Automation noch in www/hemma schreibt. Ein solcher Ordner zählt nicht mehr als Rest. Bleibt www/hemma, nennt der Dialog jetzt den richtigen Grund (z. B. abweichende Dateien) statt „Ein Dashboard nutzt sie noch“.
- **Casora-KI blieb passiv,** wenn alte eigene KI-Pakete gelöscht waren, aber ihre Einträge noch in der Entitätenliste standen. Jetzt zählen nur Sensoren, die noch geliefert werden.
- **Fußbodenheizung:** Aus dem Gruppen-Popup geöffnete Raum- und Heizkörper-Popups haben wieder den ‹ Zurück-Pfeil.
- **Übersetzung:** In Person-, Mäher-, Update-, Ziel- und weiteren Popups blieben einzelne Texte unübersetzt.
- **Popup-Zeilen:** Ein Bestätigen-Knopf in einer Zeile schiebt den Titel nicht mehr weg.

## 1.6.0 – 16.10.2026

### Neu
- **Halten-Schnellmenü:** Lange drücken auf eine Kachel öffnet ein kleines Menü direkt an der Kachel (am Handy als Blatt von unten). Oben die Hauptaktion (Ausschalten, Entriegeln, Pausieren …), darunter Schnellbedienung je Gerät: Helligkeit und Lichtfarbe, Jalousie Auf/Stopp/Zu und Position, Temperatur −/+, Lautstärke und Titel, Zielfeuchte, Lüfterstufe. Bei Info-Kacheln steht oben „Öffnen“, dazu passende Einträge wie „Nach Updates suchen“, „Energie-Dashboard“, „Auf die Einkaufsliste“, „Nachricht schicken“ oder „Ausgeräumt“. Waschmaschine, Trockner, Spüler und 3D-Drucker zeigen „Fertig um … · noch …“. Verlauf, Gerät und „Kachel bearbeiten“ (springt im Studio zur Kachel) stehen darunter. Am Desktop öffnet auch ein Rechtsklick das Menü, per Tastatur Umschalt+F10 bzw. die Kontextmenü-Taste.
- **Zeitschalter:** „Ausschalten in“ bzw. „Einschalten für“ 15 Min., 30 Min., 1 Std. oder 2 Std. für Licht, Schalter, Lüfter, Luftreiniger, Befeuchter, Heizung und Medien. Läuft ein Zeitschalter, zeigt die Kachel oben rechts einen Kreis mit Uhr, der sich leert. Er überlebt Neustarts und verfällt, wenn man vorher selbst schaltet. Für Automationen: Dienste `casora.set_timer` / `casora.cancel_timer`, Sensor `sensor.casora_timers` und das Ereignis `casora_timer_finished`.
- **Halten einstellbar:** Im Studio unter Bedienung › Kacheln „Halten auf Kacheln“: Schnellmenü, Popup öffnen oder Home-Assistant-Dialog, für das ganze Dashboard und je Kachel.
- **Energie-Popup je Sub-Badge:** Ein Tipp auf Solar, Akku, Haus oder Netz im Energie-Badge öffnet ein eigenes Popup mit Verlauf und passender Steuerung. Casora erkennt die Art selbst; im Studio lässt sie sich unter „Popup-Art“ festlegen.

### Geändert
- **Sicherheit beim Schalten:** Entriegeln, „Tür öffnen“ und Alarm fragen im Schnellmenü immer nach; Codes werden verdeckt abgefragt. Beim Scharfschalten steht die Fenster-Warnung im selben Dialog.
- **Fußball:** Im Popup steht der Wettbewerb (z. B. „Live · Europa League“), auch wenn Team Tracker alle Wettbewerbe verfolgt.
- **UIX-Prüfung:** Das Studio sagt genau, was fehlt, UIX herunterladen, hinzufügen oder HA neu starten, und warnt, wenn card-mod zusätzlich installiert ist.

### Behoben
- **Handy-Filter:** Hatten zwei Räume denselben Schlüssel (z. B. „Home“), meldete jedes Speichern „Duplicated options“. Jetzt nicht mehr.
- **Aquarium:** Mit eingetragenem Erreichbar-Sensor zeigt die Kachel bei kurzen Bluetooth-Aussetzern nicht mehr „Licht offline“.
- **Rückfragen:** Der Bestätigen-Dialog hat einen Namen für Screenreader, hält den Tastaturfokus und gibt ihn danach zurück.

## 1.5.5 – 15.10.2026

### Geändert
- **Warnungen statt NINA:** Warn-Kachel und Warn-Popup heißen jetzt allgemein „Warnungen“ („Aktuell keine Warnungen“, einzelne Warnung ohne Titel: „Amtliche Warnung“), die Glocke zeigt „Amtliche Warnung“. Die Warnungen können aus NINA, vom DWD oder aus einer Integration kommen, die beides bündelt.
- **Warngebiet:** Bringt ein Warn-Sensor das Attribut `region` mit, steht das Gebiet im Popup („Aktuell keine Warnungen für …“). Bei NINA-Sensoren kommt es wie bisher aus dem Namen.

### Behoben
- **Löschen im Studio:** Ein schneller Doppelklick auf „Löschen“ entfernte zwei Kacheln, bei Sammelkacheln zwei Geräte. Jetzt verschwindet nur das gewählte.
- **Speichern im Studio:** Wer während des Speicherns weiter änderte oder gleich das Dashboard wechselte, konnte Änderungen verlieren, ohne dass „ungespeichert“ stehen blieb. Eigene Kachelarten landeten beim Speichern auch im zuletzt geöffneten anderen Dashboard. Beides passiert nicht mehr.
- **Geräte-Felder leeren:** Ein einmal gewähltes Gerät in einem optionalen Feld (etwa Licht, Lecksensor oder Akku beim Aquarium) ließ sich im Studio nicht mehr entfernen. Jetzt leert ein „ד rechts im Feld die Auswahl.
- **Unterbrochener Umzug:** „Aufräumen“ und „Umzug fortsetzen“ konnten ein fertiges Dashboard mit derselben Adresse löschen. Jetzt entfernen sie nur Dashboards, die wirklich halb fertig sind.
- **Hemma entfernen:** Eigene Skripte und versteckte Dateien in www/hemma wurden mitgelöscht, ebenso Ordner, die noch ein YAML-Dashboard oder eine Automation brauchte. Jetzt bleibt www/hemma in diesen Fällen stehen, und der Dialog nennt die Dateien, die es halten.
- **Zeitreise:** Ließ sich ein gewählter Stand nicht lesen, stellte „Diesen Stand wiederherstellen“ den vorher gezeigten wieder her. Jetzt verschwindet der Knopf in diesem Fall.
- **Schloss offline:** Kopfzeile und Schalter zeigten „Entriegelt“, und Tippen versuchte zu entriegeln. Jetzt steht dort „Offline“, Tippen tut nichts. „Akku NaN %“ erscheint nicht mehr.
- **Lecksensor und Gerätetür:** Bei unbekanntem Zustand standen „Trocken“ bzw. „Geschlossen“ da. Jetzt steht „Offline“ bzw. entfällt die Zeile.
- **Pulse:** War das einzige Problem eine schwache Batterie, zählte die Kachel „1 Problem“, das Popup zeigte aber keine Zeile. Jetzt steht das Gerät unter „Batterie“. Nach dem Neuladen steht die Kachel auch gleich vorne bei den aktiven.
- **Aktive Kacheln vorne:** Kacheln, deren Zustand Casoras Module auswerten (Pulse, Geräte), standen nach dem Neuladen einige Sekunden hinten. Jetzt rücken sie sofort nach vorn.
- **Popups schnell nacheinander:** Wer ein Popup schloss und sofort ein anderes antippte, bekam keins. Jetzt öffnet es.
- **Kalender:** Bei langen Einträgen lief die Unterzeile über den Rand. Jetzt endet sie wie der Titel mit „…“.
- **Hover auf aktiven Kacheln:** Abfall, 3D-Drucker, Aquarium-Licht und Schalter wurden beim Darüberfahren heller als die übrigen aktiven Kacheln. Jetzt verhalten sie sich gleich.
- **Wartungsdatum und Diagramme:** In Zeitzonen westlich von UTC stand beim Fahrzeug ein Tag zu früh. Diagramm-Beschriftungen liegen auch über die Zeitumstellung auf vollen Stunden.
- **Englisch:** „Wird verriegelt …“, „Öffnet sich …“ und weitere Texte blieben auf englischen Dashboards deutsch.
- **Speicher:** Das Studio und mehrere Dashboard-Teile hielten nach dem Verlassen Speicher fest, am Handy wurde Casora mit der Zeit träger. Die Glocke sucht auf Seiten ohne Glocke nicht mehr alle 2 Sekunden.
- **Lüften-Hinweis:** Kam ein Hinweis innerhalb von 30 Minuten zurück, blieb er danach stumm, auch der CO₂-Alarm. Jetzt meldet er sich nach 30 Minuten wieder.
- **Eigene KI-Zeiten:** Eine Zeit mit Tabulator brachte die Optionen zum Absturz. Jetzt wird sie gespeichert wie jede andere.
- **Weitere Korrekturen:** Ausgemusterte Vorlagen werden beim Speichern entfernt, Rezept und Update-Analyse hängen ohne KI nicht mehr, Update-Hinweise kommen nicht doppelt, Zisternen und Heizöltanks gelten nicht mehr als Auto, die Liste „benutzt von“ der Raum-Symbole zeigt Titel und steht nur Admins offen.

## 1.5.4 – 15.10.2026

### Behoben
- **Löschen im Studio:** Ein schneller Doppelklick auf „Löschen“ entfernte zwei Kacheln, bei Sammelkacheln zwei Geräte. Jetzt verschwindet nur das gewählte.
- **Speichern im Studio:** Wer während des Speicherns weiter änderte oder gleich das Dashboard wechselte, konnte Änderungen verlieren, ohne dass „ungespeichert“ stehen blieb. Eigene Kachelarten landeten beim Speichern auch im zuletzt geöffneten anderen Dashboard. Beides passiert nicht mehr.
- **Geräte-Felder leeren:** Ein einmal gewähltes Gerät in einem optionalen Feld (etwa Licht, Lecksensor oder Akku beim Aquarium) ließ sich im Studio nicht mehr entfernen. Jetzt leert ein „ד rechts im Feld die Auswahl.
- **Unterbrochener Umzug:** „Aufräumen“ und „Umzug fortsetzen“ konnten ein fertiges Dashboard mit derselben Adresse löschen. Jetzt entfernen sie nur Dashboards, die wirklich halb fertig sind.
- **Hemma entfernen:** Eigene Skripte und versteckte Dateien in www/hemma wurden mitgelöscht, ebenso Ordner, die noch ein YAML-Dashboard oder eine Automation brauchte. Jetzt bleibt www/hemma in diesen Fällen stehen, und der Dialog nennt die Dateien, die es halten.
- **Zeitreise:** Ließ sich ein gewählter Stand nicht lesen, stellte „Diesen Stand wiederherstellen“ den vorher gezeigten wieder her. Jetzt verschwindet der Knopf in diesem Fall.
- **Schloss offline:** Kopfzeile und Schalter zeigten „Entriegelt“, und Tippen versuchte zu entriegeln. Jetzt steht dort „Offline“, Tippen tut nichts. „Akku NaN %“ erscheint nicht mehr.
- **Lecksensor und Gerätetür:** Bei unbekanntem Zustand standen „Trocken“ bzw. „Geschlossen“ da. Jetzt steht „Offline“ bzw. entfällt die Zeile.
- **Pulse:** War das einzige Problem eine schwache Batterie, zählte die Kachel „1 Problem“, das Popup zeigte aber keine Zeile. Jetzt steht das Gerät unter „Batterie“. Nach dem Neuladen steht die Kachel auch gleich vorne bei den aktiven.
- **Aktive Kacheln vorne:** Kacheln, deren Zustand Casoras Module auswerten (Pulse, Geräte), standen nach dem Neuladen einige Sekunden hinten. Jetzt rücken sie sofort nach vorn.
- **Popups schnell nacheinander:** Wer ein Popup schloss und sofort ein anderes antippte, bekam keins. Jetzt öffnet es.
- **Kalender:** Bei langen Einträgen lief die Unterzeile über den Rand. Jetzt endet sie wie der Titel mit „…“.
- **Hover auf aktiven Kacheln:** Abfall, 3D-Drucker, Aquarium-Licht und Schalter wurden beim Darüberfahren heller als die übrigen aktiven Kacheln. Jetzt verhalten sie sich gleich.
- **Wartungsdatum und Diagramme:** In Zeitzonen westlich von UTC stand beim Fahrzeug ein Tag zu früh. Diagramm-Beschriftungen liegen auch über die Zeitumstellung auf vollen Stunden.
- **Englisch:** „Wird verriegelt …“, „Öffnet sich …“ und weitere Texte blieben auf englischen Dashboards deutsch.
- **Speicher:** Das Studio und mehrere Dashboard-Teile hielten nach dem Verlassen Speicher fest, am Handy wurde Casora mit der Zeit träger. Die Glocke sucht auf Seiten ohne Glocke nicht mehr alle 2 Sekunden.
- **Lüften-Hinweis:** Kam ein Hinweis innerhalb von 30 Minuten zurück, blieb er danach stumm, auch der CO₂-Alarm. Jetzt meldet er sich nach 30 Minuten wieder.
- **Eigene KI-Zeiten:** Eine Zeit mit Tabulator brachte die Optionen zum Absturz. Jetzt wird sie gespeichert wie jede andere.
- **Weitere Korrekturen:** Ausgemusterte Vorlagen werden beim Speichern entfernt, Rezept und Update-Analyse hängen ohne KI nicht mehr, Update-Hinweise kommen nicht doppelt, Zisternen und Heizöltanks gelten nicht mehr als Auto, die Liste „benutzt von“ der Raum-Symbole zeigt Titel und steht nur Admins offen.

## 1.5.3 – 14.10.2026

### Verbessert
- **Spürbares Feedback am Handy:** Knöpfe, Plus/Minus, Regler, Rückfragen, Raum-Tabs, die Glocke und das Schließen von Popups geben am Handy eine kurze Vibration. Halten auf einer Kachel fühlt sich etwas kräftiger an als Tippen.
- **Glocke „Alle entfernen“ rückgängig machen:** Nach „Alle entfernen“ steht 10 Sekunden lang „Rückgängig“ im Hinweis. Damit kommen alle Benachrichtigungen zurück.

### Behoben
- **Updates am Handy installieren:** Auf der Update-Seite reagierten „Installieren“ und „Vorher sichern“ am Handy nicht auf einen Fingertipp, nur „Überspringen“ ging. Jetzt reagieren beide.
- **Sammelkacheln im Studio ([#21](https://github.com/SH1FT-W/casora/issues/21)):** In Kacheln mit mehreren Geräten (Jalousien, Schlösser, Batterien) tat „Löschen“ nach dem „−“ an einer Zeile nichts. Jetzt wird das Gerät entfernt.
- **Tanken:** Beim Neuladen der Integration schrieb Home Assistant „Unable to remove unknown job listener“ ins Log. Die Meldung kommt nicht mehr.

## 1.5.2 – 14.10.2026

### Behoben
- **„Weitere Einstellungen“ bei Lampen und Rollos:** Die Zeile im Popup einer einzelnen Lampe tat nichts. Jetzt öffnet sie die Geräteseite wie bei den übrigen Geräten.
- **Tank-Logos:** Die Markenlogos sehen aus wie die Logos im Update-Popup: Form der übrigen Symbole, quadratische Logos füllen die ganze Fläche, kein feiner Rand. Vorher lag ein rundes Logo auf dem abgerundeten Quadrat, und dessen Ecken schauten hervor.

## 1.5.1 – 14.10.2026

### Behoben
- **Zurück in der Schloss- und Tanken-Ansicht:** Der ‹ Zurück-Knopf liegt nicht mehr über dem Symbol. Wie auf allen Casora-Seiten steht er jetzt vor Symbol und Titel.
- **3D-Drucker auf Englisch:** Das Popup zeigte „1:36 Std. übrig · Schicht 124/295“ auf Deutsch. Jetzt steht dort „1:36 h left · Layer 124/295“.

## 1.5.0 – 14.10.2026

### Neu
- **Community:** Ein neuer Knopf in der Kopfzeile des Studios öffnet die Community. Dort wünschst du dir Karten, die dir fehlen („Kartenwunsch einreichen …“). Casora füllt den Wunsch für GitHub vor, mit den Angaben zu deinen Geräten, aber ohne Namen und Orte, und zeigt dir vorher genau den Text, der öffentlich wird. Unter „Deine Kartenwünsche“ siehst du den Stand: Offen, Rückfrage (mit der Antwort), In Arbeit, Gebaut oder Abgelehnt. Mit dem × nimmst du einen Wunsch wieder aus der Liste.
- **Community-Karten:** Karten, die aus Wünschen gebaut wurden, kommen mit Casora mit, stehen aber erst in „Kachel hinzufügen“, wenn du sie in der Community hinzufügst. So bleibt die Kachelauswahl kurz. Jede Karte hat ein Vorschaubild; antippen zeigt Kachel und Popup groß. Beim Entfernen fragt Casora, ob vorhandene Kacheln bleiben oder mit entfernt werden. Die Auswahl gilt für die ganze Installation. Läuft eine Karte einmal aus, verschwindet sie zuerst aus „Kachel hinzufügen“, vorhandene Kacheln laufen weiter.
- **Mähroboter:** Die erste Community-Karte. Die Kachel zeigt, was der Mäher gerade tut („Mäht“, „Parkt bis zum nächsten Zeitplan“, „Steckt fest“), oben rechts den Akku als Kreis mit Pause. Das Symbol schickt ihn mähen oder zur Station. Das Popup hat Tasten für Zur Station, Mähen/Pause und Parken, den Status (Akku, Verbindung, Betriebsstunden, Fehler) und den Verlauf der letzten 7 Tage mit Mähdauer je Fahrt. Funktioniert mit jedem Mähroboter in Home Assistant, mit Gardena zeigt die Karte zusätzlich die genaue Tätigkeit und übersetzte Fehler.
- **Größe am Handy „Automatisch“:** Kacheln werden am Handy groß, solange gerade etwas los ist (etwa Waschmaschine oder Saugroboter laufen, Warnung, Alarm), und wieder klein, wenn nicht. Im Studio stellt „Alle Kacheln auf Automatisch“ das für ein Dashboard auf einmal um.
- **Casora-Seiten statt Home-Assistant-Dialog:** Was bisher den Dialog von Home Assistant öffnete, öffnet jetzt eine Casora-Seite mit ‹ zurück dorthin, wo du herkamst. Ein Messwert (Temperatur, Leistung …) zeigt sein Diagramm über 24 Std., 7 Tage oder 30 Tage, Höchst-, Tiefst- und Durchschnittswert und den Verlauf. Ein Tür- oder Fensterkontakt zeigt, wann er offen war. Ein Gerät öffnet sein Casora-Popup, alles andere eine Geräteseite mit den Gerätedaten, was dazugehört, und „In Home Assistant öffnen“ für den Rest. Halten auf einer Kachel und Tippen auf ein Badge laufen genauso.
- **Update-Details:** Ein Tipp auf ein Update im Update-Popup öffnet seine Seite mit den Versionshinweisen, mit ‹ zurück zur Liste.
- **Kamera im Vollbild:** Halten auf eine Kamera im Kamera-Popup zeigt das Live-Bild groß, mit ‹ zurück.
- **Luftbefeuchter:** Die Kachel öffnet ein eigenes Popup wie beim Luftreiniger: Zustand und Ziel, Verlauf der Luftfeuchte, An/Aus, Modus und Zielfeuchte, dazu der Status mit Wassertank und Leistung.
- **Studio:** Räume starten mit zugeklappten Abschnitten, damit man schneller findet, was man sucht.

### Behoben
- **Pause im Kreis:** Pause und Weiter im Kreis oben rechts (Saugroboter, Medien) taten nichts. Der Klick erreichte den Dienst nie. Pausiert bleibt der Kreis jetzt stehen und zeigt Play, vorher verschwand er.
- **Pause im Kreis (Optik):** Play und Pause im Kreis sind weicher und kräftiger, und auch der Kreis des 3D-Druckers reagiert.
- **Personen-Popup:** „Ganzer Verlauf“ öffnet wieder den Verlauf von Home Assistant. Die Karte zeigt nur noch Person und Zonen, ohne die blauen Wegelinien. Ein Tipp auf den Marker der Karte öffnet nicht mehr dasselbe Popup ein zweites Mal.
- **Thermostat:** − und + reagieren flüssig. Mehrere Tipps werden gesammelt und als eine Änderung geschickt.
- **Karussell:** Seitennamen stehen im Studio in einem sichtbaren Eingabefeld.
- **Update-Logos:** Erscheinen in allen Listen des Update-Popups, auch bei System, Zuletzt aktualisiert, Neustart und Übersprungen.
- **Licht-Popup:** Die Raum-Pillen oben erscheinen zusammen mit den Räumen, und der Inhalt springt kurz nach dem Öffnen nicht mehr nach unten.
- **Rezept-Popup:** Der Schatten des heutigen Tags im Speiseplan wird nicht mehr abgeschnitten.
- **Studio:** Rückgängig bleibt lesbar, auch wenn es nichts zurückzunehmen gibt, und die Knöpfe in der Änderungsliste bleiben beim Zurücknehmen stehen.

### Entfernt
- **Karten-Updates:** Vorlagen kommen nur noch mit einem Casora-Release, nicht mehr als eigenes Karten-Update.

## 1.4.2 – 13.10.2026

### Behoben
- **Icon antippen:** Das Symbol einer Kachel folgt jetzt einer Regel. Gibt es etwas zu schalten, schaltet es: Licht an/aus, Jalousie auf/zu, Schloss auf/zu, Saugroboter saugen/zurück, Steckdose, Lüfter. Sonst öffnet es dasselbe Casora-Popup wie die Kachel. Vorher öffneten Kamera, Energie, Updates, Wetterwarnung, Bewegung, Person, Pflanze, Kontakte und Szenen über das Symbol den Dialog von Home Assistant, und Jalousie-Gruppen mit Popup fuhren nicht mehr.
- **Medien:** Das Symbol ist Play/Pause. Ist das Gerät aus, schaltet es ein. Kann das Gerät beides nicht, öffnet es das Popup.
- **Personen-Popup:** „Zuletzt“ heißt jetzt „Verlauf“ und zeigt die Orte der letzten drei Tage als Zeitleiste wie im Schloss-Popup: Uhrzeit, Punkt in der Farbe des Orts, bis wann und wie lange. „Ganzer Verlauf“ öffnet den Verlauf von Home Assistant.
- **Pulse-Kachel:** Die Statuszeile trennt Batterien, die bald fällig sind, von Geräten, die Pulse nur beobachtet („1 Batterie bald fällig · 2 beobachten“).
- **Begrüßung:** „Guten Abend, Alex“ steht beim Laden der Startseite sofort an seinem Platz. Vorher tauchte die Begrüßung rechts auf und sprang dann nach links.
- **Wiedergabe (Welle):** Der Player unter der Medien-Welle ist schlanker: ohne Lautstärke-Regler und ohne Zeitangaben, der Fortschrittsbalken bleibt. Lautstärke gibt es weiter im Medien-Popup.
- **Glocke:** Ist das Mitteilungsfenster nach oben aufgeklappt, bleibt seine Unterkante beim Entfernen einer Meldung stehen, statt zu springen.
- **Studio am Handy:** Eine Auswahl, die aus einem Dialog heraus geöffnet wird, liegt über dem Dialog statt dahinter.

## 1.4.1 – 13.10.2026

### Behoben
- **Kachel-Status:** Ein langer Status macht die Schrift nicht mehr so klein, dass man ihn kaum lesen kann. Die Schrift bleibt gleich groß; passt der Text nicht, zeigt die Kachel den ersten Teil und zählt den Rest („Trocknung endet +1“), alles steht im Popup. Das gilt für alle Kacheln, am Desktop und am Handy.
- **Warn-Kachel:** NINA-Warnungen, die nicht vom Wetterdienst kommen, behalten ihre Schreibweise und verlieren die Vorsilbe „Gefahreninformation:“ („Hochwasser an der Ems“ statt „Hochwasser An Der Ems“). Bei mehreren Warnungen zählt die Kachel die übrigen mit.
- **Tanken:** Autos, die ihren Tank in Litern statt in Prozent melden (etwa Volvo, „Kraftstoffmenge“), erscheinen unter „Kraftstoff je Auto“. Vorher meldete Casora, es gebe kein Auto mit Tankfüllstand. Das Auto-Popup zeigt bei diesen Autos den Tankinhalt in Litern.
- **Saugroboter:** Fehler der Station sind übersetzt (zum Beispiel „Schmutzwassertank voll“ statt „waste water tank full“).
- **Glocke:** Das Mitteilungsfenster ist immer gleich breit (360 px, am Handy bis zum Bildschirmrand). Vorher war es bei kurzen Meldungen schmal und die beiden Knöpfe unten gedrängt. Die Überschrift „Neu“ hat oben denselben Abstand zum Rand wie die Zeilen zur Seite.
- **Update-Logos:** Die Markenlogos im Update-Popup haben dieselbe Form wie die übrigen Symbole und füllen sie aus, statt rund in einem abgerundeten Quadrat zu sitzen. Im Dunkeln gibt es keinen hellen Rand mehr, Updates ohne Logo bekommen ein neutrales Symbol.
- **Personen-Popup:** „seit …“ im Kopf zeigt, wie lange die Person wirklich an dem Ort ist. Nach einem Neustart von Home Assistant zählte es ab dem Neustart.
- **Personen-Popup:** „Standort jetzt holen“, „Nachricht schicken“ und „Klingeln lassen“ erscheinen auch, wenn der Name des Handys einen Apostroph hat (etwa „Alex's iPhone“). Casora suchte den falschen Benachrichtigungsdienst und blendete die Aktionen aus.

## 1.4.0 – 13.10.2026

### Neu
- **Begrüßung auf der Startseite:** Im Studio (Startseite › Darstellung › Titel) wird aus dem Raumnamen auf Wunsch „Guten Morgen“, „Guten Tag“ oder „Guten Abend“, wahlweise mit den Vornamen der Anwesenden oder des angemeldeten Benutzers. Eine lange Begrüßung wird kleiner und bleibt in einer Zeile, am Desktop und am Handy.
- **Personen-Popup:** Ein Tipp auf eine Personen-Kachel, ein Personen-Badge oder die Meldung einer Person in der Glocke öffnet Casoras eigenes Popup statt des Kartendialogs von Home Assistant. Oben die Karte von Home Assistant mit Zonen und dem Weg der letzten 24 Stunden, darunter das Handy (Akku, Verbindung), „Nach Hause“ mit Entfernung und Richtung und die Orte der letzten drei Tage. Mit der Companion-App: Standort jetzt holen, Nachricht schicken, Handy klingeln lassen (auch wenn es leise gestellt ist).
- **Glocke aufräumen:** Am Handy eine Meldung nach links wischen, um sie zu entfernen, am Desktop über das × beim Darüberfahren. „Alle entfernen“ leert die Glocke nach einer kurzen Rückfrage. Eine entfernte Meldung kommt erst wieder, wenn sich etwas ändert, und bleibt auf allen Geräten desselben Home-Assistant-Benutzers weg.
- **Karussell im Studio:** „Karussell“ ist jetzt eine Kachelart. Seiten hinzufügen, umsortieren oder entfernen, automatisch weiterblättern, immer vorne. Vorhandene Kacheln lassen sich über ihr ⋯-Menü zu einem Karussell zusammenfassen, ein Karussell lässt sich wieder in einzelne Kacheln auflösen. Neue Karussells und geänderte Seiten gehen auch ins Handy-Layout.
- **Bedingungen mit Zustandsauswahl:** Nach der Wahl der Entität bietet die Bedingung nur die Zustände an, die sie haben kann (Wiedergabe, Pausiert, Offen, die Optionen einer Auswahl …). Zahlen bekommen ein Zahlenfeld mit Einheit. „Eigener Wert …“ bleibt als Ausweg. Text-Sensoren ohne Liste (Vorlagen-Sensoren, Team Tracker) bieten die Zustände aus ihrem Verlauf an, und „Mehrere …“ wählt mehrere Zustände auf einmal.

### Behoben
- **Glocke:** Ein Tipp auf eine Meldung öffnet ihr Popup ohne Wartezeit. Vorher lud Casora bei jedem Tipp die ganze Dashboard-Konfiguration (mehrere MB) neu.
- **Pulse-Kachel:** Ist ein Gerät nur bald fällig (etwa eine Batterie bei 18 %) und sonst nichts kaputt, steht auf der Kachel „1 bald fällig“ statt „Alles ok“, und sie ist gelb hinterlegt.

## 1.3.3 – 12.10.2026

### Behoben
- **Gruppen-Popups:** Ein Tipp auf eine einzelne Lampe oder Jalousie in der Beleuchtungs- oder Jalousien-Gruppe öffnet Casoras Popup des Geräts statt des Dialogs von Home Assistant.
- **Abfall-Kachel:** Am Tag vor der Abholung steht das Symbol wie am Abholtag auf dem vollen Kreis in der Farbe der Tonne. Vorher war das helle Symbol auf der aktiven Kachel kaum zu sehen (#19).
- **Große Kacheln am Handy:** Der Name fluchtet wieder mit der kleinen Kachel daneben. Seit der größeren Schrift in 1.3.2 stand er 2 px zu hoch.
- **Kleine Android-Tablets quer:** Auf Tablets wie dem Galaxy Tab A9 (im Browser 1006×600) lagen die Kacheln unterhalb des Bildschirms. Casora behandelt sie jetzt wie ein kleines iPad: kompakter Kopf, Kachelreihe unten. Handys und iPads bleiben, wie sie sind.
- **Tank-Logos:** Quadratische Marken-Logos (JET, star, bft, Westfalen, Hoyer, BayWa) füllen den ganzen Kreis, statt mit Rand darin zu stehen.
- **Energie:** Nachts bei leerem Akku meldet die Anker Solarbank Code 40 (Ruhemodus). Casora zeigt das nicht mehr als Fehler.

## 1.3.2 – 11.10.2026

### Behoben
- **Warn-Popup:** Es zeigt nicht mehr „Noch kein Gerät zugeordnet“, weder bei einer Warn-Kachel mit nur einer Entität noch wenn gerade keine Warnung besteht.
- **Glocke und Sprechblase:** Auf Desktop und Tablet hellen beide Kreise beim Darüberfahren mit der Maus wieder auf.
- **Große Kacheln am Handy:** Name und Status fluchten mit der kleinen Kachel daneben.
- **Startseite am Handy:** Der Abstand vom Player bis „Favoriten“ ist so klein wie der über „Aktuelle Wiedergabe“.
- **Handy-Kopf:** Nach einem Neustart von Home Assistant oder mit leerem Cache stand der Seitenkopf am Handy zu tief, wenn kiosk-mode installiert ist. Casora blendet die Kopfzeile von Home Assistant jetzt auch dann selbst aus und lässt keinen Platz frei.
- **Jalousie-Popup:** Das Symbol im Kopf folgt der Position sofort.
- **Updates-Popup:** Nach „Jetzt nach Updates suchen“ erscheinen neue Einträge sofort, ohne das Popup neu zu öffnen.
- **Pulse-Popup:** „Alles ok“ nutzt auf Desktop und Tablet beide Spalten.
- **Glocke am Handy:** Das Fenster öffnet mittig über der Leiste, der Hintergrund wird unscharf wie bei Räumen und Szenen, und die Glocke ist aktiv markiert.
- **Glocke und Assist am Handy:** Ein Tipp vibriert wie bei den übrigen Tasten der Leiste.
- **Studio, Größe am Handy bei Sammelkarten:** Klein oder groß an einer Sammelkarte (automatische Liste, Karussell, Stapel) gilt jetzt auch für jede Kachel darin. Pflanzen aus dem Umzug blieben vorher groß.

### Geändert
- **Kacheln am Handy:** Name und Zustand sind eine Stufe größer (15 und 13 px, wie die Zeilen in den Popups). Die Schrift las sich vor allem auf großen Kacheln zu klein.

## 1.3.1 – 11.10.2026

### Behoben
- **Handy-Kopf:** Beim allerersten Laden steht der Seitenkopf nicht mehr zu weit unten. Ein übrig gebliebener Zeitgeber aus dem ersten Aufbau des Kopfs setzte den alten Abstand oben, obwohl die Kapsel schon unten in der Leiste saß.

## 1.3.0 – 11.10.2026

**Feinschliff.** Dieses Update bringt kaum neue Funktionen. Es macht Casora ruhiger, einheitlicher und angenehmer zu bedienen, auf jedem Bildschirm.

### Neu
- **Neue Raumleiste (Desktop und Tablet):** Zuhause steht fest links, die Räume scrollen frei mit Schwung und laufen an den Rändern weich aus. Antippen eines Raums verschiebt die Leiste nicht mehr. Der linke Pfeil erscheint erst, wenn links Räume verborgen sind. Glocke, Sprechblase und ⋯ sitzen daneben zusammen in einer Kapsel.
- **Handy-Leiste:** Glocke und ⋯ sitzen jetzt unten in der Leiste, „Zuhause“ steht nicht mehr doppelt da und der Seitenkopf rückt nach oben. Alle Knöpfe der Leiste geben dieselbe Tipp-Rückmeldung und Vibration.
- **Neuer Popup-Kopf:** In jedem Popup stehen Symbol, Titel, Status und Hauptschalter in einer Zeile. Das Symbol ist ein abgerundetes Quadrat in der Gerätefarbe, alle Schalter im Popup haben die Gerätefarbe. Lange Titel brechen auf zwei Zeilen um, der Raumname steht nicht doppelt da. Abschnittsüberschriften sind normal geschrieben. Im Licht-Popup ersetzt der Hauptschalter „Alles aus“.
- **Gruppen-Thermostat:** Fußbodenheizung und andere Heizungsgruppen haben keine gemeinsame Zieltemperatur, kein Plus, Minus und keinen Regler mehr. Jeder Raum wird in seiner eigenen Zeile eingestellt, die Statuszeile fasst die Räume zusammen, zum Beispiel „5 heizen · 21 bis 23°“.
- **Überall dieselben Formen:** Kacheln, Badges, Menüs, Leisten und Studio teilen sich jetzt dieselben Ecken, Abstände, Schatten und Bewegungen. Der Nebel-Look bekommt dieselben Kachelecken wie Casora.
- **Studio in Inter:** Das Studio nutzt die Schrift Inter, die Casora mitbringt. Kein fremder Schriftdienst wird abgefragt.
- **Szenen:** Die laufende Szene ist leicht in ihrer Farbe getönt, Szenenfarben sind immer zu sehen. Am Handy zeigt der Szenenknopf im Raum zuerst die Szenen des Raums, darunter das ganze Haus.
- **Mikrofon wieder in Assist:** Der Sprachknopf neben dem Eingabefeld ist zurück.
- **Schneller am Handy:** Das Handy lädt beim Öffnen rund 40 % weniger Daten (3,6 statt 5,9 MB). Die Kartenvorlagen sind 15 % kleiner.
- **Kleinerer Welle-Player:** Auf Desktop und Tablet ist der Player unter der Welle rund 15 % kleiner, der Aufbau bleibt gleich.

### Behoben
- **Popup-Kopf:** Das Symbol steht immer mittig zu Titel und Status, mit oder ohne Raumzeile. Am Handy brechen lange Gerätenamen um, statt abgeschnitten zu werden.
- **Popup-Symbole** sind immer weiß wie auf den Kacheln.
- **Auto-Popup:** In der Tanken-Ansicht lag der Zurück-Knopf über dem Titel, und der Kopf zeigte noch den Status des Autos.
- **Handy-Leiste:** Ein Tipp auf ⋯ lässt Glocke und Assist nicht mehr mitleuchten. Der Abstand oben stimmt auch nach dem Neuladen, und die alte Kapsel blitzt beim Laden nicht mehr oben auf.
- **Kacheln und Badges:** Der Symbolkreis hat ringsum denselben Abstand zum Rand. Badges am Handy sind 40 px hoch. Am Tablet nutzt die Badge-Reihe die Kurzform nur, wenn die lange nicht passt. Lange Szenennamen werden in der Mitte gekürzt. Die Kachelreihe sortiert erst nach zwei Sekunden Ruhe um und nie bei offenem Popup.
- **Lesbarkeit:** Roter Fehlertext ist dunkler und besser lesbar. Räume und Szenen am Handy haben denselben Randabstand wie die Kacheln.
- **Studio:** Die Seiten fluchten, der Handy-Titel ist im Hellen lesbar und „+“ sitzt genau in der Mitte. Trefferflächen sind mindestens 44 px groß, Hinweise und Kürzel besser lesbar. Jeder Raum hat ein eigenes ⋯ neben seinem Namen (umbenennen, verschieben, Symbol, ausblenden, löschen), und das Studio öffnet das zuletzt angesehene Dashboard. Die Handy-Vorschau zeigt das Hintergrundbild bis unten, die Vorschau der Raumleiste entspricht dem Dashboard.
- **Umzug von Hemma:** Ein unterbrochener Umzug lässt sich aufräumen oder fortsetzen. Der Fertig-Bildschirm springt nicht mehr. Die Rückfragen beim Entfernen von Hemma sehen alle gleich aus, und der Import markiert die Auswahl mit einer hinterlegten Zeile.
- **Auto-Popup blieb leer,** wenn noch eine alte Hemma-Ressource geladen war: Casoras eigenes Tanken-Modul lässt sich nicht mehr vom alten verdecken (#14).
- **Auto-Erkennung:** Ein Strecken-Sensor wird nicht mehr als nächste Inspektion oder Ölwechsel gelesen, dort standen Jahre wie 26800 (#15). Die Reichweite übergeht die AdBlue-Reichweite, die elektrische Reichweite zählt nur bei reinen E-Autos (#16). Der Popup-Titel zeigt den Gerätenamen des Autos statt eines Sensornamens (#17).
- **Tankstellen-Liste:** Mit der Tankerkönig-Integration behalten geschlossene Stationen ihren letzten Preis und bleiben als „zu“ in der Liste, der Filter „Offen“ wirkt wieder (#18).
- **Szenen „zuletzt aktiv“:** Wird eine Szene per Automation oder über ihren input_boolean eingeschaltet, stimmt die Zeit jetzt. „vor x T.“ rechnet überall nach Kalendertagen (#11).
- **Wortlaut:** „62 %“ mit schmalem Abstand, „Wird geöffnet …“ mit Leerzeichen, „Alle Batterien OK“.

## 1.2.4 – 09.10.2026

### Neu
- **Pulse-Kachel und -Popup:** Ist die Integration Pulse installiert, bietet Casora eine eigene Pulse-Kachel an. Sie zeigt, wie viele Geräte Aufmerksamkeit brauchen, und öffnet ein Popup, sortiert wie in Pulse: Ausgefallen, Prüfen, Batterie und Beobachten, mit „Gewechselt“ direkt in der Zeile. „Alles ok“ ist nach Batteriestand sortiert, die schwächsten zuerst.
- **Pulse in der Mitteilungszentrale:** Geräte, die Pulse als „Prüfen“ oder „Ausgefallen“ führt, erscheinen in der Glocke, ein Tipp öffnet das Pulse-Popup. Abschaltbar im Studio unter Benachrichtigungen. Meldet Pulse ein Gerät schon, steht es nicht zusätzlich als schwache Batterie da.
- **Neuer Medien-Player:** Das Menü unter der Welle zeigt das Cover als farbige Bühne mit Fortschritt, Zurück, Play/Pause, Weiter und Lautstärke. Raumkarten und Handy zeigen einen farbigen Streifen mit Zurück, Play/Pause und Weiter. Farbe und Play-Knopf richten sich nach Cover oder App-Logo.
- **Jetzt nach Updates suchen:** Ein Knopf im Updates-Popup fragt Home Assistant, den Supervisor (Core, OS, Apps) und HACS sofort nach neuen Updates.

### Behoben
- **Schatten in Popups:** Der weiche Schatten unter der aktiven Zeile oder Taste (Fußbodenheizung, Jalousien, Schlösser, Licht, Thermostat, Luftreiniger, Geschirrspüler, Sauger) war seitlich oder unten hart abgeschnitten. Er läuft jetzt sauber aus.
- **Thermostat-Text:** Eine Fußbodenheizung öffnet ihre Ventile nur minutenweise. In so einer Pause stand „Bereit“, obwohl der Raum noch unter dem Ziel lag. Jetzt steht „Heizt auf 22°“, bis das Ziel erreicht ist, und dann „An · 22°“.
- **Drüberfahren im dunklen Design:** Fuhr man mit der Maus über eine aktive Zeile im Popup (z. B. einen heizenden Raum), wurde sie dunkel, die Schrift blieb dunkel und war kaum lesbar. Die Zeile bleibt jetzt hell.
- **Studio:** „Aktuelle Wiedergabe“ in der Raumansicht klappt wieder ganz zu und startet zugeklappt. Vorher blieb ein Teil sichtbar und sah aus wie ein zweites Menü.

## 1.2.3 – 09.10.2026

### Behoben
- **Auto-Popup:** Autos, deren Integration nur wenige Sensoren mit deutschen Namen liefert (z. B. „Reichweite“, „Kilometerstand“, „Tankstand“), werden jetzt erkannt. Das Popup blieb dort leer. „Tankstand“ und „Kraftstoffstand“ zählen als Tankfüllstand.
- **Auto-Popup robuster:** Fehlende oder nicht verfügbare Werte verhindern das Öffnen nicht mehr. Strecken stehen in der Einheit des Autos (km oder mi), ohne Türdaten steht „Keine Daten“ statt „Alles zu“.

## 1.2.2 – 09.10.2026

### Neu
- **Fußbodenheizung für alle Räume:** Die Zieltemperatur aller Räume hat jetzt dieselbe Steuerung wie ein einzelner Raum, mit Plus und Minus und dem Regler darunter. Plus, Minus und Regler stellen alle eingeschalteten Räume auf einmal ein. Sind die Räume unterschiedlich eingestellt, zeigt Casora den Durchschnitt.

### Behoben
- **Wetter-Popup:** Die Regenmengen in „Nächste Stunden“ werden unten nicht mehr abgeschnitten.

## 1.2.1 – 09.10.2026

### Neu
- **Kamera-Kachel mit Schnappschuss.** Hat die Kamera eine eigene Schnappschuss-Entität (z. B. Reolink „Schnappschüsse in Hochauflösung“), nimmt die Kachel ihr Bild von dort, schneller und schärfer. Im Studio lässt sich unter „Standbild von“ jede Kamera- oder Bild-Entität festlegen und unter „Bild auffrischen“ der Abstand (5 bis 60 Sekunden). Statt „Live“ steht „Aktuell“, ein altes Bild zeigt sein Alter in Orange.
- **Anzeige-Bedingungen für jede Kachel.** Im Studio hat jede Kachel unter „Sichtbarkeit“ den Bereich „Anzeigen, wenn“, auch Auto, E-Bike und Abfall. Die Bedingung gilt am Desktop und am Handy.
- **Schloss in Casora.** Ein Tipp auf die Schloss-Zeile im Popup öffnet eine eigene Ansicht statt des Home-Assistant-Dialogs: Verriegeln bzw. Entriegeln (mit Rückfrage, wenn eingestellt), „Tür öffnen“, wenn das Schloss das kann, Zustand mit Tür und Akku und der Verlauf von heute mit Auslöser (per App, automatisch, am Schloss). „Ganzer Verlauf“ öffnet das Logbuch für den ganzen Tag.
- **Energiefluss als ruhige Balken.** Im Energie-Popup zeigt Casora den Hausverbrauch mit Akkustand, darunter woher der Strom kommt und wohin der Solarstrom geht, mit Prozent und Watt. Ohne Animation, die Werte aktualisieren sich live.
- **Tanken-Karte neu.** Alle Stationen stehen als Punkte am echten Ort, nur die vier günstigsten bekommen eine Preis-Pille. Die Karte zoomt auf den eingestellten Umkreis und folgt der Auswahl Günstigste, Nächste und Offen. Preise mit zwei Nachkommastellen.
- **Jalousien mit Stufen.** Kachel, Badge, Popup-Ring und Zeilen zeigen dasselbe Symbol, passend zur Position (offen, vier Zwischenstufen, zu).
- **WashData 0.5.8.** Salz und Klarspüler beim Geschirrspüler, Flusensieb und Kondensator beim Trockner, eigene Wartungsaufgaben mit Namen und der Zustand „Angehalten“, wenn die Maschine mittendrin stehen bleibt.

### Behoben
- **Saugroboter im Studio:** Seine Anzeige-Bedingung steht als bearbeitbare Zeilen statt als Rohtext da.
- **Einheitliche Abstände:** Etiketten in den Karten der Popups stehen überall gleich weit vom Rand. Die Rückfrage bestätigt mit demselben Wort wie der Knopf („Entriegeln“).
- **Englisch:** Uhrzeiten im 12-Stunden-Format, Pflege-Zeilen und Aquarium vollständig übersetzt.
- **Tanken-Karte mit Home Assistant 2026.10:** Die Karte erscheint wieder (Home Assistant zeichnet Karten jetzt mit MapLibre). Lanfer-Logo mittig im Kreis.
- **Kamera-Kachel:** Das Standbild erscheint zuverlässig und frischt sich alle 10 Sekunden auf, solange die Kachel sichtbar ist.
- **Rückfrage am Handy:** „Vor dem Schalten fragen“ gilt jetzt auch in Popups, an Reglern und in der Schloss-Ansicht am Handy. Die Knöpfe der Rückfrage sind voll rund wie alle Casora-Knöpfe.
- **Energie-Popup:** Der Energiefluss blinkt nicht mehr bei jedem neuen Wert.
- **Diagramme:** Das Batterie-Popup zeigt seinen Verlauf gleich oben in der Karte, Wetter und Dünger haben ihr Etikett in der Karte, und ein Diagramm landet nicht mehr im nächsten Popup.
- **Glocke:** Symbole sitzen genau mittig im Kreis, das Warndreieck ist optisch ausgeglichen.
- **Studio:** „Verlauf auf der Kachel“ steht unter „Erweitert“. In den Versionen ist „+1 weitere“ wieder normal groß, und der Hinweis zu aktiven Kacheln verdeckt nichts mehr.
- **Aquarium-Kachel:** „Alles ok“ ohne Temperatur, die Temperatur steht nur bei Problemen davor.
- **Saugroboter:** „Räume reinigen“ steht über dem Reinigungsmodus.
- **Englisch:** Die Tanken-Empfehlung ist vollständig übersetzt.

## 1.2.0 – 08.10.2026

### Neu
- **Ruhigeres, einheitliches Design.** Glocke, Wiedergabe-Liste, ⋯-Menü und die Handy-Menüs für Räume und Szenen sind jetzt eine Familie: gleiche Rundung, gleicher Schatten, schlichte Zeilen. Diagramme stehen in allen Popups in derselben Karte, Auswahlfelder und Hauptknöpfe haben einheitliche Größen, die Einzel-Jalousie hat das breite Popup wie alle anderen.
- **Verbrauch als Säulen.** Im Energie-Popup zeigen „Heute“ und „Diesen Monat“ die letzten 7 bzw. 30 Tage als Säulen. Im Netzwerk-Popup schalten Download und Upload das Diagramm um.
- **Tanken im Auto-Popup.** Unter Tankstand und Reichweite steht „Tanken · ab 1,74 €“. Ein Tipp öffnet die Tankstellen in der Nähe auf der Karte von Home Assistant, mit Preisen, Logos, offen oder zu und einer Empfehlung, ob jetzt oder später tanken günstiger ist. Einrichten im Studio unter Einstellungen › Tanken, entweder mit der Tankerkönig-Integration oder einem kostenlosen Tankerkönig-Schlüssel.
- **Eigene Diagramme.** Alle Verläufe in den Popups sind neu: ruhige Linie, Skala rechts, Ablesen mit Finger oder Maus, die große Zahl oben liest mit. Verbrauch pro Tag erscheint als Säulen mit Durchschnittslinie, Temperatur und Luftfeuchtigkeit schaltest du um. apexcharts-card wird nicht mehr gebraucht.
- **Verlauf auf der Kachel.** Energie, Pflanze und Thermostat zeigen auf Wunsch einen kleinen Verlauf auf der Kachel, im Studio pro Kachel einschaltbar.
- **Neue Handy-Menüs (Casora und Casora Nebel).** Räume und Szenen öffnen sich als kleines Fenster über der Leiste. Szenen zeigen, wann sie zuletzt liefen, eine aktive Szene zeigt „Aktiv“. Die Leiste unten hat eine weiße Pille für den offenen Raum.
- **Geräte-Popups neu.** Geschirrspüler, Waschmaschine, Trockner, 3D-Drucker und Auto zeigen den Fortschritt als Leiste unter dem Kopf, die Prognose in einer Zeile und die Pflege daneben.
- **Glocke: „Nicht melden“.** Im Studio unter Einstellungen wählst du Geräte und Sensoren, die nie einen Eintrag in der Glocke erzeugen, zum Beispiel ein Fenster, das immer gekippt ist. Zur Auswahl stehen nur Geräte, die überhaupt melden können, nach Raum sortiert und mit der Art der Meldung.
- **Push bei neuen Casora-Versionen.** Im Studio unter Einstellungen wählst du Handys aus, die bei jeder neuen Version genau einen Push bekommen. Antippen öffnet die Updates. Standard ist aus.
- **Aquarium: Licht direkt im Becken-Popup.** An/Aus, Helligkeit, ein Regler je Farbkanal in der Kanalfarbe und die Modi der Lampe zum Antippen. Der Sprung ins allgemeine Licht-Popup entfällt. Casora erkennt, ob der Zeitplan-Schalter „Home Assistant steuert“ oder „Programm der Lampe“ bedeutet; im Studio umstellbar.
- **Aquarium: Temperatur auf der Kachel und Soll-Bereich.** Die Kachel zeigt die Temperatur („25,4° · Alles ok“). Im Studio stellst du einen Soll-Bereich ein; außerhalb warnt das Popup, ein Statussensor ist nur noch optional. Technik wie Filter und Heizer legst du jetzt im Studio an, auch als Thermostat.

### Behoben
- **Handy-Menüs Räume und Szenen:** kleines Fenster über der Leiste statt ganzflächig, ohne Überschrift, Namen werden nicht mehr abgeschnitten. Aktive Szenen zeigen „Aktiv“ in Akzentfarbe, nur sie sind farbig.
- **Medien ohne Cover:** kein doppeltes Gerätesymbol mehr, Lautstärke und Wiedergabe in der Medienfarbe.
- **Karussell-Punkte** sitzen wieder unten.
- **Szenen-Badges:** Eine aktive Szene zeigt „Aktiv“ statt der Zeit.
- **Raum-Leiste auf Tablet und Desktop:** Der offene Raum ist eine weiße Pille wie am Handy.
- **Wiedergabe-Liste oben rechts:** Sie schließt nicht mehr beim Tippen daneben, nur über die Welle selbst oder Escape, und wandert beim Raumwechsel mit.
- **Handy-Leiste:** Die Leiste unten sah seit 1.1.1 anders aus als gewohnt (zu klein, rund). Sie ist wieder wie in 1.1.0.
- **Räume- und Szenen-Blatt:** Das Blatt lässt sich jetzt wie ein Popup nach unten wegwischen, auch in der Liste. Vorher scrollte dabei der Hintergrund.
- **Szenenfarbe:** Eine im Studio gewählte Szenenfarbe erscheint sofort überall, auch in den Szenen-Badges auf Desktop und Tablet, ohne Neuladen.
- **Updates: „Installieren“ funktioniert.** Der Knopf im Studio nutzt jetzt das HACS-Update von Casora und zeigt Fortschritt und „Neustart nötig“. Unter „Was ist neu“ einer noch nicht installierten Version steht ebenfalls ein Knopf „Installieren“.
- **Studio-Ausrichtung:** Zurück-Pfeil, Szenen-Symbole und der Pfeil in „Popups“ sitzen jetzt genau mittig, „Mit KI ergänzen“ hat Abstand zum Kartenrand.

## 1.1.1 – 08.10.2026

### Neu
- **Fußball-Kachel:** folgt deinem Verein über die Integration Team Tracker (HACS). Die Kachel zeigt das nächste Spiel, den Live-Spielstand oder das Endergebnis mit Wappen oder Landesflagge, und die Ecke sagt auf einen Blick, ob das Spiel bevorsteht, läuft oder vorbei ist.
- **Fußball-Popup:** ein Tipp öffnet das Spiel mit beiden Mannschaften, dem Tabellenausschnitt rund um deinen Verein (die ganze Tabelle einen Tipp entfernt) und der letzten Form, darunter die letzten direkten Duelle mit dem nächsten Gegner. Nationalmannschaften zeigen ihre Flagge.
- **Wann sie erscheint:** wähle, ob die Kachel immer zu sehen ist oder nur in der Spielwoche, am Spieltag, rund ums Spiel oder nur live. Im Studio ist sie der neue Kacheltyp „Fußball“, und der Einrichtungsassistent schlägt sie für Team-Tracker-Sensoren von selbst vor.
- **Am Spieltag aktiv:** ab Mitternacht am Spieltag, während des Spiels und solange das Ergebnis steht, gilt die Kachel als aktiv und rückt in ihrer Reihe nach vorn. Die Ecke wird dann zur farbigen Pille, live in Rot.
- **Handy-Menüs als Blatt von unten (Casora und Casora Nebel):** Das Räume-Menü zeigt jeden Raum mit seinem Zustand („1 Licht an · 22°“), das Szenen-Menü die Szenen als farbige Kacheln. Zum Schließen nach unten ziehen oder daneben tippen.

### Behoben
- **Updates-Popup:** „Verfügbare Updates“ und „KI-Check“ stehen wieder auf einer Höhe, auch wenn „Alle aktualisieren“ daneben steht.

## 1.1.0 – 07.10.2026

Das größte Update seit Casora 1.0. Neu sind das Studio, in dem die Vorschau selbst die Arbeitsfläche ist, und das zweite Design „Casora Nebel“. Dazu kommen über 20 neue Funktionen und rund 200 Verbesserungen und Fehlerbehebungen in Dashboard, Popups, Sicherheit und Energie.

### Gut zu wissen
- Ein installiertes Update wird erst eingespielt, wenn Home Assistant beendet bzw. neu gestartet wird. Bis dahin laufen Studio und Dashboards unverändert mit der bisherigen Version.
- Neu hochgeladene Raumfotos sind jetzt geschützt (siehe Sicherheit). Ältere Raumfotos bitte einmal neu hochladen, damit sie es auch sind.
- Einmal im Studio speichern: Danach übernimmt das Handy-Dashboard bei bedingten Kacheln (z. B. Alarm nur bei Abwesenheit) auch die Bedingung und die Einstellungen vom Desktop, und die gewählte Schrift gilt auch am Handy.
- Das bisherige Studio bleibt erreichbar: „…“ › Hilfe › „Bisheriges Studio öffnen“.

### Neu

#### Studio
- **Die Vorschau ist die Arbeitsfläche:** Titel, Badge oder Kachel anklicken (am Handy antippen), und die Einstellungen öffnen sich gleich daneben, am Handy als Blatt von unten. Badges und Kacheln ziehst du direkt in der Vorschau an ihren Platz, am Touchscreen nach langem Drücken. Der Kopf jedes Editors nennt den Weg („Wohnzimmer › Kacheln“).
- **Werkzeugleiste statt Seitenleiste:** Räume, Inhalt (der Raum mit allen Abschnitten, auch dem, was die Vorschau nicht zeigt), Dashboard (nur dieses Dashboard) und Einstellungen (für alle Dashboards). Menüs und Editoren sagen oben „Gilt für: …“. Alles zum Dashboard (wechseln, neu, umbenennen, Symbol, Zeitreise, Handy-Layout, löschen) steckt im Titelmenü, „…“ heißt „Hilfe & Extras“.
- **Ausprobieren:** Langes Drücken auf eine Kachel oder ein Badge (am Computer auch Rechtsklick oder Alt+Klick) öffnet das echte Popup wie im Dashboard, schon mit dem ungespeicherten Stand. Antippen bleibt Bearbeiten.
- **Speichern ohne Verlassen:** „Speichern“ neben „Fertig“ (auch ⌘S / Strg+S) sichert und lässt das Studio offen. Meldungen, die auf das Speichern warten, haben einen Knopf „Jetzt speichern“.
- **Rückmeldung und Wiederholen:** Nach jeder Änderung erscheint unten eine ruhige Meldung mit „Rückgängig“. Neu ist Wiederholen (⌘⇧Z / Strg+Y).
- **Änderungsliste:** „Bearbeitet · 3 Änderungen ›“ unter dem Titel zeigt in klaren Sätzen, was beim Speichern rausgeht, z. B. „Raum umbenannt: Küche → Küche & Essen“ oder „Uhrzeit: 12-Stunden-Uhr an“. Jede Zeile lässt sich einzeln zurücknehmen und wiederholen.
- **Suche (⌘K):** findet Räume, Kacheln, Badges, Szenen, Einstellungen und Aktionen, auch mit eigenen Wörtern („Verlauf“ findet die Zeitreise, „Hintergrund“ das Raumfoto), und zeigt den Weg dorthin. Geräte ohne Kachel lassen sich direkt aus der Suche hinzufügen.
- **Kacheln vom Gerät her:** „+“ fragt „Was soll auf das Dashboard?“, zeigt zuerst die Geräte des Raums ohne Kachel und wählt die passende Kachelart selbst. Die bisherige Auswahl steht unter „Andere Kachelart …“. Eine neue Kachel öffnet gleich ihren Editor und leuchtet kurz auf.
- **Geräteauswahl wie in Home Assistant:** Name, „Raum · Gerät“ und Zustand, nach Räumen gruppiert, mit Suche, am Handy als Blatt. Geräte heißen überall so, wie sie in Home Assistant benannt sind.
- **Szene aus dem aktuellen Zustand:** Unter „Szene hinzufügen“ › „Aus aktuellem Zustand …“ hakst du die Geräte des Raums ab, stellst Helligkeit und Lichtfarbe direkt im Dialog ein, gibst einen Namen und eine Farbe und speicherst eine echte Home-Assistant-Szene. Nicht erreichbare Lichter stehen ausgegraut dabei.
- **Sichtbarkeit („Wer sieht das?“):** Kacheln, Badges und Räume lassen sich für einzelne Home-Assistant-Benutzer ausblenden, am Desktop und am Handy. „Ansehen als …“ zeigt die Vorschau so, wie ein anderer Benutzer sie sieht. Das Studio sagt ehrlich, dass dies nur ausblendet und kein Zugriffsschutz ist.
- **Vor dem Schalten fragen:** Für jede Kachel, die etwas schaltet oder fährt (Licht, Steckdose, Jalousie, Garagentor, Ventil, Szene, Skript, Knopf), kann das Dashboard vorher nachfragen. Das gilt für jeden Weg: Kachel, Symbol, Popup-Knöpfe und Positionsregler. Bei Sammelkacheln nennt die Frage alle Geräte, der Fokus liegt auf „Abbrechen“.
- **Räume ausblenden statt löschen:** Ein ausgeblendeter Raum bleibt mit allen Einstellungen im Studio, ist am Auge zu erkennen und steht oben im Räume-Menü mit „Einblenden“. „Raum löschen“ bietet „Lieber nur ausblenden“ an.
- **Räume ordnen:** per Ziehen oder „Alphabetisch sortieren“ statt Schritt für Schritt nach vorne.
- **Zeitreise:** hat ihren festen Platz als Uhr neben Rückgängig. Stände stehen in Alltagssätzen („Wohnzimmer gelöscht“, „Foto Küche geändert“), lassen sich benennen und anheften (angeheftete werden nie aufgeräumt), und vor dem Wiederherstellen steht, was dabei verloren geht.
- **Auf Handy öffnen:** ein QR-Code mit der Adresse des Dashboards, direkt im Studio erzeugt, ohne Passwort darin.
- **Badges umbenennen:** Feld „Name auf dem Badge“ für Klima, Beleuchtung, Personen, Medien, Sicherheit, Energie und Szenen, auf Desktop und Handy.
- **Kurze Einführung** beim ersten Öffnen (drei Hinweise, überspringbar, später unter „…“), danach drei kleine nächste Schritte (Foto, Szene, Handy), die sich selbst abhaken.
- **Neue Raumsymbole** für Garage, Briefkasten, Keller, Dachboden und Terrasse/Balkon.
- Kacheln mit einer Bedingung: Ist am Handy eine andere Bedingung gespeichert, sagt der Kachel-Editor das. Beim Speichern gilt die Desktop-Bedingung dann auch am Handy.

#### Design
- **Neues Design „Casora Nebel“:** derselbe Aufbau wie Casora, aber kühles Hellgrau statt Leinen und ein ruhiges Petrol-Blau als Akzent, hell und dunkel. Wählbar im Studio unter Einstellungen › Design und im Einrichtungsassistenten. Licht bleibt gelb, Heizung orange, Alarm rot.
- **Lila für Szenen:** Casora und Casora Nebel haben ein eigenes Lila in der Farbauswahl. Die Farbnamen richten sich nach der Farbe, die das Design wirklich zeigt.
- **Szenenfarben im ganzen Dashboard:** Läuft eine Szene, zeigen Szenen-Badges, Szenen-Popup und Szenen-Menüs (Desktop und Handy) ihre Farbe.

#### Sicherheit und Alarm
- **Rückfrage beim Scharfschalten:** Sind Fenster oder Türen offen oder Schlösser entriegelt, fragt Casora vor dem Scharfschalten nach und nennt bis zu drei davon beim Namen („Achtung: Küchenfenster offen, Haustür entriegelt“). Unscharf schalten fragt nie.
- **Alarm-Popup (Casora-Look):** Ein großer Knopf sagt, was passiert („Scharf schalten · Abwesend“, „Unscharf schalten“, „Abbrechen“ mit Countdown, rot „Alarm beenden“), darunter die anderen Modi. Verlangt die Anlage einen Code, erscheint ein Code-Feld. Gezeigt werden nur Modi, die die Anlage kann.
- **Sicherheits-Badge mit Symbolen:** Die Unterzeile zeigt kleine Symbole mit Zahl statt einer langen Liste, „Gekippt“ hat ein eigenes Symbol, nicht erreichbare Geräte sind durchgestrichen. Neue Einstellung: „Automatisch“ (Startseite kurz, Räume ausgeschrieben), „Immer kurz“ oder „Immer ausführlich“.
- Ist alles zu, sagt das Sicherheits-Badge „Alles sicher“, bei Alarm „Alarm!“, statt „1 Schloss“ steht „Schloss offen“. Das gilt auch in Hemma 1 und Hemma 2.

#### Popups, Energie und Geräte
- **Kamera-Kachel „Status von“:** freiwillig je Kamera-Kachel eine zweite Entität (eine andere Kamera oder ein Verbindungssensor), die sagt, ob die Kamera erreichbar ist. Für ein Bild über einen Proxy (go2rtc, Frigate, Scrypted, ONVIF-Proxy), der „bereit“ meldet, obwohl die Kamera weg ist. Ist sie nicht verfügbar (ein Verbindungssensor auch bei „aus“), zeigt die Kachel „Offline“ und das Sicherheits-Badge „Kamera offline“. Bild und Popup kommen weiter von der Kamera der Kachel. Ohne diese Einstellung ändert sich nichts.
- **Licht-Popup eines Raums:** neuer Knopf „Alles aus“. Das Popup einer einzelnen Lampe zeigt alle Leuchten des Raums.
- **Licht-Popup für das ganze Haus (Startseite):** „Alles aus“ gibt es auch hier, mit Rückfrage vor dem Ausschalten. Lichter, die man nicht sieht, bleiben unberührt.
- **Energie-Popup:** Die größten Verbraucher (bis zu 5) erscheinen auch ohne Zuordnung im Studio. Casora findet sie selbst und lässt Haus-, Netz-, Solar- und Akkuwerte weg. Jeder Sensor der Raumsumme steht mit seinem Wert im Popup.
- **Assist-Vorschläge aus deinem Zuhause:** passend zur Tageszeit, mit deinen Raumnamen und zuerst dort, wo gerade etwas zu tun ist (offenes Fenster, Licht an, Tür entriegelt). Die Spracheingabe nutzt die bevorzugte Assist-Pipeline deines Hauses.
- **Aquarium-Kachel:** neue Einstellung „Akku-Hinweise“ (Automatisch, Immer, Nie). Gibt es schon eine Batterien-Kachel, meldet die Aquarium-Kachel einen schwachen Fühler-Akku nicht noch einmal. Leck und Temperaturwarnung meldet sie wie bisher.
- **Handy-Raumseite:** Jalousien und Rollläden haben eine eigene Gruppe „Jalousien“ statt unter „Klima“ zu stehen, Garagen- und Hoftore stehen unter „Sicherheit“.
- **Saugroboter-Karte von selbst:** Ist im Studio keine Karte eingetragen oder gibt es die eingetragene nicht mehr, sucht das Saugroboter-Popup die Karte am Gerät selbst (Roborock: Karte des aktuellen Stockwerks, andere Integrationen: Kamera „…_map“). Eine eingetragene Karte hat Vorrang. Die Karte sitzt auf Handy, Tablet und Desktop vollständig und unverzerrt in ihrer Fläche und wechselt beim Aktualisieren ohne Flackern. Das Studio zeigt beim Feld „Karte“, welche gefunden wurde.

### Verbessert

#### Studio
- Überall „Handy“ statt „Mobil“, der Reiter „Elemente“ heißt „Inhalt“, und jeder Reiter erklärt beim Zeigen in einem Satz, was darin steckt. Das Design steht unter Einstellungen › Design, im Dashboard-Menü bleibt „Bedienung“.
- Der Kachel-Editor zeigt das Wichtige oben, „Sichtbarkeit & Rückfrage“ und „Popup“ sind zugeklappt mit kurzer Zusammenfassung. Beschriftungen von Schaltern lassen sich mit anklicken.
- Die Vorschau zeigt Kacheln so benannt wie das Dashboard, Kacheln ohne eigenen Namen nennen klein ihre Art (z. B. „3D-Drucker“), Kacheln, die ihre Daten selbst finden, zeigen „Automatisch“ statt „Gerät fehlt“.
- Die Desktop-Vorschau hat das Seitenverhältnis deines Bildschirms. Swipe-Karten erscheinen als eine Kachel mit Seitenpunkten. Neue oder entfernte Kacheln stehen sofort in der Handy-Vorschau.
- Tablet: Hochkant liegt der Editor unter der Vorschau, die Vorschau ist hochkant und mehr als doppelt so breit. Die Werkzeugleiste kürzt ihre Beschriftungen stufenweise, die Knöpfe bleiben an ihrem Platz, und nichts überlappt mit „Speichern“.
- „Neu in …“ zeigt alle Geräte des Raums ohne Kachel, auch solche, die nur einem Bereich zugeordnet sind.
- „Desktop und Handy angleichen“ meldet sich als ruhiger Hinweis in klaren Sätzen statt als oranges „2 Unterschiede“.
- Am Handy ist das Studio dunkel, wenn Home Assistant dunkel ist. Überschriften, Zurück und Schließen sind lesbar, Einstellungsseiten sind deckend.
- Einstellungen nutzen Schalter statt Häkchen, wiederholte Zeilen nennen ihre Überschrift nur einmal, Menüs am Desktop sind so hoch, dass das Raummenü ganz passt. „Einstellungen speichern“ ist klar von „Fertig“ getrennt.
- Im Casora-Look stehen Bernstein, Eisblau und Gold nicht mehr zur Wahl, weil sie wie Orange, Blau und Gelb aussahen. Schon gewählte Farben bleiben.
- Hinweise zum Einrichten („im Casora Studio zuordnen“) sehen nur Admins, alle anderen sehen „Noch nicht eingerichtet“.

#### Dashboard und Popups
- Popups sind ganz deckend, haben einheitliche Überschriften und Abstände, und die aktive Zeile sieht überall gleich aus.
- Am Handy sind Knöpfe und Tippflächen überall mindestens 44 Pixel groß (Schließen, Zurück, Schalter, Szenen-Chips, Farb- und Quellen-Pillen, Kamera-Vollbild). Bildschirmleser hören „Schließen“ und „Zurück“ in deiner Sprache.
- Besser lesbar im Casora-Look: dunklerer Start-Knopf, kräftigere ausgeschaltete Kacheln, gleiche Schriftgrößen für gleiche Rollen, am Tablet Kleingedrucktes mindestens 13 px.
- Jalousie-Popup: Schnellwahl „Zu · 25 % · 50 % · 75 % · Auf“ mit genug Platz, Rollos, Fensterläden und Behänge stehen gemeinsam unter „Jalousien“.
- Saugroboter-Popup: Modusknöpfe füllen die Breite, nichts wird abgeschnitten, Programme ohne den Gerätenamen davor, auf Englisch vollständig übersetzt.
- Kamera ohne Bild zeigt eine ruhige Fläche mit Kamera-Symbol und „Kein Bild“ statt einer schwarzen Kachel mit „Live“.
- Alarm-Popup: Der Kopf zeigt die Farbe des aktiven Modus (scharf = in Ordnung), Rot nur bei Alarm. Das Thermostat-Popup zeigt im Kopf dasselbe Symbol wie die Kachel.
- Schaltbare Einzelgeräte haben einen Schalter auf der Kachel, neu auch der Luftreiniger, Gruppen nicht.
- Glocke: überall derselbe Punkt bei neuen Mitteilungen, das Menü hat eine Überschrift. Ein Tipp auf einen Eintrag öffnet dasselbe Popup wie der Tipp auf die Kachel.
- Raumleiste am Computer: Mit der Tastatur sieht man, welcher Raum gewählt ist, nach einem Mausklick erscheint kein Rahmen mehr.
- Handy, Casora-Look: Die Badges auf der Startseite stehen wieder genau so eng wie in den Räumen (8 px) und sind so breit wie ihr Inhalt. Beim Wechsel in einen Raum stehen die Kacheln sofort an ihrem Platz.
- Energie-Badge im Raum zählt alle Geräte (auch gleich benannte und den Eigenverbrauch eines Schaltaktors), nur Leistung, rechnet kW in W um und überspringt nicht erreichbare Sensoren. Ein abgewählter Sensor bleibt ausgeschlossen, „Alle aufnehmen“ zeigt, was noch nicht mitzählt.
- Lüften: Nach einem Neustart zählt die Offen-Zeit eines Fensters weiter. Ohne Außensensor steht „Außenwerte fehlen“ statt „draußen feuchter“.
- Temperaturen, Niederschlag und Kosten erscheinen in der Einheit bzw. Währung von Home Assistant oder des Sensors (z. B. °F, Zoll, CHF). Die KI-Coaches bekommen Temperaturen in der richtigen Einheit.
- „Vor 36 Stunden“ heißt „Gestern“, kurze Laufzeiten zeigen Minuten statt „0 Std.“.
- Kamera- und Pflanzen-KI sagen ohne eingerichtete KI, woran es liegt („Keine KI eingerichtet“).
- Handy beim Scrollen (Casora und Nebel): Oben schwebt eine kleine Pille mit dem Wichtigsten, im Raum z. B. „Schlafzimmer · 21° · Licht aus“, auf der Startseite „Zuhause“ neben Glocke und Menü. Antippen springt nach oben. Statt des Balkens mit harter Kante läuft der Inhalt unter einem weichen Verlauf durch, zurück geht es über die untere Leiste.

#### Übersetzungen
- Englisch: viele Lücken geschlossen, z. B. Termine, „Neu: …“, Updates („2 available“), Energie, Rezepte, Abfuhrtermine, Saugroboter, Alarm-Countdown, Windrichtungen (NE/SE), Müll-Dienst („Next turn“).
- Medien-Badge: pausierte Wiedergabe heißt „1 pausiert“ statt „1 läuft“. Szenen-Badge: „Keine aktiv“. Thermostat-Kachel mit Dezimalkomma („19,5°“).

### Behoben

- Studio-Vorschau auf Englisch: Raumnamen stehen so da wie im Dashboard („Küche“ wird zu „Kitchen“). In den Feldern des Studios behält ein Raum den Namen, den du eingegeben hast.
- Mit Home Assistant 2026.10 fehlte auf iPhones bis iOS 17 die Unschärfe hinter Kacheln und Popups. Sie ist wieder da.
- Glocke: Eine Tür oder ein Fenster mit Kontakt- und Kippsensor steht nur noch einmal in der Glocke, je nach Stellung „ist gekippt“ oder „ist offen“.
- Automatisch einrichten: Eine Lichtgruppe des Raums mit einer Untergruppe ohne Bereich wird wieder für den Raum genommen statt einer einzelnen Lampe.
- „Alles aus“ im Licht-Popup ist mit der Tastatur erreichbar und bedienbar.
- „+N weitere“ in der Verlustliste der Zeitreise zeigt bei Bedienung mit der Tastatur einen Fokusrand.

#### Dashboard und Popups
- Heizungs-Popup: Plus, Minus und der Temperatur-Balken reagieren wieder (Touch und Maus). Bei „Aus“ ist die Zieltemperatur sichtbar, Einstellen schaltet auf Heizen.
- Thermostat im Modus „Automatik“ zeigt „Automatik · 21°“ statt „Aus“, ein Tipp schaltet es aus statt auf manuelles Heizen. Fehlt eine Zieltemperatur, steht nie mehr „undefined°“.
- Fußbodenheizung: Ein vom iPhone unterbrochenes Ziehen am Balken verstellt beim nächsten Wischen nichts mehr. Liefert ein Sensor keine Zahl, fehlt nur diese Zeile.
- Alarm-Popup: Die Modus-Zeilen (Abwesend, Nacht, Urlaub, Bypass) schalten wieder. Eine Alarm-Kachel ohne zugeordnetes Gerät zeigt dieselbe Anlage wie ihr Popup.
- Schlösser: Der Schalter steht bei „Verriegelt“ auf An, der Kopf nennt bei gemischtem Zustand „1 entriegelt“. Ein geöffnetes Schloss heißt „Offen“ mit offenem Symbol statt „Blockiert“. Am Tablet verdeckt der Schalter die Überschrift nicht mehr.
- Jalousie-Popup: Die Markierung Zu/25/50/75/Auf folgt der echten Position.
- Beleuchtung: Halten auf das Badge und Licht-Chips öffnen das Casora-Licht-Popup mit den echten Lichtern des Raums. Der gewählte Weißton und die gewählte Lichtfarbe sind hinterlegt.
- Licht-Popup des ganzen Hauses: Die Leiste mit den Räumen flackert nicht mehr, wenn ein Raum mit mehreren Lichtern eingeschaltet wird.
- Automatisch einrichten: Die Raum-Kachel „Beleuchtung“ nimmt nie mehr die Lichtgruppe des ganzen Hauses.
- Glocke: Meldungen ohne passende Kachel (z. B. eine Pflanze) öffnen das Casora-Popup statt eines technischen Home-Assistant-Fensters.
- Pflanzen-Popup am Handy: lange Messwert-Namen schieben das Popup nicht mehr breiter als den Bildschirm. Der Pflanzenname fällt vorn auch dann weg, wenn er dort ohne Umlaute geschrieben ist, und der Zusatz „ 2“ von Home Assistant bei doppelten Namen entfällt. Die Werte rechts sind immer ganz zu sehen.
- Energie: „Einspeisung gesamt“, Zähler in Wh und Leistung in kW werden richtig angezeigt (z. B. 1,5 kWh statt 1500 kWh, 2,5 kW statt 3 W). Der Hinweis ohne Tageswerte ist vollständig lesbar.
- Musik-Popup: Die Tasten springen beim Abspielen nicht mehr, am iPad quer sind Tasten und Lautstärke ohne Scrollen zu sehen.
- Abfall-Popup: Die Pfeile zum Blättern im Monatskalender sind nicht mehr oben abgeschnitten.
- Szenen ohne Editor-Konfiguration (YAML, Hue) zeigen nach dem Start kurz „Aktiv“.
- Licht-Kachel: Ein eigener Popup-Titel wird im Popup angezeigt.
- Symbole aus einem nicht installierten Symbolsatz zeigen ein Standardsymbol statt eines leeren Kreises.
- Assist per Sprache: Kommt keine Antwort, ist die Eingabe nach 45 Sekunden wieder bedienbar.
- Design „Casora“ hell: In Home Assistant (z. B. „Bedingung hinzufügen“ im Automations-Editor) sind die nicht gewählten Reiter „Nach Typ“ und „Bausteine“ wieder lesbar. Das Dashboard bleibt unverändert.

#### Handy
- Eine im Studio ausgeblendete Kachel fehlt auch auf der Raumseite und den Kategorieseiten.
- Wer gleich nach dem Laden einen Raum wählt, sieht ihn sofort. Nach dem Licht-Popup rutscht der Inhalt nicht mehr nach unten.
- Der Titel der Startseite wechselt nicht mehr zwischen „Home“ und „Zuhause“. Nach einem Umzug von Hemma 1 heißt die Übersicht wie am Desktop.
- Die Sicherheit-Seite lädt ohne Fehler. Glocken-Liste und Räume-Menü sind deckend.
- Im Räume-Menü sitzt die Markierung des offenen Raums ringsum gleich weit vom Rand, ihre Ecken folgen der Rundung des Menüs, und das Symbol hat links so viel Luft wie zum Text.

#### Studio
- Kein Speicherweg (Assistent, neue Szene, Einstellungen) überschreibt mehr ein Dashboard, für das Speichern gesperrt ist. Nach einem Lesefehler schreibt das Studio nichts.
- Änderungen, die während des Speicherns entstehen, bleiben als ungespeichert markiert. ⌘S während eines Dashboard-Wechsels speichert nicht mehr nur die halbe Fassung.
- Einstellungen speichern (z. B. Lüften) wirft nicht mehr aus dem Studio, am Handy springt die Leiste danach richtig zurück.
- „Diesen Stand wiederherstellen“ fragt nur einmal und ist auch über „…“ am Stand erreichbar.
- Für dich ausgeblendete Geräte öffnen sich nicht mehr über die Glocke oder ein Sammel-Popup. „Ansehen als“ und das Sicherheits-Badge zählen nur, was diese Person sieht.
- Ein Dashboard, das inzwischen zu Casora gehört, erscheint nach spätestens einer Stunde in der Auswahl. Neue oder entfernte Szenen erscheinen beim Zurückkehren in den Tab.
- Hinter Geräte-Assistent und YAML-Import bleibt das neue Studio stehen. Dialoge mit drei Knöpfen ragen nicht mehr über den Rand.
- Eine weiße Lampe heißt im Szenen-Dialog „weiß“ statt „rot“, das Studio sagt wie das Dashboard „An“ statt „Ein“.
- Die Vorschau im Look „Casora“ zeigt das Dashboard jetzt maßstabsgetreu, nur verkleinert: Kacheln, Badges und Titel stehen im selben Verhältnis wie auf dem Bildschirm, und es passen gleich viele Kacheln in die Reihe (vorher waren die Kacheln zu klein und die Badges zu hoch).

#### Updates und Hintergrund
- Bricht das Einspielen eines Updates ab (z. B. Speicher voll), bleibt die laufende Version unverändert. Ein installiertes Update wird nicht erneut angeboten.
- Ohne Internet startet Casora nicht mehr bis zu 20 Sekunden verzögert. Ist ein einzelnes Karten-Update nicht abrufbar, werden die übrigen trotzdem gefunden.
- Liegt beim Start ein Karten-Update bereit, werden die Dashboards zuverlässig mit dem neuesten Stand gespeichert. Speichern zwei Dashboards gleichzeitig, geht unter „Versionen“ nichts mehr verloren.
- Eigene Schriften mit gleichem Dateinamen in zwei Familien überschreiben sich nicht mehr.
- Der Konfigurieren-Dialog sagt bei falschen Werten „Ungültige Eingabe“ statt „Ungültige Zeit“. Umzug „Vorlage anpassen“ meldet unpassende KI-Änderungen verständlich.
- Alle Kacheln und Badges geben beim Antippen ein kurzes Feedback, jetzt auch Heizung, Fußbodenheizung, Luftbefeuchter, Luftreiniger, Bewegung und Anwesenheit. Plus und Minus der Zieltemperatur geben beim Drücken sichtbar nach.

### Sicherheit
- Neu hochgeladene Raumfotos bekommen einen nicht erratbaren Dateinamen. So kann niemand ein Foto deiner Wohnung über eine einfache Adresse wie „wohnzimmer.jpg“ abrufen. Ältere Fotos einmal neu hochladen.
- Die Dienste „Casora einrichten“ und „Casora umstellen“ dürfen nur Administratoren aufrufen. Nach dem Entfernen von Casora lassen sie sich nicht mehr aus alten Automationen starten.
- Benutzer ohne Admin-Rechte können über die Handy-Raumbadges nicht mehr den Aufbau eines Dashboards lesen, das nur für Admins sichtbar ist.
- Hinweistexte anderer Integrationen im Updates-Popup, Vorlagentexte und Raumnamen in Assist-Vorschlägen werden sicherer verarbeitet (Vorsorge, war nicht ausnutzbar).

### Leistung
- Das Studio öffnet sich viel schneller: erneut geöffnet am Handy nach etwa 2 statt 8 Sekunden, am Desktop nach 0,6 statt 2 Sekunden. Es lädt dafür nicht mehr jedes Mal alle Dashboards herunter.
- Programmcode und Kartenvorlagen des Studios kommen gepackt (1,1 statt 4,6 MB) und bleiben im Browser gespeichert, bis Casora aktualisiert wird.
- Am Handy reagieren die Editoren etwa doppelt so schnell, am Desktop liegen fast alle Aktionen unter 0,1 Sekunden. Ein Speicherleck ist behoben, das Studio wird bei langer Arbeit nicht mehr langsamer.
- Raumfotos brauchen am Handy nur noch etwa ein Viertel der Daten, am Desktop ein Drittel (WebP, am Handy verkleinert). Deine Originalfotos bleiben unverändert.
- Weniger Akku- und Rechenlast im Leerlauf, und Wand-Tablets werden über Tage nicht mehr träger, weil Kachelreihen und Swipe-Karten ihren Speicher wieder freigeben.

## 1.0.11 – 05.10.2026

### Verbessert
- Welle (Casora-Look, Desktop/Tablet): Läuft etwas, öffnet sich die Liste unter der Welle von selbst, auch nach dem Neuladen. Klappt man sie selbst zu (Welle, daneben tippen, Escape), bleibt sie auf diesem Gerät zu, auch nach dem Neuladen, bis eine neue Wiedergabe startet. Schließt sie sich von selbst, weil nichts mehr läuft, zählt das nicht als zugeklappt.

## 1.0.10 – 05.10.2026

### Neu
- Wiedergabe im Casora-Look (Welle oben, Handy-Liste, Medien-Zeile im Raum): Spielen mehrere Player denselben Titel desselben Interpreten, stehen sie in einer Zeile, z. B. „HomePod Küche + Büro · NICKLAS“, ab drei Playern „HomePod Küche + 2“. Play und Pause steuern alle Player der Zeile zusammen, Antippen öffnet das Popup des ersten.
- Wiedergabe ausblenden: Eine Zeile nach links wischen (Finger oder Maus) zeigt „Ausblenden“. Die Wiedergabe verschwindet dann nur auf diesem Gerät, bis der Player etwas anderes spielt. Sind alle ausgeblendet, verschwindet auch die Welle oben.

### Behoben
- Wiedergabe nach dem Laden: Im Casora-Look blitzte nach Cache leeren oder Neuladen kurz der alte Player auf (Desktop: Kachel-Stapel unter der Welle, Handy: Medien-Zeile), bis die Zusatz-Skripte nachgeladen waren. Die Vorlagen erkennen den Casora-Look jetzt schon beim ersten Zeichnen am Theme und blenden den alten Player gleich aus.
- Wiedergabe: Pausierte Player verschwinden nach der Pausen-Frist jetzt von selbst. Bisher blieben sie in Welle und Listen stehen, bis irgendein anderer Player wechselte, und die Anzeige sprang dann plötzlich um. Außerdem gewann am Handy manchmal eine ältere Fassung der Wiedergabe-Logik aus der Vorlage; jetzt gilt überall dieselbe.
- Szenen „Zuletzt aktiv“: Tage werden nach Kalendertag gezählt. Eine Szene von gestern Abend heißt jetzt „Gestern“ statt ab 36 Stunden „Vor 2 Tagen“ (#12, Refs #11).

## 1.0.9 – 05.10.2026

### Neu
- Handy-Raumseite wie am Desktop und Tablet: Die Badges oben auf der Raumseite am Handy sind jetzt dieselben wie im Raum-Kopf am Desktop/Tablet: Sicherheit, Klima, Licht, Personen, Energie und Medien, mit denselben Texten, in derselben Reihenfolge und mit derselben Einstellung „einzeln oder gesammelt“. Antippen einer Sammel-Badge klappt ihre Einzelnen darunter auf (nur auf diesem Gerät). Bisher zeigte das Handy eine eigene, kleinere Auswahl: ohne Energie, Klima als einzelne Messwerte, Türen und Fenster nur teilweise. Das greift für alle Dashboards automatisch mit dem Update, ohne Speichern im Studio, auch für aus Hemma umgezogene. Die Handy-Vorschau im Studio zeigt dasselbe.
- Luftqualität im Badge (Casora-Look): neues Wind-Symbol; bei mäßiger Luft kommen zwei, bei schlechter vier Partikel dazu. Der Kreis hat wieder die normale Stufenfarbe.

### Verbessert
- Handy, Casora-Look (hell und dunkel): Der Schleier über dem Hintergrundfoto kommt jetzt von oben und reicht bis knapp unter „Favoriten“, damit Titel, Badges und die erste Überschrift gut lesbar sind. Darunter bleibt das Foto klar bis ganz unten, ohne Leinen- bzw. Anthrazit-Fläche am unteren Rand. In 1.0.8 war der Schleier bei „Favoriten“ schon fast weg und unten lag dafür ein heller Verlauf. Die Raumseiten am Handy bekommen denselben Verlauf von oben.

## 1.0.8 – 05.10.2026

### Neu
- Wetter über dem Raumtitel am Desktop und Tablet größer (Casora-Look): Temperatur und Symbol deutlich größer, daneben zweizeilig der Zustand und „H 17° · T 9° · 20 % Regen“ aus der Tagesvorhersage. Ohne Tagesvorhersage fällt die zweite Zeile weg. Im Studio unter Wetter lässt sich das mit „Details anzeigen“ abschalten, dann stehen nur Temperatur und Symbol da. Das Handy bleibt unverändert, Hemma 1 und Hemma 2 ebenso.
- Die Uhr oben links ist im Casora-Look minimal größer (16 statt 15 px).

### Geändert
- Die Themes haben neue Namen: Casoras eigener Look heißt im Profil jetzt „Casora“ (vorher „Casora Weich“), die beiden klassischen Looks „Hemma 2“ (vorher „Casora Standard“) und „Hemma 1“ (vorher „Casora Glass“). Eine gespeicherte Wahl zieht beim ersten Start von selbst mit, auch die eigene Wahl im Browser.
- Alarm im Casora-Look: „Aktiv · Abwesend“ statt „Aktiv · Unterwegs“, passend zum Modus in Alarmo.
- Handy, Casora-Look hell: Der Leinen-Schleier über dem Hintergrundfoto reicht nur noch von oben bis etwa „Favoriten“, darunter bleibt das Foto klar und läuft erst ganz unten weich in Leinen aus. Bisher lag er von oben bis unten über dem Foto, alles wirkte milchig. Auch die Raumseiten am Handy sind dadurch klarer.
- Luftqualität im Badge (Casora-Look): sieben große Punkte statt der feinen Punktgrafik, die Punkte wachsen mit der Belastung, der Kreis ist etwas dunkler. Das alte Symbol war im kleinen Kreis kaum zu erkennen, vor allem auf Gelb.
- KI-Update-Prüfung: Für Casora-Updates bekommt die KI die Release-Notes direkt mit, statt sie selbst bei GitHub abzurufen. Bisher kam dort oft „Release-Notes nicht abrufbar“.

### Behoben
- Kameras: Eine Kamera gilt nur noch als offline, wenn Home Assistant sie als nicht verfügbar meldet. Bisher hat Casora zusätzlich ein Standbild abgerufen; bei langsamen Kameras (zum Beispiel Reolink, Standbild bis über 10 Sekunden) brach Home Assistant ab und Kachel, Badges und Popup zeigten „Offline“, obwohl die Kamera lief. Das Popup legte das sogar über ein laufendes Live-Bild.
- Saugroboter: „hat fertig gereinigt“ stand nach einer Reinigung mit Zwischenstopps (Mopp waschen) manchmal zweimal in der Glocke, etwa nach einem Home-Assistant-Neustart mitten in der Reinigung. Jetzt bleibt je Reinigung genau eine Meldung, zur letzten Rückkehr an die Station.
- Popup „Türen & Fenster“ im Casora-Look hell: Die weißen Zeilen hatten unten an den Ecken einen eckigen grauen Schatten. Der Schatten läuft jetzt weich um die runden Ecken.

## 1.0.7 – 05.10.2026

### Verbessert
- Weich, Kachelreihe am Desktop und Tablet: Liegen rechts noch Kacheln, blendet die angeschnittene Kachel weich zum Rand aus, darunter zeigen kleine Seitenpunkte, wie viel noch kommt (antippbar). Einstellbar über die Theme-Variable `casora-row-overflow` (`fade`, `arrows` oder `more`).
- Akku-Anzeigen überall einheitlich: OK, Schwach (20 % oder weniger), Fast leer (10 % oder weniger), Lädt und Unbekannt, mit denselben Wörtern und Farben in Batterien-Kachel und -Popup, Glocke, Schloss, Aquarium, Saugroboter und Thermostat. Die Glocke färbt nach dem schwächsten Akku orange oder rot statt immer rot.
- Weich, Popups: Inhaltskarten heben sich unter dem Mauszeiger nicht mehr an, lange Popups haben unten mehr Luft und blenden in der Popup-Farbe aus.
- Weich, Jalousie-Popup: Kopf, Regler und Zeilen zeigen dasselbe Lamellen-Symbol wie die Kachel.
- Weich, Handy-Raumseite: Kategorie-Überschriften so groß wie „Szenen“; eine leere Kategorie zeigt einen Hinweis statt leer zu bleiben.
- Weich dunkel: ausgeschaltete Schalter warmgrau mit cremefarbenem Knopf statt fast schwarz.
- Alarm-Popup: Modusliste in voller Breite, der Schalter heißt „Alarm“ (an = scharf).
- Pflanzen-Popup: zeigt nur noch Pflanzen-Messwerte, keine fremden Sensoren mehr.
- Rezept-Popup (Weich): Knöpfe in Ton und Sand, Titel kräftiger.
- Weich, Kachelreihe am Desktop und Tablet: Der weiche Verlauf sitzt jetzt fest am Rand der Reihe, die Kacheln laufen darunter durch; er wandert nicht mehr mit einer Kachel mit und zeigt keine harte Schattenkante. Das Wischen mit Touchpad oder Mausrad läuft wieder flüssig: Die Reihe rastet nicht mehr an Kachelkanten ein (in Chrome zog sie bei jedem Wischschritt zurück, in Safari hing sie und sprang nach dem Loslassen nach; bei Touch bleibt das sanfte Einrasten, die Pfeile landen weiter an einer Kachelkante), beim Zurückwischen läuft die Reihe am Anfang nicht mehr in die Zurück-Geste des Browsers und hängt dort nicht mehr, der Verlauf ändert mitten im Wischen nicht mehr den Aufbau der Kacheln, und die Reihe misst höchstens einmal pro Bild nach, nur noch beim Umsortieren statt bei jeder Zustandsänderung, und der Player „Aktuelle Wiedergabe“ schiebt pro Sekunde nur noch die Fortschrittsbalken weiter, statt die Liste neu zu bauen.
- Weich, „Aktuelle Wiedergabe“: Statt des seitlich scrollenden Karussells (Handy) und der Medien-Pillen unter den Badges (Desktop und Tablet) stehen alle Player jetzt in einer ruhigen Karte, je Player eine Zeile mit Cover, Titel, „Interpret · Gerät“, dünnem, mitlaufendem Fortschritt und rundem Play/Pause-Knopf. Antippen einer Zeile öffnet wie bisher das Medien-Popup. Am Desktop und Tablet stehen die Zeilen nebeneinander und brechen um, statt seitlich zu scrollen; damit ist auch die abgeschnittene Schattenkante unter dem bisherigen Player weg. Standard und Glas bleiben unverändert. Die Studio-Vorschau am Handy zeigt die neue Liste ebenfalls.
- Weich, Medien-Welle oben rechts (Desktop und Tablet): Ein Tipp auf die Welle öffnet jetzt ein ruhiges Menü darunter im Stil des Mitteilungsmenüs, statt den Stapel der Mini-Player-Kacheln aufzuklappen. Jeder Player ist eine Zeile genau wie in der Liste „Aktuelle Wiedergabe“: Cover, Titel, „Interpret · Gerät“, dünner, mitlaufender Fortschritt und runder Play/Pause-Knopf im Akzent-Ton. Lange Titel enden mit Auslassungspunkten, ohne Cover steht ein Noten-Symbol. Antippen einer Zeile öffnet wie bisher das große Medien-Popup; Tipp neben das Menü, erneut auf die Welle oder Escape schließt es. Endet die letzte Wiedergabe bei offenem Menü, blendet es sich selbst aus und die Welle verschwindet wie bisher. Hell und dunkel. Am Handy gibt es keine Welle, dort bleibt alles wie es ist; Standard und Glas behalten den Kachel-Stapel. Die Studio-Vorschau am Desktop zeigt die offene Welle als dieselbe Liste.
- Weich, Navigationsleiste am Handy: kompakte Kapsel nur mit Symbolen; das aktive Ziel wird zur Pille in hellem Sand mit seinem Namen (Zuhause, der offene Raum oder Szenen), wie in der Raumleiste am Desktop. Fläche, Schatten und Unschärfe kommen von der Desktop-Raumleiste, die Raum- und Szenen-Menüs sehen aus wie ihre Menüs (gleiche Fläche, normale Schrift, aktiver Eintrag in hellem Sand). Alle Ziele, die Menüs und der Raumwechsel funktionieren wie bisher. Standard und Glas behalten die Leiste mit Beschriftung. Die Studio-Vorschau am Handy zieht mit.
- Weich, Knöpfe oben rechts: gleicher Aufbau, gleiche Knöpfe und gleiche Einträge im ⋯-Menü wie bisher, ruhigere Optik. Die Kapsel am Handy ist 48 px hoch, die Kreise am Desktop sind 40 px groß mit 8 px Abstand und bleiben mittig zur Raum-Leiste; beide haben dieselbe helle Fläche mit weichem Schatten, ohne Randlinie und Glanzkante. Die Symbole sind etwas leichter, der Trennstrich kürzer und zarter, Zähler und Punkt der Glocke Karamell statt Rot, und die Medien-Welle (wenn etwas spielt) steht in einem passenden Kreis in Ton-Tinte. Casoras Menüs bekommen 44-px-Zeilen, leicht getönte Symbolkreise und 24 px Radius. Hell und dunkel; Standard und Glas bleiben unverändert.
- Abfall-Kachel und Abfall-Popup (Weich-Look): Am Abholtag zeigt die Kachel jetzt die Farbe der Tonne als vollen Kreis mit hellem Symbol. Bisher war Restmüll ein graues Symbol auf grauem Kreis und ging vor allem im Dunkelmodus fast unter. Alle Abfallarten nutzen überall die Popup-Farben (Kachel, Popup, Monatskalender, Kalenderpunkte), Restmüll als deckendes warmes Taupe je Modus statt eines halb durchsichtigen Brauns. Problemstoffe bekommen ein eigenes Rot statt desselben Oranges wie Sperrmüll. Einstellbar über die Theme-Variablen `casora-waste-rest`, `casora-waste-bio`, `casora-waste-paper`, `casora-waste-yellow`, `casora-waste-glass`, `casora-waste-bulky`, `casora-waste-hazard`, `casora-waste-other` und `casora-waste-glyph`. Andere Looks bleiben unverändert.

### Behoben
- Saugroboter in der Glocke: Ein Sauger, der mitten in der Reinigung zur Station fährt (Mopp waschen, absaugen, laden), meldet nicht mehr bei jedem Andocken „hat fertig gereinigt“. Verrät die Integration den Grund (Status wie Moppwäsche, Absaugen, Trocknen oder Laden, Fortschritt unter 100 %), zeigt die Glocke stattdessen einen laufenden Eintrag „Pause · wäscht Mopp“. Ein eindeutiges Ende (Fortschritt 100 %, neues „Letztes Reinigungsende“, Status fertig) zählt sofort. Ohne solche Sensoren gilt der Sauger nach 10 Minuten Ruhe an der Station als fertig; fährt er vorher wieder los, ist es dieselbe Reinigung. Gilt für alle Hersteller, live und beim Neuaufbau der Glocke aus dem Logbuch; falsche Einträge früherer Zwischenstopps verschwinden.
- Kameras: Eine Kamera, die eine Zeit lang kein Bild lieferte, blieb in Badges als „offline“ stehen, auch wenn sie längst wieder lief. Als offline gemerkte Kameras werden jetzt jede Minute und beim Zurückkehren zur Seite neu geprüft, alle Karten und Badges mit dieser Kamera zeichnen sich dann neu.
- Handy-Kachelraster: Eine Kachel, die nur unter einer Bedingung erscheint (zum Beispiel die Alarm-Kachel bei „Abwesend“), war einige Pixel höher als die anderen kleinen Kacheln, der Abstand zur Kachel darunter schrumpfte. Sie hat jetzt in jedem Look genau die Reihenhöhe.
- Weich, Sicherheit: Kacheln, Badges, Popups und Glocke zeigen für denselben Zustand dieselbe Farbe, dasselbe Wort und dasselbe Symbol. Grün = in Ordnung (verriegelt, geschlossen, Alarm aktiv), Orange = Hinweis (entriegelt, offen, Alarm aus, Kamera offline), Rot = Gefahr (Alarm ausgelöst, offen bei Abwesenheit). Der Alarm klingt freundlicher und heißt überall „Aktiv · Zuhause“, „Aktiv · Unterwegs“, „Aktiv · Teilweise“ (statt Bypass), „Aus“ und „Alarm!“, mit dem Modus-Symbol in Badge, Kachel, Popup und Glocke; die kleine Handy-Kachel zeigt nur den Modus („Unterwegs“), damit nichts gekürzt wird. Schloss- und Kontaktzeilen in den Popups und der Popup-Ring nehmen diese Farben statt Petrol oder Sand. Andere Looks bleiben unverändert.
- Schloss: Kachel, Badge und Popup sagen überall „Entriegelt“ bzw. „Verriegelt“, entriegelt in der Warnfarbe, und der Schalter im Popup steht wie der Kachel-Schalter.
- Luftreiniger: Modi wie „auto“ oder „sleep“ erscheinen als „Auto“ und „Schlaf“, wenn Home Assistant keine Übersetzung liefert.
- Wortwahl: „OK“ statt „Ok“, im Studio „1 An“ wie im Dashboard.
- Studio: Ein Klick auf das schon aktive Tag- oder Nacht-Feld schaltet nicht mehr um.
- Abfall-Popup mit Monatskalender (Weich, Desktop und Tablet): beide Spalten enden jetzt bündig. Der Monat füllt die Höhe der rechten Spalte (Heute, Tonnen, Rausstellen), und seine Platte beginnt auf derselben Linie wie die Tageskarte daneben. Am Handy bleibt alles wie bisher.
- Weich, Studio-Handyvorschau: Klima- und Sicherheits-Badge zeigen dieselben Symbole wie am Handy (Haus-Thermometer, orangefarbenes Schild bei Handlungsbedarf) im farbigen Kreis, Temperaturen als „21°“, Jalousie-Kacheln Lamellen statt Vorhang.
- Weich, Studio-Popup-Vorschau: Das Etikett „Popup · …“ über der Vorschau ist im hellen Modus gut lesbar.
- Weich, Studio → Design & Bedienung → Design: Die drei Designs stehen nebeneinander, Namen einzeilig, „Legacy“ als kleines Etikett darunter.
- Weich, Handy-Popups wie Thermostat oder Energie: Das Sheet ist nur so hoch wie sein Inhalt, statt immer bis oben zu reichen.
- Handy-Kacheln: kürzere Texte, die nicht mehr abgeschnitten werden („Kein Sensor“ bei Energie und Solar-Tipp ohne Sensor, „Rezept“ als Name der Rezept-Kachel).
- Weich, Wetter im Titel: gefülltes Wettersymbol in Titelfarbe statt dünner grauer Kontur.
- Weich, Wetter-Popup: Die Überschriften „Nächste Stunden“, „7 Tage“ und der Diagrammtitel stehen wie in den übrigen Popups über ihrer Fläche.
- Weich, Netzwerk-Popup: alle Netzwerk-Symbole in der Netzwerkfarbe (Blau), das „An“ eines WLANs ist nicht mehr grün.
- Weich, Raumseite am Handy: Gescrollte Kacheln und Szenen scheinen nicht mehr hinter dem kleinen Raumtitel durch; er bekommt eine Leinenfläche, die mit dem Titel einblendet (hell und dunkel).
- Handy-Startseite: Nach längerer Zeit im Hintergrund konnte der Abstand zwischen Kopfleiste und Zeile „Zuhause“ rund 150 px zu groß sein. Casora misst ihn bei der Rückkehr neu und richtet das Layout selbst (notfalls mit einmaligem Neuladen).

## 1.0.6 – 04.10.2026

### Neu
- Handy, Raumseite: Die Kacheln sind nach Kategorien gruppiert wie in Apples Home-App: Licht, Klima (Heizung, Fußbodenheizung, Luftreiniger, Ventilator, Jalousien), Sicherheit, Lautsprecher und TVs, Wasser und Sonstiges, jeweils mit kleiner Überschrift. Innerhalb einer Gruppe bleibt die Studio-Reihenfolge. Räume mit höchstens 3 Kacheln oder nur einer Geräteart bleiben wie bisher ohne Überschriften. Studio → Design & Bedienung → Mobil: „Räume am Handy nach Kategorien gliedern“ (Standard an) schaltet es je Dashboard aus. Auch in der Studio-Vorschau am Handy erscheinen die Gruppen und folgen dem Schalter sofort.

### Behoben
- Sicherheits-Badge: Eine Kamera, die zwar als bereit gemeldet wird, aber kein Bild liefert (z. B. über einen Proxy), zählte im Badge als in Ordnung, während die Kamerakarte schon „Offline“ zeigte. Der Badge meldet sie jetzt ebenfalls als offline, auch der eigene Kamera-Badge im Raum.

### Verbessert
- Aquarium-Popup: Der Abschnitt mit den Akkus von Leck- und Temperatursensor heißt jetzt „Sensoren“ statt „Fühler“.
- Dashboard, „…“-Menü: „Aktualisieren“ und „Neu laden (Cache leeren)“ sind jetzt ein Eintrag „Aktualisieren“, der beim Neuladen immer auch Casoras Zwischenspeicher leert.
- Raumansicht am Handy (Weich): mehr Luft zwischen der Badge-Reihe unter dem Raumnamen und der ersten Kachelreihe (40 px statt 24 px), die Badges kleben nicht mehr an den Kacheln. Einstellbar über die Theme-Variable `casora-room-badges-gap-mobile`.
- Medien-Popup an Desktop und Tablet (Apple TV und andere Player mit Apps): Die linke Spalte (Ausschalten, Apple Music öffnen, Weitere Einstellungen) hat jetzt eine eigene Überschrift „Gerät“ im selben Stil wie „Apps“ rechts, beide Spalten beginnen auf gleicher Höhe.

## 1.0.5 – 04.10.2026

### Neu
- Nach einem Casora-Update merkt ein offenes Dashboard die neue Version selbst (wenn sich Home Assistant
  nach dem Neustart wieder verbindet, wenn der Tab wieder sichtbar wird und alle 10 Minuten) und zeigt
  unten einen ruhigen Hinweis: „Casora wurde aktualisiert“ mit „Neu laden“. Er erscheint einmal je Update
  und lässt sich wegklicken. Neu laden entfernt vorher Casoras Dateien aus dem Browser-Cache, damit jedes
  Gerät wirklich die neuen Dateien bekommt; der Cache von Home Assistant selbst bleibt unberührt.
- Dashboard, „…“-Menü: neuer Eintrag „Neu laden (Cache leeren)“ mit derselben Funktion.

### Behoben
- Glocke: Nach einem Neustart von Home Assistant stand „2 Updates verfügbar“ wieder als neu da,
  obwohl genau diese Updates schon gelesen waren. Stehende Einträge (Updates, Neustart ausstehend,
  Akku schwach, Sicherheits- und Wetterwarnungen, Pflanzen, Geräte, Gerätepflege) behalten bei
  gleichem Inhalt den Zeitpunkt, an dem sie zuerst gesehen wurden. Neu sind sie erst wieder, wenn
  etwas Neues dazukommt, etwa ein weiteres Update oder eine neuere Version.
- Einkaufsliste: Öl zeigt jetzt eine Flasche statt der Ölkanne vom Auto.
- Glocke: Ein „fertig“-Eintrag (Saugroboter, Waschmaschine, Trockner, Spüler, Drucker) verschwand
  manchmal beim erneuten Öffnen, obwohl nichts gelesen oder gelöscht war. Ein abgeschlossener Vorgang
  bleibt jetzt stehen, bis das Zeitfenster von 24 Stunden abläuft, auch wenn das Gerät danach den
  Zustand wechselt oder die Seite neu geladen wird. Die Glocke sammelt erst, wenn alle Erweiterungen
  geladen sind, und erkennt das Reinigungsende auch, wenn es der erste Wechsel im Zeitfenster ist, nach
  einem kurzen Verbindungsausfall des Geräts oder wenn im Logbuch eine Meldung ohne Zustand dazwischen steht.
- Glocke: Dieselbe Tür oder dasselbe Fenster stand doppelt da (z. B. „Terrassentür ist offen“ zweimal),
  wenn Kontakt, Kippsensor oder Kombi-Sensor gleich heißen und einer davon keinen Bereich hat. Jetzt meldet
  eine Öffnung nur einmal. Gleichnamige Kontakte in verschiedenen Räumen bekommen den Raum davor, im selben
  Raum den Gerätenamen oder eine Nummer, sodass nie zwei gleiche Zeilen entstehen.
- Glocke: Ein laufendes Gerät mit Restzeit sprang nach dem Lesen sofort wieder unter „Neu“.
- Glocke: Einträge mit gleicher Uhrzeit tauschten beim Aktualisieren nicht mehr ihre Reihenfolge.
- Studio, Hintergrundbild eines Raums: Eigene Fotos hochladen klappt jetzt zuverlässig, per Klick und per
  Ziehen auf den Tag- oder Nachtplatz. Das neue Foto ist sofort gewählt und steht ohne Neuladen in der Liste
  und in der Vorschau; die Beispielfotos bleiben in der Liste, Speichern übernimmt es. Fotos bis 16 MB gehen
  durch (vorher 12 MB), PNG und WebP werden als JPG abgelegt, damit das Dashboard sie findet, große Fotos
  werden auf 2560 px verkleinert und iPhone-Fotos richtig gedreht. Dateinamen mit Umlauten oder Leerzeichen
  gehen, der Fotoname wird bereinigt statt abgelehnt. Ein Nachtfoto unter neuem Namen gilt auch tagsüber,
  bis ein Tagfoto dazukommt. HEIC-Dateien bekommen eine klare Meldung („als JPG exportieren“), und jeder
  Fehler sagt jetzt, was zu tun ist, statt eines technischen Textes. Ein ersetztes Foto erscheint sofort
  statt des alten.
- Nach einem Neustart von Home Assistant zeigt ein offenes Dashboard nicht mehr für einige Sekunden den alten
  Glas-Look, bis Casora geladen ist. Casora legt eine Kopie seiner Themes in den Theme-Ordner (wenn
  configuration.yaml ihn mit `frontend: themes: !include_dir_merge_named themes` lädt, wie in der
  Standard-Einrichtung), damit Home Assistant das Casora-Theme ab der ersten Sekunde kennt, und meldet seine
  Themes beim Laden als Allererstes an.
### Verbessert
- Weich dunkel: Die Navigationsleiste am Desktop und die Leiste oben rechts (Glocke, Assist) haben keinen hellen Rand mehr.
- Weich: Der runde Zurück-Knopf in Räumen und Bereichen hat keinen glänzenden Rand mehr, er ist flach wie die Leiste am Handy.
- Weich dunkel: Auch die Menüs aus der Leiste unten haben keinen hellen Rand mehr.
- Weich am Handy: Die Leiste unten hebt sich klar von den Kacheln ab (hell fast weiß, dunkel fast schwarz, ohne den alten hellen Rand).
- Weich: Aquarium-Diagramme werden auch dann ruhig, wenn die Kachel eine eigene grelle Farbe mitbringt (etwa aus dem Hemma-Umzug).
- Weich: Über dem Hintergrundfoto liegt jetzt ein Lesbarkeits-Schleier in der Grundfarbe, hell in Leinen,
  dunkel im dunklen Grundton, damit Abschnittsüberschriften, Titel, Badges und Wetter auf jedem Foto lesbar
  sind. Am Handy (Startseite, Räume, Raumansicht) oben etwa 66 % und nach unten auslaufend. An Desktop und
  Tablet liegt er nur links hinter Titel, Badges und Überschriften (links etwa 65 %, nach rechts auslaufend),
  das Foto rechts bleibt klar. Schrift, Karten und Navigationsleiste bleiben unverändert und liegen darüber.
  Standard und Glas bleiben wie bisher.
- Updates-Popup: Nach dem Installieren eines Updates, das einen Neustart braucht, baut sich das offene
  Popup jetzt selbst um. Die Zeile verschwindet aus den verfügbaren Updates, „Wartet auf Neustart“
  erscheint und der Kopf bietet „Jetzt neu starten“, ohne das Popup zu schließen und neu zu öffnen.
  Nach dem Neustart verschwindet der Bereich wieder.
- Updates-Popup am Handy: „Aktualisieren“ rechts in jeder Update-Zeile ist jetzt ein runder
  Download-Knopf. Der Name hat dadurch mehr Platz, neue Version und KI-Urteil passen in eine Zeile.
  Antippen wirkt wie bisher. Während des Aktualisierens dreht sich ein Kreis, „Neustart erforderlich“
  zeigt ein Neustart-Symbol. Desktop und Tablet zeigen weiter den Text.
- Handy: Der Punkt „Szenen“ in der unteren Leiste zeigt jetzt dieselben Szenen in derselben Reihenfolge
  wie die Szenen-Badge an Desktop und Tablet. Ist an der Badge nichts ausgewählt, stehen dort weiter alle
  Szenen. Bestehende Handy-Dashboards folgen der Badge sofort; einmal das Studio öffnen trägt die Auswahl
  ins Handy-Layout ein.

## 1.0.4 – 04.10.2026

### Verbessert
- Weich: Das Temperatur-Diagramm im Aquarium-Popup ist in ruhigem Türkis statt in grellem Cyan.
- Medien-Popup: Die Apps (Quellen) stehen nicht mehr in einer Reihe, die rechts abgeschnitten ist. Sie
  brechen um und nutzen die ganze Breite, so angeordnet, dass jede Reihe möglichst voll ist, die laufende
  App zuerst. Am Desktop und Handy, bei Größenänderung neu angeordnet.
- Weich-Look: Der Lautstärke-Regler im Medien-Popup ist jetzt im Casora-Ton gefüllt wie der
  Fortschrittsbalken statt in der Medienfarbe, hell und dunkel.
- Weich: Solange der Player aufgeklappt ist, wird sein Wellen-Knopf weiß wie die geöffnete Glocke.
- Weich-Look: Der runde Medien-Knopf neben Glocke, Mitteilungen und „…“ (die Wellen des minimierten
  Players) hat jetzt denselben Grund und Schatten wie diese drei Knöpfe statt eines beigen, hell und dunkel.
  Solange etwas läuft, sind die Wellen im Casora-Ton wie Wiedergabe-Knopf und Fortschrittsbalken, sonst
  dunkel wie die anderen Symbole.
- Weich-Look: Der Fortschrittsbalken der Mediaplayer („Aktuelle Wiedergabe“ am Desktop und Handy, der
  Mini-Player neben der Glocke, das Medien-Popup und die Studio-Vorschau) ist jetzt immer im Casora-Ton
  gefüllt, wie der Wiedergabe-Knopf, statt in der Medienfarbe. Die leichte Cover-Tönung der Karte bleibt.
- Abfall-Popup mit eingeschaltetem Kalender: Die Tageskarte (nächste Abholung oder der angetippte Tag)
  steht jetzt rechts oben über „Tonnen“, wie im Kalender-Popup. Am Handy folgt sie direkt auf den Kopf,
  danach kommen Tonnen und Kalender, und beim Antippen eines Tages scrollt das Popup weich zur
  Tageskarte, wenn sie nicht zu sehen ist.
- Abfall: Ist die Abfall-Quelle nicht erreichbar (etwa weil der Server des Entsorgers die Verbindung ablehnt
  und Abfallkalender und Abholungs-Sensoren nicht verfügbar sind) und liegen keine Abholtermine vor, zeigt das
  Popup statt leerer Abschnitte einen ruhigen Hinweis „Abfallkalender gerade nicht erreichbar“ mit dem Namen
  der Quelle, der Monatskalender bleibt ohne leere Tageskarte sichtbar, und die Kachel zeigt „Nicht
  erreichbar“. Fehlen nur einzelne Sensoren, aber Termine sind da, bleibt alles wie bisher.

### Neu
- Design & Bedienung · Mobil: Ein neuer Regler „Raumfoto am Handy“ stellt ein, wie weich das Raumfoto
  hinter einem geöffneten Raum aussieht, von Scharf (0 px) bis Stark weich (40 px). Standard bleibt
  28 px, der Schleier beim Scrollen geht mit, und die Studio-Vorschau zeigt das Raumfoto sofort so.

### Behoben
- Kamera-Kacheln, die offline sind, zeigen nach dem Laden des Dashboards nicht mehr ein paar Sekunden lang „Live“.
- Saugroboter-Popup: Während der Reinigung und auf dem Weg zurück zeigte der große Kreis oben nur ein
  kleines weißes Dreieck statt des Saugroboter-Symbols. Jetzt steht der ganze Roboter mit Richtungspfeil
  mittig im Kreis, wie bei den anderen Popup-Köpfen.
- Glocke nach einem Home-Assistant-Neustart: Offene Fenster und Türen standen mit „Seit 10 Min.“ wieder
  unter „Neu“, obwohl sie seit Stunden offen und schon gelesen waren. Casora merkt sich jetzt, seit wann
  jeder Tür- und Fensterkontakt offen ist, auch über Neustarts hinweg. Die Dauer stimmt und Gelesenes
  bleibt gelesen.
- Glocke: Zwei Kontakte mit gleichem Namen (etwa „Fenster“ im Schlafzimmer und im HWR) hießen unter „Neu“
  beide nur „Fenster ist offen“. Jetzt steht überall der Raum davor, etwa „Schlafzimmer Fenster ist offen“,
  auch direkt nach dem Laden der Seite.
- Desktop: Ein Wisch-Stapel in der Kachelreihe (etwa Pflanzen/Aquarien) rutscht nicht mehr um seine
  eigene Höhe unter die übrigen Kacheln. Der Stapel war seit dem Wisch-Fix aus 1.0.4 auf null Höhe
  zusammengefallen und steht jetzt wieder bündig in der Reihe.
- Glocke: Nach einem Neustart von Home Assistant erscheinen Schlösser, Türen und Personen nicht mehr als neue Einträge („Wohnungstür verriegelt“), nur weil sie wieder erreichbar sind.
- Desktop und Tablet: Die Kachelreihe bleibt wieder einreihig. Seit die Handy-Kachelgrößen aus Hemma
  übernommen werden, trugen auch die Raum-Kacheln am Desktop „Größe in der Mobilansicht: groß“, und Desktop und Tablet
  lasen das mit (Groß-Aufbau der Kachel, Reihe in zwei Reihen mit Lücken, Kacheln rutschten aus dem Bild).
  Die Größe zählt jetzt nur im Handy-Dashboard; am Handy bleiben große Kacheln groß.
- Swipe-Kachel: Am Stapelende scrollt die Kachelreihe wieder weiter, beim Blättern im Stapel bleibt die
  Reihe stehen (Tablet und Desktop).
- Medien: Ein schon pausierter Player taucht nach jedem Neustart von Home Assistant oder einem kurzen Ausfall
  nicht mehr 10 Minuten lang wieder auf. Casora merkt sich, wann er wirklich pausiert wurde (gleicher Titel),
  und die Ausblende-Zeit zählt ab dort.
- Der Name der Übersicht steht jetzt überall gleich: Ein selbst vergebener Name (auch „Home“ auf
  Deutsch) bleibt in Leiste, Raumtitel, Handy-Leiste, Handy-Kopf und Studio genau so stehen. Nur der
  Name, den Casora selbst angelegt hat, folgt der Sprache der Oberfläche.
- Updates-Popup: Der Abstand unter „Verfügbare Updates“ verschwindet nach dem Öffnen nicht mehr.
- Türen & Fenster (Weich): Auch ein Raum mit nur einem Kontakt zeigt jetzt den Gerätenamen mit dem Raum
  darunter, wie Räume mit mehreren Kontakten („Haustür“ / „Flur“ statt nur „Flur“).
- Klima-Popup: Luftqualitätswerte heißen kurz wie Temperatur und Luftfeuchtigkeit („PM2.5“, „CO₂“)
  statt nach dem Gerät, und Namen mit Umlauten werden nicht mehr falsch großgeschrieben („LuftqualitäTsmonitor“).
- Küche · Rezepte: Lange Rezeptnamen in der Speiseplan-Wochenleiste brechen auf zwei Zeilen um und enden
  mit „…“, statt mitten im Wort abgeschnitten zu werden.
- Handy: Im Raum rücken eingeschaltete Kacheln (Licht, laufende Waschmaschine) wieder nach vorn wie am
  Desktop. Der Rest behält die Reihenfolge aus dem Studio.
- Handy: Ein Raum zeigt seine Fenster, Türen und Schlösser als Badges wie im Raum-Kopf am Desktop.
  Bestehende Handy-Layouts übernehmen sie, sobald das Dashboard das nächste Mal im Studio geöffnet wird.
- Ein im Studio umbenannter Raum heißt jetzt auch am Handy neu: Kopf, Raumseite, Leiste, Raum-Badges
  und der Titel der Luftqualität. Von Hemma übernommene Handy-Layouts bleiben nicht mehr außen vor, ein
  früher umbenannter Raum wird beim nächsten Öffnen des Dashboards im Studio nachgezogen.
- Handy: Jede Badge gibt beim Antippen dasselbe leichte Feedback wie die Kacheln (vorher nicht bei
  Sicherheit, Klima, Personen und Medien). In Weich ist das Luftqualitäts-Symbol im Badge-Kreis so groß wie die anderen.
- Handy: Ein im Studio umbenannter Raum (etwa „Wirtschaftsraum“ für den Home-Assistant-Bereich
  „Hauswirtschaftsraum“) zeigt auf seiner Raumseite nicht mehr alle Szenen, sondern nur die seines
  Bereichs. Der Bereich kommt jetzt aus den Kacheln des Raums statt aus seinem Namen, ein im Studio
  umbenannter Raum merkt ihn sich, und ein Raum ohne auffindbaren Bereich zeigt keine Szenen statt aller.
  Wirkt ohne erneutes Speichern des Dashboards.
- Handy: Beim Öffnen eines Raums über die untere Leiste lag manchmal das unscharfe Home-Foto statt des
  Raumfotos dahinter, und Home-Überschriften wie „Favoriten“ schienen durch die Kacheln. Der
  Raum-Hintergrund erscheint jetzt immer, auch wenn die Seite den Raum beim Wechsel neu aufbaut.
- Handy nach dem Umzug von Hemma: Kacheln, die in Hemma am Handy groß waren (Kameras, Saugroboter,
  Haushaltsgeräte, Auto, eBike, Pflanzen, Medien, Rezept, Schloss …), sind wieder groß. Mit einer früheren
  Version umgezogene Dashboards holen ihre Größen beim nächsten Öffnen im Studio einmalig aus der
  Umzugs-Sicherung, mit kurzem Hinweis; danach selbst geänderte Größen bleiben.
- Handy: Steht dieselbe Kachel zweimal in einem Raum, behält beim Speichern jede ihre eigenen
  Einstellungen (etwa „Größe am Handy“), und Kacheln, die nur unter einer Bedingung erscheinen, bleiben
  an ihrer Stelle, statt nach vorn zu rücken.

## 1.0.3 – 04.10.2026

### Neu
- **Pflanzen sagen, was ihnen fehlt:** ein klarer Wortlaut für Kachel, Popup und Mitteilungen: „Fühlt sich wohl“,
  „Braucht Wasser“, „Steht zu nass“, „Braucht Dünger“, „Überdüngt“, „Braucht mehr Licht“, „Zu viel Sonne“,
  „Steht zu kalt“, „Luft zu trocken“, „Bitte nachsehen“. Passen mehrere Werte nicht, geht Wasser vor.
- **Ein neues Zeichen:** Dach und Räume in Casoras warmem Ton, ein Fenster leuchtet in Honig, dazu eine
  hellere Fassung für Home Assistant im Dunkelmodus.
- Ist Casora über HACS installiert, erscheinen Updates nur noch in HACS. Casora steht damit nicht mehr doppelt
  unter Einstellungen → Updates.
- **Favoriten am Handy umbenennen:** Studio → Zuhause → Darstellung → „Name am Handy“. Der Bereich bleibt unter
  jedem Namen der Favoritenbereich und wird nie zu einem Raum.
- **Waschmaschine und Trockner:** Das Popup zeigt Fortschritt, Endzeit, Programm und Phase, „Fertig, Wäsche drin“
  mit einem Knopf „Ausgeräumt“, die letzten Läufe und Werte je Programm. Casora nimmt zuerst die Integration
  des Herstellers (Home Connect, Miele, SmartThings, LG ThinQ und weitere), dann WashData, dann eine
  Zwischensteckdose.
- **Sicherheit im Raum:** Schlösser, Alarm, Kontakte und Kameras können als eigene Badges erscheinen
  (Studio → Raum → Badges → „Einzeln anzeigen“), je nach Zustand grün, orange oder rot.
- **Eigene Karten benennen** in der Kachelliste im Studio.
- **KI-Zeitpläne je Funktion** unter Einstellungen → KI: Aus, Automatisch (bisherige Zeit) oder ein eigener
  Wochentag mit Uhrzeit. Neue Installationen starten mit allem aus, bestehende behalten ihr bisheriges
  Verhalten. Die KI-Update-Prüfung läuft einmal am Tag statt stündlich, oder nur auf Knopfdruck.
- **Beta-Versionen:** Ein neuer Schalter unter Updates holt Vorabversionen früher (standardmäßig aus; mit HACS
  die Betas in HACS einschalten).
- **Strompreis aus dem Energie-Dashboard:** Gerätekosten nehmen den Netzpreis aus den Energie-Einstellungen von
  Home Assistant, wenn in Casora kein Preis gesetzt ist, auch eine Entität mit Live-Preis.
- **Aktive Zeilen:** Die Popups für Licht, Heizung, Lüften, Netzwerk, Aquarium, Fenster und Türen, Schlösser,
  Jalousien und Raumklima heben hervor, was an ist oder Aufmerksamkeit braucht.
- Das Rezept der Woche kann seine Zutaten auf eine Einkaufsliste deiner Wahl setzen.
- **Der Umzug aus Hemma behält deine eigene Arbeit:** Eigene JS-Module bleiben geladen, angepasste Popups
  werden erkannt, „Meine“ wird ein eigener Kacheltyp, während die Casora-Kachel weiter Updates bekommt, und
  Ordner, in die deine Automationen schreiben, bleiben an ihrem Platz.

### Verbessert
- Die Pflanzen-Kachel liest den Grund direkt von der Pflanze, auch ohne in der Kachel eingerichtete Sensoren.
- Casora sucht Updates direkt auf GitHub. Der Update-Server, der Casora-Schlüssel und die Seite
  „Update-Zugang“ sind weg.
- Neues README, neue Anleitung und Website, alle Bildschirmfotos im Casora-Design.
- Einrichtungsassistent: „Automatisch einrichten“ in Casoras warmem Ton statt in grellem Blau.
- Die Updates-Kachel folgt wieder dem Studio: Standardmäßig erscheint sie nur, wenn es etwas zu aktualisieren
  gibt. Am Handy erscheint sie nicht mehr erst in voller Höhe und klappt dann zusammen.

### Behoben
- Swipe-Kacheln (z. B. Pflanzen) werfen keinen eckigen Schatten mehr: der Stapel schneidet den Kartenschatten nicht mehr an einer rechteckigen Kante ab.
- Handy: Antippen der Sicherheits-Badge zeigt wieder ihre Unter-Badges (Schlösser, Kameras, Kontakte), wie bei Klima und Licht.
- Updates-Popup: Markenlogos in den Zeilen haben abgerundete Ecken wie ein App-Symbol, eckige Logos wirken im Kreis ruhig.
- Die obere Navigation zeigt die Übersicht unter dem selbst eingetippten Namen (z. B. Home) wie der
  Raumtitel, statt ihn zu übersetzen.
- Energie-Badge im Raum: Räume, die früher automatisch nur einen Leistungssensor eines Geräts bekamen, zeigen einmalig die Summe aller Geräte im Raum; ein Geräte-Gesamtsensor zählt allein, sonst jeder Kanal (nichts doppelt).
- Pflanzen-Popup: Die Lichtzeile war orange markiert, obwohl die Pflanzen-Integration Licht gar nicht bewertet.
- Keine Fehlermeldung mehr, wenn Home Assistant bei offenem Dashboard neu startet.
- Eine Tür mit Schloss- und Kontaktsensor wird nur einmal als offen gemeldet.
- Das Luftqualitäts-Badge zeigt dieselbe Bewertung wie sein Popup (CO₂- und Feinstaubsensoren zählen mit), in
  passender Farbe und mit passendem Symbol.
- Das Batterien-Popup ist nur breit, wenn es zwei Spalten zeigt.
- Ein Wechsel der Sprache in Home Assistant führt nicht mehr zu einem Vorlagenfehler in Kacheln.
- Handy: Keine zusätzliche Lücke über dem nächsten Bereich, wenn nichts läuft, und ausgeblendete Kacheln
  blitzen nach dem Schließen eines Filters nicht mehr auf.
- Wetter-Popup: Regen, Wind und Sichtweite mit dem Dezimaltrennzeichen deiner Sprache.
- Räume, die nur einen Fenster- oder Türkontakt haben, zeigen wieder das Sicherheits-Badge.
- Die Reihenfolge der Badges entspricht Hemma: Sicherheit, Klima, Licht, Personen, Energie, Szenen, Medien.
- Das Energie-Badge erscheint in jedem Raum, der Leistung misst, auch bei 0 W; ausgeschaltet bleibt es aus.
- Die Glocke zeigt einen Punkt, auch bei mehreren Mitteilungen, und meldet Sensoren von Tankstellen nicht
  mehr als offene Türen. Fenster mit demselben Namen in verschiedenen Räumen werden alle gemeldet.
- Handy: Die Badge-Reihe des Raums erscheint beim ersten Öffnen, die Badge-Kreise sitzen gleichmäßig, das
  Studio funktioniert im Querformat, „Alle aktualisieren“ steht auf einer Linie mit seiner Überschrift.
- Swipe-Kachel: Am Ende des Stapels scrollt die Reihe weiter, die Punkte lassen sich antippen, senkrechtes
  Wischen scrollt die Seite.
- Luftreiniger und Ventilator zeigen Modus und Stufe so, wie Home Assistant sie nennt.
- Die Abfall-Kachel zeigt die nächste Abholung, wenn kein Dienst geplant ist; Aquarium-Geräte gelten ab 2 W
  als laufend.
- iPads schalten nicht mehr in den Modus mit reduzierten Effekten.
- KI-Antworten (Coaches, Kamera, Pflanzen, Aquarium, E-Bike, Update-Prüfung, Rezept) in der Sprache von Home
  Assistant.
- Energie-Badge im Raum: Ohne Sensor für den ganzen Raum zeigt es die Summe aller Steckdosen und Geräte, das
  Popup listet jedes einzeln.
- Handy: Der Licht-Chip steht wieder hinter Temperatur und Luftfeuchte, die Chips haben gleichmäßigen Abstand,
  das Medien-Badge erscheint nur, solange etwas läuft, und das Foto auf dem Startbildschirm folgt dem im Studio
  gewählten.
- Weich: Szenen-Knöpfe passen zu den übrigen Kacheln.
- Saugroboter, 3D-Drucker und Fußbodenheizung finden ihre Entitäten über die offiziellen Integrationen, in jeder
  Sprache von Home Assistant. Ohne Druckernamen zeigt das Popup den Gerätenamen.
- Türen, Fenster und Schlösser des Autos zählen nicht mehr als Öffnungen der Wohnung.
- Das Popup für Fenster und Türen und das Pflanzen-Popup sind vollständig ins Englische übersetzt.

- Die Kamera-Badge heißt bei einer Kamera „Kamera“, bei mehreren „Kameras“.
- Antippen von „… ist offen“ bei Fenster oder Tür öffnet das Popup „Türen & Fenster“ statt der Schlösser.
- Updates-Popup: Die beiden Spalten unter „Mehr“ stehen bündig, auch in Safari, und die KI-Check-Zeilen sehen aus wie die übrigen.
- Ein laufendes Update zeigt „Wird aktualisiert“ mit kleinem Kreis statt fast unsichtbarem Text.
- Integrationen ohne Markenbild zeigen ein neutrales Puzzle-Symbol statt „icon not available“.
- Die Updates-Kachel zeigt einen Download-Pfeil, wenn Updates da sind, und einen Neustart-Pfeil, wenn ein Neustart aussteht.
- Klima-Popup: „Mehr“ steht unter den Messwerten.
- Player: Die Spitze des Vor-Knopfs wird nicht mehr abgeschnitten.

### Geändert
- Die E-Bike-Kachel arbeitet mit der Integration Bosch eBike (Bosch Smart System). Die Felder für ein eigenes
  Ladegerät und einen Live-Akkusensor sind weg.
- Aquarium-Kachel: Lichtprofil, Zeitplan-Schalter und die Knöpfe der Dosierpumpe in den erweiterten Feldern
  wählen. Ältere Kacheln mit Entitäts-Präfix funktionieren weiter.
- Abfall-Einstellungen: Dienstmonate, Sensor und Erinnerung liegen in einem zugeklappten Bereich „Erweitert“.

Einige dieser Fixes und der Favoriten-Name am Handy sind aus Hemma 2.2.0 (MIT) übernommen.

## 1.0.1 – 02.10.2026

### Verbessert
- **Einrichtung:** Die Vorschaubilder für Design und Effekte zeigen jetzt das aktuelle Casora-Design.
- **Schrift wählen:** Jede Schrift zeigt ein großes Schriftmuster mit Beispielzeilen, so ist der Unterschied
  auf einen Blick zu sehen.
- **Inter ist Casoras Schrift,** auch im Casora-Design. Plus Jakarta Sans ist entfernt; wer sie gewählt hatte,
  bekommt Inter.
- Mitteilungen: Der erste Eintrag klebt nicht mehr am oberen Rand, wenn alles gelesen ist.
- Haken und Erfolgsmeldungen im Assistenten im Casora-Grün statt in grellem Grün.
- Fahrzeug: Abgeleitete Helfer (z. B. ein Monatszähler) werden nicht mehr mit dem echten Kilometerstand
  verwechselt.
- Statuszeilen brechen nie mehr direkt vor einem „·“ um, und vor dem „·“ in Unterzeilen fehlt kein Abstand mehr.
- **Feinschliff nach einer kompletten Durchsicht** von Studio und Dashboard in Hell, Dunkel, Desktop, Tablet und Handy:
  einheitliche Spaltenabstände in Popups, „Mehr“ auch in Netzwerk, Energie, Updates, Waschmaschine, Trockner
  und Saugroboter zweispaltig, Klima-Symbole in voller Größe, Assist-Vorschläge gut sichtbar, Kamera-Knöpfe
  mit Abstand, Studio-Farben einheitlich im Casora-Design, abgeschnittene Auswahlfelder enden mit „…“, Raum-Menü
  in der Seitenleiste mit Symbolen.
- Energie ohne Leistungssensor zeigt den Tageswert als Hauptzeile.
- **Umzug aus Hemma wie ein Update:** Räume, Kacheln und Badges kommen 1:1 mit. Das neue Dashboard heißt
  „Mein Zuhause“, Schalter, Aquarien und Türklingeln werden Studio-Kacheln, das Wetter der Übersicht landet in
  Räumen ohne eigenes Wetter, und die Beleuchtungs-Badge erscheint auch mit nur einer Lichtgruppe. Ein
  unlesbares YAML-Dashboard wird mit Hinweis gezeigt statt still übergangen.
- **Hemma entfernen:** Nach dem Neustart prüft Casora, ob alles sauber entfernt ist, und bestätigt es im Studio.
- **Batterien:** Ladende Geräte erscheinen hervorgehoben wie aktive Kacheln, mit Raum als Unterzeile.
  Schwache Batterien zeigen ein oranges oder rotes Symbol, der Abschnitt heißt „Niedriger Akkustand“ (passt
  auch für eingebaute Akkus).
- **Kamera:** Keine eigene Privatsphäre-Auswertung mehr. Eine ausgeschaltete Kamera ist einfach aus, für jede
  Integration gleich. Der Name auf dem Standbild ist auch in hellen Designs lesbar.
- **Gerät fehlt:** Ist das Gerät einer Kachel nicht mehr da, zeigt die Kachel „Gerät fehlt“ statt „Aus“, und das
  Popup verweist ins Studio. Auch die Kachelliste im Studio markiert solche Kacheln.
- **Zeitreise:** Wiederherstellen und „Zurück zu jetzt“ stehen fest am unteren Rand, die Zusammenfassung nennt
  nur echte Änderungen.
- **Kalender:** Der Ring zeigt die heutige Tageszahl, Kalenderfarben passen zum Design, Tipp aufs Symbol
  öffnet den Kalender.
- **Studio:** Kachelliste und Raumansicht mit Unterzeilen statt gedrängter rechter Spalte, Auswahlfelder im
  Geräte-Assistenten im Studio-Stil, auch das erste Feld im Kachel-Editor lässt sich entfernen, und Speichern
  ist für jedes Dashboard möglich.
- Klima-Unterbadges mit Symbolen in voller Größe, Raum-Chips im Licht-Popup laufen weich aus, die Einrichtung
  zeigt Vorschaubilder in deiner Sprache.
- Aquarium-Doktor und Rad-Check laufen über Casora selbst und brauchen keine eigenen Skripte mehr.


## 1.0.0 – 02.10.2026

### Neu
- **Neues Casora-Design:** warmes Leinen und Sand, große Rundungen, weiche Schatten,
  in Hell und Dunkel. Es ist der neue Standard. Die bisherigen Looks bleiben als
  „Hemma (Legacy)“ und „Hemma Glas (Legacy)“ wählbar und sehen unverändert aus.
- **Popups neu aufgebaut:** Ring, Titel und eine Statuszeile oben, links die Bedienung,
  rechts die Geräte. Selten Gebrauchtes liegt im zugeklappten Bereich „Mehr“. Er liegt
  unter beiden Spalten und verteilt sich aufgeklappt gleichmäßig auf zwei Spalten.
- **Fahrzeug für jede Integration:** Die Auto-Kachel erkennt Autos jetzt über ihre Werte
  statt über eine bestimmte Integration, zum Beispiel VW, Škoda, Tesla oder BMW, auch
  E-Autos mit Akkustand. Mehrere Autos sind möglich.
- **Rezept-Popup:** Speiseplan als Wochenleiste, Idee der Woche als Band, Einkaufsliste
  in zwei Spalten.
- **Szenen-Popup** mit Szenen-Chips wie im Licht-Popup.
- **Eigene Schrift:** Plus Jakarta Sans ist dabei. Eigene Schriften (z. B. Gilroy)
  lassen sich im Studio unter „Design & Bedienung → Text“ hochladen.
- **Studio in Hell und Dunkel,** passend zu Home Assistant, mit einheitlichen Symbolfarben
  und Aktionsknöpfen in Ton wie im Dashboard.

### Verbessert
- Einheitliches Farbsystem für Symbole in Badges, Menüs und Studio.
- Medien: Lautstärke, Fortschritt und Ring in Rosa-Rot, Apple Music in seinem eigenen Rot.
  Der Ring ist grau, solange nichts läuft.
- Kameras: technische Doppel-Streams ausgeblendet, „Alle Kameras“-Pfeil, Alter als „vor … Min.“.
- Badges mit farbigem Symbolkreis, Kachel-Schalter und -Schrift abgestimmt. Eine zu lange
  Badge-Reihe läuft auf Tablet und Desktop weich aus.
- Abfall und Heizung: Überschriften beider Spalten liegen auf einer Linie.
- Der Name der Übersicht bleibt so, wie du ihn eintippst, auch „Home“ auf Deutsch,
  am Desktop und am Handy.
- Ein frisches Casora begrüßt immer mit „Willkommen bei Casora“.
- Umzug von Hemma: Hemma-Helferwerte werden übernommen, „Hemma entfernen“ räumt gründlich auf.

### Behoben
- 3D-Drucker: Die Kachel wird bei „Fehlgeschlagen“ rot wie das Popup.
- Medien-Popup: Die Raumzeile unter dem Titel war oben abgeschnitten (Umlaute).
- Studio: Aus Einstellungen, Updates oder Zeitreise führte ein Klick auf einen Raum
  nicht zurück in den Raum.
- Heizungs-Coach: „Neu auswerten“ hing an einer falschen Bedingung.
- Aquarium-Licht öffnete ein leeres Popup.
- Alarm: Nach dem Deaktivieren ließ er sich ohne Neuöffnen nicht wieder scharf schalten.
- Unterlängen im Kachelstatus wurden abgeschnitten.

### Entfernt
- Alte, nicht mehr genutzte Popups (Kontakt alt, Aquarien-Übersicht, Aquarium-Licht,
  Saugroboter alt, Geschirrspüler alt). Bestehende Kacheln leiten auf die Nachfolger um.

## 0.5.1 – 30.09.2026

### Neu
- **Willkommen und Startseite:** Neue Nutzer sehen zuerst, was Casora ist, danach
  „Wie möchtest du starten?“ – Einrichten, Neues Dashboard, Von Hemma oder YAML-Import.
  Der Assistent startet nicht mehr von selbst. Die Startseite ist jederzeit über
  „Startseite …“ erreichbar.
- **Einstellungen im Studio:** Bereich „Casora – für alle Dashboards“ in der Seitenleiste
  mit Haus & Geräte, Glocke & Meldungen, Neue Dashboards, KI, Außenwerte & Strompreis,
  Lüften und Update-Zugang – dieselben Optionen wie unter Integrationen, plus die
  bisherigen Zuhause-Einstellungen.
- **Updates mit Casora-Schlüssel:** Casora kann Updates über einen eigenen Update-Server
  beziehen; statt eines GitHub-Tokens genügt ein persönlicher, sperrbarer Schlüssel.
  Ein vorhandener Token funktioniert übergangsweise weiter.

### Verbessert
- **„Zeitreise“** (englisch „Rewind“) statt „Versionen“, damit es nicht mit Updates
  verwechselt wird.
- **Badge-Reihen scrollen seitwärts,** wenn sie zu breit sind – am Desktop per Mausrad
  und Ziehen, am Handy per Wischen. Das Szenen-Badge klappt auch in der Vorschau auf.
- Lange Raumnamen in der Seitenleiste enden mit „…“; Zustände wie „Klemmt“ oder
  „Nicht verfügbar“ erscheinen auf Deutsch; Zahlen überall mit Komma.
- Raumklima und Solar-Tipp kommen nicht mehr von selbst auf „Zuhause“ – nur noch über
  „Kachel hinzufügen“.
- **Alle Szenen** im Szenen-Badge statt höchstens zehn; die Reihe scrollt.
- **Englische Oberfläche** überarbeitet (einheitliche Begriffe, fehlende Übersetzungen ergänzt).
- Versionshinweise im Update-Dialog von Home Assistant sind lesbar; der Hinweis auf den
  fehlenden Update-Zugang steht nur noch einmal.

### Behoben
- Studio-Vorschau: Navigationsleiste ragte über den Rand.
- Startseite: „Abbrechen“ in den Einstellungen führte nicht zurück.
- Mobil: Unter-Badges (Beleuchtung, Energie, Medien) waren teils nicht erreichbar.
- Mobil: Im Menü „Räume“ wirkten Räume bei vielen Räumen wie fehlend – die Liste zeigt
  jetzt, dass sie scrollt, und springt zum offenen Raum.
- Nach einem Update ohne Neustart blieb das Studio leer (greift ab dem nächsten Update).

### Qualität
- Vor jedem Release läuft jetzt eine feste Prüfung: Syntax, Unit-Tests, End-to-End-Tests,
  Regressionstests für jeden gemeldeten Fehler und ein automatischer Rundgang durch
  Studio und Dashboards auf Desktop, Tablet und Handy – auch mit einem Stress-Haus
  (viele Räume, Szenen, lange Namen).

## 0.5.0 – 30.09.2026

### Neu
- **Updates im Studio:** eigener Bereich „Casora → Updates“ in der Seitenleiste. Alle
  Versionen mit ihren Neuerungen zum Aufklappen, „Installieren“ mit Fortschritt und
  Neustart-Hinweis, „Nach Updates suchen“. Mit Update-Zugang von GitHub, sonst aus dem
  mitgelieferten CHANGELOG.
- **Karten-Updates:** Fixes für einzelne Karten und Popups kommen als eigene kleine
  Pakete (`karten-…`) – ohne Neustart, geprüft per Prüfsumme und Mindestversion, auf
  Wunsch automatisch. Selbst angepasste Karten bleiben unberührt.
- **Vorlagen bleiben aktuell:** Nach einem Update bringt Casora alle Dashboards beim Start
  auf die neuen Vorlagen – nur unveränderte, vorher wird eine Version angelegt.
- **Entwurf:** Ungespeicherte Änderungen überstehen ein Neuladen; „Fertig“ fragt nach.
- **Popup-Einstellungen in jeder Kachel** mit Popup: Titel und Felder direkt im
  Kachel-Editor, mit Live-Vorschau.
- **„Kachel hinzufügen“ mit Suche** und „Passt zu <Raum>“; bei unklarer Zuordnung fragt
  Casora nach.
- **Umzug erkennt umbenannte Hemma-Dashboards** (anderes Vorlagen-Präfix).

### Verbessert
- **Umzug:** KI nicht mehr vorausgewählt, Preis am Knopf, Namensfeld, altes Dashboard
  ausblenden (YAML: Hinweis), Vergleich mit KI-Spalte, erste Version direkt nach dem Umzug.
- **Mobil:** übernimmt Umbenennen, Verschieben und Löschen von Räumen, dieselben
  Home-Badges wie am Desktop und die Kachel-Reihenfolge aus dem Studio. Schnelleres erstes
  Laden (gepackte Skripte, Cache), kein ungefilterter Zwischenstand mehr.
- **„Zuhause“** heißt der Übersichtsraum auf Deutsch, „Home“ auf Englisch.
- Auswahlfelder mit Namen, Suche und passenden Geräten zuerst; Glas-Design in der Vorschau
  und rückgängig machbar; Kachelreihe am Desktop mit Mausrad und Ziehen.
- Sensoren werden auf Plausibilität geprüft (Wetter, Updates, Thermostat, Energie,
  Batterien); deutsche Zahlen und Datumsangaben in Popups und Diagrammen.

### Behoben
- Sicherheit zeigte „Gesichert“ trotz entriegelter Tür; Klima-, Auto-, E-Bike-,
  Raumklima-, Rezept- und Licht-Popups teils leer; Netzwerk „Offline“ trotz Verbindung.
- Popups am iPhone durchscheinend; Szenen-Menü am Handy zeigte alle Szenen des Hauses.
- Raum-Vorlage wurde auf neu angelegten Dashboards nie aktualisiert.
- Erster Buchstabe beim Umbenennen verschluckt; Raumsymbol änderte sich beim Umbenennen.

## 0.4.0 – 29.09.2026

### Neu
- **Updates ohne HACS:** Mit einem nur lesenden GitHub-Token in den Casora-Optionen
  („Update-Zugang“) erscheinen neue Versionen unter Einstellungen → Updates. „Installieren“
  sichert die laufende Fassung nach `casora_sicherungen/` und meldet, wenn ein Neustart
  nötig ist.
- **Neuer Einrichtungsassistent:** Look wählen (Casora Standard oder Casora Glass),
  Effekte für schwächere Geräte, Räume als Fotos, „Wie möchtest du starten?“ mit Live-Vorschau
  des Hemma-Dashboards, Fertig-Seite mit Desktop- und Handy-Vorschau und „Als
  Standard-Dashboard verwenden“. Seiten gleiten ineinander über.
- **Räume füllen sich selbst (Standardraum):** „Neu beginnen“ legt die Geräte gleich in
  ihre Räume – sortiert (Licht → Heizung → Luft → Jalousien → Medien → Geräte), ab zwei
  Lichtern, Jalousien oder Schlössern zu einer Kachel zusammengefasst, Status-LEDs raus,
  Favoriten auf Home. Vorschau mit Abwählen; die Regeln unter „Persönliches → Standardraum“.
- **KI (optional, eigener API-Schlüssel):** beim Umzug eigene Kachel-Anpassungen in Casoras
  Fassung übertragen (je Kacheltyp „Meine | Casora | ✦ KI“, „Alle mit KI“, Vorschau über
  „Ansehen“), beim Einrichten Geräte ohne Raum zuordnen und Kacheln benennen. Casora nimmt
  die passende KI selbst (Sonnet vor Opus), schätzt vorher die Kosten und kann eine eigene
  „Casora KI“ mit starkem Modell anlegen, wenn die vorhandene zu schwach ist.
- **Raumfotos für 31 Raumtypen**, automatisch nach Raumname, wenn es keine eigenen gibt.
- **Umzugsassistent Hemma → Casora:** Das Studio findet Hemma-1- und Hemma-2-Dashboards
  selbst (beim ersten Start und im Menü „Von Hemma umziehen …“), zeigt Räume, Kacheln und
  eigene Karten, sichert das Original (`casora_sicherungen/`) und legt ein neues
  Casora-Dashboard samt Handy-Layout daneben an. Selbst angepasste Kacheln werden an den
  Fingerabdrücken aller Hemma-Originalvorlagen erkannt – man wählt je Kacheltyp „Meine
  behalten“ oder „Casoras nehmen“, statt sie still zu verlieren.
- **Studio → „Persönliches …“:** Abfall (Tonnen, Dienstmonate, Kalender, Erinnerung),
  Kalender mit Farben, Glocke (Zonen-Formulierungen, Briefkasten, Akku-Ausnahmen,
  Kombi-Kontakte, Gerätepflege), ausgeblendete Szenen, Tür-/Fenstergruppen,
  Now-Playing-Symbole und -Lautstärke, Nachtmodus-Schalter und eBike – gespeichert in
  der Integration statt in einer Datei. Eine vorhandene `einstellungen.js` wird beim
  ersten Öffnen übernommen.
- **Lüften per Push:** Empfänger (notify-Dienste) und optional Personen in den
  Casora-Optionen wählen. „Jetzt lüften“ 7–22 Uhr nur bei Anwesenheit, „Fenster
  schließen“ 7–23 Uhr, beide erst nach 10 Min.; CO₂ ab 2500 ppm sofort als kritische
  Meldung. Ohne Empfänger keine Push-Meldungen.
- **Netzwerk-Popup findet Geräte selbst:** Router, Access Points, Switches, WLANs und
  Latenz herstellerneutral (UniFi, FRITZ!Box, TP-Link, ASUS, Netgear, MikroTik, OpenWrt …).
  Eigene Listen im Dashboard haben weiter Vorrang.

### Verbessert
- Bedingte Kacheln zeigen im Studio Name, Symbol und Felder der Kachel darin und ihre
  Bedingung in Worten; bedingte Sammelkarten (automatisch, Karussell) sind benannt.
- Alte Hemma-Dashboards sehen auch unter dem Casora-Theme richtig aus (Theme-Brücke
  `--hemma-*` → `--casora-*`).
- Schrift Inter wie im Hemma-Original; Kopfzeile auf gleicher Höhe wie in Hemma.
- Handy-Vorschau mit echter Notch: Wallpaper bis oben, Navbar an ihrem Platz.
- Studio: Auswahltexte und Platzhalter vollständig auf Deutsch.
- Keine festen Entitäten mehr im Code: Türen/Fenster, Außensensoren, Backup, Cookidoo,
  eBike und Szenen werden erkannt oder in „Persönliches“ eingestellt.
- Englisch vollständig: Popup-Titel, live aktualisierte Werte und nachträglich
  eingesetzte Texte werden mitübersetzt; rund 560 weitere Texte und Muster.
- Casoras eigene Sensoren (Lüften, Solar-Tipp, KI) heißen in der Sprache von HA.
- Szenen-Chips: „zuletzt aktiviert“ und mehr Luft bei Chips mit Inhaltsbreite.
- Screenshots für README und Website aus einem neutralen, englischen Demo-Haus.

### Behoben
- Neue leere Dashboards bekamen am Handy keine Navbar.
- Licht-Kachel zählte eine Liste von Lichtern ohne HA-Gruppe nicht mit („2 An“).
- Seitenleiste blieb nach der Dashboard-Vorschau ausgeblendet.
- „Zu Casora umziehen“ doppelt geklickt legte zwei Dashboards an.
- Vorlagen-Paket enthielt feste Netzwerk-Entitäten eines Beispiel-Hauses; der
  Build prüft jetzt auch verschachtelte Listen.

## 0.3.0 – 27.09.2026

### Neu
- **Richtet sich selbst ein:** Helfer, Skripte und das Casora-Theme legt die Integration
  beim Start an (Dienst `casora.einrichten` wiederholt es). `packages/casora_helpers.yaml`
  und `themes/casora/` entfallen; das Theme wird beim ersten Dashboard eingeschaltet.
- **Raumklima und Solar-Tipp** ohne feste Entitäten: `sensor.casora_lueften`,
  `binary_sensor.casora_lueften_hinweis`, `binary_sensor.casora_solar_tipp`.
- **Mehrsprachige Kacheln und Popups:** Texte folgen der Sprache von Home Assistant
  (Deutsch, Englisch).
- **„Willkommen“ / „Neu in Casora“** im Studio – einmal pro Version.
- Now Playing: Netflix- und DAZN-Logo, wenn der Player kein Bild liefert.

### Verbessert
- Studio begrüßt neue Nutzer auch, wenn HAs eigenes „Map“-Dashboard existiert.
- Neue Dashboards: HA-Kopfzeile aus (auch ohne kiosk-mode), Raum-Adressen mit
  Umlauten, sinnvolle Raum-Vorauswahl, Uhr im HA-Zeitformat, „Geräte einbauen“ als
  nächster Schritt; der Geräte-Assistent speichert selbst.
- Import: das Handy-Layout bekommt die Kacheln gleich mit.
- Desktop: Glas-Pille neben der Seitenleiste zentriert, Uhr nie darunter.
- Kameras-Kachel ohne Auswahl zeigt alle Kameras; Kamera-Popup mit Standbild bei
  Kameras ohne Stream; Kamera-Kachel am Handy im normalen Kachel-Raster.

### Behoben
- Handy/Desktop-Weiterleitung erzeugte viele Konsolenfehler („reading 'config'“).
- Raum am Handy antippen: Fehlermeldung wegen fehlender Filter-Option.
- Saugroboter-Symbol rief den nicht mehr vorhandenen Dienst `vacuum.turn_off` auf.
- Aquarium-Kachel ohne Zustand; 3D-Drucker-Symbol beim Drucken dunkel.
- Standard-Hintergrundbild und Raumbilder bei Neuinstallationen (404).

### Entfernt
- Plex (Kachel, Popups, Badge, Now-Playing-Quellen, Sensor, `swipe-card-patch.js`).

## 0.2.0 – 26.09.2026

### Neu
- Eigener Name durchgehend: Vorlagen, Karten, CSS-Variablen, Skripte, Theme und
  Helfer heißen „casora…“. Dienst `casora.umstellen` stellt bestehende Dashboards um
  (mit Sicherung); Hemma-Dashboards werden beim Import übersetzt.
- KI in der Integration: Energie-, Heizungs- und Lüftungs-Coach, Kamera- und
  Pflanzen-KI, Update-Prüfung, Rezept der Woche – mit Optionen (KI, Web-KI,
  Außensensoren, Strompreis, Hinweise).
- Geräte werden selbst gefunden: 3D-Drucker, Waschmaschine/Trockner, Geschirrspüler,
  Saugroboter, Fußbodenheizung, Solarspeicher, Auto, Abfall, Kalender.
- Casora Studio: Casora-Kacheln mit Symbol und Feldern, „Automatisch: …“-Platzhalter,
  „Mit KI ergänzen“, Geräte-Assistent, Import-Assistent für Hemma 1.
- Eigene Einstellungen in `/config/www/casora/einstellungen.js`.
- Symbole, Wetter- und Raumbilder kommen aus der Integration (`/casora_assets`).

### Übergang
- `casora-kompat.js` hält alte Element- und window-Namen für nicht umgestellte
  Dashboards bereit; Theme „Hemma“ ist ein Alias von „Casora“.
