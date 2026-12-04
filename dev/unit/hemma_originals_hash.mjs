// @deckt: custom_components/casora/panel/casora-panel.js#stable,hashStr, tools/panel-grab.mjs
// hemma-originals.json holds fingerprints that tools/hash-templates.mjs made with the panel's own stable() + hashStr().
// The move assistant compares them at run time, so a change to either function makes every Hemma template look edited.
// The fixture is one real Hemma original (hemma_menu_icon, the same body Casora shipped as casora_menu_icon in bf31de789).
//   node dev/unit/hemma_originals_hash.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const body = read('./fixtures/hemma_menu_icon.json');
const out = JSON.parse(execFileSync('node', [fileURLToPath(new URL('../../tools/hash-templates.mjs', import.meta.url))],
  { input: JSON.stringify([{ name: 'hemma_menu_icon', bodies: [body] }]), encoding: 'utf8' }));
const known = JSON.parse(read('../../custom_components/casora/panel/hemma-originals.json')).templates.hemma_menu_icon;
assert.ok(known.includes(out.hemma_menu_icon[0]), `hash ${out.hemma_menu_icon[0]} is not a known hemma_menu_icon original`);
console.log('hemma_originals_hash: ok');
