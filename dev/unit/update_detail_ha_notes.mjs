// @deckt: custom_components/casora/scripts/local/17-update-detail.js#notes,haNotes,HA_TITLES,sec
// Update detail page: Home Assistant's own updates (Core, Supervisor, OS) bring no release notes; the page asks Casora
// (casora/updates/notes) and shows the changes to your integrations first. Owner report 20.12.2026: Core 2026.12.3
// showed "No release notes". Other updates keep HA's update/release_notes or the summary.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const src = fs.readFileSync(new URL('../../custom_components/casora/scripts/local/17-update-detail.js', import.meta.url), 'utf8');
const win = {
  _casoraUI: { line: () => '', group: () => '', label: (t) => '<div>' + t + '</div>' },
  _casoraHH: { pillCss: '' },
  _casoraMiHooks: [],
  casoraTr: (s) => ({ 'Deine Integrationen': 'Your integrations', 'Weitere Änderungen': 'Other changes' })[s] || s,
};
const ctx = { window: win, document: { addEventListener() {}, querySelectorAll: () => [] }, console, setTimeout, clearTimeout };
vm.createContext(ctx);
vm.runInContext(src, ctx);
const D = win._casoraUpdDetail;
const tick = () => new Promise((ok) => setImmediate(ok));

const calls = [];
const answers = {
  'casora/updates/notes': { mine: '- Fix Emby entity name fallback', other: '## 2026.12.3\n- Bump aioswitcher to 6.8.1' },
  'update/release_notes': { release_notes: '- App notes', messages: [] },
};
const hass = (states) => ({ states, callWS: (m) => { calls.push(m); return Promise.resolve(answers[m.type]); } });

// HA Core: no release notes feature (1|2|4|8), no summary, the blog as release_url.
const core = { 'update.home_assistant_core_update': { state: 'on', attributes: { title: 'Home Assistant Core', installed_version: '2026.12.2',
  latest_version: '2026.12.3', supported_features: 15, release_url: 'https://www.home-assistant.io/latest-release-notes/' } } };
const h = hass(core);
assert.equal(D.notes(h, 'update.home_assistant_core_update', null), null, 'loading first');
await tick(); await tick();
assert.deepEqual(JSON.parse(JSON.stringify(calls[0])), { type: 'casora/updates/notes', entity_id: 'update.home_assistant_core_update' }, 'asks Casora');
const text = D.notes(h, 'update.home_assistant_core_update', null);
assert.equal(text, '### Your integrations\n- Fix Emby entity name fallback\n\n### Other changes\n## 2026.12.3\n- Bump aioswitcher to 6.8.1');
const html = D.md(text);
assert.ok(/Your integrations/.test(html) && /<li>Fix Emby entity name fallback<\/li>/.test(html), html);
assert.equal(D.haNotes({ mine: '', other: '- only other' }), '- only other', 'nothing of yours: just the notes');
assert.equal(D.haNotes({ mine: '', other: '' }), '', 'nothing at all: "No release notes" as before');

// An app with HA's release notes feature keeps update/release_notes; a plain firmware keeps its summary, no request.
calls.length = 0;
const other = { 'update.app': { state: 'on', attributes: { title: 'Some app', installed_version: '1', latest_version: '2', supported_features: 1 | 16 } },
  'update.fw': { state: 'on', attributes: { title: 'Home Assistant Core lookalike', installed_version: '1', latest_version: '2', supported_features: 1, release_summary: 'Sum' } } };
const h2 = hass(other);
D.notes(h2, 'update.app', null);
assert.equal(D.notes(h2, 'update.fw', null), 'Sum');
await tick(); await tick();
assert.deepEqual([...calls.map((c) => c.type)], ['update/release_notes'], 'others unchanged');

// Newer HA gives the Operating System the release notes feature, but its text is only a reboot notice: it stays on top,
// the changes still come from Casora. Without changes from Casora (GitHub unreachable) the notice alone remains.
const OS = 'update.home_assistant_operating_system_update';
const NOTICE = 'A reboot is required after install for the update to take effect.';
const os = (to) => hass({ [OS]: { state: 'on', attributes: { title: 'Home Assistant Operating System', installed_version: '18.5',
  latest_version: to, supported_features: 27, release_summary: null } } });
answers['update/release_notes'] = { release_notes: "<ha-alert alert-type='info'>" + NOTICE + '</ha-alert>\n', messages: [] };
answers['casora/updates/notes'] = { mine: '', other: '## 19.0\n- Linux kernel update' };
const osText = async (to) => { const o = os(to); D.notes(o, OS, null); for (let i = 0; i < 5; i++) await tick(); return D.md(D.notes(o, OS, null)); };
const osHtml = await osText('19.0');
assert.ok(osHtml.includes('<li>Linux kernel update</li>'), 'OS: the changes, not only the reboot notice: ' + osHtml);
assert.ok(osHtml.indexOf(NOTICE) >= 0 && osHtml.indexOf(NOTICE) < osHtml.indexOf('Linux kernel'), 'OS: reboot notice on top');
answers['casora/updates/notes'] = { mine: '', other: '' };
assert.equal(await osText('19.1'), '<p>' + NOTICE + '</p>', 'OS: no changes found, the notice alone');
// One of the two requests fails: the other one still shows.
const only = async (to, bad) => { const o = os(to), ws = o.callWS; o.callWS = (m) => (m.type === bad ? Promise.reject(new Error('x')) : ws(m));
  D.notes(o, OS, null); for (let i = 0; i < 5; i++) await tick(); return D.md(D.notes(o, OS, null)); };
assert.equal(await only('19.2', 'casora/updates/notes'), '<p>' + NOTICE + '</p>', 'OS: Casora fails');
answers['casora/updates/notes'] = { mine: '', other: '- Linux kernel update' };
assert.equal(await only('19.3', 'update/release_notes'), '<ul><li>Linux kernel update</li></ul>', 'OS: HA fails');
console.log('ok update_detail_ha_notes');
