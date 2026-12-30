// Clocks and days in the card templates and the Studio: a time follows the Display zone (profile "server": the house's
// clock in every browser), the weather popup's days are the house's days, and plain values (a weekday, a month, "06:00",
// a release's date) read the same everywhere. Browser in New York, Tokyo and Amsterdam, Home zone Amsterdam.
//   node dev/unit/display_zone_studio_templates.mjs
// @deckt: dashboards/casora/button_card_templates.json#casora_weather,casora_popup_weather_warning,casora_badge_scene custom_components/casora/panel/casora-panel-versions.js#fmtDay,fmtTime,fmtFull custom_components/casora/panel/casora-panel-updates.js#fmtDate custom_components/casora/panel/casora-panel-settings.js#dayName,timeName,planText custom_components/casora/scripts/casora-time.js#casoraUse12
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { runPerZone } from './lib/zone_runner.mjs';
import { loadCoreAgo, loadSaverClock } from './lib/core_clock.mjs';

if (await runPerZone(import.meta.url, ['America/New_York', 'Asia/Tokyo', 'Europe/Amsterdam'], 'display_zone_studio_templates', { parallel: true })) process.exit(0);

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-08T00:30:00+01:00');   // Tuesday at the house, Monday evening in New York
const RealDate = Date;
globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [NOW])); } static now() { return NOW; } };
const hass = { locale: { time_zone: 'server', language: 'de' }, language: 'de', config: { time_zone: 'Europe/Amsterdam' }, states: {} };
const window = { casoraLocale: () => 'de-DE' };
loadCoreAgo(window, Date, { querySelector: (s) => (s === 'home-assistant' ? { hass } : null) });
const cut = (src, from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a + 1); assert.ok(a >= 0 && b > a, 'found: ' + from); return src.slice(a, b); };
const T = JSON.parse(read('dashboards/casora/button_card_templates.json'));

// Weather popup: hours and rain in the Display zone, days cut and named at the house.
{
  const src = T.casora_weather.tap_action.casora_popup.content;
  const W = new Function('window', 'hass', 'entity', 'cond', 'r0', 'esc', 'curT',
    cut(src, '  const hourly = (list)', '  window._hwRender = ') + 'return { hourly, daily, rainFrom };')(window, hass, { attributes: {} }, () => ['', ''], (v) => v, String, null);
  const day = (d) => ({ datetime: d + 'T00:00:00+01:00', temperature: 5, templow: 1 });
  const names = W.daily(['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'].map(day)).match(/hw-dn">[^<]*/g).map((x) => x.slice(7));
  assert.deepEqual(names, ['Heute', 'Mi', 'Do'], 'yesterday is gone, today leads');
  const hours = ['00', '01', '02'].map((h, i) => ({ datetime: '2026-12-08T' + h + ':00:00+01:00', temperature: 5, precipitation_probability: i === 2 ? 90 : 0 }));
  assert.deepEqual(W.hourly(hours).match(/hw-ht">[^<]*/g).map((x) => x.slice(7)), ['Jetzt', '1 Uhr', '2 Uhr']);
  assert.equal(W.rainFrom(hours), 'Regen ab 2 Uhr');
}
// Weather warnings.
{
  const src = T.casora_popup_weather_warning.tap_action.casora_popup.content;
  const f = new Function('window', 'hass', cut(src, '  const fmtUpdated = ', '  const cleanTextBr') + 'return { fmtUpdated, fmtDateTime };')(window, hass);
  assert.equal(f.fmtUpdated('2026-12-07T23:10:00+01:00'), 'Gestern 23:10');
  assert.equal(f.fmtUpdated('2026-12-08T00:10:00+01:00'), 'Heute 00:10');
  assert.match(f.fmtDateTime('2026-12-08T00:10:00+01:00'), /^Di.*08\.12\..*00:10$/);
}
// Scene badge: calendar days of the Display zone.
{
  const body = T.casora_badge_scene.name.trim().replace(/^\[\[\[/, '').replace(/\]\]\]$/, '');
  const text = (iso) => new Function('window', 'entity', 'states', 'variables', body)(
    { ...window, _casoraSC: { isActive: () => false, lastActive: () => Date.parse(iso) } }, { entity_id: 'scene.a', state: iso, attributes: { friendly_name: 'A' } }, {}, {});
  assert.match(text('2026-12-07T00:10:00+01:00'), /gestern/);
  assert.match(text('2026-12-06T23:50:00+01:00'), /vor 2 T/);
}

// Studio.
const panel = (f) => read('custom_components/casora/panel/casora-panel' + f + '.js');
const self = { _hass: hass };
new Function('window', cut(panel(''), 'window.casoraShortTime = ', 'const ICON_FIELD'))(window);   // the panel's clock time, which the version list calls
{
  const V = new Function('window', 'lang', 't', cut(panel('-versions'), '    const fmtTime = (self, d)', '    const css = (self)') + 'return { fmtTime, fmtDay, fmtFull };')(window, () => 'de', (s) => s);
  const late = new Date('2026-12-07T23:10:00+01:00');
  assert.equal(V.fmtTime(self, late), '23:10');
  assert.equal(V.fmtDay(self, late), 'Yesterday');
  assert.equal(V.fmtDay(self, new Date('2026-12-08T00:10:00+01:00')), 'Today');
  assert.match(V.fmtFull(self, late), /7\. Dez.*23:10/);
}
{
  const fmtDate = new Function('window', 'lang', cut(panel('-updates'), '    const fmtDate = ', '    const ago = ') + 'return fmtDate;')(window, () => 'de');
  assert.equal(fmtDate(self, '2026-12-07'), '7. Dezember 2026', 'a plain date');
  assert.equal(fmtDate(self, '2026-12-07T23:50:00+01:00'), '7. Dezember 2026', 'a moment, by the Display zone');
}
{
  const clockWindow = loadSaverClock({ casoraLocale: () => 'de-DE' });
  const S = new Function('PLAN_DAYS', 'window', cut(panel('-settings'), '    const planLang = ', '    const planGroup = ') + 'return { dayName, timeName, planText };')(
    ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], clockWindow);
  assert.equal(S.dayName(self, 'mon'), 'Montag');
  assert.equal(S.dayName(self, 'sun'), 'Sonntag');
  self._hass.locale.time_format = '24';
  self._hass.locale.language = 'en';
  self._hass.locale.time_zone = 'America/New_York';
  assert.equal(S.timeName(self, '06:30'), '06:30', 'explicit 24-hour profile overrides English');
  assert.equal(S.planText(self, 'mon 06:30'), 'Monday, 06:30', 'the Automatic runs text uses the profile clock');
  self._hass.locale.time_zone = 'server';
  assert.equal(S.timeName(self, '06:30'), '06:30', 'the planned wall time does not move with the Display zone');
  self._hass.locale.time_format = '12';
  self._hass.locale.language = 'de';
  assert.equal(S.timeName(self, '06:30'), '6:30 AM', 'explicit 12-hour profile overrides German');
  assert.equal(S.planText(self, 'mon 06:30'), 'Montag, 6:30 AM', 'the Automatic runs text uses the profile clock');
  const noHassExpected = new Intl.DateTimeFormat('en', {
    hour: 'numeric', minute: '2-digit', timeZone: 'UTC'
  }).format(new Date(Date.UTC(2026, 0, 5, 6, 30)));
  assert.equal(S.timeName({}, '06:30'), noHassExpected, 'missing hass uses the locale fallback');
  for (const language of ['de', 'nl']) {
    self._hass.locale.language = language;
    self._hass.locale.time_format = 'language';
    assert.equal(S.timeName(self, '06:30'), '6:30', language + ' default stays unpadded');
    self._hass.locale.time_format = '12';
    const twelveHour = new Intl.DateTimeFormat(language, {
      hour: 'numeric', minute: '2-digit', hourCycle: 'h12', timeZone: 'UTC'
    }).format(new Date(Date.UTC(2026, 0, 5, 6, 30)));
    assert.equal(S.timeName(self, '06:30'), twelveHour, language + ' explicit 12-hour profile overrides its default');
    assert.equal(S.planText(self, 'mon 06:30'), S.dayName(self, 'mon') + ', ' + twelveHour,
      language + ' Automatic runs text uses explicit 12-hour profile');
    self._hass.locale.time_format = '24';
    assert.equal(S.timeName(self, '06:30'), '06:30', language + ' explicit 24-hour profile overrides its default');
  }
}
{
  const noClockHelper = {};
  const S = new Function('PLAN_DAYS', 'window', cut(panel('-settings'), '    const planLang = ', '    const planGroup = ') + 'return { timeName };')(
    ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], noClockHelper);
  for (const language of ['de', 'nl', 'en']) {
    self._hass.locale.language = language;
    self._hass.locale.time_format = 'language';
    const previousLocaleFormat = new Intl.DateTimeFormat(language, {
      hour: 'numeric', minute: '2-digit', timeZone: 'UTC'
    }).format(new Date(Date.UTC(2026, 0, 5, 6, 30)));
    assert.equal(S.timeName(self, '06:30'), previousLocaleFormat, language + ' fallback stays on locale format when casora-time did not load');
  }
}
console.log('ok display_zone_studio_templates ' + process.env.TZ);
