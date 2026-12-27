// Recipe popup v3 (prod test 01.11.2026, 03-popups.js window._casoraRecipe):
//  - the stage is today's dish from the meal plan, else the idea of the week: the full name (no hard cut), wrapping in
//    up to 3 lines with „…“ (white-space normal, line-clamp 3, issue #3), time, reason and the idea's pills;
//  - the status line is a short word, never the recipe's name again;
//  - the right column holds only the meal plan and the shopping list (nothing twice), the head reads „Küche“ / „Rezepte“;
//  - the stage ends with „Cookidoo-App öffnen“ in Cookidoo green, the app link per market and platform; with a known
//    recipe (the idea's Cookidoo link) „Rezept in Cookidoo öffnen“ opens that recipe instead.
//   node dev/unit/rezept_v3.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { loadDayWord } from './lib/day_word.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const src = fs.readFileSync(ROOT + 'custom_components/casora/scripts/local/03-popups.js', 'utf8');
const a = src.indexOf('// ── Küche: Rezept der Woche');
const b = src.indexOf('\n})();', a);
assert.ok(a > -1 && b > a, 'recipe module found');
const NAME = 'Wirsing-Hackfleisch-Pfanne mit Kartoffeln und Schmand';
const states = { 'sensor.casora_rezept_der_woche': { state: NAME, attributes: { minuten: 40, warum: 'Herbstgemüse.', zutaten: ['Wirsing'] } } };
const win = {
  addEventListener() {}, casoraSvc: (s) => ({ domain: 'script', service: s }),
  _casoraUI: { v3: () => true, esc: String,
    stage: (t, o) => '<STAGE ' + t + '>' + o.html, line: (m, r) => '<LINE>' + m + (r.length ? ' · ' + r.join(' · ') : '') },
  _casoraHH: { on: () => true, label: (t) => '<L>' + t, layout: (o) => o },
};
const box = { window: win, document: { querySelector: () => null }, setTimeout, console, Date, JSON, Math };
loadDayWord(win);
vm.createContext(box);
vm.runInContext(src.slice(a, b + 6), box);
const R = win._casoraRecipe;

// Idea of the week: full name, wraps (3 lines), time, reason, both pills; no shortened name.
let st = R.stageHtml(states);
assert.match(st, /^<STAGE content>/, 'S8 plate');
assert.ok(st.indexOf('>' + NAME + '<') > -1, 'full name on the stage');
assert.match(st, /-webkit-line-clamp:3/); assert.match(st, /\.hrs-n\{[^}]*white-space:normal/);
assert.match(st, /40 Min\. · Thermomix/); assert.match(st, /Herbstgemüse\./);
assert.match(st, /Auf die Einkaufsliste/); assert.match(st, /Andere Idee/);
assert.equal(R.lineHtml(states), '<LINE>Idee der Woche', 'status line is a word, not the name');

// Today's dish from the meal plan wins over the idea.
const now = new Date(), planDay = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));   // a plan day is its UTC midnight
R.cal.list = [{ name: 'Kürbissuppe', when: planDay, min: 30 }];
st = R.stageHtml(states);
assert.ok(!/Heute geplant/.test(st), 'the status line says it, not the stage'); assert.match(st, /Speiseplan/); assert.match(st, /Kürbissuppe/); assert.match(st, /30 Min\. · Thermomix/); assert.ok(st.indexOf(NAME) < 0, 'no idea beside today\'s dish');
assert.equal(R.lineHtml(states), '<LINE>Heute geplant');
R.cal.list = [];

// Cookidoo app button (owner 04.11.2026): on both stages, the market and locale of the idea's link, else HA's country.
const IDEA_LINK = { 'sensor.casora_rezept_der_woche': { state: NAME, attributes: Object.assign({}, states['sensor.casora_rezept_der_woche'].attributes, { link: 'https://cookidoo.at/recipes/recipe/de-AT/r123' }) } };
const ck = (html) => (/<div class="hui-st-act hrs-ck"[^>]*data-casora-link="([^"]+)"[^>]*>.*?Cookidoo-App öffnen/.exec(html) || [])[1];
assert.equal(ck(R.stageHtml(states)), 'https://cookidoo.de/shopping/de-DE', 'button on the idea stage, German default');
assert.match(R.stageHtml(states), /<div class="hui-st-act hrs-ck" role="button" tabindex="0" aria-label="[^"]*" data-casora-open="" data-casora-ck="1"/,
  'the Cookidoo link opens a page: an opening route for a finger');
assert.equal(R.ckWeb(IDEA_LINK), 'https://cookidoo.at/shopping/de-AT', 'market and locale from the idea link');
assert.match(R.stageHtml(states), /\.hrs-ck\{[^}]*background:var\(--casora-brand-cookidoo[^}]*color:#fff/, 'Cookidoo green, white word');
R.cal.list = [{ name: 'Kürbissuppe', when: planDay, min: 30 }];
assert.ok(ck(R.stageHtml(states)), 'button also beside today\'s dish');
R.cal.list = [];
const W = (country, language) => R.ckWeb({}, { config: { country }, language });
assert.equal(W('GB', 'en'), 'https://cookidoo.co.uk/shopping/en-GB');
assert.equal(W('CH', 'fr'), 'https://cookidoo.ch/shopping/fr-CH');
assert.equal(W('BE', 'nl'), 'https://cookidoo.be/shopping/nl-BE');
assert.equal(W(null, 'it'), 'https://cookidoo.it/shopping/it-IT');
assert.equal(W('JP', 'ja'), 'https://cookidoo.international/shopping/en');
// Per platform: iOS and desktop the https Universal Link in a new window, Android the app via app:// (HA app) or intent:.
const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Home Assistant/2026.10';
const AND = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';
const WEB = 'https://cookidoo.de/shopping/de-DE';
assert.deepEqual({ ...R.ckTarget(WEB, IOS, false) }, { url: WEB, how: 'open' });
assert.deepEqual({ ...R.ckTarget(WEB, MAC, false) }, { url: WEB, how: 'open' });
assert.deepEqual({ ...R.ckTarget(WEB, AND, true) }, { url: 'app://com.vorwerk.cookidoo', how: 'assign' });
assert.deepEqual({ ...R.ckTarget(WEB, AND, false) }, { url: 'intent://cookidoo.de/shopping/de-DE#Intent;scheme=https;package=com.vorwerk.cookidoo;S.browser_fallback_url=' + encodeURIComponent(WEB) + ';end', how: 'assign' });
assert.equal(R.ckTarget('https://cookidoo.com/shopping/en-US', AND, true).url, 'app://com.vorwerk.cookidoo.us');

// Known recipe (owner 11.12.2026): with a Cookidoo recipe link on the idea the green button opens that recipe in the
// app („Rezept in Cookidoo öffnen“) and the separate „Rezept öffnen“ pill is gone; without a link it stays the
// shopping list. Today's planned dish carries no recipe id (HA's cookidoo calendar: name and time only), so it keeps
// the shopping list even when the idea has a link.
const REC = 'https://cookidoo.at/recipes/recipe/de-AT/r123';
const ckBtn = (html) => /<div class="hui-st-act hrs-ck"[^>]*data-casora-link="([^"]+)"[^>]*>.*?<span>([^<]+)<\/span>/.exec(html) || [];
let kb = ckBtn(R.stageHtml(IDEA_LINK));
assert.equal(kb[1], REC, 'idea with a Cookidoo link: the button opens the recipe');
assert.equal(kb[2], 'Rezept in Cookidoo öffnen', 'idea with a link: label names the recipe');
assert.ok(!/>Rezept öffnen</.test(R.stageHtml(IDEA_LINK)), 'no second „Rezept öffnen“ pill beside the button');
kb = ckBtn(R.stageHtml(states));
assert.deepEqual([kb[1], kb[2]], ['https://cookidoo.de/shopping/de-DE', 'Cookidoo-App öffnen'], 'no link: shopping list as before');
const BAD = { 'sensor.casora_rezept_der_woche': { state: NAME, attributes: { link: 'https://cookidoo.de/search/de-DE?query=x' } } };
assert.equal(ckBtn(R.stageHtml(BAD))[1], 'https://cookidoo.de/shopping/de-DE', 'only a recipe page counts as a known recipe');
R.cal.list = [{ name: 'Kürbissuppe', when: planDay, min: 30 }];
kb = ckBtn(R.stageHtml(IDEA_LINK));
assert.deepEqual([kb[1], kb[2]], ['https://cookidoo.at/shopping/de-AT', 'Cookidoo-App öffnen'], 'today\'s dish: no recipe id, shopping list');
R.cal.list = [];
// Android and a recipe: the HA app hands the https page to the system (ACTION_VIEW, App Link into Cookidoo if the app
// takes the path, else the browser); app:// would only start the app's home screen. A browser gets the intent: URL
// with the recipe as data and as fallback.
assert.deepEqual({ ...R.ckTarget(REC, AND, true) }, { url: REC, how: 'assign' });
assert.deepEqual({ ...R.ckTarget(REC, AND, false) }, { url: 'intent://cookidoo.at/recipes/recipe/de-AT/r123#Intent;scheme=https;package=com.vorwerk.cookidoo;S.browser_fallback_url=' + encodeURIComponent(REC) + ';end', how: 'assign' });
assert.deepEqual({ ...R.ckTarget(REC, IOS, false) }, { url: REC, how: 'open' });

// Layout: status line on top, the stage left, right only the meal plan and the shopping list.
const lay = R.popup({ entity_id: 'sensor.casora_rezept_der_woche' }, {}, states, null);
assert.deepEqual(JSON.parse(JSON.stringify(lay.top)), ['line']);
assert.equal(lay.stage, 'stage');
assert.deepEqual(JSON.parse(JSON.stringify(lay.left)), []);
assert.deepEqual(JSON.parse(JSON.stringify(lay.right)), ['cal', 'todo']);

// Head: label „Küche“, title „Rezepte“ (not „Küche · Rezepte“) in tap and hold.
const T = JSON.parse(fs.readFileSync(ROOT + 'dashboards/casora/button_card_templates.json', 'utf8'));
for (const k of ['tap_action', 'icon_tap_action']) {
  const cp = T.casora_popup_recipe[k].casora_popup;
  assert.match(cp.title, /return "Rezepte";/, k + ' title');
  assert.ok(!/Küche · Rezepte/.test(cp.title), k + ' no joined title');
  const eb = new Function('variables', 'window', cp.eyebrow.replace(/^\[\[\[|\]\]\]\s*$/g, ''));
  assert.equal(eb({}, {}), 'Küche', k + ' label');
}
console.log('ok rezept_v3');
