// Studio: freigegebene Entscheidungen aus den Nutzertests (Runde 06.10.2026), ohne Browser.
//   node dev/unit/studio_entscheidungen.mjs
// 1) „Speichern“ neben „Fertig“ (Studio bleibt offen), Meldungen mit „Jetzt speichern“ statt Verweis auf „Fertig“.
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (p) => fs.readFileSync(new URL('../../custom_components/casora/' + p, import.meta.url), 'utf8');
const de = JSON.parse(read('translations/panel/de.json')).exact;
const need = (keys) => keys.forEach((k) => assert.ok(de[k], 'de.json: ' + k));

// 1) Speichern ohne Verlassen
{
  const main = read('panel/casora-panel.js');
  const plus = read('panel/casora-panel-b-plus.js');
  const mehr = read('panel/casora-panel-b-mehr.js');
  assert.ok(/<button id="savenow"[^>]*hidden>/.test(main), 'Knopf „Speichern“ steht neben „Fertig“, anfangs versteckt');
  assert.ok(main.indexOf('id="savenow"') < main.indexOf('id="donebtn"'), '… vor „Fertig“');
  assert.ok(/now\.hidden = !dirty \|\| !!this\._saveBlocked;/.test(main), 'sichtbar nur mit ungespeicherten Änderungen');
  assert.ok(/async _saveNow\(\) \{[\s\S]{0,200}await this\._save\(\);/.test(main), 'speichert über _save (wie ⌘S), ohne _openDash');
  assert.ok(!/async _saveNow\(\) \{[^}]*_openDash/.test(main), 'verlässt das Studio nicht');
  assert.ok(/button#savenow span \{ display:none; \}/.test(main), 'Handy: nur Symbol');
  assert.ok(/canSave = !!o\.save/.test(plus) && /tr\("Save now"\)/.test(plus), 'Meldung kann „Jetzt speichern“');
  // Keine Meldung verweist mehr allein auf „Fertig“ (Szenenfarbe, Raum ausblenden, Rückfrage, Wer sieht das?)
  for (const old of ['(“Done”)', 'Done hides it on the dashboard', 'Done removes it for good', 'asks too. Done saves it']) {
    assert.ok(!plus.includes(old) && !mehr.includes(old), 'alter Verweis weg: ' + old);
  }
  assert.ok(/action: undo, save: true,/.test(plus), 'Szene: „Jetzt speichern“ neben „Rückgängig“');
  need(['Save now', 'Save – the Studio stays open', 'Not saved yet – “Save now” or Done saves it.',
    'Scene saved in Home Assistant. The color is saved with the dashboard.', 'Gone for good once you save.']);
  console.log('studio_entscheidungen: 1 Speichern ok');
}

// 2) Ausprobieren: langes Drücken / Rechtsklick / Alt+Klick öffnet das echte Popup
{
  const pop = read('panel/casora-panel-popups.js');
  const b = read('panel/casora-panel-b.js');
  assert.ok(/const TRY_MS = 500;/.test(pop), 'langes Drücken ≈ 0,5 s');
  assert.ok(/await window\.casoraPopup\.open\(cfg\)/.test(pop), 'öffnet das echte Popup (wie im Dashboard, bedienbar)');
  assert.ok(/cfg = await this\._cpConfig\(target\)/.test(pop), 'mit dem ungespeicherten Stand (Rückfrage-Liste aus _cpConfig)');
  assert.ok(/me\.armed && !this\._tileDragged && !this\._bDragged/.test(pop), 'Ziehen hat Vorrang');
  assert.ok(/Math\.abs\(e2\.clientX - sx\) > 8/.test(pop), 'Bewegen bricht das Ausprobieren ab');
  assert.ok(/if \(ev\.altKey\) \{ ev\.stopPropagation\(\); ev\.preventDefault\(\); this\._tryOpen\(el\)/.test(pop), 'Alt+Klick');
  assert.ok(/addEventListener\("contextmenu"[\s\S]{0,260}if \(press\) return;\s*this\._tryOpen\(el\)/.test(pop), 'Rechtsklick, aber nicht doppelt beim Finger');
  assert.ok(/this\._tryWire\(map\)/.test(b), 'in der Vorschau verdrahtet');
  assert.ok(/casora\.studio\.tryHint/.test(pop) && /tr?\("Press and hold to try it"\)|t\("Press and hold to try it"\)/.test(pop), 'einmaliger Hinweis');
  need(['Press and hold to try it', 'The real popup opens – devices really switch.', 'Or right-click. The real popup opens – devices really switch.',
    'This tile has no popup – tap it to edit it.']);
  console.log('studio_entscheidungen: 2 Ausprobieren ok');
}

// 3) „Design“ unter „Einstellungen“ (gilt für alle Dashboards), im Dashboard-Menü nur ein Verweis
{
  const set = read('panel/casora-panel-settings.js');
  const b = read('panel/casora-panel-b.js');
  const add = read('panel/casora-panel-addons.js');
  const mehr = read('panel/casora-panel-b-mehr.js');
  const main = read('panel/casora-panel.js');
  // Since 03.11.2026 a block of the tile "Look & feel" (the subpages are gone).
  assert.ok(/k: "design", page: "design", title: "Design"/.test(set), 'Einstellungen-Block „Design“');
  assert.ok(/if \(b\.page === "design"\) \{\s*if \(!\(typeof this\._casoraLookPicker === "function" && this\._casoraLookPicker\(box\)\)\)/.test(set), 'Block zeichnet die Design-Auswahl');
  assert.ok(/\["design", "Design", "desktop"\], \["home"/.test(b), 'Menü „Einstellungen“ beginnt mit Design');
  // Variant B (26.10.62b5): no dashboard menu any more – the topic "Look & feel" leads to Design, the phone bar has it too.
  assert.ok(/\{ id: "look", label: "Look & feel"/.test(set) && /mk\("look", "palette", "Look & feel", \(b\) => this\._bOpenSettings\(b, "t-look"\)\)/.test(b), 'Thema „Aussehen“ führt zum Design');
  assert.ok(/\{ id: "use", label: "Tapping & tablet"/.test(set) && /label: "General", title: "Controls"/.test(main), 'Kachel „Bedienen“');
  assert.ok(!/section\.card\[data-k="General"\][\s\S]{0,400}casora-looks/.test(add), 'Design-Auswahl nicht mehr im Abschnitt „Bedienung“');
  assert.ok(/\["design", "Design", "design theme look/.test(mehr) && /way\("Settings", "Look & feel", "Design"\)/.test(mehr), '⌘K: Design unter Einstellungen › Aussehen (Prüfrunde d01-05)');
  // Felder unter „Bedienung“ gelten wirklich je Dashboard
  const gen = main.slice(main.indexOf('label: "General", title: "Controls"'), main.indexOf('label: "Weather"'));
  const keys = gen.match(/key: "[^"]+"/g) || [];
  assert.ok(keys.length > 5 && (gen.match(/scope: "dashboard"/g) || []).length >= keys.length, 'alle Bedienung-Felder: dieses Dashboard');
  // 26.10.: "applies to all" only once, in the scope line; intro and the note under the pictures without it.
  need(['Controls', 'Design (for all dashboards) ›',
    'Undo brings the previous design back.', 'Applies to: all dashboards']);
  assert.ok(!/right away/.test(set.match(/\{ k: "design"[^}]*\}/)[0].replace('It changes right away.', '')) && /tr\("Undo brings the previous design back\."\)/.test(add),
    'Design: kein zweites/drittes „gilt sofort für alle“');
  assert.ok(!de['Look & Controls'] && !de['Exception: the design applies to all dashboards'], 'alte Texte entfernt');
  console.log('studio_entscheidungen: 3 Design unter Einstellungen ok');
}

// 4) „Lila“ für Szenen im Casora-Look – eigener Schlüssel, purple bleibt Dunkelrot, unter Hemma nichts Neues
{
  const main = read('panel/casora-panel.js');
  const weich = read('theme_weich.yaml');
  const nebel = read('theme_nebel.yaml');
  assert.ok(/\["Violet", "violet", "#7E6A9E", true\]/.test(main), 'eigener Eintrag „Lila“ (violet), nur Casora-Look');
  assert.ok(/casora-color-purple: "#A9473D"/.test(weich), 'purple bleibt Dunkelrot');
  assert.ok(/^ {2}casora-color-violet: "#7E6A9E"/m.test(weich) && /^ {6}casora-color-violet: "#[0-9A-F]{6}"/m.test(weich), 'Weich: Lila hell und dunkel');
  assert.ok(!/casora-color-violet/.test(nebel), 'Nebel erbt es von Casora (Grundton nicht warm, bleibt)');
  assert.ok(/const accentsShown = \(keep\) => CASORA_ACCENTS\.filter\(\(a\) => \(!a\.soft \|\| casoraLookTheme\(\)\)/.test(main), 'unter Hemma nicht gezeigt');
  assert.ok(/casoraLookTheme = \(\) => CASORA_FAMILY\.includes\(ACCENT_THEME\)/.test(main) && /const CASORA_FAMILY = \[CASORA_THEME, "Casora Nebel"/.test(main), 'Casora, Nebel and the colour designs');
  // Drei seit den eigenen Badges (#53): deren Farbwahl nimmt dieselbe Palette.
  assert.equal((main.match(/accentsShown\(cur2?\)\.forEach/g) || []).length, 3, 'Szenenliste, Kachelfarbe und eigene Badges nutzen die gezeigte Palette');
  assert.ok(/PI\.accentsShown \? PI\.accentsShown\(\)/.test(read('panel/casora-panel-b-plus.js')), 'Szenen-Dialog: dieselbe Palette');
  assert.ok(/P\.accentsShown \? P\.accentsShown\(cur\)/.test(read('panel/casora-panel-personal.js')), 'Einstellungen: dieselbe Palette');
  assert.equal(de.Violet, 'Lila');
  // Hemma-Themes unverändert ohne violet
  for (const f of fs.readdirSync(new URL('../../custom_components/casora/', import.meta.url)).filter((x) => /^theme.*\.yaml$/.test(x) && !/weich|nebel/.test(x))) {
    assert.ok(!/casora-color-violet/.test(read(f)), f + ' ohne Lila-Zusatz');
  }
  console.log('studio_entscheidungen: 4 Lila ok');
}

// 5) „Wer sieht das?“: Hinweis auf neue Benutzer, sobald jemand ausgeschaltet ist (Kachel, Badge, Raum)
{
  const mehr = read('panel/casora-panel-b-mehr.js');
  const row = mehr.slice(mehr.indexOf('P._mWhoRow = function'), mehr.indexOf('P._mElsewhere = function'));
  assert.ok(/fresh\.className = "hint mwhonew"/.test(row) && /tr\("New users only see this once you switch them on here\."\)/.test(row), 'Hinweiszeile');
  assert.ok(/fresh\.hidden = !ids\.length;/.test(row), 'nur wenn jemand ausgeschaltet ist');
  // Eine gemeinsame Zeile für Kachel, Badge und Raum
  assert.equal((mehr.match(/this\._mWhoRow\(/g) || []).length, 3, 'Kachel, Badge, Raum nutzen _mWhoRow');
  need(['New users only see this once you switch them on here.']);
  console.log('studio_entscheidungen: 5 Wer sieht das ok');
}

// 6) Studio findings 17–19 (26.10.): bell switch as its own row, phone tap areas, calendar ✕ in the row,
//    no empty save strip, clock note under "Show clock", toast at the bottom over the phone sheet.
{
  const main = read('panel/casora-panel.js');
  const at = main.indexOf('label: "Notifications", icon: "bell"');
  const notif = main.slice(at, main.indexOf('subs: [', at));
  assert.ok(/toggle: "show_notifications"/.test(notif) && /toggleRow: "Show the bell on this dashboard"/.test(notif), '17: Glocke als eigene Zeile');
  assert.ok(/if \(sw && hit\._toggleRow\) this\._toggleRowFor\(ownHead, sw, hit\._toggleRow\);\s*else if \(sw\) bar\.appendChild\(sw\);/.test(main),
    '17: Schalter nicht in der Kopfzeile, nur bei diesem Abschnitt');
  assert.equal((main.match(/toggleRow: "/g) || []).length, 1, '17: nur Benachrichtigungen');
  need(['Show the bell on this dashboard']);
  assert.equal(de['Show the bell on this dashboard'], 'Glocke im Dashboard zeigen');
  assert.ok(/:host\(\.phone\) \.sw::before \{\s*content:""; position:absolute;[^}]*height:44px/.test(main), '18a: Schalter 44 px am Handy');
  assert.ok(/:host\(\.bmode\.phone\) \.bclose::before \{[^}]*width:44px; height:44px/.test(read('panel/casora-panel-b.js')), '18a: ✕ 44 px am Handy');
  const pers = read('panel/casora-panel-personal.js');
  assert.ok(/:host\(\.phone\) \.casora-tog::before\{[^}]*height:44px/.test(pers), '18a: Kalender-Schalter 44 px am Handy');
  const calRow = pers.slice(pers.indexOf('const calRow = row(g, ""'), pers.indexOf('const w = document.createElement("div")'));
  assert.ok(/del\(\(\) => \{\s*S\.calendars\.splice\(i, 1\); redrawCalendar\(\); \}\)/.test(calRow)
    && /calRow\.classList\.add\("casora-calrow"\)/.test(calRow)
    && /\.casora-calrow \.casora-pctl>\.casora-x\{margin-left:auto\}/.test(pers),
    '18b: ✕ rechts in der Kalenderzeile');
  assert.ok(/\.cs-bar\.cs-clean\{[^}]*min-height:0;height:0;margin:0;/.test(read('panel/casora-panel-settings.js')), '18c: ohne Änderungen kein leerer Streifen');
  const time = main.slice(main.indexOf('label: "Time", icon: "clock"'), at);
  assert.ok(/key: "show_time"[^}]*hint: "For desktop and tablet – the phone layout has no clock\." \}/.test(time)
    && !/key: "use_12h"[^}]*hint:/.test(time), '18d: Hinweis unter „Uhr anzeigen“');
  const plus = read('panel/casora-panel-b-plus.js');
  assert.ok(/:host\(\.bmode\.phone\.binsp\) \.btoast \{ bottom:calc\(16px/.test(plus) && !/\.binsp\) \.btoast \{ bottom:auto; top:/.test(plus),
    '19: Meldung unten über dem Blatt');
  console.log('studio_entscheidungen: 6 Funde 17–19 ok');
}
