import { mediaLibrary } from './lib/media_library_load.mjs';
const LIB = mediaLibrary();
// Shuffle and repeat in the media popup: left of ⏮ and right of ⏭, only when the player supports them; a player with
// neither keeps its popup unchanged. The popup body is evaluated with the real helper and stand-ins.
//   node dev/unit/media_modes.mjs
// @deckt: custom_components/casora/scripts/casora-core.js#mediaMode, dashboards/casora/button_card_templates.json#casora_media, custom_components/casora/scripts/local/58-keyboard.js
import fs from 'node:fs';
import assert from 'node:assert/strict';

const rd = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const core = rd('custom_components/casora/scripts/casora-core.js');
const a0 = core.indexOf('  // Shuffle and repeat'), a1 = core.indexOf("  // A game console's media player", a0);
assert.ok(a0 > 0 && a1 > a0, 'casora-core.js has the helper');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mediaMode = new Function('esc', 'soft', 'window', core.slice(a0, a1) + '\nreturn mediaMode;')(esc, () => false, {});

const T = JSON.parse(rd('dashboards/casora/button_card_templates.json'));
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
// The keys of the transport row, in order: what each sends, its label and its state.
const keys = (html) => {
  const row = html.slice(html.indexOf('<div class="hm-ctl">'), html.indexOf('<div class="hm-vol">'));
  return [...row.matchAll(/<div class="(hm-b[^"]*)"([^>]*?)data-casora-svc="([^"]*)">(?:<ha-icon icon="([^"]*)")?/g)].map((m) => ({
    cls: m[1], label: (/aria-label="([^"]*)"/.exec(m[2]) || [])[1], pressed: (/aria-pressed="([^"]*)"/.exec(m[2]) || [])[1],
    ...JSON.parse(unesc(m[3])), icon: m[4] }));
};
const PLAIN = 1 | 4 | 16 | 32, SHUFFLE = 32768, REPEAT = 262144;

for (const n of ['casora_media']) {
  const lit = T[n].tap_action.casora_popup.content.match(/custom_fields: \{ body: ("\[\[\[\\n  const UI = window\._casoraUI;[\s\S]*?\]\]\]") \}/);
  const src = (0, eval)(lit[1]).trim().replace(/^\[\[\[/, '').replace(/\]\]\]$/, '');
  const run = (features, attrs = {}, helper = mediaMode) => {
    const UI = new Proxy({ soft: () => false, esc, tokens: {}, mediaMode: helper }, { get: (o, k) => (k in o ? o[k] : () => '') });
    const entity = { entity_id: 'media_player.box', state: 'playing', attributes: { supported_features: features, volume_level: .35, ...attrs } };
    return new Function('window', 'states', 'hass', 'variables', 'entity', 'user', src)({ _casoraUI: UI, _casoraMediaLibrary: LIB }, {}, {}, {}, entity, {});
  };
  const services = (html) => keys(html).map((k) => k.service);
  const base = ['media_previous_track', 'media_pause', 'media_next_track'];
  const both = run(PLAIN | SHUFFLE | REPEAT);
  assert.deepEqual(services(both), ['shuffle_set', ...base, 'repeat_set'], n + ': both, in this order');
  assert.equal(both.match(/\.hm-b\.mode\{/g).length, 1, n + ': their style once');
  assert.deepEqual(services(run(PLAIN | SHUFFLE)), ['shuffle_set', ...base], n + ': shuffle only');
  const only = run(PLAIN | REPEAT);
  assert.deepEqual(services(only), [...base, 'repeat_set'], n + ': repeat only');
  assert.equal(only.match(/\.hm-b\.mode\{/g).length, 1, n + ': repeat alone brings the style');
  assert.equal(run(PLAIN, { shuffle: true, repeat: 'one' }), run(PLAIN, {}, null), n + ': neither: the popup as without the helper');

  const sh = (shuffle) => keys(run(PLAIN | SHUFFLE, { shuffle }))[0];
  assert.deepEqual([sh(false).data, sh(false).pressed, / on/.test(sh(false).cls)], [{ shuffle: true }, 'false', false], n + ': shuffle off');
  assert.deepEqual([sh(true).data, sh(true).pressed, / on/.test(sh(true).cls)], [{ shuffle: false }, 'true', true], n + ': shuffle on');
  assert.deepEqual([sh(true).label, sh(true).target, sh(true).domain], ['Zufallswiedergabe', { entity_id: 'media_player.box' }, 'media_player']);

  const rp = (repeat) => { const k = keys(run(PLAIN | REPEAT, { repeat })).pop(); return [k.data.repeat, k.label, / on/.test(k.cls), k.icon]; };
  assert.deepEqual(rp('off'), ['all', 'Wiederholen: aus', false, 'mdi:repeat'], n);
  assert.deepEqual(rp('all'), ['one', 'Wiederholen: alle', true, 'mdi:repeat'], n);
  assert.deepEqual(rp('one'), ['off', 'Wiederholen: ein Titel', true, 'mdi:repeat-once'], n);
  assert.deepEqual(rp(undefined), rp('off'), n + ': no attribute counts as off');
}

// Keyboard: after a tap the key carries the next value; it is still the same control, so the focus stays on it.
const K = (() => { const window = {}; new Function('window', 'document', rd('custom_components/casora/scripts/local/58-keyboard.js'))(window, { addEventListener() {} }); return window._casoraKeyboard; })();
const el = (repeat) => ({ className: 'hm-b sm mode', dataset: { casoraSame: 'repeat', casoraSvc: repeat } });
assert.equal(K.keyOf(el('all')), K.keyOf(el('one')), 'the same key before and after');
console.log('media_modes: ok');
