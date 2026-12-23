// @deckt: custom_components/casora/scripts/local/46-screensaver.js#DRAW.linie,CSS,S.clearBands,LINE
// Day line with Bands in Chromium: nothing is drawn over a Band. Before, a two-line heading's sub line ran into the
// first Band row (the Bands started at the body's top, 250 units down, and the sub line ends at 285), and a full Plate
// reached up into the Bands. Renders the shipped markup and CSS in boxes of three shapes and measures.
// The heading also gets drawn 10% bigger (the wall tablet showed the sub line under a Band, with a heading taller than the
// test browser draws it): the Bands must follow the heading as drawn, not a fixed spot measured once. Drawn 30% bigger,
// the Bands move into a full Plate's room: S.clearBands (run after each paint) drops Plate rows into "+N" until the Plate
// is clear of the Bands, and nothing is lost from the count.
//   node dev/unit/screensaver_dayline_layout.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { loadDayWord } from './lib/day_word.mjs';
import { loadSaverClock } from './lib/core_clock.mjs';
import { loadSaver } from './lib/saver_box.mjs';

const pw = (() => {
  const npx = path.join(os.homedir(), '.npm', '_npx');
  for (const d of fs.existsSync(npx) ? fs.readdirSync(npx) : []) { const f = path.join(npx, d, 'node_modules', 'playwright', 'index.mjs'); if (fs.existsSync(f)) return f; }
  return 'playwright';
})();
let chromium;
try { ({ chromium } = await import(pw)); } catch (e) { console.log('übersprungen: kein Playwright'); process.exit(0); }

const win = { matchMedia: () => ({ matches: false }) };
loadSaverClock(win);
loadDayWord(win);
const S = loadSaver(win);
const hass = { locale: { time_format: '24' }, themes: { darkMode: true }, states: {} };
const at = (d, h, m) => +new Date(2026, 10, d, h, m || 0);
const ev = (title, d, h, m, mins) => ({ title, start: at(d, h, m), end: at(d, h, m) + mins * 60000, allDay: false, cal: 'a' });
const allday = (title, d0, d1) => ({ title, start: at(d0, 0), end: at(d1 + 1, 0), allDay: true, cal: 'a' });
const BANDS = [allday('Verjaardag Anna', 20, 20), allday('Schoolvakantie', 20, 24), ev('Hotel Amsterdam', 19, 18, 0, 52 * 60), allday('Sinterklaas', 21, 21),
  allday('Kantoor dicht', 21, 22), allday('Opa en oma logeren', 20, 22), allday('Vakantie', 22, 25)];
// The next appointment has a title that takes two lines in the heading; the others stand close together in one Plate.
const BARS = [ev('Een erg lange afspraaktitel die over twee regels van de kop loopt', 20, 19, 20, 40), ev('Zwemles', 20, 19, 30, 45), ev('Avondeten', 20, 19, 45, 60),
  ev('Tandarts Jansen', 20, 20, 0, 30), ev('Ouderavond', 20, 20, 10, 60), ev('Voetbal', 20, 20, 15, 60), ev('Boodschappen', 20, 20, 20, 20), ev('Bibliotheek', 20, 20, 30, 30), ev('Bellen', 20, 21, 0, 15)];

const exe = process.env.CASORA_CHROMIUM;
const br = await chromium.launch(exe ? { executablePath: exe } : {});
const pg = await br.newPage();
const fails = [];
for (const [w, h] of [[1280, 800], [1920, 1080], [800, 1280]]) {
  await pg.setViewportSize({ width: w, height: h });
  for (const grow of [1, 1.1, 1.3]) for (const alerted of [false, true]) for (const nb of [1, 3, 7]) for (const nbars of [3, 9]) {
    const html = S.html('linie', S.context({ hass, now: new Date(at(20, 19, 5)), vars: {}, sun: null, wx: null, rooms: [], cals: ['a'], dark: true, alert: alerted ? { text: 'Storm warning', hue: '#E08A5C' } : null, events: [...BANDS.slice(0, nb), ...BARS.slice(0, nbars)] }));
    await pg.setContent('<style>html,body{margin:0}</style><style>' + S.CSS + '.cs-sv .cs-sum{zoom:' + grow + '}</style><div style="position:relative;width:' + w + 'px;height:' + h + 'px">' + html + '</div>');
    const count = () => pg.evaluate(() => [...document.querySelectorAll('.cs-ev')].filter((e) => getComputedStyle(e.closest('.cs-lay')).display !== 'none')
      .map((e) => e.querySelectorAll('.cs-r').length + Number((e.querySelector('.cs-more') || { textContent: '+0' }).textContent.slice(1))));
    const before = await count();
    await pg.evaluate(S.clearBands.toString().replace(/^function\b/, '(function') + ')(document.querySelector(".cs-sv"), ' + S.LINE.band.under + ')');
    assert.deepEqual(await count(), before, 'every appointment is still on its Plate or in its +N');
    const r = await pg.evaluate(() => {
      const box = (e) => { const b = e.getBoundingClientRect(); return { t: b.top, b: b.bottom }; };
      return { sub: box(document.querySelector('.cs-sum')), bands: [...document.querySelectorAll('.cs-band, .cs-bmore')].map(box),
        plates: [...document.querySelectorAll('.cs-ev')].filter((e) => getComputedStyle(e.closest('.cs-lay')).display !== 'none').map(box) };
    });
    const name = w + 'x' + h + ', ' + nb + ' Bands, ' + nbars + ' Bars' + (alerted ? ', warnings band' : '') + (grow > 1 ? ', heading ' + Math.round(grow * 100 - 100) + '% bigger' : '');
    const top = Math.min(...r.bands.map((b) => b.t)), bottom = Math.max(...r.bands.map((b) => b.b));
    if (r.sub.b > top + 0.5) fails.push(name + ': the heading ends at ' + r.sub.b.toFixed(0) + ' px, the first Band row starts at ' + top.toFixed(0));
    for (const p of r.plates) if (p.t < bottom - 0.5) fails.push(name + ': a Plate starts at ' + p.t.toFixed(0) + ' px, the Bands end at ' + bottom.toFixed(0));
  }
}
// A Plate grows with its titles into the free space on its right: up to the gap before the next Plate, or the line's edge.
// LINE's `w` is the least a Plate takes. No Bands: [titles fit, titles longer than any room] in two Plates each.
const LONG = 'Parents evening at the primary school, then drinks with the neighbours and a long walk home through the park';
for (const [w, h] of [[1280, 800], [1920, 1080], [800, 1280]]) {
  await pg.setViewportSize({ width: w, height: h });
  for (const [first, second, fit] of [['Parents’ evening at the school', 'Dinner', true], [LONG, LONG, false]]) {
    const html = S.html('linie', S.context({ hass, now: new Date(at(20, 19, 5)), vars: {}, sun: null, wx: null, rooms: [], cals: ['a'], dark: true, alert: null, events: [ev(first, 20, 17, 0, 60), ev(second, 21, 5, 0, 60)] }));
    await pg.setContent('<style>html,body{margin:0}</style><style>' + S.CSS + '</style><div style="position:relative;width:' + w + 'px;height:' + h + 'px">' + html + '</div>');
    const plates = await pg.evaluate(() => [...document.querySelectorAll('.cs-ev')].filter((e) => getComputedStyle(e.closest('.cs-lay')).display !== 'none').map((e) => {
      const b = e.getBoundingClientRect(), line = e.offsetParent.getBoundingClientRect(), t = e.querySelector('b');
      return { l: b.left, r: b.right, w: b.width, end: line.right, line: line.width, least: parseFloat(getComputedStyle(e).getPropertyValue('--cs-pw')), cut: t.scrollWidth > t.clientWidth };
    }));
    const name = w + 'x' + h + (fit ? ', titles that fit' : ', titles too long');
    assert.equal(plates.length, 2, name + ': two Plates');
    plates.forEach((p, i) => {
      const room = plates[i + 1] ? plates[i + 1].l - S.LINE.gap / 100 * p.line : p.end, who = name + ', Plate ' + (i + 1);
      if (p.w < p.least / 100 * p.line - 0.5) fails.push(who + ': narrower than ' + p.least + '% of the line');
      if (p.r > room + 0.5) fails.push(who + ': ends at ' + p.r.toFixed(0) + ' px, its room at ' + room.toFixed(0));
      if (fit && p.cut) fails.push(who + ': title cut, ' + (room - p.r).toFixed(0) + ' px free on its right');
      if (!fit && p.r < room - 0.5) fails.push(who + ': title cut, ends at ' + p.r.toFixed(0) + ' px, its room at ' + room.toFixed(0));
    });
  }
}
await br.close();
assert.deepEqual(fails, [], 'nothing over a Band, no title cut beside free space');
console.log('ok screensaver_dayline_layout');
