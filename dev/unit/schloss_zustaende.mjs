// Schloss-Zustände jenseits von locked/unlocked (Nuki: open, opening, locking, unlocking).
//   node dev/unit/schloss_zustaende.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { loadSlotWord } from './_slot_word.mjs';
const T = JSON.parse(fs.readFileSync(new URL('../../custom_components/casora/panel/casora-templates.json', import.meta.url), 'utf8')).templates;
const body = (s) => s.replace(/^\s*\[\[\[/, '').replace(/\]\]\]\s*$/, '');
globalThis.window = globalThis;
window.casoraIconUrl = (n) => n;

// B-TPL-07: Schloss-Kachel zeigt bei „open“ das offene Schloss.
{
  const pic = (state) => new Function('entity', 'variables', 'states', body(T.casora_lock.entity_picture))({ state }, {}, {});
  assert.equal(pic('open'), 'lock-open-fill');
  assert.equal(pic('opening'), 'lock-unlocking-fill');
  assert.equal(pic('locked'), 'lock-fill');
  const mask = T.casora_lock.styles.card.find((x) => x['--casora-icon-mask-image'])['--casora-icon-mask-image'];
  assert.match(new Function('entity', 'variables', 'states', body(mask))({ state: 'open' }, {}, {}), /lock-open-fill/);
}
console.log('ok B-TPL-07');

// B-TPL-06: Schloss-Badges sagen nur bei „jammed“ „Klemmt“ (V2 1.3: wie Kachel und Popup, open = „Geöffnet“).
// Since #369 both badges take the word from one rule (casoraSecSlotWord, casora-core.js).
assert.ok(loadSlotWord(), 'casoraSecSlotWord (casora-core.js)');
window.casoraEsc = (t) => String(t ?? '');
for (const name of ['casora_badge_contact_group', 'casora_badge_security']) {
  const sub = (s) => {
    const e = { entity_id: 'lock.example', state: s, attributes: {} };
    const html = new Function('entity', 'states', 'hass', 'variables', 'user', body(T[name].name))
      .call({}, e, { [e.entity_id]: e }, { formatEntityState: () => 'X' }, {}, {});
    return /<div class="badge-sub">([\s\S]*?)<\/div>/.exec(html)[1];
  };
  assert.equal(sub('jammed'), 'Klemmt', name);
  assert.equal(sub('open'), 'Geöffnet', name);
  assert.equal(sub('opening'), 'Geöffnet', name);
  assert.equal(sub('locking'), 'Wird verriegelt …', name);
  assert.equal(sub('unlocking'), 'Wird entriegelt …', name);
  assert.equal(sub('locked'), 'Verriegelt', name);
}
console.log('ok B-TPL-06');
