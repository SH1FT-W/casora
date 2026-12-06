// #177 (tester's report on b13): the popup head said „12 von 17 geöffnet“, the dial under it „13 von 17“. The dial
// counted by state alone, so a garage door at 1 % inside its „Gilt als geschlossen bis“ value still counted as open.
// The dial now takes the same count as the head (casoraCoverSummary). Popup evaluated with stand-ins.
// Persona test: after „Dicht“ the head said „3 von 5“ while the dial still said „4 von 5“: the dial word was worked out
// once when the popup opened, and it divided by every listed cover, an Unavailable one included. It is now repainted
// from the same cover list (paintLive, run here against a fake element) and divides by the summary total.
//   node dev/unit/cover_popup_count.mjs
// @deckt: dashboards/casora/button_card_templates.json#casora_popup_cover,casora_cover
// @deckt: custom_components/casora/scripts/casora-core.js#casoraCoverDialWord,paintLive
import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const tpl = JSON.parse(read('dashboards/casora/button_card_templates.json'));

// The real summary from casoraCoverSummary, with the door's threshold at 1 % as in the report.
const core = read('custom_components/casora/scripts/casora-core.js');
const from = core.indexOf('  window.casoraCoverSummary = function');
const to = core.indexOf('  // The words for a summary', from);
assert.ok(from > 0 && to > from, 'casoraCoverSummary found');
const w = { casoraCoverClosedUpTo: (id) => (id === 'cover.qa_tor' ? 1 : 0), casoraCoverClosedView: () => false };
vm.runInNewContext(core.slice(from, to), { window: w });
const textFrom = core.indexOf('  window.casoraCoverSummaryText = ');
vm.runInNewContext(core.slice(textFrom, core.indexOf('  // Als URL;', textFrom)), { window: w });
// The live repaint: paintLive and its number helper, as one piece of casora-core.js.
const liveFrom = core.indexOf('  var casoraLiveNum = function');
const liveTo = core.indexOf('  // Live-bridge hosts that have painted', liveFrom);
assert.ok(liveFrom > 0 && liveTo > liveFrom, 'paintLive found');
const paintCtx = { window: w, document: { createElement: () => ({ children: [], appendChild() {} }) } };
vm.runInNewContext(core.slice(liveFrom, liveTo) + '\nthis.paintLive = paintLive;', paintCtx);

const cov = (state, pos) => ({ state, attributes: { current_position: pos, supported_features: 15 } });

// Opens the popup: the dial options and the head's template, as the popup built them.
function openPopup(name, states, covers) {
  const src = tpl[name].tap_action.casora_popup.content.trim().replace(/^\[\[\[/, '').replace(/\]\]\]$/, '');
  let dial = null, fields = null;
  const any = () => '';
  const UI = new Proxy({ stage: (kind, o) => { if (kind === 'position') dial = o; return 'STAGE'; }, segments: () => 'SEG', soft: () => true,
    group: () => 'GROUP', label: (t) => t, popupNames: () => (x) => x }, { get: (o, k) => (k in o ? o[k] : any) });
  const window = Object.assign({}, w, { _casoraUI: UI, innerWidth: 1200,
    casoraCoverControls: () => ({ shown: (v) => v, flip: false, attr: 'current_position', open: 'Auf', close: 'Zu', shade: null, scope: 'Gilt für alle ' + covers.length, closedWord: '' }),
    casoraCoverRowWords: (W) => W, casoraCoverKind: () => ({ key: 'blind', label: 'Jalousien', open: 'a', closed: 'b' }),
    casoraCoverSummaryText: () => ({ full: '', short: '' }), _casoraStd: (card) => { fields = card.custom_fields; return card; } });
  globalThis.localStorage = { getItem: () => 'v3' };
  new Function('window', 'states', 'hass', 'variables', 'entity', 'user', src)(window, states, { entities: {} }, { covers }, null, {});
  assert.ok(dial && fields, name + ': dial and head built');
  return { dial, hero: fields.hero };
}

// What the head shows for the given states (its [[[ ]]] template runs again on every change).
function head(heroTpl, states) {
  let value = null;
  const body = heroTpl.trim().replace(/^\[\[\[/, '').replace(/\]\]\]$/, '');
  new Function('window', 'states', 'hass', body)(Object.assign({}, w, { _casoraUI: { hero: (o) => { value = o.value; return ''; } } }), states, {});
  return value;
}

// What the dial's word shows after the live repaint for the given states, on a fake element carrying the dial's attributes.
function repaint(dial, states) {
  const spans = [];
  const wordEl = { dataset: {}, set textContent(v) { spans.length = 0; }, appendChild: (s) => spans.push(s) };
  paintCtx.document.createElement = () => ({});
  const el = { dataset: { casoraLive: 'dial', casoraEnts: JSON.stringify(dial.live.entities),
    casoraCount: JSON.stringify(dial.live.count) }, querySelector: (sel) => (sel === '.hui-st-w' ? wordEl : null) };
  w._casoraDialSet = () => {};
  paintCtx.paintLive([el], { states });
  return spans.map((s) => s.textContent).join(' · ');
}

const num = (t) => (/(\d+) von (\d+) geöffnet/.exec(t) || []).slice(1).join('/');

const states = { 'cover.qa_tor': cov('open', 1), 'cover.qa_r1': cov('open', 100), 'cover.qa_r2': cov('closed', 0) };
const covers = Object.keys(states);
assert.equal(w.casoraCoverSummary(states, covers).open, 1, 'head: only the blind at 100 % is open');

for (const name of ['casora_popup_cover', 'casora_cover']) {
  const src = tpl[name].tap_action.casora_popup.content.trim().replace(/^\[\[\[/, '').replace(/\]\]\]$/, '');
  let dial = null;
  const any = () => '';
  const UI = new Proxy({ stage: (kind, o) => { if (kind === 'position') dial = o; return 'STAGE'; }, segments: () => 'SEG', soft: () => true,
    group: () => 'GROUP', label: (t) => t, popupNames: () => (x) => x }, { get: (o, k) => (k in o ? o[k] : any) });
  const window = Object.assign({}, w, { _casoraUI: UI, innerWidth: 1200,
    casoraCoverControls: () => ({ shown: (v) => v, flip: false, attr: 'current_position', open: 'Auf', close: 'Zu', shade: null, scope: 'Gilt für alle 3', closedWord: '' }),
    casoraCoverRowWords: (W) => W, casoraCoverKind: () => ({ key: 'blind', label: 'Jalousien', open: 'a', closed: 'b' }),
    casoraCoverSummaryText: () => ({ full: '', short: '' }) });
  globalThis.localStorage = { getItem: () => 'v3' };
  new Function('window', 'states', 'hass', 'variables', 'entity', 'user', src)(window, states, { entities: {} }, { covers }, null, {});
  assert.ok(dial, name + ': dial drawn');
  assert.ok(dial.word.startsWith('1 von 3 geöffnet'), name + ': dial counts like the head, got „' + dial.word + '“');
}

// Head and dial word say the same count at every step; covers at rest, so the head names the count.
const IDS = ['cover.a', 'cover.b', 'cover.c', 'cover.d', 'cover.e'];
const world = (list) => Object.fromEntries(IDS.map((id, i) => [id, list[i]]));
const O = cov('open', 100), C = cov('closed', 0), U = cov('unavailable', null);
for (const name of ['casora_popup_cover', 'casora_cover']) {
  const s0 = world([O, O, O, O, C]);
  const { dial, hero } = openPopup(name, s0, IDS);
  assert.equal(dial.word, '4 von 5 geöffnet · Gilt für alle 5', name + ': first paint');
  assert.equal(num(head(hero, s0)), '4/5', name + ': head at open');
  // „Dicht“ takes covers one by one; after the popup opened the dial word must follow (it kept „4 von 5“).
  for (const [list, n] of [[[C, O, O, O, C], '3/5'], [[C, C, O, O, C], '2/5'], [[C, C, C, O, C], '1/5']]) {
    const s = world(list);
    assert.equal(num(head(hero, s)), n, name + ': head ' + n);
    assert.equal(num(repaint(dial, s)), n, name + ': dial word repainted to ' + n);
  }
  // Closing covers: the head says „Schließt sich …“ without a count, the dial word still names the same summary.
  assert.equal(num(repaint(dial, world([C, cov('closing', 60), O, O, C]))), '3/5', name + ': dial word while a cover moves');
  // An Unavailable cover among the open ones leaves the total, in head and dial alike (was „1 von 3“ under „1 von 2“).
  const su = world([O, C, U, C, C]);
  const u = openPopup(name, su, IDS);
  assert.equal(num(head(u.hero, su)), '1/4', name + ': head leaves the Unavailable cover out');
  assert.equal(num(u.dial.word), '1/4', name + ': dial word first paint leaves it out');
  assert.equal(num(repaint(u.dial, su)), '1/4', name + ': dial word repaint leaves it out');
  // The repaint writes only when the string changed (the shown spans are translated and never equal it).
  let writes = 0;
  const wordEl = { dataset: {}, set textContent(v) { writes++; }, appendChild() {} };
  const el = { dataset: { casoraLive: 'dial', casoraEnts: '[]', casoraCount: JSON.stringify(dial.live.count) }, querySelector: () => wordEl };
  paintCtx.paintLive([el], { states: s0 }); paintCtx.paintLive([el], { states: s0 });
  assert.equal(writes, 1, name + ': an unchanged word is not rebuilt');
}
console.log('cover_popup_count ok');
