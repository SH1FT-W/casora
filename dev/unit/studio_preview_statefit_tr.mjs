// Studio preview in English: a tile text that casoraStateFit wraps (long form + short form) is translated like on
// the dashboard. Gate 06.12.2026 (r68): the Agenda tile showed "Morgen 11:00 · Müllabfuhr" in the preview while the
// dashboard read "Tomorrow 11:00 · Müllabfuhr": casoraTr ran on the whole markup, which matches no phrase.
//   node dev/unit/studio_preview_statefit_tr.mjs
// @deckt: custom_components/casora/panel/casora-panel-types.js#casoraTileState
import assert from 'node:assert/strict';

globalThis.window = globalThis;
// A small DOMParser: strips tags, removes the short form (.sf-s) like the real one when asked.
globalThis.DOMParser = class {
  parseFromString(t) {
    let html = t;
    const body = {
      get textContent() { return html.replace(/<[^>]+>/g, ''); },
      querySelectorAll: (q) => (q === '.sf-s' ? [{ remove: () => { html = html.replace(/<span class="sf-s">.*?<\/span>/, ''); } }] : []),
    };
    return { body };
  }
};
await import(new URL('../../custom_components/casora/panel/casora-panel-types.js', import.meta.url));

// The dashboard's phrase translation, reduced to what it does with a plain text: whole known phrases and day words.
window.casoraTr = (s) => (/[<>]/.test(s) ? s : String(s).replace(/^Morgen\b/, 'Tomorrow').replace(/^Heute\b/, 'Today'));

const tpl = { state_display: '[[[ return variables.html; ]]]' };
const tile = { template: 'casora_calendar', variables: {} };
const run = (html) => window.casoraTileState({ ...tile, variables: { html } }, { entity_id: 'calendar.x', state: 'on', attributes: {} },
  { locale: { language: 'en' }, states: {} }, { casora_calendar: tpl });

const wrapped = '<casora-statefit><span class="sf-f">Morgen 11:00 · Müllabfuhr</span><span class="sf-s">Morgen 11:00</span></casora-statefit>';
const out = run(wrapped);
// casoraTileState returns null for templates it does not know; then this test checks nothing useful.
assert.ok(out !== null, 'casoraTileState reads the Agenda template (got null)');
assert.equal(out, 'Tomorrow 11:00 · Müllabfuhr', 'wrapped text translated, short form left out');
assert.equal(run('Heute 09:00 · Arzt'), 'Today 09:00 · Arzt', 'plain text translated as before');
console.log('ok studio_preview_statefit_tr');
