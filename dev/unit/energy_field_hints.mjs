// #308: the energy tile's "Solar and battery" fields in the Studio take one sensor each and replace what HA's energy
// settings give (several solar sources and batteries, added up). Nothing said so: a user with two storages filled
// them in and lost the second one, and could not tell which way "Battery power" counts or what "Battery today"
// means. Each of these fields now has a hint (the today field also says "discharged" in its label), in every language.
//   node dev/unit/energy_field_hints.mjs
// @deckt: custom_components/casora/panel/casora-panel.js#TILE_TYPES
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (p) => fs.readFileSync(new URL('../../custom_components/casora/' + p, import.meta.url), 'utf8');
const src = read('panel/casora-panel.js');
// The field's object literal, from its key to the closing brace.
const field = (key) => {
  const i = src.indexOf('{ key: "' + key + '"');
  assert.ok(i > -1, key + ': field exists');
  const body = src.slice(i, src.indexOf('}', i));
  const str = (name) => { const m = body.match(new RegExp(name + ': ("(?:[^"\\\\]|\\\\.)*")')); return m ? JSON.parse(m[1]) : null; };
  return { label: str('label'), hint: str('hint') };
};

const F = {
  solar: field('entity_solar_power'), power: field('entity_battery_power'),
  level: field('entity_battery_soc'), today: field('entity_battery_today'),
};
for (const [k, f] of Object.entries(F)) assert.ok(f.hint, k + ': has a hint');
// Solar, battery power and level: say that HA's energy settings are used when empty, and that a sensor replaces them.
for (const k of ['solar', 'power', 'level']) {
  assert.match(F[k].hint, /energy settings/, k + ': names HA\'s energy settings');
  assert.match(F[k].hint, /replaces/, k + ': says a sensor here replaces them');
}
// Battery power: which way the sign reads.
assert.match(F.power.hint, /positive while charging, negative while discharging/);
// Battery today: discharged, not charged.
assert.match(F.today.label, /discharged/);

// Every language translates the label and the hints.
const texts = [F.today.label].concat(Object.values(F).map((f) => f.hint));
for (const lang of ['de', 'es', 'fr', 'it', 'nb', 'nl', 'pl', 'pt']) {
  for (const file of ['translations/panel/' + lang + '.json', 'panel/i18n/' + lang + '.json']) {
    const data = JSON.parse(read(file)), dict = data.exact || data;
    for (const t of texts) assert.ok(dict[t] && dict[t] !== t, file + ': translated: ' + t.slice(0, 40));
  }
}
const de = JSON.parse(read('translations/panel/de.json')).exact;
assert.equal(de[F.today.label], 'Akku heute entladen');
assert.match(de[F.power.hint], /positiv beim Laden, negativ beim Entladen/);
console.log('energy_field_hints: ok');
