// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/local/18-ziele.js#openMeasure,_casoraZiele
// #399: a doorbell with a motion and a person sensor (both motion class) opened both sensor pages as „Doorbell“: the
// title is the device (r530) and the motion stage shows no kind (owner 13.11.2026), so nothing said which sensor it
// was. With more than one motion-class sensor on a device the title keeps the sensor's own name; a device with a
// single motion sensor keeps the device as title. Made-up devices and entities, only in the browser; phone, dark.
import { open, dashboard, casoraDashboard, fakeStates, check, need, finish, usePage } from './lib.mjs';

const dash = await casoraDashboard();
await need('ein Casora-Dashboard', dash);
const M = 'binary_sensor.qa_bell_motion', PE = 'binary_sensor.qa_bell_person', S = 'binary_sensor.qa_hall_motion';
const ago = new Date(Date.now() - 16 * 60000).toISOString();
const { page } = await open({ width: 393, height: 852, mobile: true, dark: true, theme: 'Casora' });
usePage(page);
await dashboard(page, dash.url);
await fakeStates(page, {
  [M]: { state: 'off', last_changed: ago, attributes: { friendly_name: 'QA Klingel Bewegung', device_class: 'motion' } },
  [PE]: { state: 'off', last_changed: ago, attributes: { friendly_name: 'QA Klingel Person', device_class: 'motion' } },
  [S]: { state: 'off', last_changed: ago, attributes: { friendly_name: 'QA Flurmelder Bewegung', device_class: 'motion' } },
}, { sticky: true });
await page.evaluate(({ M, PE, S }) => {
  const ha = document.querySelector('home-assistant'), h = ha.hass;
  const devices = { ...h.devices, qa_bell: { id: 'qa_bell', name: 'QA Klingel', area_id: null }, qa_hall: { id: 'qa_hall', name: 'QA Flurmelder', area_id: null } };
  const ents = { ...h.entities };
  ents[M] = { ...(ents[M] || {}), entity_id: M, platform: 'qa', device_id: 'qa_bell', translation_key: 'motion' };
  ents[PE] = { ...(ents[PE] || {}), entity_id: PE, platform: 'qa', device_id: 'qa_bell', translation_key: 'person' };
  ents[S] = { ...(ents[S] || {}), entity_id: S, platform: 'qa', device_id: 'qa_hall' };
  ha._updateHass({ devices, entities: ents });
}, { M, PE, S });
const pageOf = (id) => page.evaluate(async (id) => {
  const Z = window._casoraZiele;
  if (!Z || !Z.openMeasure(id, '24h', null)) return { err: 'open failed' };
  await new Promise((res) => setTimeout(res, 2000));
  const p = window.casoraPopup, e = p.element, t = (el) => String((el && el.textContent) || '').replace(/​/g, '').replace(/\s+/g, ' ').trim();
  return { title: t(e && e._headerTitle), eyebrow: t(e && e._headerEyebrow) };
}, id);
const shot = process.env.R399_SHOT;
const rm = await pageOf(M);
await need('Bewegung: Seite offen', rm && !rm.err, rm);
if (shot) await page.screenshot({ path: shot + '-bewegung.png' });
await page.keyboard.press('Escape'); await page.waitForTimeout(700);
const rp = await pageOf(PE);
await need('Person: Seite offen', rp && !rp.err, rp);
if (shot) await page.screenshot({ path: shot + '-person.png' });
await page.keyboard.press('Escape'); await page.waitForTimeout(700);
await check('Bewegung und Person haben verschiedene Titel', rm.title !== rp.title, { rm, rp });
await check('Bewegung: Titel nennt den Sensor („QA Klingel Bewegung“)', rm.title === 'QA Klingel Bewegung', rm);
await check('Person: Titel nennt den Sensor („QA Klingel Person“)', rp.title === 'QA Klingel Person', rp);
const rs = await pageOf(S);
await need('Flurmelder: Seite offen', rs && !rs.err, rs);
await check('ein Bewegungsmelder allein: Titel bleibt das Gerät (r530)', rs.title === 'QA Flurmelder', rs);
await page.keyboard.press('Escape');
await page.context().close();
await finish();
