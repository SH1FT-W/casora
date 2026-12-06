// A literal variables.icon in a button-card template (a plain name, not a [[[ ]]] expression) is looked up by
// window.casoraIconUrl(name) -> /casora_assets/icons/<name>.svg. A name without a file shows no icon (mdi:gas-station did).
// @deckt: dashboards/casora/button_card_templates.json custom_components/casora/scripts/casora-icons.js#casoraIconUrl
// node dev/unit/template_icons_exist.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';

const root = new URL('../../', import.meta.url);
const templates = JSON.parse(fs.readFileSync(new URL('dashboards/casora/button_card_templates.json', root), 'utf8'));
const iconDir = new URL('custom_components/casora/assets/icons/', root);

const missing = [];
for (const [name, tpl] of Object.entries(templates)) {
  const icon = tpl && tpl.variables && tpl.variables.icon;
  if (typeof icon !== 'string' || icon.includes('[[[')) continue;
  if (!fs.existsSync(new URL(`${icon}.svg`, iconDir))) missing.push(`${name}: ${icon}`);
}
assert.deepEqual(missing, [], 'template icons without a file in assets/icons/');
console.log('ok template_icons_exist');
