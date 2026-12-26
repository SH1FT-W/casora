// @deckt: custom_components/casora/scripts/**/*.js custom_components/casora/panel/*.js dashboards/casora/button_card_templates.json
// Display zone ratchet: no new browser-zone date code (tools/display-zone-check.mjs, allow list in
// tools/display-zone-allow.txt). A new place fails (also next to a fixed one), a stale entry fails, moving code keeps it
// green, a "// display-zone: <kind>, <why>" marker needs its reason.
//   node dev/unit/display_zone.mjs
import assert from 'node:assert/strict';
import * as DZ from '../../tools/display-zone-check.mjs';

const texts = (src) => DZ.scan(src).places.map((p) => p.text);
const check = (src, allowed) => { const s = DZ.scan(src); return DZ.compare(s.places, s.bad, allowed); };

// ── 1. What counts as a place ─────────────────────────────────────────────────────────────────────────────────────
for (const code of ['d.getHours()', 'd.getMinutes()', 'd.getDay()', 'd.getDate()', 'd.getMonth()', 'd.getFullYear()', 'd.setHours(0, 0, 0, 0)',
  'd.setDate(1)', 'd.toDateString()', 'd.toTimeString()', "d.toLocaleTimeString('de', { hour: '2-digit' })",
  'd.setMinutes(0)', 'd.setSeconds(0)', 'd.setMonth(1)', 'd.setFullYear(2020)', 'd.getSeconds()', 'd.getMilliseconds()', 'd.getTimezoneOffset()',
  "d.toLocaleDateString('de')", "d.toLocaleString('de', { hour: '2-digit', minute: '2-digit' })", "new Date(x).toLocaleString('de')",
  "new Intl.DateTimeFormat('de', { hour: 'numeric' })", "Intl.DateTimeFormat().resolvedOptions().timeZone", 'x?.getHours()', 'd . getHours ()']) {
  assert.equal(texts('var a = ' + code + ';').length, 1, 'is a place: ' + code);
}
for (const code of ["n.toLocaleString('de', { minimumFractionDigits: 2 })", "(1.5).toLocaleString()", "new Intl.DateTimeFormat('de', { timeZone: tz, month: 'short' })",
  "d.toLocaleDateString('de', { timeZone: casoraTimeZone(h), day: 'numeric' })", "d.toLocaleDateString('de', Object.assign({ day: 'numeric' }, { timeZone: tz }))",
  "new Intl.NumberFormat('de')", 'd.getUTCHours()', 'getHours()', 'x.getHoursLeft()', "var s = 'd.getHours()'", '// d.getHours()', '/* d.getHours() */ 1',
  'var re = /d.getHours()/;']) {
  assert.equal(texts('var a = ' + code + ';').length, 0, 'is no place: ' + code);
}
// new Date(...): built from parts (two or more arguments) or from a string with a time and no zone is the browser's zone.
for (const code of ['new Date(y, m, d)', 'new Date(2000, 0, 1, bh, 0)', 'new Date(+p[0], +p[1] - 1, +p[2])', 'new Date(y,\n m)',
  "new Date('2026-12-10T10:00:00')", 'new Date("2026-12-10T10:00")', "new Date(k + 'T00:00:00')", "new Date(s.length === 10 ? s + 'T12:00:00' : s)",
  'new Date(`${k}T00:00:00`)', "new Date('2026-12-10 10:00')", "new Date(day + 'T08:00:00' + '')", 'new Date(a, b,\n c)']) {
  assert.equal(texts('var a = ' + code + ';').length, 1, 'is a place: ' + code);
}
for (const code of ['new Date()', 'new Date(ms)', 'new Date(a + 1)', 'new Date(f(a, b))', 'new Date(Date.UTC(y, m, d))', 'new Date([a, b][0])', 'new Date(...parts)',
  "new Date('2026-12-10')", "new Date(k + '-01')", "new Date('2026-12-10T10:00:00Z')", "new Date('2026-12-10T10:00:00+01:00')", "new Date('2026-12-10T10:00:00.000-0500')",
  "new Date(k + 'T00:00:00Z')", "new Date(k + 'T00:00:00' + 'Z')", "new Date(k + 'T00:00:00' + '+01:00')", 'new Date(`${k}T00:00:00Z`)', "new Date('a, b')",
  "new Date(f('x,y'))", "var s = 'new Date(y, m, d)'", '// new Date(y, m, d)', "var s = 'new Date(\\'T00:00:00\\')'", 'renew Date(y, m)']) {
  assert.equal(texts('var a = ' + code + ';').length, 0, 'is no place: ' + code);
}
// The call's arguments may run over several lines; the place is the line of the call.
assert.deepEqual(texts("var f = d.toLocaleDateString(lang,\n  { day: '2-digit', timeZone: tz });"), []);
assert.deepEqual(texts("var f = d.toLocaleDateString(lang,\n  { day: '2-digit' });"), ["var f = d.toLocaleDateString(lang,"]);
// Code inside ${…} of a template literal counts, the text around it does not.
assert.deepEqual(texts('var s = `d.getHours() ${d.getHours()} getDay()`;'), ['var s = `d.getHours() ${d.getHours()} getDay()`;']);
assert.deepEqual(texts('var s = `nothing ${a + `x ${b}`} getDay()`;'), []);
// mask() does not lose code after a division (one slash: a regex start would blank the rest of the line), after a regex
// literal (its quote must not open a string) or in a nested template literal.
assert.deepEqual(texts('const r = a / b; const h = d.getHours();'), ['const r = a / b; const h = d.getHours();'], 'a place after a division');
assert.deepEqual(texts("x.replace(/'/g, ''); var h = d.getHours();"), ["x.replace(/'/g, ''); var h = d.getHours();"], 'a place after a regex literal');
assert.deepEqual(texts('var s = `a ${`b ${d.getHours()}`}`;'), ['var s = `a ${`b ${d.getHours()}`}`;'], 'a place in a template literal in a template literal');
// Two places on one line are one place (the line is the unit); the same text on two lines is two.
assert.equal(texts('a = d.getHours() + e.getMinutes();').length, 1);
assert.equal(texts('a = d.getHours();\n a = d.getHours();').length, 2);
// Template source: only the [[[ … ]]] bodies are code.
assert.deepEqual(DZ.templateBodies(JSON.stringify({ a: { name: '[[[ return d.getDay(); ]]]', x: 'd.getDay()', n: ['[[[ 1 ]]]'] } })), [' return d.getDay(); ', ' 1 ']);
{
  // A template place names its key path (the body's own line number says little about the 8000-line source).
  const paths = [];
  DZ.templateBodies(JSON.stringify({ a: { name: '[[[ 1 ]]]', n: ['x', '[[[ 2 ]]]'] } }), paths);
  assert.deepEqual(paths, ['a.name', 'a.n.1']);
}

// ── 2. The ratchet ────────────────────────────────────────────────────────────────────────────────────────────────
const A = 'var a = d.getHours();', B = 'var b = d.getDate();', N = 'var n = d.getFullYear();';
{
  const r = check([A, B].join('\n'), [A, B]);
  assert.deepEqual([r.added.length, r.stale.length, r.bad.length], [0, 0, 0], 'today = green');
}
{
  const r = check([A, N].join('\n'), [A, B]);   // B fixed, N new in the same change
  assert.deepEqual(r.added.map((p) => p.text), [N], 'a new place fails although another one was fixed');
  assert.deepEqual(r.stale, [B], 'the fixed one must leave the list');
}
{
  const r = check([A, B, N].join('\n'), [A, B]);
  assert.deepEqual(r.added.map((p) => p.text), [N], 'a plain addition fails');
  assert.equal(r.stale.length, 0);
}
{
  const r = check(A, [A, B]);
  assert.deepEqual([r.added.length, r.stale], [0, [B]], 'a fix without its list entry fails (stale)');
}
{
  const moved = '// something else\n// more\n' + [B, 'var x = 1;', A].join('\n');   // other order, other line numbers
  const r = check(moved, [A, B]);
  assert.deepEqual([r.added.length, r.stale.length], [0, 0], 'moved code stays green');
  const indented = check('function f() {\n      ' + A + '\n    ' + B + '\n}', [A, B]);
  assert.deepEqual([indented.added.length, indented.stale.length], [0, 0], 'indentation does not matter');
}
{
  // The same text twice is two places: a third copy is new, and one copy gone leaves one entry stale.
  assert.equal(check([A, A, A].join('\n'), [A, A]).added.length, 1, 'a copy of a listed line is new');
  assert.deepEqual(check(A, [A, A]).stale, [A], 'one copy fixed, one entry stale');
}

// ── 3. The marker ─────────────────────────────────────────────────────────────────────────────────────────────────
{
  const ok = check('var s = d.getTime(); var h = d.getHours();   // display-zone: device, the device clock on purpose', []);
  assert.deepEqual([ok.added.length, ok.bad.length], [0, 0], 'a marker with kind and reason opts out');
  for (const mk of ['// display-zone: whatever, a reason', '// display-zone:', '// display-zone: duration', '// display-zone: duration,', '// display-zone: duration,   ', '// display-zone: why not', '// display-zone: , why']) {
    const r = check('var h = d.getHours();   ' + mk, []);
    assert.equal(r.bad.length, 1, 'a marker without kind or reason fails: ' + mk);
  }
  // Only a real comment opts out: the same text inside a string or template literal does not.
  for (const code of ['var s = "// display-zone: duration, x"; var h = d.getHours();', "var s = '// display-zone: duration, x'; var h = d.getHours();",
    'var s = `// display-zone: duration, x ${d.getHours()}`;']) {
    const r = check(code, []);
    assert.deepEqual([r.added.length, r.bad.length], [1, 0], 'a marker inside a string opts out nothing: ' + code);
  }
  // The marker does not hide a line that is listed: a listed place with a marker is stale.
  assert.deepEqual(check('var h = d.getHours();   // display-zone: duration, x', ['var h = d.getHours();']).stale.length, 1);
  // A marker belongs to its own line only, and only where there is a place.
  assert.equal(check('// display-zone: duration, x\nvar h = d.getHours();', []).added.length, 1, 'marker on the line before does not count');
  assert.equal(check('var x = 1;   // display-zone: duration, x', []).bad.length, 1, 'a marker without a place is an error');
}

// ── 3c. A clock time asks the shared 12/24-hour rule ────────────────────────────────────────────────────────────
{
  const Z = 'timeZone: casoraTimeZone(h)';   // the zone is right in all of them: only the hour cycle is in question
  for (const code of [`d.toLocaleTimeString(l, { hour: '2-digit', minute: '2-digit', ${Z} })`, `new Intl.DateTimeFormat(l, { hour: 'numeric', ${Z} })`,
    `d.toLocaleString(l, { day: 'numeric', hour: "2-digit", ${Z} })`, `d.toLocaleString(l, { timeStyle: 'short', ${Z} })`,
    "two(w.hour) + ':' + two(w.minute)", "String(w.hour).padStart(2, '0') + ':00'", "two(x.getUTCHours()) + ':' + two(x.getUTCMinutes())",
    "w.hour + ' Uhr'", `new Date(t).toLocaleString(l, { ${Z} })`, "(h < 10 ? '0' : '') + h + ':' + mm", "String(h).padStart(2, '0') + ':' + mm", '`${w.hour}:${w.minute}`']) {
    assert.equal(texts('var a = ' + code + ';').length, 1, 'skips the clock rule: ' + code);
  }
  for (const code of ['window.casoraClockText(hass, window.casoraUse12(hass), t)', 'window.casoraClockAt(t, hass)', 'window.casoraWallText(w.hour, w.minute)',
    'window.casoraHourText(w.hour)', `d.toLocaleString(l, Object.assign({ day: 'numeric', ${Z} }, window.casoraHourCycle(hass)))`,
    `d.toLocaleTimeString(l, { hour: h12 ? 'numeric' : '2-digit', ${Z} })`, 'advice({ hour: w.hour, tank: c })',
    "'seit ' + window.casoraShortDate(t)", 'w.hour * 60 + w.minute']) {
    assert.equal(texts('var a = ' + code + ';').length, 0, 'keeps the clock rule: ' + code);
  }
  // A call spread over lines: the rule may stand on another line than the hour option.
  assert.equal(texts(`var a = d.toLocaleTimeString(l, {\n hour: 'numeric',\n hourCycle: casoraUse12() ? 'h12' : 'h23', ${Z} });`).length, 0, 'the rule elsewhere in the call');
  assert.equal(texts(`var a = d.toLocaleTimeString(l, {\n hour: 'numeric',\n ${Z} });`).length, 2, 'no rule in the call');
  const hand = "var a = two(w.hour) + ':' + two(w.minute);";
  for (const kind of ['value', 'duration', 'fallback']) assert.equal(check(hand + '   // display-zone: ' + kind + ', why', []).added.length, 0, kind + ' opts out');
  const r = check(hand + '   // display-zone: device, why', []);
  assert.deepEqual([r.added.length, r.bad.length], [1, 0], 'a device-zone marker does not hide the clock rule');
  assert.equal(DZ.scanFile('custom_components/casora/scripts/casora-time.js', hand).places.length, 0, 'casora-time.js is the rule itself');
  const planted = JSON.stringify({ a: { name: "[[[ return d.toLocaleTimeString('de', { timeZone: tz }); ]]]" } });
  assert.equal(DZ.scanFile(DZ.TEMPLATES, planted).places.length, 1, 'a template body too');
}

// ── 3a. The 12/24 language probe: one copy, in casora-time.js (casoraUse12) ─────────────────────────────────────────
{
  const probe = "var u = new Intl.DateTimeFormat(l, { hour: 'numeric' }).resolvedOptions().hour12;   // display-zone: fallback, a planted copy";
  assert.equal(DZ.scan(probe).places.length, 0, 'a marker opts the line out of the zone rule');
  assert.equal(DZ.scan(probe, true).places.length, 1, 'a planted probe copy is a place, the marker does not hide it');
  assert.equal(DZ.scan("var u = f(o).resolvedOptions().hour12;", true).places.length, 1, 'a probe through a cached formatter too');
  assert.equal(DZ.scan("var u = '.resolvedOptions().hour12'; // .resolvedOptions().hour12", true).places.length, 0, 'text in a string or comment is no probe');
  // Through the file-level path: only the allow-listed file names may carry the probe.
  assert.equal(DZ.scanFile('custom_components/casora/scripts/local/99-planted.js', probe).places.length, 1, 'a probe in another file is a place');
  assert.equal(DZ.scanFile('custom_components/casora/scripts/casora-time.js', probe).places.length, 0, 'the same text in casora-time.js passes');
  assert.equal(DZ.scanFile('custom_components/casora/panel/casora-panel.js', probe).places.length, 0, 'and in casora-panel.js');
}

// ── 3b. The allow file and the message ────────────────────────────────────────────────────────────────────────────
assert.deepEqual(DZ.parseAllow('# a note\n\na.js | x = a | b;\nb.js | y = d.getDay();\na.js | z'), { 'a.js': ['x = a | b;', 'z'], 'b.js': ['y = d.getDay();'] }, 'file | line text, the text may hold a bar');
assert.throws(() => DZ.parseAllow('a.js x = d.getDay();'), /file \| text/, 'a line without the bar is an error');
assert.match(DZ.RULES, /\/\/ display-zone: <kind>, <why>/, 'the message names the marker once, here');
assert.match(DZ.RULES, /rewording a listed line/, 'the message says what to do when a listed line only changed its text');
assert.match(DZ.RULES, /nested/,'the message names the limit for [[[ ]]] bodies inside bodies');

// ── 4. The real code ──────────────────────────────────────────────────────────────────────────────────────────────
{
  const files = DZ.listSources();
  assert.ok(files.includes('dashboards/casora/button_card_templates.json') && files.includes('custom_components/casora/scripts/casora-core.js')
    && files.includes('custom_components/casora/panel/casora-panel.js') && files.includes('custom_components/casora/scripts/local/06-kalender.js'), 'sources covered');
  assert.ok(!files.some((f) => /casora-i18n\.js|casora-templates\.json/.test(f)), 'built files left out');
  const { report, unknown } = DZ.run();
  assert.deepEqual(unknown, [], 'every allow entry names a scanned file');
  assert.deepEqual(DZ.problems(report, unknown), [], '\n' + DZ.RULES);
  // The internals of casora-time.js and core's degraded block are marked, not listed.
  const marked = (f) => (DZ.loadAllow()[f] || []).length;
  assert.equal(marked('custom_components/casora/scripts/casora-time.js'), 0, 'casora-time.js is marked, not listed');
}
console.log('display_zone: ok');
