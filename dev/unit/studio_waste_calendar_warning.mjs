// Studio uses the shared configured/detected Waste-calendar rule and keeps picked calendars listed.
//   node dev/unit/studio_waste_calendar_warning.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const studio = read('custom_components/casora/panel/casora-panel-personal.js');
const phrase = 'Abfallkalender: Die Begrüßungszeile lässt ihn aus.';
assert.match(studio, /casoraWasteCalendar\(hass, c\.entity, S\.waste && S\.waste\.calendar\)/, 'the warning uses the shared rule and the draft setting');
assert.match(studio, /calRow\.appendChild\(w\)/, 'the warning is attached to the picked calendar row');
assert.match(studio, /S\.calendars\.forEach/, 'picked calendar rows remain listed');
assert.match(studio, /ent\(c\.entity, \["calendar"\], \(v\) => \{ c\.entity = v; refreshWarning\(\); scanWasteCalendars\(\); redrawCalendar\(\); \}\)/, 'changing the picked calendar scans its new entity');
for (const lang of ['de', 'en', 'es', 'fr', 'it', 'nl', 'nb', 'pl', 'pt']) {
  const json = JSON.parse(read(`custom_components/casora/translations/panel/${lang}.json`));
  assert.ok(json.exact && json.exact[phrase], `${lang} has the warning`);
}

class Element {
  constructor(tag) {
    this.tagName = tag;
    this.children = [];
    this.attributes = {};
    this.dataset = {};
    this.style = {};
    this._classes = new Set();
    this.classList = {
      add: (...xs) => xs.forEach((x) => this._classes.add(x)),
      toggle: (x, on) => on ? this._classes.add(x) : this._classes.delete(x),
      contains: (x) => this._classes.has(x),
    };
  }
  set className(value) { this._classes = new Set(String(value).split(/\s+/).filter(Boolean)); }
  get className() { return [...this._classes].join(' '); }
  appendChild(child) { this.children.push(child); child.parentElement = this; return child; }
  removeChild(child) { this.children.splice(this.children.indexOf(child), 1); child.parentElement = null; return child; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
}
const elements = [];
const document = {
  createElement(tag) { const el = new Element(tag); elements.push(el); return el; },
  createTextNode(text) { return { textContent: text }; },
};
const Panel = function () {};
const proto = Panel.prototype;
let waste = false, previewDraws = 0, settingsRedraws = 0;
const window = {
  casoraWasteCalendar: (_hass, id) => waste && id === 'calendar.mock_waste',
  scanIds: [],
  casoraWasteScan: (_hass, ids) => { window.scanIds.push(ids.slice()); return Promise.resolve().then(() => { waste = true; return true; }); },
};
const context = { window, document, customElements: { whenDefined: () => Promise.resolve(), get: () => Panel }, console };
vm.runInNewContext(studio, context);
await new Promise((resolve) => setImmediate(resolve));
const panel = {
  _hass: {},
  shadowRoot: { getElementById: () => null, appendChild() {} },
  comboChanges: [],
  _flowGroup(host, opts) {
    const list = new Element('div');
    list.parentElement = { dataset: {} };
    list.opts = opts;
    host.appendChild(list);
    return list;
  },
  _flowRow(list, opts) {
    const row = new Element('div');
    elements.push(row);
    row.opts = opts;
    list.appendChild(row);
    return { row };
  },
  _entityList: () => [],
  _combo(_value, _items, _placeholder, onChange) { this.comboChanges.push(onChange); return { wrap: new Element('div') }; },
  _rebuildPreview: () => { previewDraws++; },
};
const host = new Element('main');
const settings = { calendars: [{ entity: 'calendar.mock_waste', name: 'Waste' }], calendar_options: {} };
proto._casoraPersonalGroups.call(panel, host, settings, ['calendars'], () => { settingsRedraws++; });
const firstRow = elements.find((el) => el.classList.contains('casora-calrow'));
assert.ok(firstRow, 'the calendar settings row is rendered');
await new Promise((resolve) => setImmediate(resolve));
assert.ok(firstRow.children.some((el) => el.className === 'casora-pwarn'), 'the scan updates the existing row hint in place');
assert.equal(previewDraws, 1, 'a changed verdict refreshes the preview');
assert.equal(settingsRedraws, 0, 'updating the verdict does not rebuild focused settings rows');

panel.comboChanges[0]('calendar.other');
assert.equal(firstRow.children.some((el) => el.className === 'casora-pwarn'), false, 'changing the picked calendar updates its hint in place');
await new Promise((resolve) => setImmediate(resolve));
assert.deepEqual(Array.from(window.scanIds.at(-1)), ['calendar.other'], 'the newly picked calendar is scanned');
assert.equal(window.scanIds.length, 2, 'one changed picker starts one scan');
assert.equal(settingsRedraws, 0, 'changing the picked calendar does not rebuild the settings group');

window.casoraWasteScan = () => Promise.resolve(false);
proto._casoraPersonalGroups.call(panel, host, settings, ['calendars'], () => { settingsRedraws++; });
await new Promise((resolve) => setImmediate(resolve));
assert.equal(previewDraws, 3, 'an unchanged verdict does not redraw the preview after the picked calendar scan');
assert.equal(settingsRedraws, 0, 'an unchanged verdict still does not rebuild settings rows');
console.log('studio waste calendar warning ok');
