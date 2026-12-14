// @deckt: custom_components/casora/scripts/local/12-tanken.js#K.advice,adviceFor,info,day,verdict,K.viewHtml,K.html
// Tanken im Auto-Popup (1.2): Empfehlungslogik ohne Browser.
//   node dev/unit/tanken_empfehlung.mjs
// Erwartet: Lernphase → Hinweis statt Empfehlung, Tank knapp → „Jetzt tanken“, abends im Schnitt
// mindestens 2 ct günstiger → „Warte bis heute Abend“, Preis am Tief → „Jetzt tanken“, sonst „Kein
// großer Unterschied“; no day curve after the learning days: no tip (kind ohne); ohne Sensor keine Zeile.
import assert from 'node:assert/strict';
import { loadTanken } from './lib/tanken_env.mjs';
import { loadSaverClock } from './lib/core_clock.mjs';

const K = loadTanken();
assert.ok(K && typeof K.advice === 'function');

// Typischer Tag: tagsüber 1,75 €, ab 19 Uhr 1,69 €, nachts 1,72 €.
const day = Array.from({ length: 24 }, (_, h) => (h >= 19 && h <= 22 ? 1.69 : h < 6 ? 1.72 : 1.75));
const base = { price: 1.749, typical: day, hour: 15, tank: 40, range: 300, learn: 0, fuel: 'Super E10', low: 1.69 };

// Lernphase: Hinweis mit Resttagen, keine Empfehlung.
let a = K.advice({ ...base, learn: 5 });
assert.equal(a.kind, 'lernen');
assert.equal(a.text, 'Die Empfehlung kommt, sobald genug Preise gesammelt sind, in etwa 5 Tagen.');
assert.equal(K.advice({ ...base, learn: 1 }).text, 'Die Empfehlung kommt, sobald genug Preise gesammelt sind, in etwa einem Tag.');
assert.equal(a.short, 'Preise werden gesammelt');

// Abends günstiger → warten.
a = K.advice(base);
assert.equal(a.kind, 'warten');
assert.equal(a.hour, 19);
assert.equal(a.title, 'Warte bis heute Abend');
assert.equal(a.eyebrow, 'Heute ab 19 Uhr');
assert.equal(a.text, 'Tank reicht noch 300 km. Ab 19 Uhr lag Super E10 in den letzten 14 Tagen im Schnitt 6 ct niedriger.');
assert.equal(a.short, 'abends günstiger');

// Tank knapp schlägt jede Ersparnis.
a = K.advice({ ...base, tank: 12, range: 85 });
assert.equal(a.kind, 'knapp');
assert.equal(a.title, 'Jetzt tanken');
assert.equal(a.text, 'Tank bei 12 %, noch etwa 85 km. Warten lohnt sich nicht.');
assert.equal(K.advice({ ...base, tank: null, range: 40 }).text, 'Noch etwa 40 km. Warten lohnt sich nicht.');

// Abends: Preis am Tief → jetzt tanken.
a = K.advice({ ...base, hour: 20, price: 1.689 });
assert.equal(a.kind, 'jetzt');
assert.equal(a.text, 'Super E10 liegt gerade im unteren Bereich der letzten 14 Tage.');

// Flacher Tag → kein großer Unterschied.
a = K.advice({ ...base, typical: Array(24).fill(1.72), price: 1.74, low: 1.72 });
assert.equal(a.kind, 'egal');

// Spät abends: nächstes Tief erst morgen → „morgen“, nur übliche Tankzeiten (6 bis 22 Uhr).
const morning = Array.from({ length: 24 }, (_, h) => (h >= 7 && h <= 9 ? 1.65 : 1.75));
a = K.advice({ ...base, typical: morning, hour: 23, price: 1.75, low: 1.65 });
assert.equal(a.kind, 'warten');
assert.equal(a.hour, 7);
assert.equal(a.eyebrow, 'Morgen ab 7 Uhr');
// 1.2.1 (E1): Uhrzeit im Format der Sprache – englisch 12 Stunden, deutsch bleibt „19 Uhr“.
loadSaverClock(window);   // the tip time asks casoraUse12
window.casoraLocale = () => 'en';
const en = K.advice(base);
assert.equal(en.eyebrow.replace(/\u202f/g, ' '), 'Heute ab 7:00 PM');
assert.ok(/^Tank reicht noch 300 km\. Ab 7:00.PM lag/.test(en.text), en.text);
window.casoraLocale = () => 'de';
assert.equal(K.advice(base).eyebrow, 'Heute ab 19 Uhr');
assert.equal(a.title, 'Warte bis morgen früh');

// After the learning days without a day curve: no tip (kind ohne), not "Kein großer Unterschied".
a = K.advice({ ...base, typical: null, low: null });
assert.equal(a.kind, 'ohne');
assert.equal(K.advice({ ...base, typical: null, low: null, tank: 12, range: 85 }).kind, 'knapp');
assert.equal(K.advice({ ...base, typical: null, low: null, price: null }).kind, 'keine');
assert.equal(K.advice({ ...base, typical: null, low: null, learn: 3 }).kind, 'lernen');

// Keine offene Tankstelle.
assert.equal(K.advice({ ...base, price: null }).kind, 'keine');

// Tankerkönig-like curve (nights empty where every station closes, 06-22 filled) gives the verdict of a full curve.
const nights = day.map((v, h) => (h >= 6 && h <= 22 ? v : null));
for (const hour of [8, 15, 20, 23]) {
  const full = K.advice({ ...base, hour }), gaps = K.advice({ ...base, hour, typical: nights });
  assert.equal(gaps.kind, full.kind, 'hour ' + hour);
  assert.equal(gaps.title, full.title, 'hour ' + hour);
}
assert.equal(K.advice({ ...base, typical: nights }).kind, 'warten');

// Sparse (a slow source: prices change too rarely): the verdict says why there is no tip, in place of the learning line.
a = K.advice({ ...base, typical: null, low: null, sparse: true });
assert.equal(a.kind, 'selten');
assert.equal(a.tone, 'neutral');
assert.equal(a.eyebrow, 'Hinweis');
assert.equal(a.title, 'Keine Empfehlung möglich');
assert.equal(a.text, 'Die Preise hier ändern sich zu selten für eine Empfehlung zur Tageszeit.');
assert.equal(a.short, 'Preise zu selten');
assert.equal(K.advice({ ...base, typical: null, low: null, sparse: true, learn: 4 }).kind, 'selten');
assert.equal(K.advice({ ...base, typical: null, low: null, sparse: true, tank: 12, range: 85 }).kind, 'knapp');
assert.equal(K.advice({ ...base, typical: null, low: null, sparse: true, price: null }).kind, 'keine');
assert.equal(K.advice({ ...base, sparse: false }).kind, 'warten');

// Empty list: the "first prices come soon" line belongs to the key source only (it polls every 10 minutes).
const SOON = 'Casora fragt alle 10 Minuten';
const emptyList = (source) => {
  window._casoraUI = { line: () => '', label: (x) => x, tokens: {} };
  window._casoraCar = { map: () => ({ a: 'x' }), read: () => ({}) };
  document.querySelector = () => ({ hass: { entities: { x: { device_id: 'D' } }, locale: { language: 'de' } } });
  const states = { 'sensor.casora_tanken_d_e10': { state: 'unknown', attributes: { car_device_id: 'D', fuel: 'e10', stations: [], source } } };
  return K.html('p', states, 'guenstig', false, 0);
};
assert.ok(emptyList('key').includes(SOON));
assert.ok(!emptyList('fuel_prices').includes(SOON));
assert.ok(!emptyList('integration').includes(SOON));
assert.ok(emptyList('fuel_prices').includes('Preise werden geladen'));

// The view: 'selten' shows the verdict line and draws no curve; a real curve is drawn.
const viewOf = (attrs) => {
  window._casoraUI = { line: () => '', label: (x) => x, tokens: {}, segments: () => '', group: (r) => r.join(''), row: () => '', colBalance: null };
  window._casoraCar = { map: () => ({ a: 'x' }), read: () => ({}) };
  const st = { 'sensor.casora_tanken_d_e10': { state: '1.749', attributes: { car_device_id: 'D', fuel: 'e10', source: 'key',
    stations: [{ n: 'S', p: 1.749, km: 1, lat: 1, lng: 1 }], ...attrs } } };
  return K.html('p', st, 'guenstig', false, 0);
};
const sparseHtml = viewOf({ typical: null, low: null, high: null, learn_days_left: 0, sparse: true });
assert.ok(sparseHtml.includes('Keine Empfehlung möglich'));
assert.ok(!sparseHtml.includes('ct-day'));
assert.ok(viewOf({ typical: day, low: 1.69, high: 1.75, learn_days_left: 0, sparse: false }).includes('ct-day-chart'));

// Ohne Sensor (nicht eingerichtet) keine Zeile.
window._casoraUI = { group: () => '<g>' };
window._casoraHH = { on: () => true };
window._casoraCar = { map: () => ({}), read: () => ({}) };
assert.equal(K.row(null, {}), '');

console.log('ok tanken_empfehlung');
