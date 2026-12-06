// @zustand: arbeit
// @parallel: allein
// @deckt: custom_components/casora/scripts/casora-core.js#casoraArmIds,casoraConfirmArm,guard custom_components/casora/scripts/local/00-finder.js#casoraArmContacts
// Gemeldet: the security badge says "Doors 3 open", but arming Away from the popup asks nothing when the open doors are
// in no room's security devices (only the house list has them). Erwartet: arming Away asks and names (or counts) those
// doors; with everything closed it asks nothing. States are faked in the browser; nothing is armed (stand-in connection).
import { open, casoraDashboard, dashboard, fakeStates, check, need, finish } from './lib.mjs';

const dash = await casoraDashboard((d) => /alarm_control_panel\./.test(JSON.stringify(d.config.views || [])));
await need('Casora dashboard with an alarm panel', dash);
const { page } = await open({ width: 1600, height: 1000, dark: false });
await dashboard(page, dash.url + '/' + (dash.config.views[0].path || '0'));

// The test house's doors are all in some room's security devices (the terrace door through its combined sensor), so
// the test brings two doors of its own (browser-only, in no room); with configured contact groups they join the first.
const QA_DOORS = { 'binary_sensor.qa_unlisted_side_door': 'QA side door', 'binary_sensor.qa_unlisted_cellar_door': 'QA cellar door' };
const extra = await page.evaluate((qa) => {
  const S = document.querySelector('home-assistant').hass.states, ids = Object.keys(qa);
  const g = (((window.CASORA_SETTINGS || {}).contacts || {}).groups || []).map((x) => x && x.id).find((x) => x && S[x]);
  const out = Object.fromEntries(ids.map((id) => [id, { state: 'off', attributes: { device_class: 'door', friendly_name: qa[id] } }]));
  if (g) out[g] = { state: S[g].state, attributes: { entity_id: [...(S[g].attributes.entity_id || []).filter((x) => !ids.includes(x)), ...ids] } };
  return out;
}, QA_DOORS);
await fakeStates(page, extra, { sticky: true });

const info = await page.evaluate((qa) => {
  const hass = document.querySelector('home-assistant').hass, S = hass.states;
  const flat = (ids) => [].concat(...ids.map((id) => (id.startsWith('binary_sensor.') && Array.isArray(S[id]?.attributes?.entity_id)) ? S[id].attributes.entity_id : [id]));
  // Without hass casoraArmIds gives the rooms' security devices only: what the warning read before.
  const rooms = flat(window.casoraArmIds(window._casoraLovelaceCfg(), hass.user));
  const house = window.casoraHouseContacts(hass);
  // A merged door counts as its combined sensor (as on the badge): open both, name the combined one.
  const sub = window.casoraContacts(hass).sub || {};
  const doors = house.filter((id) => !rooms.includes(id) && !rooms.includes(sub[id]) && /^(door|garage_door|opening)$/.test(String(S[id]?.attributes?.device_class || '')))
    .sort((a, b) => (b in qa) - (a in qa)).slice(0, 3); // the own doors among the (at most three) opened ones
  const shown = doors.map((id) => sub[id] || id);
  return { rooms, house, doors, open: [...new Set([...doors, ...shown])], alarm: Object.keys(S).find((e) => e.startsWith('alarm_control_panel.')),
    names: shown.map((id) => String((window.casoraContactRowName && window.casoraContactRowName(hass, id).label) || S[id]?.attributes?.friendly_name || id)) };
}, QA_DOORS);
await need('an alarm panel and doors only the house list has', info.alarm && info.doors.length >= 2 && Object.keys(QA_DOORS).every((id) => info.doors.includes(id)), { doors: info.doors, alarm: info.alarm });

const closed = Object.fromEntries([...info.rooms, ...info.house, ...info.open].filter((e) => e.startsWith('binary_sensor.') || e.startsWith('lock.'))
  .map((e) => [e, { state: e.startsWith('lock.') ? 'locked' : 'off' }]));
const dialog = () => page.evaluate(() => {
  const h = document.querySelector('.casora-askfirst');
  return h && h.shadowRoot ? { title: h.shadowRoot.querySelector('h2').textContent, text: h.shadowRoot.querySelector('p').textContent } : null;
});
// Everything closed except the unlisted doors: the real service call waits for the question.
await fakeStates(page, { ...closed, ...Object.fromEntries(info.open.map((e) => [e, { state: 'on' }])), [info.alarm]: { state: 'disarmed' } }, { sticky: true });
await page.evaluate((a) => { window.__qaArm = document.querySelector('home-assistant').hass
  .callService('alarm_control_panel', 'alarm_arm_away', { entity_id: a }).then((r) => r, (e) => ({ err: String(e && e.message || e) })); }, info.alarm);
await page.waitForTimeout(800);
const d1 = await dialog();
const n = info.doors.length;
await check('unlisted doors open: arming Away asks', !!(d1 && d1.title && d1.text), d1);
await check('the question names the doors or counts them all', d1 && (info.names.every((x) => d1.title.includes(x)) || d1.title.includes(String(n))), { d1, names: info.names });
if (d1) await page.locator('.casora-askfirst button.no').click();
const r1 = await page.evaluate(() => window.__qaArm);
await check('Cancel is no error', r1 && !r1.err, r1);

// Everything closed: no question (stand-in connection, nothing is armed).
await fakeStates(page, { ...closed, [info.alarm]: { state: 'disarmed' } }, { sticky: true });
const r2 = await page.evaluate(async (a) => {
  const sent = [];
  const conn = { sendMessagePromise(m) { sent.push(m.service); return Promise.resolve({}); } };
  window.__casoraArmGuard(conn);
  await conn.sendMessagePromise({ type: 'call_service', domain: 'alarm_control_panel', service: 'alarm_arm_away', service_data: { entity_id: a } });
  return { sent, dialog: !!document.querySelector('.casora-askfirst') };
}, info.alarm);
await check('all closed: no question, arming goes through', !r2.dialog && r2.sent.join() === 'alarm_arm_away', r2);
await finish();
