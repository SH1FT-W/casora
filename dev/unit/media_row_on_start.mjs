// #373: a scene on Home starts a player; the media row opened only after switching to a room and back. The room card
// (--casora-room-nav) opened it when the view was entered, helfer.py only when nothing else played in the house and
// the house-wide helper stood on "none". Now the card opens it when one of its own players starts. Invented ids.
//   node dev/unit/media_row_on_start.mjs
// @deckt: dashboards/casora/button_card_templates.json#casora_room
import fs from 'node:fs';
import assert from 'node:assert/strict';

const T = JSON.parse(fs.readFileSync(new URL('../../dashboards/casora/button_card_templates.json', import.meta.url), 'utf8'));
const src = T.casora_room.styles.card.find((x) => '--casora-room-nav' in x)['--casora-room-nav'].trim().replace(/^\[\[\[|\]\]\]$/g, '');
const run = new Function('window', 'hass', 'states', 'variables', 'Date', src);

const ROW = 'input_select.casora_expanded_row', P = 'media_player.qa_scene', B = 'media_player.qa_b';
const house = (vars = {}) => {
  const w = {}, picks = [], states = { [ROW]: { state: 'none', attributes: {} } };
  let now = 1e12;
  class Clock extends Date { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } }
  const hass = { states, connection: { connected: true },
    callWS: (m) => { picks.push(m.service_data.option); states[ROW] = { state: m.service_data.option, attributes: {} }; return Promise.resolve(); } };
  const variables = { image: 'home', media_player_1: B, media_player_2: P, ...vars };
  return { picks, variables,
    draw(change = {}, seconds = 1) {
      now += seconds * 1000;
      for (const id in change) states[id] = { state: change[id], attributes: { media_title: 'Song' }, last_changed: new Date(now).toISOString() };
      picks.length = 0;
      run(w, hass, states, variables, Clock);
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
console.log('PASS media_row_on_start');
