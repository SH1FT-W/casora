// @zustand: arbeit
// @parallel: allein
// @deckt: dashboards/casora/button_card_templates.json#casora_mobile_weather custom_components/casora/scripts/casora-core.js#casoraFitTitle
// The name on the phone's Home ran into the weather text on small phones ("Zuhause" at 320 px), a longer own name also at
// 393 px: only the greeting was fitted to its room (r827). Expected: the name gets smaller and never touches the weather.
import { open, usePage, casoraDashboard, dashboard, fakeStates, check, need, finish, atFinish } from './lib.mjs';
import { ws } from '../ws.mjs';

const d = await casoraDashboard((x) => x.url === 'qa-arbeit');
await need('dashboard with a phone twin', d && d.phone, d && d.url);
const c = await ws();
const phone0 = await c.cmd({ type: 'lovelace/config', url_path: d.phone.url });
atFinish(async () => { await c.cmd({ type: 'lovelace/config/save', url_path: d.phone.url, config: phone0 }); c.close(); });
const wx = (JSON.stringify(phone0).match(/"weather_entity":"(weather\.[^"]+)"/) || [])[1];
await need('phone header with a weather entity', wx, null);

const named = (name) => {
  const conf = structuredClone(phone0);
  const walk = (o) => {
    if (!o || typeof o !== 'object') return;
    if ([].concat(o.template || []).includes('casora_mobile_weather')) {
      o.variables = { ...o.variables, casora_greeting: false };
      if (name) o.variables.home_name = name; else delete o.variables.home_name;
    }
    Object.values(o).forEach(walk);
  };
  walk(conf);
  return conf;
};
const measure = (pg) => pg.evaluate(() => {
  const head = window.__pierce('button-card').find((b) => b.shadowRoot && b.shadowRoot.querySelector('#weather') && b.shadowRoot.querySelector('#name') && b.getBoundingClientRect().width > 0);
  if (!head) return null;
  const n = head.shadowRoot.querySelector('#name'), wc = head.shadowRoot.querySelector('#weather button-card');
  const range = document.createRange(); range.selectNodeContents(n.querySelector('span') || n);
  const texts = wc && wc.shadowRoot ? ['#name', '#label'].map((s) => wc.shadowRoot.querySelector(s)).filter((e) => e && e.getBoundingClientRect().width > 0) : [];
  const box = (n.querySelector('span') || n).getBoundingClientRect();
  return { text: n.textContent, right: Math.round(Math.min(range.getBoundingClientRect().right, box.right)), left: Math.round(Math.min(...texts.map((e) => e.getBoundingClientRect().left))), n: texts.length, fs: parseFloat(getComputedStyle(n).fontSize) };
});

for (const [name, widths] of [['', [320, 393]], ['Familie Mustermann', [320, 393]], ['Haus', [393]]]) {
  await c.cmd({ type: 'lovelace/config/save', url_path: d.phone.url, config: named(name) });
  for (const width of widths) {
    const { page, browser } = await open({ width, height: 700, mobile: true, scale: 2, dark: false, theme: 'Casora' });
    usePage(page);
    await dashboard(page, d.phone.url + '/' + (d.phone.config.views[0].path || '0'), 3);
    await fakeStates(page, { [wx]: { state: 'partlycloudy', attributes: { temperature: 20 } } });
    let m = null;
    for (let i = 0; i < 20; i++) { await page.waitForTimeout(200); m = await measure(page); if (m && m.n && m.right + 4 <= m.left) break; }
    await check(`${width} "${name || 'default name'}": ends before the weather`, !!m && m.n > 0 && m.right + 4 <= m.left, m);
    if (name === 'Haus') await check(`${width} a short name keeps its size`, !!m && m.fs >= 32, m);
    await browser.close();
  }
}
await finish();
