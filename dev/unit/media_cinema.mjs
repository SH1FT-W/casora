import { mediaLibrary } from './lib/media_library_load.mjs';
const LIB = mediaLibrary();
// Cinema stage (owner 13.12.2026): what plays shows its cover large behind the head of the media popup (films,
// series, music, games); players without a cover keep the volume wheel. Wheel body evaluated with stand-ins.
//   node dev/unit/media_cinema.mjs
// @deckt: custom_components/casora/scripts/casora-core.js#cinema,cinemaOn, dashboards/casora/button_card_templates.json#casora_media
import fs from 'node:fs';
import assert from 'node:assert/strict';

const rd = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const core = rd('custom_components/casora/scripts/casora-core.js');
const cut = (from, to) => { const a = core.indexOf(from), b = core.indexOf(to, a); assert.ok(a > 0 && b > a, from); return core.slice(a, b); };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const load = (softOn) => new Function('esc', 'soft', 'window', 'document', cut('  var VIDEO_TYPES', '  function stage(type, o)')
  + '\nreturn { mediaVideo, mediaConsole, cinemaOn, cinema };')(esc, () => softOn, {}, { querySelector: () => null });
const M = load(true);

// 1. When.
const film = { media_content_type: 'video', app_name: 'Prime Video' };
assert.equal(M.cinemaOn(film, 'media_player.box', '/c.jpg', {}), true, 'film with a cover');
assert.equal(M.cinemaOn(film, 'media_player.box', null, {}), false, 'film without a cover: the wheel');
assert.equal(M.cinemaOn({ media_content_type: 'music' }, 'media_player.box', '/c.jpg', {}), true, 'music with a cover');
assert.equal(M.cinemaOn({ media_content_type: 'video', friendly_name: 'PlayStation 5' }, 'media_player.ps5', '/c.jpg', {}), true, 'console in a game: cinema too (owner 13.12.2026)');
assert.ok(/mdi:sony-playstation/.test(M.cinema({ image: '/c.jpg', console: 'mdi:sony-playstation', html: '' })), 'console: its own sign');
assert.equal(load(false).cinemaOn(film, 'media_player.box', '/c.jpg', {}), false, 'only in the soft layout');

// 2. Markup: the cover is escaped, sources are pills that carry their service.
const html = M.cinema({ image: '/c.jpg?a=1&b="x', html: 'BODY', sources: [{ text: 'A<b>', active: true, svc: { service: 'select_source' } }] });
assert.ok(html.includes('class="hui-cine" data-src="/c.jpg?a=1&amp;b=&quot;x"'), 'marker with the escaped cover');
assert.ok(html.includes('BODY') && html.includes('A&lt;b&gt;') && html.includes('select_source'), 'body and source pill');

// 3. The media popup takes it, with the volume as a bar; without a cover the wheel.
const T = JSON.parse(rd('dashboards/casora/button_card_templates.json'));
for (const n of ['casora_media']) {
  const lit = T[n].tap_action.casora_popup.content.match(/custom_fields: \{ body: ("\[\[\[\\n  const UI = window\._casoraUI;[\s\S]*?\]\]\]") \}/);
  assert.ok(lit, n + ': wheel body');
  const src = (0, eval)(lit[1]).trim().replace(/^\[\[\[/, '').replace(/\]\]\]$/, '');
  const run = (attrs, vars = {}) => {
    const UI = new Proxy({ soft: () => true, esc, tokens: {}, ...M, cinema: (o) => 'CINEMA' + o.image + o.html, stage: (k, o) => 'WHEEL' + (o.extra || '') },
      { get: (o, k) => (k in o ? o[k] : () => '') });
    const entity = { entity_id: 'media_player.box', state: 'playing', attributes: { supported_features: 1 | 4 | 16 | 32, volume_level: .35, media_title: 'T', entity_picture: '/c.jpg', ...attrs } };
    return new Function('window', 'states', 'hass', 'variables', 'entity', 'user', src)({ _casoraUI: UI, _casoraMediaLibrary: LIB, innerWidth: 393 }, {}, {}, { v3: true, cine: true, ...vars }, entity, {});
  };
  const c = run(film);
  assert.ok(c.startsWith('CINEMA/c.jpg'), n + ': film');
  assert.ok(c.includes('class="hm-vol"') && c.includes('35 %'), n + ': volume bar');
  const m = run({ media_content_type: 'music' });
  assert.ok(m.startsWith('CINEMA'), n + ': music');
  const w = run(film, { cine: false });
  assert.ok(w.startsWith('WHEEL') && !w.includes('class="hm-vol"'), n + ': opened without a cover: the wheel, also when one comes, and no second volume');
  assert.ok(run({ ...film, entity_picture: null }).startsWith('CINEMA<'), n + ': opened with a cover, the next title has none: the place stays');
}
// 4. Speakers to group on a wide popup: with a cover they stand under the cinema, without one beside the wheel.
const popup = new Function('window', 'states', 'hass', 'variables', 'entity', 'user', T.casora_media.tap_action.casora_popup.content.trim().replace(/^\[\[\[/, '').replace(/\]\]\]$/, ''));
globalThis.localStorage = { getItem: () => null };
const wide = (pic, sources) => popup({ innerWidth: 1440, _casoraMediaLibrary: LIB, _casoraUI: { soft: () => true, stage: () => '', esc, tokens: {}, cinemaOn: M.cinemaOn },
  _casoraMediaExtra: { has: () => true, ids: () => [] } }, {}, { entities: {} }, {}, { entity_id: 'media_player.box', state: 'playing',
  attributes: { supported_features: 2048, source_list: sources, entity_picture: pic } }, {});
const six = ['A', 'B', 'C', 'D', 'E', 'F'];
assert.deepEqual([wide('/c.jpg', six).type, wide('/c.jpg', six).casora_cols, wide('/c.jpg', six).cards[1].cards.length], ['vertical-stack', 2, 2], 'cinema on top, sources and speakers under it');
assert.equal(wide('/c.jpg', []).casora_cols, 1, 'no sources: one column');
const beside = wide(null, six);
assert.equal(beside.type, 'grid', 'no cover: speakers beside the wheel');
assert.equal(beside.cards[0].cards[0].variables.cine, false, 'and the popup says wheel');
assert.equal(wide('/c.jpg', six).cards[0].variables.cine, true, 'cover at opening: cinema');
console.log('media_cinema: ok');
