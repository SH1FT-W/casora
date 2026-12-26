// "How long ago" in the Studio: the updates page ("Last checked") and the scenes preview take number and unit
// from the dashboard's rule (casoraAgoCount), the words from the browser in the Studio's language.
//   node dev/unit/studio_ago.mjs
// @deckt: custom_components/casora/panel/casora-panel.js#studioAgo,_miniModel,casoraTimeReady custom_components/casora/panel/casora-panel-updates.js#_cuFill,_cuFillCards,_cuLoad
process.env.TZ = 'Europe/Amsterdam';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadPanel } from './lib/panel_env.mjs';
import { loadCoreAgo, timeSource } from './lib/core_clock.mjs';

const Panel = await loadPanel();
new Function(fs.readFileSync(new URL('../../custom_components/casora/panel/casora-panel-updates.js', import.meta.url), 'utf8'))();
await new Promise((r) => setImmediate(r));

// Bare elements: enough for the updates page to build its text.
const element = () => ({ className: '', textContent: '', children: [], style: { setProperty() {} }, classList: { add() {}, toggle() {} },
  setAttribute() {}, addEventListener() {}, appendChild(c) { this.children.push(c); return c; }, append(...c) { this.children.push(...c); },
  replaceChildren(...c) { this.children = c; } });
globalThis.document = { createElement: element, querySelector: () => null };
const find = (node, cls) => (node.className === cls ? node : (node.children || []).map((c) => find(c, cls)).find(Boolean));

const hassIn = (language) => ({ locale: { language }, states: { 'scene.example': { state: '', attributes: {} } }, config: {} });
const places = {
  'updates page': (language, iso) => {
    const wrap = element();
    const page = Object.assign(Object.create(Panel.prototype), { _hass: hassIn(language),
      _cuData: { own_check: true, installed: '1.0.0', groups: [], last_check: iso } });
    Object.defineProperty(page, 'shadowRoot', { value: { getElementById: () => true, querySelector: () => null } });   // its CSS is in, no sidebar
    page._cuFill(wrap);
    return find(wrap, 'cu-when').textContent.replace('Last checked ', '');
  },
  'scenes preview': (language, iso) => {
    const hass = hassIn(language);
    hass.states['scene.example'].state = iso;
    const badges = Panel.prototype._miniModel.call({ _hass: hass, _sceneCatalog: () => [] },
      { variables: { show_scenes: true, scene_entities: ['scene.example'] } }, {});
    return badges.find((b) => b.id === 'scenes').subs[0].text;
  },
};

const WORDS = {
  en: { h2: '2 hours ago', d1: 'yesterday', d2: '2 days ago' },
  de: { h2: 'vor 2 Stunden', d1: 'gestern', d2: 'vorgestern' },
  nl: { h2: '2 uur geleden', d1: 'gisteren', d2: 'eergisteren' },
};
const DASHBOARD = { h2: 'vor 2 Std.', d1: 'gestern', d2: 'vor 2 Tagen' };
const AGES = [1.5, 23.6, 36, 47];   // hours
const TIMES = [   // time of day, what the rule says for each age
  [[14, 0], ['h2', 'd1', 'd1', 'd2']],
  [[0, 30], ['h2', 'd1', 'd2', 'd2']],
  [[23, 30], ['h2', 'd1', 'd1', 'd1']],
];

function checkPlace(name) {
  const realNow = Date.now;
  const wrong = [];
  for (const [[hour, minute], counts] of TIMES) {
    const now = new Date(2026, 9, 16, hour, minute).getTime();
    Date.now = () => now;
    AGES.forEach((age, i) => {
      const iso = new Date(now - age * 3600000).toISOString();
      const at = `${hour}:${minute}, ${age} h`;
      assert.equal(window.casoraAgo(Date.parse(iso)), DASHBOARD[counts[i]], 'dashboard, ' + at);
      for (const [language, words] of Object.entries(WORDS)) {
        const got = places[name](language, iso);
        if (got !== words[counts[i]]) wrong.push(`${name}, ${language}, ${at}: ${got} (not ${words[counts[i]]})`);
      }
    });
  }
  Date.now = realNow;
  assert.deepEqual(wrong, []);
}

// An older time script is in the page (clock text, no casoraAgoCount) and the new one fails to load: still no throw.
window.casoraImportScript = async () => { throw new Error('offline'); };
window.casoraClockText = () => '';
await window.__casoraPanelInternals.casoraTimeReady();
for (const name of Object.keys(places)) assert.equal(places[name]('en', new Date(Date.now() - 5 * 60000).toISOString()), '5 minutes ago', name + ', older time script');
delete window.casoraClockText;
delete window.casoraAgoCount;

// The time script fails to load: both places still say how long ago, nothing throws. The next load tries again.
await window.__casoraPanelInternals.casoraTimeReady();
for (const name of Object.keys(places)) assert.equal(places[name]('en', new Date(Date.now() - 5 * 60000).toISOString()), '5 minutes ago', name + ', no time script');

window.casoraImportScript = async () => new Function('window', 'document', timeSource)(window, document);

// A Studio with no dashboard has not loaded the time script: the updates page loads it with its data.
{
  const iso = new Date(Date.now() - 90 * 60000).toISOString();
  const page = Object.assign(Object.create(Panel.prototype), { _hass: { ...hassIn('en'),
    callWS: async () => ({ own_check: true, installed: '1.0.0', groups: [], last_check: iso }) } });
  Object.defineProperty(page, 'shadowRoot', { value: { getElementById: () => true, querySelector: () => null } });
  await page._cuLoad(false);
  const wrap = element();
  page._cuFill(wrap);
  assert.equal(find(wrap, 'cu-when').textContent, 'Last checked 2 hours ago');
  const cards = element();
  page._cuCards = { checked: iso };
  page._cuFillCards(cards);
  assert.equal(find(cards, 'cu-when').textContent, 'Last searched 2 hours ago');
}
loadCoreAgo(window);

checkPlace('updates page');
checkPlace('scenes preview');
console.log('ok studio_ago');
