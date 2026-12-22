// @zustand: arbeit
// @parallel: allein
// @deckt: custom_components/casora/panel/casora-panel.js#_saveRun,_save custom_components/casora/panel/casora-panel-b-plus.js
// 22.12.2026: a change made only to the phone dashboard elsewhere (HA's own editor) was written over without a word, and
// a failed save showed "Save failed" for one second, then "Change applied". Expected: the same question as for the
// desktop half (Cancel keeps the other change, Save anyway writes), and the error stays until the next action.
import { open, studio, casoraDashboard, check, need, finish, usePage, atFinish } from './lib.mjs';
import { ws } from '../ws.mjs';

const dash = (await casoraDashboard((d) => d.url === 'qa-arbeit')) || (await casoraDashboard());
await need('a Casora dashboard with a phone half', dash && dash.phone);
const URLS = [dash.url, dash.phone.url];
const cmd = async (m) => { const c = await ws(); try { return await c.cmd(m); } finally { c.close(); } };
const before = {};
for (const u of URLS) before[u] = await cmd({ type: 'lovelace/config', url_path: u });
atFinish(async () => { for (const u of URLS) await cmd({ type: 'lovelace/config/save', url_path: u, config: before[u] }); });

const { page } = await open({ width: 1500, height: 950, dark: false });
usePage(page);
await studio(page, dash.url);
const rename = (name) => page.evaluate((n) => { const p = window.__panel(); const t = p._state.compact.rooms[0].tiles[0]; t.name = n; p._markDirty(); }, name);
const start = () => page.evaluate(() => { window.__qaSaved = undefined; window.__panel()._save().then((ok) => { window.__qaSaved = ok; }); });
const settled = () => page.waitForFunction(() => window.__qaSaved !== undefined, null, { timeout: 30000 }).then(() => page.evaluate(() => window.__qaSaved)).catch(() => 'timeout');
const asked = () => page.waitForFunction(() => !!window.__panel().shadowRoot.querySelector('.askcard') || window.__qaSaved !== undefined, null, { timeout: 15000 })
  .then(() => page.evaluate(() => !!window.__panel().shadowRoot.querySelector('.askcard'))).catch(() => false);
const press = (re) => page.evaluate((src) => { const b = [...window.__panel().shadowRoot.querySelectorAll('.askcard .askacts button')].find((x) => new RegExp(src).test(x.textContent)); if (b) b.click(); }, re);
const toast = () => page.evaluate(() => { const t = window.__panel().shadowRoot.querySelector('.btoast'); return t && t.classList.contains('on') ? { err: t.classList.contains('err'), text: t.textContent } : null; });

// 1) Saving twice in a row never asks.
for (const n of ['QA one', 'QA two']) { await rename(n); await start(); await check(`save "${n}" goes through without a question`, !(await asked()) && (await settled()) === true); }

// 2) The phone dashboard changes elsewhere.
const MARK = 'QA added elsewhere';
const phone = await cmd({ type: 'lovelace/config', url_path: dash.phone.url });
phone.views[0].cards.push({ type: 'markdown', content: MARK });
await cmd({ type: 'lovelace/config/save', url_path: dash.phone.url, config: phone });
const there = async () => JSON.stringify(await cmd({ type: 'lovelace/config', url_path: dash.phone.url })).includes(MARK);
await rename('QA three');
await start();
await check('phone half changed elsewhere: saving asks', await asked());
await press('^(Abbrechen|Cancel)$');
await check('Cancel: not saved, the other change is still there', (await settled()) === false && (await there()));

// 3) Reload shows no message about the edits that are gone.
await start(); await asked();
await press('^(Neu laden|Reload)$');
await settled();
await page.waitForTimeout(3500);
await check('Reload: no old message stays', !(await toast()), await toast());
await check('Reload: the other change is still there', await there());

// 4) A failed save stays visible.
await page.evaluate(() => { const h = window.__panel()._hass; const p = window.__panel(); window.__qaCall = h.callWS;
  p._hass = Object.assign(Object.create(Object.getPrototypeOf(h)), h, { callWS: (m) => (m.type === 'lovelace/config/save' ? Promise.reject(new Error('QA refused')) : window.__qaCall.call(h, m)) }); });
await rename('QA four');
await start();
await check('refused save returns false', (await settled()) === false);
await page.waitForTimeout(2500);
const t = await toast();
await check('the error is still shown 2.5 s later', !!t && t.err && /QA refused/.test(t.text), t);
await finish();
