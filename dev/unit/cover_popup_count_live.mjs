// The blinds popup shows its Open count in two places: the head (a live [[[ ]]] field) and the word under the dial value.
// Persona test: after „Dicht“ the head said „3 von 5 geöffnet“ while the dial still said „4 von 5“ - the dial word was
// worked out once when the popup opened, and it divided by every listed cover, an Unavailable one included.
// Both now take the count from casoraCoverSummary, and the dial word is repainted from the same cover list.
//   node dev/unit/cover_popup_count_live.mjs
// @deckt: dashboards/casora/button_card_templates.json#casora_popup_cover,casora_cover
// @deckt: custom_components/casora/scripts/casora-core.js#casoraCoverDialWord
import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const tpl = JSON.parse(read('dashboards/casora/button_card_templates.json'));
const core = read('custom_components/casora/scripts/casora-core.js');
const from = core.indexOf('  window.casoraCoverSummary = function');
const to = core.indexOf('  // Als URL; eigenes Symbol aus dem Studio', from);
assert.ok(from > 0 && to > from, 'cover summary functions found');
const w = { casoraCoverClosedUpTo: () => 0, casoraCoverClosedView: () => false };
vm.runInNewContext(core.slice(from, to), { window: w });

const cov = (state, pos) => ({ state, attributes: { current_position: pos, supported_features: 15 } });
const IDS = ['cover.a', 'cover.b', 'cover.c', 'cover.d', 'cover.e'];
const world = (list) => Object.fromEntries(IDS.map((id, i) => [id, list[i]]));

// Open the popup: returns the dial options and the head's template, both as the popup built them.
function openPopup(name, states) {
  const src = tpl[name].tap_action.casora_popup.content.trim().replace(/^\[\[\[/, '').replace(/\]\]\]$/, '');
  let dial = null, fields = null;
  const any = () => '';
  const UI = new Proxy({ stage: (kind, o) => { if (kind === 'position') dial = o; return 'STAGE'; }, segments: () => 'SEG', soft: () => true,
    group: () => 'GROUP', label: (t) => t, popupNames: () => (x) => x }, { get: (o, k) => (k in o ? o[k] : any) });
  const window = Object.assign({}, w, { _casoraUI: UI, innerWidth: 1200,
    casoraCoverControls: () => ({ shown: (v) => v, flip: false, attr: 'current_position', open: 'Auf', close: 'Zu', shade: null, scope: 'Gilt für alle 5', closedWord: '' }),
    casoraCoverRowWords: (W) => W, casoraCoverKind: () => ({ key: 'blind', label: 'Jalousien', open: 'a', closed: 'b' }),
    _casoraStd: (card) => { fields = card.custom_fields; return card; } });
  globalThis.localStorage = { getItem: () => 'v3' };
  new Function('window', 'states', 'hass', 'variables', 'entity', 'user', src)(window, states, { entities: {} }, { covers: IDS }, null, {});
  assert.ok(dial && fields, name + ': dial and head built');
  return { dial, hero: fields.hero };
}

// What the head shows for the current states (its [[[ ]]] template runs again on every change).
function head(heroTpl, states) {
  let value = null;
  const body = heroTpl.trim().replace(/^\[\[\[/, '').replace(/\]\]\]$/, '');
  new Function('window', 'states', 'hass', body)(Object.assign({}, w, { _casoraUI: { hero: (o) => { value = o.value; return ''; } } }), states, {});
  return value;
}

// The word under the dial for the current states: the popup's first paint, then every repaint of the live dial.
function dialWord(dial, states) {
  const c = dial.live && dial.live.count;
  assert.ok(c, 'the dial carries its cover list, so it can repaint the count word');
  return w.casoraCoverDialWord(w.casoraCoverSummary(states, c.ids), c.scope);
}

const num = (t) => (/(\d+) von (\d+) geöffnet/.exec(t) || []).slice(1).join('/');

for (const name of ['casora_popup_cover', 'casora_cover']) {
  // Four of five open when the popup opens ...
  const s0 = world([cov('open', 100), cov('open', 100), cov('open', 100), cov('open', 100), cov('closed', 0)]);
  const { dial, hero } = openPopup(name, s0);
  assert.equal(num(head(hero, s0)), '4/5', name + ': head at open');
  assert.equal(num(dialWord(dial, s0)), '4/5', name + ': dial at open');
  assert.equal(dial.word, '4 von 5 geöffnet · Gilt für alle 5', name + ': first paint');

  // ... then „Dicht“: one cover has closed, the rest still move. Head and dial must say the same at each step.
  const s1 = world([cov('closed', 0), cov('closing', 60), cov('closing', 60), cov('open', 100), cov('closed', 0)]);
  const s2 = world([cov('closed', 0), cov('closed', 0), cov('closing', 30), cov('open', 100), cov('closed', 0)]);
  for (const [label, s] of [['one closed', s1], ['two closed', s2]]) {
    const n = num(dialWord(dial, s));
    assert.ok(n, name + ': ' + label + ': dial names a count');
    assert.equal(num(head(hero, s)) || n, n, name + ': ' + label + ': head and dial agree');
  }
  assert.equal(num(dialWord(dial, s1)), '3/5', name + ': dial follows the covers after the popup opened');

  // An Unavailable cover among the open ones leaves the total, in head and dial alike (was „1 von 3“ under „1 von 2“).
  const su = world([cov('open', 100), cov('closed', 0), cov('unavailable', null), cov('closed', 0), cov('closed', 0)]);
  const u = openPopup(name, su);
  assert.equal(num(head(u.hero, su)), '1/4', name + ': head leaves the Unavailable cover out');
  assert.equal(num(u.dial.word), '1/4', name + ': dial word first paint leaves it out');
  assert.equal(num(dialWord(u.dial, su)), '1/4', name + ': dial word repaint leaves it out');
}
// All or none open: no count word, the head says it.
assert.equal(w.casoraCoverDialWord(w.casoraCoverSummary(world([cov('open', 100), cov('open', 100), cov('open', 100), cov('open', 100), cov('open', 100)]), IDS), 'Gilt für alle 5'), 'Gilt für alle 5');
console.log('cover_popup_count_live ok');
