// Closing a badge row on the open page must bring the media row back when a player of that page plays,
// as entering the page does. A media row closed by hand (media -> none) stays closed. Invented ids.
//   node dev/unit/media_row_badge_close.mjs
// @deckt: dashboards/casora/button_card_templates.json#casora_room
import fs from 'node:fs';
import assert from 'node:assert/strict';

const T = JSON.parse(fs.readFileSync(new URL('../../dashboards/casora/button_card_templates.json', import.meta.url), 'utf8'));
const src = T.casora_room.styles.card.find((x) => '--casora-room-nav' in x)['--casora-room-nav'].trim().replace(/^\[\[\[|\]\]\]$/g, '');
const run = new Function('window', 'hass', 'states', 'variables', 'Date', src);

const ROW = 'input_select.casora_expanded_row', P = 'media_player.qa_row_player';
const house = (vars = {}) => {
  const w = { location: { pathname: '/house/home' } }, picks = [], states = { [ROW]: { state: 'none', attributes: {} } };
  const card = { isConnected: true, addController() {}, requestUpdate() {} };
  let now = 1e12;
  class Clock extends Date { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } }
  const hass = { states, connection: { connected: true },
    callWS: (m) => { picks.push(m.service_data.option); states[ROW] = { state: m.service_data.option, attributes: {} }; return Promise.resolve(); } };
  const variables = { image: 'home', media_player_1: P, ...vars };
  return { picks, variables,
    draw(change = {}, seconds = 1) {
      now += seconds * 1000;
      for (const id in change) states[id] = { state: change[id], attributes: { media_title: 'Song' }, last_changed: new Date(now).toISOString() };
      picks.length = 0;
      run.call(card, w, hass, states, variables, Clock);
      return picks.slice();
    } };
};

{ // The reported bug: a badge row opens, then closes; the media row was open before and comes back.
  const h = house();
  assert.deepEqual(h.draw({ [P]: 'playing' }), ['media'], 'entering while a player plays opens the media row');
  assert.deepEqual(h.draw({ [ROW]: 'lights' }), [], 'opening a badge row picks nothing');
  assert.deepEqual(h.draw({ [ROW]: 'none' }), ['media'], 'closing the badge row brings the media row back');
  assert.deepEqual(h.draw(), [], 'once only');
}
{ // A media row closed by hand stays closed on this page.
  const h = house();
  h.draw({ [P]: 'playing' });
  h.draw({ [ROW]: 'media' });
  assert.deepEqual(h.draw({ [ROW]: 'none' }), [], 'closed by hand stays closed');
  assert.deepEqual(h.draw({ [P]: 'playing' }), [], 'and stays closed while the page is open');
}
{ // Nothing plays on this page: closing a badge row leaves every row closed.
  const h = house();
  h.draw({ [P]: 'off' });
  h.draw({ [ROW]: 'lights' });
  assert.deepEqual(h.draw({ [ROW]: 'none' }), [], 'closing a badge row with no player leaves none');
}
{ // Switching from one badge group to another does not restore early; closing the last one does.
  const h = house();
  h.draw({ [P]: 'playing' });
  h.draw({ [ROW]: 'lights' });
  assert.deepEqual(h.draw({ [ROW]: 'security' }), [], 'switching to another badge group picks nothing');
  assert.deepEqual(h.draw({ [ROW]: 'none' }), ['media'], 'closing the badge row returns to media');
}
{ // A scene row that closes with a player playing returns to media too.
  const h = house();
  h.draw({ [P]: 'playing' });
  h.draw({ [ROW]: 'scenes' });
  assert.deepEqual(h.draw({ [ROW]: 'none' }), ['media']);
}
{ // Now Playing on: no media row, so closing a badge row picks nothing.
  const h = house({ show_now_playing: true });
  h.draw({ [P]: 'playing' });
  h.draw({ [ROW]: 'lights' });
  assert.deepEqual(h.draw({ [ROW]: 'none' }), [], 'Now Playing on: no media row');
}
console.log('PASS media_row_badge_close');
