// @deckt: custom_components/casora/panel/casora-panel.js#SECTIONS
// The Screensaver page picks the kind with one control: the chips under the preview (casora-panel-settings.js
// _csSaverPreview). The casora_screensaver_kind field stays listed (new rooms take it over) but is never drawn, like
// the photo, mix, camera and calendar pickers.
//   node dev/unit/studio_saver_kind_one_control.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const dir = new URL('../../custom_components/casora/panel/', import.meta.url);
const fix = (s) => s.replace(/import\.meta\.url/g, '"http://x/casora-panel.js?v=0"');
const noop = () => {};
const stub = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : stub()), apply: () => stub(), construct: () => stub() });
globalThis.window = { addEventListener: noop, location: { pathname: '/' }, matchMedia: () => ({ matches: false, addEventListener: noop }) };
globalThis.HTMLElement = class {};
globalThis.customElements = { get: () => null, define: noop, whenDefined: () => new Promise(() => {}) };
globalThis.document = stub();
globalThis.localStorage = { getItem: () => null, setItem: noop };
const log = console.info;
console.info = noop;
new Function(fix(fs.readFileSync(new URL('casora-panel-types.js', dir), 'utf8')))();
new Function(fix(fs.readFileSync(new URL('casora-panel.js', dir), 'utf8')))();
console.info = log;

const fields = window.__casoraPanelInternals.SECTIONS.flatMap((s) => s.fields || []);
const kind = fields.find((f) => f.key === 'casora_screensaver_kind');
assert.ok(kind, 'casora_screensaver_kind stays a listed dashboard field');
assert.equal(kind.scope, 'dashboard');
for (const v of [{}, { casora_screensaver: '5' }, { casora_screensaver: '5', casora_screensaver_kind: 'uhr' }]) {
  assert.equal(kind.when(v), false, 'never drawn as a select: the chips pick the kind (' + JSON.stringify(v) + ')');
}
// One list of kinds: the field's options and labels (the chips' source) match the module's KINDS, so a kind added in one place only is red.
const SV = await (async () => {
  const ctx = { window: {}, document: undefined, location: { search: '', pathname: '/' }, console, Intl, Date, Math, JSON, setInterval: noop, clearInterval: noop };
  ctx.window.document = undefined;
  vm.runInContext(fs.readFileSync(new URL('../../custom_components/casora/scripts/local/46-screensaver.js', import.meta.url), 'utf8'), vm.createContext(ctx));
  return ctx.window._casoraSaver;
})();
assert.deepEqual(kind.options, ['', ...SV.KINDS.map((k) => k.id)], 'field options are "" plus every KINDS id');
for (const k of SV.KINDS) assert.equal(kind.optionLabels[k.id], k.label, 'label of ' + k.id);
assert.equal(kind.optionLabels[''], 'One after the other');
console.log('studio_saver_kind_one_control: the kind has one control, the chips OK');
