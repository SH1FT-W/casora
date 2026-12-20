#!/usr/bin/env node
// Builds custom_components/casora/studio_schema.py: the dashboard-wide Studio settings (casora-panel.js SECTIONS,
// fields with scope "dashboard") as plain data for the AI tools of studio_ai.py. Source of truth stays the panel;
// run after changing a dashboard setting:  node tools/build-studio-schema.mjs
// Only types the AI may set without the Studio's own pickers: bool, select (fixed options), text, range, one entity,
// a list of entities. Where the field lives (settings tile and block) comes from casora-panel-settings.js.
import fs from 'node:fs';

const dir = new URL('../custom_components/casora/panel/', import.meta.url);
const fix = (s) => s.replace(/import\.meta\.url/g, '"http://x/casora-panel.js?v=0"');
const noop = () => {};
const stub = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : stub()), apply: () => stub(), construct: () => stub() });
globalThis.window = { addEventListener: noop, location: { pathname: '/' }, matchMedia: () => ({ matches: false, addEventListener: noop }) };
globalThis.HTMLElement = class {};
globalThis.customElements = { get: () => null, define: noop, whenDefined: () => new Promise(() => {}) };
globalThis.document = stub();
globalThis.localStorage = { getItem: () => null, setItem: noop };
const info = console.info, warn = console.warn;
console.info = noop; console.warn = noop;
new Function(fix(fs.readFileSync(new URL('casora-panel-types.js', dir), 'utf8')))();
new Function(fix(fs.readFileSync(new URL('casora-panel.js', dir), 'utf8')))();
const I = window.__casoraPanelInternals;
const sw = {};
new Function('window', 'document', 'customElements', 'localStorage', fs.readFileSync(new URL('casora-panel-settings.js', dir), 'utf8'))(
  sw, { createElement: () => ({ style: {}, classList: { add() {}, toggle() {}, contains() { return false; } }, setAttribute() {}, appendChild() {} }), getElementById: () => null },
  { whenDefined: () => ({ then() {} }), get: () => null }, { getItem: () => null });
console.info = info; console.warn = warn;

// Where a key is shown: "Tile › Block" of the settings map.
// A block lists its keys, or (no keys) draws every field of its sub.
const where = {}, whereSub = {}, whereSec = {};
for (const tl of (sw.casoraSettingsMap && sw.casoraSettingsMap.tiles) || []) {
  for (const b of tl.blocks || []) {
    const at = tl.label + ' › ' + (b.title || '');
    for (const k of b.keys || []) if (!where[k]) where[k] = at;
    if (!b.keys && b.sub && !whereSub[b.sub]) whereSub[b.sub] = at;
    if (!b.keys && !b.sub && b.sec && !whereSec[b.sec]) whereSec[b.sec] = at;
  }
}

const fields = [];
const seen = new Set();
for (const sec of I.SECTIONS) {
  for (const f of sec.fields || []) {
    if (!f.key || seen.has(f.key) || f.key.startsWith('__')) continue;
    if (!(f.scope === 'dashboard' || sec.scope === 'dashboard')) continue;
    const out = { key: f.key, label: f.label || f.key, section: sec.label || '' };
    const at = where[f.key] || (f.sub && whereSub[f.sub]) || whereSec[sec.label];
    if (at) out.where = at;
    if (typeof f.hint === 'string') out.hint = f.hint;
    if (f.type === 'bool') { out.type = 'bool'; out.default = f.boolDefault === true; }
    else if (f.type === 'select') {
      if (!Array.isArray(f.options)) continue;
      out.type = 'select';
      out.options = f.options.map((v) => ({ value: v, label: (f.optionLabels && f.optionLabels[v]) || (v === '' ? 'Default' : String(v)) }));
    } else if (f.type === 'text') out.type = 'text';
    else if (f.type === 'range') Object.assign(out, { type: 'range', min: f.min, max: f.max, step: f.step || 1, default: f.rangeDefault });
    else if (f.type === 'list' && Array.isArray(f.domains)) Object.assign(out, { type: 'entities', domains: f.domains });
    else if (!f.type && Array.isArray(f.domains)) Object.assign(out, { type: 'entity', domains: f.domains });
    else continue;
    if (Array.isArray(f.classes)) out.device_classes = f.classes;
    if (f.placeholder && typeof f.placeholder === 'string') out.empty = f.placeholder;
    seen.add(f.key);
    fields.push(out);
  }
}
fields.sort((a, b) => a.key.localeCompare(b.key));
const json = JSON.stringify(fields, null, 1);
const py = '"""Dashboard-wide Studio settings for the AI tools (studio_ai.py). Built by tools/build-studio-schema.mjs from\n'
  + 'casora-panel.js - do not edit by hand."""\n\nimport json\n\nFIELDS: list[dict] = json.loads(r"""\n' + json + '\n""")\n';
if (json.includes('"""')) throw new Error('triple quote in a field text');
fs.writeFileSync(new URL('../custom_components/casora/studio_schema.py', import.meta.url), py);
console.log('studio_schema.py: ' + fields.length + ' fields');
