// @zustand: arbeit
// @parallel: ui
// @deckt: dashboards/casora/button_card_templates.json dev/qa/popup-galerie.mjs dev/qa/popup-spalten.mjs custom_components/casora/scripts/casora-core.js#_holdUntilLaidOut,step,casora-popup custom_components/casora/scripts/local/02-devices.js custom_components/casora/scripts/local/03-popups.js custom_components/casora/scripts/local/05-weich-mehr.js custom_components/casora/scripts/local/05-standard-medien.js
// Two-column popups leave no large empty block under the shorter column: desktop, first half, and the weather popup
// (all of it: dev/qa/popup-spalten-lauf.mjs).
import { popupSpalten } from '../popup-spalten-lauf.mjs';

await popupSpalten({ teil: '1/2', wetter: true });
