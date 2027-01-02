// @deckt: custom_components/casora/scripts/local/17-update-detail.js#D.notes
// The update popup's "What's new" reads the full release notes via the WebSocket command update/release_notes.
// Up to HA 2026.11 the answer was the plain markdown string; since HA 2026.12 it is an object
// { release_notes, messages }. Casora only took a string, so with HA 2026.12 every update showed
// "Keine Versionshinweise" (Prod 05.12.2026, Casora update v26.12.4). Both shapes must give the text.
//   node dev/unit/update_release_notes.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
globalThis.window = globalThis;
globalThis.document = { addEventListener: () => {}, querySelector: () => null };
new Function(read('custom_components/casora/scripts/local/17-update-detail.js'))();
const D = window._casoraUpdDetail;

const tick = () => new Promise((r) => setTimeout(r, 0));
const NOTES = '# v26.12.4\n\n### New\n- Moon phase';
const hassWith = (id, answer, attrs = {}) => ({
  states: { [id]: { state: 'on', attributes: { installed_version: '1', latest_version: '2', supported_features: 23, release_summary: null, ...attrs } } },
  callWS: (m) => { assert.equal(m.type, 'update/release_notes'); assert.equal(m.entity_id, id); return Promise.resolve(answer); },
});
const notesOf = async (hass, id) => { assert.equal(D.notes(hass, id), null, 'still loading on the first call'); await tick(); await tick(); return D.notes(hass, id); };

// HA 2026.12+: object answer.
assert.equal(await notesOf(hassWith('update.new_ha', { release_notes: NOTES, messages: [] }), 'update.new_ha'), NOTES, 'HA 2026.12 object answer');
// HA up to 2026.11: plain string.
assert.equal(await notesOf(hassWith('update.old_ha', NOTES), 'update.old_ha'), NOTES, 'old string answer');
// Empty or missing notes fall back to release_summary.
assert.equal(await notesOf(hassWith('update.empty', { release_notes: '', messages: [] }, { release_summary: 'Short' }), 'update.empty'), 'Short', 'empty object -> summary');
assert.equal(await notesOf(hassWith('update.none', { release_notes: null, messages: [] }), 'update.none'), '', 'null notes -> empty');
assert.equal(await notesOf(hassWith('update.nullans', null, { release_summary: 'S' }), 'update.nullans'), 'S', 'null answer -> summary');

assert.ok(read('custom_components/casora/scripts/local/17-update-detail.js').includes("'<div data-casora-link=\"' + esc(link) + '\" data-casora-open=\"\" style=\"cursor:pointer;"), 'the all-notes link is an opening row (it opens the release page, sends nothing)');

console.log('update_release_notes: ok');
