// button-card deep-copied the whole dashboard template dictionary (and the template files) for every card, which on a
// dashboard with ~190 templates (2.4 MB) is most of the time a card takes to build. Now the template dictionary as a
// whole is no longer copied per card: casora-core.js merges it with a shallow Object.assign, button-card still copies
// the templates a card uses, and the finished config is copied once, because button-card writes into it in place.
// Checked on a stand-in for button-card 7.1.1's template methods: button-card.js is not in the repo, so the steps of
// _configFromTemplates, _configFromLLTemplates, In, Mn and $n are written out here from its source.
// Seam: the finished config that button-card gets for each card.
//   node dev/unit/templates_copied_once.mjs
// @deckt: custom_components/casora/scripts/casora-core.js#__casoraTemplateMerge
import fs from 'node:fs';
import assert from 'node:assert/strict';

const core = fs.readFileSync(new URL('../../custom_components/casora/scripts/casora-core.js', import.meta.url), 'utf8');
const a = core.indexOf('// button-card template dictionary:');
const b = core.indexOf('\n})();\n', a) + 6;
assert.ok(a > 0 && b > a, 'template dictionary block in casora-core.js');

const isObj = (x) => !!x && typeof x === 'object';
const deepCopy = (v) => {
  if (Array.isArray(v)) return v.map(deepCopy);
  if (!isObj(v)) return v;
  const o = {};
  for (const k of Object.keys(v)) o[k] = deepCopy(v[k]);
  return o;
};
// button-card's In (deep merge into a fresh object), Mn (with name) and $n (state list merged by id).
function In(...args) {
  return args.reduce((e, n) => {
    Object.keys(n).forEach((i) => {
      const r = e[i], x = n[i];
      if (Array.isArray(r) && Array.isArray(x)) e[i] = r.concat(...x);
      else if (isObj(r) && isObj(x)) e[i] = In(r, x);
      else e[i] = x;
    });
    return e;
  }, {});
}
function Mn(t, e) {
  const n = In(t, e);
  if (e && e.name !== undefined) n.name = e.name;
  return n;
}
function $n(t, e) {
  let n = [];
  if (t) t.forEach((x) => {
    let i = x;
    if (e) e.forEach((y) => { if (y.id && x.id && y.id === x.id) i = Mn(i, y); });
    n.push(i);
  });
  if (e) n = n.concat(e.filter((y) => !t || !t.find((x) => !(!x.id || !y.id) && x.id === y.id)));
  return n;
}

// A button-card stand-in. onCopy sees every object that Cr (button-card's deep copy, fast-copy) is given.
function makeCard(onCopy = () => {}) {
  const Cr = (v) => { onCopy(v); return deepCopy(v); };
  class Card {
    constructor() { this._extraStyles = []; }
    _configFromTemplates(dashboard, cardConfig, templateFiles) {
      let out = {};
      if (cardConfig.template) {
        const o = Object.assign({}, ...templateFiles.map((x) => Cr(x)));
        const s = Cr(dashboard && dashboard.config && dashboard.config.button_card_templates);
        out = this._configFromLLTemplates(Object.assign({}, o, s), cardConfig);
      } else out = Cr(cardConfig);
      if (out.extra_styles) { if (this._extraStyles) this._extraStyles.push(out.extra_styles); delete out.extra_styles; }
      return out;
    }
    _configFromLLTemplates(templates, cardConfig) {
      const i = cardConfig.template;
      let r = {};
      if (i) {
        let a;
        const list = Array.isArray(i) ? i : [i];
        list.forEach((x) => {
          if (!(templates && templates[x])) throw new Error(`Button-card template '${x}' is missing!`);
          const n = this._configFromLLTemplates(templates, templates[x]);
          r = Mn(r, n);
          a = $n(a, n.state);
        });
        (r = Mn(r, cardConfig)).state = $n(a, cardConfig.state);
      } else r = Cr(cardConfig);
      if (r.extra_styles) { if (this._extraStyles) this._extraStyles.push(r.extra_styles); delete r.extra_styles; }
      return r;
    }
  }
  return Card;
}

// The patch runs in casora-core.js's own scope: window, customElements and structuredClone (passed in as clone).
function installPatch(Card, clone = structuredClone) {
  let ready = null;
  const w = {};
  w.customElements = {
    get: (name) => (name === 'button-card' ? Card : undefined),
    whenDefined: () => ({ then: (f) => { ready = f; } }),
  };
  new Function('window', 'customElements', 'structuredClone', core.slice(a, b))(w, w.customElements, clone);
  if (ready) ready();
}

// ── Fixture: a dashboard with a template chain, a template with extra_styles, a template without `template`, state
//    lists with ids, a key that both a template file and the dashboard define (the dashboard wins), and two template
//    files, one key both files define (the later file wins). Names are generic.
const FILE_A = {
  casora_file_base: { icon: 'mdi:base', styles: { card: [{ color: 'red' }] } },
  casora_shared: { icon: 'mdi:file', label: 'File' },
  casora_both_files: { icon: 'mdi:first', label: 'First' },
};
const FILE_B = { casora_file_second: { icon: 'mdi:second', label: 'Second' }, casora_both_files: { icon: 'mdi:later', label: 'Later' } };
const FILES = [FILE_A, FILE_B];
const DASH = {
  casora_light: { template: ['casora_file_base'], label: 'Light', extra_styles: '.x { color: red }',
    state: [{ id: 'on', color: 'yellow' }], styles: { card: [{ background: '#111' }] } },
  casora_cover: { template: 'casora_light', name: 'Cover', state: [{ id: 'on', color: 'green' }, { id: 'open', color: 'blue' }],
    styles: { card: [{ padding: '4px' }] } },
  casora_room: { custom_fields: { now_playing: { card: { type: 'custom:x', name: '[[[ return "a" ]]]' } } } },
  casora_shared: { icon: 'mdi:dash' },
  casora_second_user: { template: 'casora_file_second', name: 'Second user' },
};
const CARDS = [
  { template: 'casora_light', entity: 'light.one', name: 'One' },
  { template: ['casora_cover'], entity: 'cover.two', state: [{ id: 'open', color: 'orange' }] },
  { template: ['casora_room'], name: 'Room' },
  { template: 'casora_shared', entity: 'sensor.s' },
  { template: 'casora_second_user', entity: 'sensor.t' },
  { name: 'plain', entity: 'sensor.x', styles: { card: [{ color: 'black' }] } },
];
const WITH_TEMPLATE = CARDS.filter((c) => c.template).length;
const dictionary = (d = DASH) => ({ config: { button_card_templates: d } });
const dashJson = () => JSON.stringify(DASH);
const fileJson = () => JSON.stringify(FILES);

// Original (never patched) and patched classes; each run gets a fresh card object with its own _extraStyles list.
const Orig = makeCard();
const cloned = [];
const Patched = makeCard();
installPatch(Patched, (v) => { cloned.push(v); return structuredClone(v); });
assert.notEqual(Patched.prototype._configFromTemplates, Orig.prototype._configFromTemplates, 'the patch replaced the method');
const run = (Cls, dashboard, cfg, files = FILES) => {
  const card = new Cls();
  return { out: card._configFromTemplates(dashboard, deepCopy(cfg), files), extra: card._extraStyles };
};

// ── 1. The finished config of each card equals the one button-card makes itself ──
{
  const before = dashJson();
  CARDS.forEach((cfg) => {
    const o = run(Orig, dictionary(), cfg);
    const p = run(Patched, dictionary(), cfg);
    assert.deepEqual(p.out, o.out, `finished config equals button-card's for ${JSON.stringify(cfg)}`);
    assert.deepEqual(p.extra, o.extra, 'extra_styles reach the card the same way');
  });
  assert.equal(dashJson(), before, 'the dashboard dictionary is unchanged by the calls');
  // Literal expectations, so that a test that copies the code's own logic would not pass by accident.
  const one = run(Patched, dictionary(), CARDS[0]).out;
  assert.equal(one.label, 'Light');
  assert.equal(one.entity, 'light.one');
  assert.equal(one.icon, 'mdi:base');
  assert.equal(one.extra_styles, undefined);
  assert.deepEqual(run(Patched, dictionary(), CARDS[0]).extra, ['.x { color: red }']);
  // Key in both a template file and the dashboard: the dashboard wins. Key in the second file only: it is merged.
  assert.equal(run(Patched, dictionary(), CARDS[3]).out.icon, 'mdi:dash', 'the dashboard template wins over the file');
  assert.equal(run(Patched, dictionary(), CARDS[3]).out.label, undefined, 'the dashboard template replaces the file template as a whole (top-level merge)');
  assert.equal(run(Patched, dictionary(), CARDS[4]).out.icon, 'mdi:second', 'the second template file is merged');
  // Key in both template files: the later file wins, as in button-card. Reversing the file order turns this red.
  const both = { template: 'casora_both_files', entity: 'sensor.u' };
  assert.equal(run(Patched, dictionary(), both).out.icon, 'mdi:later', 'the later template file wins');
  assert.equal(run(Patched, dictionary(), both).out.label, 'Later');
  assert.deepEqual(run(Patched, dictionary(), both).out, run(Orig, dictionary(), both).out, 'same as button-card');
}

// ── 2. Per card, the dictionary is not copied: structuredClone sees only finished card configs, and the template
//    objects that reach _configFromLLTemplates are the source objects themselves (a JSON copy of the dictionary fails
//    the identity check even though structuredClone would not see it) ──
{
  cloned.length = 0;
  CARDS.forEach((cfg) => run(Patched, dictionary(), cfg));
  assert.equal(cloned.length, WITH_TEMPLATE, 'one structured copy per card with a template, and nothing else');
  const dictKeys = [...Object.keys(DASH), ...Object.keys(FILE_A), ...Object.keys(FILE_B)];
  cloned.forEach((v) => assert.ok(!Object.keys(v).some((k) => dictKeys.includes(k)), 'no copy of a template dictionary'));

  const sources = [DASH, ...FILES];
  const isSource = (o) => sources.some((src) => Object.values(src).includes(o));
  const handed = [];
  const Spy = makeCard();
  const inner = Spy.prototype._configFromLLTemplates;
  Spy.prototype._configFromLLTemplates = function (templates, cardConfig) {
    handed.push(templates);
    return inner.call(this, templates, cardConfig);
  };
  installPatch(Spy);
  CARDS.forEach((cfg) => run(Spy, dictionary(), cfg));
  assert.ok(handed.length >= WITH_TEMPLATE, 'the spy saw the template calls');
  handed.forEach((t) => Object.entries(t).forEach(([k, v]) => assert.ok(isSource(v), `template '${k}' is the source object, not a copy`)));
}

// ── 3. An in-place write into one card's config reaches no other card and no template ──
{
  const dash = deepCopy(DASH);
  const before = JSON.stringify(dash);
  const filesBefore = fileJson();
  const expected = CARDS.map((cfg) => run(Orig, dictionary(dash), cfg).out);
  const first = run(Patched, dictionary(dash), CARDS[0]).out;
  // button-card writes into its config while it draws (_getTemplateOrValue): change every string and grow every list.
  const write = (o) => {
    if (Array.isArray(o)) { o.push({ id: 'written' }); o.forEach(write); return; }
    if (isObj(o)) for (const k of Object.keys(o)) { if (typeof o[k] === 'string') o[k] = 'WRITTEN'; else write(o[k]); }
  };
  write(first);
  assert.notDeepEqual(first, expected[0], 'the write did change this card');
  CARDS.forEach((cfg, i) => {
    assert.deepEqual(run(Patched, dictionary(dash), cfg).out, expected[i], `card ${i} after the write equals button-card's result`);
  });
  assert.equal(JSON.stringify(dash), before, 'the dashboard dictionary is untouched by the write');
  assert.equal(JSON.stringify(FILES), filesBefore, 'the template files are untouched by the write');
}

// ── 4. A dashboard saved with a changed template shows the change, at once ──
{
  const dash = deepCopy(DASH);
  assert.equal(run(Patched, dictionary(dash), CARDS[0]).out.label, 'Light');
  // 4a: the same dictionary object, one template changed in place.
  dash.casora_light.label = 'Lamp';
  assert.equal(run(Patched, dictionary(dash), CARDS[0]).out.label, 'Lamp', 'a template changed in place shows');
  // 4b: the same config object with its button_card_templates replaced.
  const next = deepCopy(dash);
  next.casora_light.label = 'Ceiling';
  const cfg = dictionary(dash);
  cfg.config.button_card_templates = next;
  assert.equal(run(Patched, cfg, CARDS[0]).out.label, 'Ceiling', 'a replaced dictionary in the same config shows');
  assert.equal(run(Patched, cfg, CARDS[1]).out.label, 'Ceiling', 'and the other cards get it too');
  // 4c: a new config object (Home Assistant replaces lovelace.config on save).
  const newer = deepCopy(next);
  newer.casora_light.label = 'Hall';
  assert.equal(run(Patched, dictionary(newer), CARDS[0]).out.label, 'Hall', 'a new config object shows');
  // 4d: a changed template file shows.
  const FILE_A2 = { ...FILE_A, casora_file_base: { icon: 'mdi:other', styles: { card: [{ color: 'blue' }] } } };
  assert.equal(run(Patched, dictionary(newer), CARDS[0], [FILE_A2, FILE_B]).out.icon, 'mdi:other', 'a changed template file shows');
  // Each step equals button-card for the same inputs.
  [[dictionary(dash), CARDS[0], FILES], [cfg, CARDS[1], FILES], [dictionary(newer), CARDS[0], [FILE_A2, FILE_B]]]
    .forEach(([d, c, f]) => assert.deepEqual(run(Patched, d, c, f).out, run(Orig, d, c, f).out));
}

// ── 5. A card config that holds a function: structuredClone cannot copy it, button-card's own copy can ──
{
  const fnCard = { template: 'casora_light', entity: 'light.one', onTap: () => 'tapped' };
  const o = run(Orig, dictionary(), fnCard);
  const p = run(Patched, dictionary(), fnCard);
  assert.equal(p.out.onTap, fnCard.onTap, 'the function reaches the card as button-card hands it over');
  assert.deepEqual(p.out, o.out, 'same result as button-card');
  assert.deepEqual(p.extra, o.extra, 'same _extraStyles as button-card');
  assert.equal(p.extra.length, 1, 'extra_styles are pushed once, not twice');
}

// ── 6. A missing template throws button-card's own error ──
{
  const missing = { template: 'casora_nope' };
  assert.throws(() => run(Orig, dictionary(), missing), /Button-card template 'casora_nope' is missing!/);
  assert.throws(() => run(Patched, dictionary(), missing), /Button-card template 'casora_nope' is missing!/, 'the same error from the patched method');
}

// ── 7. Guard: a button-card without the template methods is left alone, and its method still answers ──
{
  const Other = class { };
  const marker = function (dashboard, cardConfig, templateFiles) { return { marker: true, cardConfig, templateFiles }; };
  Other.prototype._configFromTemplates = marker;
  installPatch(Other);
  assert.equal(Other.prototype._configFromTemplates, marker, 'the method is not replaced');
  assert.deepEqual(Other.prototype._configFromTemplates(dictionary(), CARDS[0], FILES), { marker: true, cardConfig: CARDS[0], templateFiles: FILES });
}

console.log('templates_copied_once: all checks passed');
