// #373: a scene on Home starts a player; the media row opened only after switching to a room and back. The room card
// (--casora-room-nav) opened it when the view was entered, helfer.py only when nothing else played in the house and
// the house-wide helper stood on "none". Now the card opens it when one of its own players starts. Invented ids.
//   node dev/unit/media_row_on_start.mjs
// @deckt: dashboards/casora/button_card_templates.json#casora_room
import fs from 'node:fs';
import assert from 'node:assert/strict';

const T = JSON.parse(fs.readFileSync(new URL('../../dashboards/casora/button_card_templates.json', import.meta.url), 'utf8'));
const src = T.casora_room.styles.card.find((x) => '--casora-room-nav' in x)['--casora-room-nav'].trim().replace(/^\[\[\[|\]\]\]$/g, '');
const run = new Function('window', 'hass', 'states', 'variables', 'Date', 'setTimeout', src);

const ROW = 'input_select.casora_expanded_row', P = 'media_player.qa_scene', B = 'media_player.qa_b';
const house = (vars = {}) => {
  const w = { location: { pathname: '/house/home' } }, picks = [], states = { [ROW]: { state: 'none', attributes: {} } };
  let now = 1e12;
  class Clock extends Date { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } }
  const hass = { states, connection: { connected: true },
    callWS: (m) => { picks.push(m.service_data.option); states[ROW] = { state: m.service_data.option, attributes: {} }; return Promise.resolve(); } };
  // One card per view, kept like Home Assistant's view cache; asked: the card asked for a draw.
  const cards = {}, cardOf = (view, variables) => cards[view] || (cards[view] = { variables, hooks: [], isConnected: true, asked: false,
    addController(c) { this.hooks.push(c); }, requestUpdate() { this.asked = true; } });
  let card = cardOf('home', { image: 'home', media_player_1: B, media_player_2: P, ...vars });
  return {
    // late: the card of the view just left draws once more under the new address.
    go(view, late) {
      w.location.pathname = '/house/' + view;
      const drew = late ? this.draw() : [];
      card.isConnected = false;
      card = cardOf(view, { image: vars.image });
      card.isConnected = true; card.asked = false;
      card.hooks.forEach((c) => c.hostConnected());
      return { drew, asked: card.asked };
    },
    draw(change = {}, seconds = 1) {
      now += seconds * 1000;
      for (const id in change) states[id] = { state: change[id], attributes: { media_title: 'Song' }, last_changed: new Date(now).toISOString() };
      picks.length = 0;
      run.call(card, w, hass, states, card.variables, Clock, (fn) => fn());
      return picks.slice();
    } };
};

for (const before of ['off', 'idle', 'unavailable', null]) {
  const h = house();
  assert.deepEqual(h.draw(before ? { [P]: before } : {}), ['none'], 'entering with nothing playing');
  assert.deepEqual(h.draw({ [P]: 'playing' }), ['media'], `${before} → playing on the open view opens the row`);
  assert.deepEqual(h.draw(), [], 'once only');
}
{ // Another player already runs, its row was closed by hand: a second one that starts opens it again.
  const h = house();
  assert.deepEqual(h.draw({ [B]: 'playing', [P]: 'off' }), ['media'], 'entering while something plays, as before');
  assert.deepEqual(h.draw({ [ROW]: 'none' }), [], 'closed by hand stays closed');
  assert.deepEqual(h.draw({ [P]: 'playing' }), ['media']);
  h.draw({ [ROW]: 'none' });
  h.draw({ [P]: 'idle' });
  assert.deepEqual(h.draw({ [P]: 'playing' }, 2), [], 'the gap between two tracks is no start');
  h.draw({ [P]: 'idle' });
  assert.deepEqual(h.draw({ [P]: 'playing' }, 30), ['media'], 'stopped and started again');
}
for (const [row, want] of [['scenes', ['media']], ['lights', []], ['security', []]]) {
  const h = house();
  h.draw({ [P]: 'off' });
  h.draw({ [ROW]: row });
  assert.deepEqual(h.draw({ [P]: 'playing' }), want, `row ${row} open`);
}
{
  const h = house({ show_now_playing: true });
  h.draw({ [P]: 'off' });
  assert.deepEqual(h.draw({ [P]: 'playing' }), [], 'Now Playing on: no media row');
}
// Two views with the same photo, or both without one, are still two views: each entry picks the row, also when the view
// comes back from the cache (the card asks for the draw) and when the card of the view just left draws once more.
for (const image of ['home', undefined]) for (const late of [false, true]) {
  const h = house({ image });
  assert.deepEqual(h.draw({ [B]: 'playing' }), ['media'], 'Home, a player plays');
  assert.deepEqual(h.go('attic', late).drew, [], 'the card just left picks nothing');
  assert.deepEqual(h.draw(), ['none'], 'a room without a player closes the row');
  assert.deepEqual(h.go('home', late), { drew: [], asked: true }, 'back from the cache Home asks for a draw');
  assert.deepEqual(h.draw(), ['media'], 'back Home the row opens again');
  assert.deepEqual(h.draw({ [ROW]: 'none' }), [], 'closed by hand stays closed on this view');
  h.go('attic', late); h.draw();
  h.go('home', late);
  assert.deepEqual(h.draw({ [B]: 'idle' }), ['none'], 'back Home with nothing playing');
}
console.log('PASS media_row_on_start');
