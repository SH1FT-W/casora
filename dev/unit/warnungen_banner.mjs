// Warnings and pollen banner (owner, 08.12.2026): one source for DWD, NINA (HA 2026.11+ shape: the slot carries only
// `id`, the texts sit in diagnostic sensors of its device and in nina.get_details), „Wetter & Warnungen“ and GeoSphere
// Austria; NINA's copy of a DWD warning is merged into one entry with both sources; pollen shows only for picked types
// from „mittel“ up; nothing due = no banner.
//   node dev/unit/warnungen_banner.mjs
// @deckt: custom_components/casora/scripts/local/55-alerts.js custom_components/casora/scripts/local/01-basis.js#casoraWarnings
import fs from 'node:fs';
import assert from 'node:assert/strict';

const R = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const basis = R('../../custom_components/casora/scripts/local/01-basis.js');
const block = basis.match(/  window\.casoraWarnings = \(function \(\) \{[\s\S]*?\n  \}\)\(\);\n/);
assert.ok(block, 'casoraWarnings block in 01-basis.js');
globalThis.window = { CASORA_SETTINGS: {} };
// The Display zone helpers as UTC stand-ins (casora-time.js, 01-basis.js hhmm).
window.casoraHHMM = (v) => new Date(v).toISOString().slice(11, 16);
window.casoraDayStart = (v, h, n) => { const d = new Date(typeof v === 'number' ? v : Date.parse(v)); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + (n || 0)); };
window.casoraSettings = (k) => (k ? window.CASORA_SETTINGS[k] || {} : window.CASORA_SETTINGS);
new Function('window', block[0])(window);
new Function('window', R('../../custom_components/casora/scripts/local/55-alerts.js'))(window);
const A = window.casoraAlerts;
assert.ok(A, 'casoraAlerts');

const NOW = Date.parse('2026-12-08T10:00:00+01:00');
const iso = (h) => new Date(NOW + h * 3600000).toISOString();

// ── A house: DWD, NINA (new shape, two slots), pollen ──
const house = () => {
  const states = {}, entities = {};
  const put = (id, state, attributes, reg) => {
    states[id] = { entity_id: id, state, attributes: attributes || {} };
    if (reg) entities[id] = { entity_id: id, ...reg };
  };
  put('sensor.testland_current_warning_level', '2', {
    region_name: 'Testland', warning_count: 1, warning_1_name: 'STURMBÖEN', warning_1_level: 2,
    warning_1_headline: 'Amtliche WARNUNG vor STURMBÖEN', warning_1_description: 'Es treten Sturmböen mit Geschwindigkeiten um 70 km/h auf.',
    warning_1_instruction: 'Achte auf herabstürzende Äste.', warning_1_start: iso(-2), warning_1_end: iso(8) },
  { platform: 'dwd_weather_warnings', translation_key: 'current_warning_level', device_id: 'dwd' });
  put('sensor.testland_advance_warning_level', '3', { region_name: 'Testland', warning_count: 1, warning_1_name: 'FROST', warning_1_level: 3,
    warning_1_headline: 'Amtliche WARNUNG vor STRENGEM FROST', warning_1_start: iso(30), warning_1_end: iso(40) },
  { platform: 'dwd_weather_warnings', translation_key: 'advance_warning_level', device_id: 'dwd' });
  // NINA since HA 2026.11: binary_sensor with `id`; headline/severity/… as diagnostic sensors of the region's device.
  const nina = (n, on, f) => {
    put('binary_sensor.teststadt_warnung_' + n, on ? 'on' : 'off', on ? { id: 'mow.' + n, device_class: 'safety' } : { device_class: 'safety' },
      { platform: 'nina', translation_key: 'warning', device_id: 'nina' });
    for (const k of ['headline', 'severity', 'sender', 'affected_areas', 'more_info_url', 'start', 'expires']) {
      put('sensor.teststadt_' + k + '_' + n, on && f[k] != null ? f[k] : 'unknown', {}, { platform: 'nina', translation_key: k, device_id: 'nina', entity_category: 'diagnostic' });
    }
  };
  nina(1, true, { headline: 'Amtliche WARNUNG vor STURMBÖEN', severity: 'moderate', sender: 'Deutscher Wetterdienst', start: iso(-1), expires: iso(8) });
  nina(2, true, { headline: 'Gefahreninformation: Großbrand in Teststadt-Nord', severity: 'minor', sender: 'Leitstelle Teststadt', start: iso(-1) });
  nina(10, false, {});
  put('sensor.pollenflug_birke_124', '3', { friendly_name: 'Pollenflug Birke 124', state_tomorrow: 2.5 }, { platform: 'dwd_pollenflug', device_id: 'pf' });
  put('sensor.pollenflug_graeser_124', '2', { friendly_name: 'Pollenflug Graeser 124', state_tomorrow: 1 }, { platform: 'dwd_pollenflug', device_id: 'pf' });
  put('sensor.pollenflug_hasel_124', '1.5', { friendly_name: 'Pollenflug Hasel 124' }, { platform: 'dwd_pollenflug', device_id: 'pf' });
  put('sensor.pollenflug_erle_124', '0.5', { friendly_name: 'Pollenflug Erle 124' }, { platform: 'dwd_pollenflug', device_id: 'pf' });
  return { states, entities };
};

// ── 1. Sources by registry ──
{
  const h = house();
  const src = A.sources(h);
  assert.deepEqual(src.map((s) => s.kind + ':' + s.id), [
    'nina:binary_sensor.teststadt_warnung_1', 'nina:binary_sensor.teststadt_warnung_2', 'nina:binary_sensor.teststadt_warnung_10',
    'dwd:sensor.testland_current_warning_level'], 'DWD current + NINA slots; the advance sensor and the NINA diagnostics are no sources');
  h.entities['binary_sensor.teststadt_warnung_2'].disabled_by = 'user';
  assert.equal(A.sources(h).some((s) => s.id === 'binary_sensor.teststadt_warnung_2'), false, 'a disabled slot is no source');
}

// ── 2. Merge: NINA's copy of the DWD warning is one entry with both sources ──
{
  const h = house();
  const ws = A.warnings(h);
  assert.equal(ws.length, 2, 'Sturmböen (DWD + NINA) and Großbrand (NINA)');
  assert.deepEqual(ws[0].sources, ['DWD', 'NINA'], 'both sources, the weather service first');
  assert.equal(ws[0].headline, 'Amtliche WARNUNG vor STURMBÖEN');
  assert.equal(ws[0].instruction, 'Achte auf herabstürzende Äste.', "DWD's richer text wins");
  assert.equal(ws[0].level, 2);
  assert.equal(ws[0].start, iso(-2), 'the earlier start');
  assert.deepEqual(ws[0].entities.sort(), ['binary_sensor.teststadt_warnung_1', 'sensor.testland_current_warning_level']);
  assert.equal(ws[1].headline, 'Gefahreninformation: Großbrand in Teststadt-Nord', 'slot 2 reads the second headline sensor');
  assert.equal(ws[1].sender, 'Leitstelle Teststadt');
  assert.equal(ws[1].level, 1, 'severity „minor“ (lower case enum) = 1');
}

// ── 3. Merge rules ──
{
  const w = (src, headline, level, s, e, event) => ({ entity: src + headline, level, severity: '', headline, description: '', instruction: '',
    event: event || '', start: s == null ? null : iso(s), end: e == null ? null : iso(e), sources: [src] });
  assert.equal(A.merge([w('DWD', 'Amtliche WARNUNG vor FROST', 1, 0, 5), w('NINA', 'Amtliche WARNUNG vor FROST', 1, 20, 30)]).length, 2,
    'same headline on another day stays two');
  assert.equal(A.merge([w('DWD', 'Amtliche WARNUNG vor FROST', 1, 0, 5), w('DWD', 'Amtliche WARNUNG vor FROST', 1, 1, 6)]).length, 2,
    'one source never merges with itself');
  const k = A.merge([w('DWD', 'Amtliche UNWETTERWARNUNG vor ORKANBÖEN', 3, 0, 5, 'ORKANBÖEN'), w('NINA', 'Unwetterwarnung vor Orkanböen', 4, 1, 6)]);
  assert.equal(k.length, 1, 'the same kind in an overlapping time is one warning');
  assert.equal(k[0].level, 4, 'the higher level wins');
  assert.equal(k[0].end, iso(6), 'the later end');
  assert.equal(A.merge([w('DWD', 'Amtliche WARNUNG vor GLÄTTE', 1, 0, 5, 'GLÄTTE'), w('NINA', 'Amtliche WARNUNG vor FROST', 1, 0, 5)]).length, 2,
    'other kinds stay two');
  assert.equal(A.merge([w('NINA', 'Amtliche WARNUNG vor FROST', 1), w('DWD', 'amtliche  warnung vor Frost', 1)]).length, 1, 'same headline without times');
  const order = A.merge([w('DWD', 'A', 1, 0, 2), w('DWD', 'B', 3, 0, 9), w('DWD', 'C', 1, 0, 1)]);
  assert.deepEqual(order.map((x) => x.headline), ['B', 'C', 'A'], 'most severe first, then the earliest end');
}

// ── 4. Older shapes: NINA with attributes (≤ 2026.10), „Wetter & Warnungen“, GeoSphere ──
{
  const states = {
    'binary_sensor.nina_warning_teststadt_1': { entity_id: 'binary_sensor.nina_warning_teststadt_1', state: 'on',
      attributes: { headline: 'Amtliche WARNUNG vor FROST', severity: 'Severe', description: 'Frost bis -8 °C.', sent: iso(-1), expires: iso(5), id: 'x' } },
    'binary_sensor.wetter_warnung_1': { entity_id: 'binary_sensor.wetter_warnung_1', state: 'on',
      attributes: { headline: 'Amtliche WARNUNG vor NEBEL', severity: 'Minor', event: 'NEBEL', region: 'Teststadt', sent: iso(-1), expires: iso(3) } },
    'sensor.wien_active_warning_level': { entity_id: 'sensor.wien_active_warning_level', state: 'orange',
      attributes: { type: 'storm', level: 'orange', start: iso(-1), end: iso(4), warning_id: 7 } },
    'sensor.wien_advance_warning_level': { entity_id: 'sensor.wien_advance_warning_level', state: 'red', attributes: { type: 'heat' } },
  };
  const entities = {
    'binary_sensor.nina_warning_teststadt_1': { platform: 'nina', translation_key: 'warning', device_id: 'n' },
    'binary_sensor.wetter_warnung_1': { platform: 'wetter', translation_key: 'warning', device_id: 'w' },
    'sensor.wien_active_warning_level': { platform: 'geosphere_austria_warnings', translation_key: 'active_warning_level', device_id: 'g' },
    'sensor.wien_advance_warning_level': { platform: 'geosphere_austria_warnings', translation_key: 'advance_warning_level', device_id: 'g' },
  };
  const ws = A.warnings({ states, entities });
  assert.deepEqual(ws.map((w) => [w.headline, w.level, w.sources.join('+')]), [
    ['Amtliche WARNUNG vor FROST', 3, 'NINA'], ['Sturm', 2, 'GeoSphere Austria'], ['Amtliche WARNUNG vor NEBEL', 1, 'NINA']]);
  states['sensor.wien_active_warning_level'].state = 'none';
  assert.equal(A.warnings({ states, entities }).some((w) => w.sources[0] === 'GeoSphere Austria'), false, '„none“ = nothing');
}

// ── 5. NINA details from nina.get_details (description, recommended_actions) ──
{
  const h = house();
  let asked = 0;
  h.callWS = (msg) => {
    asked++;
    assert.equal(msg.type, 'call_service');
    assert.equal(msg.domain, 'nina');
    assert.equal(msg.service, 'get_details');
    assert.equal(msg.return_response, true);
    const id = msg.target.entity_id;
    return Promise.resolve({ response: { [id]: { headline: id.endsWith('_2') ? 'Gefahreninformation: Großbrand in Teststadt-Nord' : 'Amtliche WARNUNG vor STURMBÖEN',
      description: 'Rauchentwicklung im Norden.', recommended_actions: 'Fenster und Türen geschlossen halten.', severity: 'Minor', sender: 'Leitstelle Teststadt',
      start: iso(-1), expires: iso(6) } } });
  };
  A.warnings(h);
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(asked, 2, 'asked once per active slot');
  A.warnings(h);
  assert.equal(asked, 2, 'not asked again for the same warning');
  const fire = A.warnings(h).find((w) => /Großbrand/.test(w.headline));
  assert.equal(fire.description, 'Rauchentwicklung im Norden.');
  assert.equal(fire.instruction, 'Fenster und Türen geschlossen halten.');
  assert.equal(fire.end, iso(6));
}

// ── 6. Pollen ──
{
  assert.deepEqual([0, 0.5, 1, 1.5, 2, 2.5, 3].map((v) => A.tier('dwd_pollenflug', v)), [0, 1, 1, 1, 2, 3, 3], 'DWD 0–3');
  assert.deepEqual([0, 1, 2, 3, 4].map((v) => A.tier('polleninformation', v)), [0, 1, 2, 3, 3], 'polleninformation 0–4');
  assert.equal(A.tier('dwd_pollenflug', 'unknown'), 0);
  const h = house();
  assert.deepEqual(A.pollen(h), [], 'nothing picked = no pollen (default)');
  assert.deepEqual(A.pollen(h, ['birch', 'grasses', 'hazel', 'alder']).map((p) => p.type + ':' + p.tier), ['birch:3', 'grasses:2'],
    'picked types from „mittel“ up, strongest first; Hasel 1.5 and Erle 0.5 stay out');
  assert.equal(A.pollenText(A.pollen(h, ['grasses', 'birch'])), 'Birke stark · Gräser mittel');
  assert.deepEqual(A.pollen(h, ['ragweed']), [], 'a picked type without a sensor');
  // polleninformation: allergen_slug names the type; the allergy risk sensor (no slug) is none.
  h.states['sensor.wien_birch'] = { entity_id: 'sensor.wien_birch', state: 'hoch', attributes: { numeric_state: 3, tomorrow_numeric_state: 2, allergen_slug: 'birch', name_en: 'birch' } };
  h.entities['sensor.wien_birch'] = { platform: 'polleninformation', device_id: 'pi' };
  h.states['sensor.wien_allergy_risk'] = { entity_id: 'sensor.wien_allergy_risk', state: 'hoch', attributes: { numeric_state: 3 } };
  h.entities['sensor.wien_allergy_risk'] = { platform: 'polleninformation', translation_key: 'allergy_risk', device_id: 'pi' };
  h.states['sensor.wien_plane_tree'] = { entity_id: 'sensor.wien_plane_tree', state: 'mäßig', attributes: { numeric_state: 2, allergen_slug: 'plane_tree' } };
  h.entities['sensor.wien_plane_tree'] = { platform: 'polleninformation', device_id: 'pi' };
  const all = A.pollenAll(h);
  assert.equal(all.filter((p) => p.type === 'birch').length, 1, 'one entry per type');
  assert.equal(all.some((p) => p.entity === 'sensor.wien_allergy_risk'), false);
  assert.equal(A.pollen(h, ['plane_tree'])[0].name, 'Platane');
  // A plain sensor named like a pollen type is no pollen source (registry decides, not the name).
  h.states['sensor.birke_garten'] = { entity_id: 'sensor.birke_garten', state: '3', attributes: { friendly_name: 'Birke Garten' } };
  assert.equal(A.pollenAll(h).some((p) => p.entity === 'sensor.birke_garten'), false);
}

// Only the pollen sensors are sorted, however big the house; the types, their order and the strongest region stay.
{
  const h = house();
  for (const n of [124, 9]) {
    const id = 'sensor.pollenflug_esche_' + n;
    h.states[id] = { entity_id: id, state: '2', attributes: {} };
    h.entities[id] = { platform: 'dwd_pollenflug' };
  }
  for (let i = 0; i < 50; i++) {
    h.states['sensor.other_' + i] = { entity_id: 'sensor.other_' + i, state: '1', attributes: {} };
    h.entities['sensor.other_' + i] = { platform: 'demo' };
  }
  const compared = new Set(), real = String.prototype.localeCompare;
  String.prototype.localeCompare = function (b, ...rest) { compared.add(String(this)).add(b); return real.call(this, b, ...rest); };
  let all;
  try { all = A.pollenAll(h); } finally { String.prototype.localeCompare = real; }
  assert.deepEqual([...compared].filter((id) => !id.startsWith('sensor.pollenflug_')), [], 'only pollen sensors are compared');
  assert.deepEqual(all.map((p) => p.entity), ['birke_124', 'erle_124', 'esche_9', 'graeser_124', 'hasel_124'].map((n) => 'sensor.pollenflug_' + n),
    'types in id order; of two equal regions the lower number wins');
}

// ── 7. Banner state: nothing due, off, warn + pollen ──
{
  const quiet = house();
  quiet.states['sensor.testland_current_warning_level'] = { entity_id: 'sensor.testland_current_warning_level', state: '0', attributes: { warning_count: 0 } };
  ['1', '2'].forEach((n) => { quiet.states['binary_sensor.teststadt_warnung_' + n].state = 'off'; });
  window.CASORA_SETTINGS = {};
  assert.equal(A.state(quiet, NOW), null, 'nothing due: no banner (pollen not picked)');
  assert.equal(A.banner(quiet, {}), '');
  window.CASORA_SETTINGS = { alerts: { pollen: ['birch'] } };
  const s0 = A.state(quiet, NOW);
  assert.equal(s0.warn, null);
  assert.equal(s0.pollen.text, 'Birke stark');
  window.CASORA_SETTINGS = { alerts: { banner: false, pollen: ['birch'] } };
  assert.equal(A.state(house(), NOW), null, 'switched off');
  window.CASORA_SETTINGS = { alerts: { pollen: ['birch', 'grasses'] } };
  const s = A.state(house(), NOW);
  assert.equal(s.warn.text, 'Sturmböen · bis 17:00 · +1 weitere');
  assert.equal(A.until(null, iso(20), NOW), 'bis morgen 05:00', 'an end tomorrow names the day');
  assert.equal(A.until(null, iso(-1), NOW), '', 'over = no end');
  assert.equal(s.warn.level, 2);
  assert.equal(s.pollen.text, 'Birke stark · Gräser mittel');
  assert.deepEqual(s.ids.slice().sort(), ['binary_sensor.teststadt_warnung_1', 'binary_sensor.teststadt_warnung_2', 'sensor.testland_current_warning_level']);
  const html = A.banner(house(), { place: 'home' });
  assert.match(html, /data-casora-alerts/);
  assert.match(html, /role="button"/);
  assert.match(html, /mdi:flower-pollen/);
  // Texts are escaped.
  const h = house();
  h.states['sensor.testland_current_warning_level'].attributes.warning_1_name = '<img src=x onerror=alert(1)>';
  h.states['sensor.testland_current_warning_level'].attributes.warning_1_headline = '<b>x</b>';
  const bad = A.banner(h, { place: 'phone' });
  assert.ok(!/<img/.test(bad) && /&lt;img/.test(bad), 'escaped');
  window.CASORA_SETTINGS = {};
}

// ── 8. Redraw: a card that drew no banner is drawn again once a warning comes (button-card alone would not) ──
{
  const kicks = [];
  window.casoraKickAll = (reason, f) => kicks.push([reason, f]);
  const quiet = house();
  quiet.states['sensor.testland_current_warning_level'] = { entity_id: 'sensor.testland_current_warning_level', state: '0', attributes: { warning_count: 0 } };
  ['1', '2'].forEach((n) => { quiet.states['binary_sensor.teststadt_warnung_' + n].state = 'off'; });
  let cur = quiet;
  globalThis.document = { hidden: false, querySelector: (s) => (s === 'home-assistant' ? { hass: cur } : null) };
  A.banner(quiet, { place: 'phone' });
  A.recheck();
  assert.equal(kicks.length, 0, 'nothing changed: no redraw');
  cur = house();
  A.recheck();
  assert.equal(kicks.length, 1, 'a new warning redraws');
  assert.equal(kicks[0][1]({ _config: { name: "[[[ window.casoraAlerts.banner(hass) ]]]" } }), true, 'the banner cards');
  assert.equal(kicks[0][1]({ _config: { name: 'x', custom_fields: { a: 'y' } } }), false, 'not the others');
  A.recheck();
  assert.equal(kicks.length, 1, 'once per change');
  delete globalThis.document;
  delete window.casoraKickAll;
}

// ── 9. The weather warning tile and the bell read NINA's 2026.11 slot the same way (casoraWarnings.of with hass) ──
{
  const WR = window.casoraWarnings, h = house(), id = 'binary_sensor.teststadt_warnung_1';
  h.states[id].attributes.id = 'mow.9';  // a warning section 5 did not ask get_details for (its answer said Minor)
  assert.equal(WR.isNina(h.entities[id]), true, 'a NINA slot by the registry');
  assert.equal(WR.isNina(h.entities['sensor.teststadt_headline_1']), false, 'its diagnostics are no slot');
  const [w] = WR.of(h.states[id], id, h);
  assert.equal(w.headline, 'Amtliche WARNUNG vor STURMBÖEN');
  assert.equal(w.level, 2, 'severity „moderate“ = level 2, not the generic lowest');
  assert.equal(WR.kind(w), 'Sturmböen');
  assert.deepEqual(WR.list(h.states, [id, 'binary_sensor.teststadt_warnung_2'], h).map((x) => x.level), [2, 1]);
  assert.equal(WR.top(h.states, [id], h), 2);
}

console.log('warnungen_banner: ok');
