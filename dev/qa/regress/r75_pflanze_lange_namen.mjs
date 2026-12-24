// @zustand: arbeit
// @parallel: ui
// Gemeldet (07.10.2026): Pflanzen-Popup am Handy (von der Startseite, Theme „Casora“ hell) war breiter
// als der Bildschirm – Diagramm und Messwerte rechts abgeschnitten, Werte halb sichtbar. Ursache: ein
// langer Zeilenname („<Pflanze ohne Umlaut> Temperatur 2“) schob die Spalte des Popups breiter, und der
// Pflanzenname wurde vorn nicht weggelassen, weil er einmal mit, einmal ohne Umlaut geschrieben war.
// Erwartet bei 375 und 390 px (hell, 390 auch dunkel) mit erfundenen langen Namen: Popup-Inhalt nicht
// breiter als das Popup, jede Messwert-Zeile samt Wert ganz im Popup, Pflanzenname vorn und der
// HA-Zusatz „ 2“ hinten weggelassen, ein überlanger Rest endet mit „…“.
// Pflanze, Messwerte und Kachel sind erfunden und nur in diesem Browser (das Testhaus muss keine Pflanze haben).
import { open, casoraDashboards, dashboard, fakeStates, check, need, finish } from './lib.mjs';

const all = await casoraDashboards();
const phone = all.find((d) => d.mobile);
await need('Handy-Dashboard', phone);

const PLANT = 'plant.qa_lilie';

for (const [w, dark] of [[390, false], [375, false], [390, true]]) {
  const tag = w + ' px ' + (dark ? 'dunkel' : 'hell');
  const { page } = await open({ width: w, height: 844, mobile: true, safari: true, scale: 2, dark, theme: 'Casora' });
  await dashboard(page, phone.url, 3);
  // Erfundene Namen: Pflanze mit Umlaut, Messwerte teils ohne Umlaut und mit HA-Zusatz „ 2“.
  const P = 'Grüne Lilie am Südfenster', PA = 'Grune Lilie am Sudfenster';
  const patch = { [PLANT]: { state: 'problem', attributes: { friendly_name: P } } };
  // Zwei Temperaturfühler: nur bei zwei Messwerten derselben Art behält die Zeile den Sensornamen.
  const sensors = [['moisture', PA + ' Bodenfeuchte 2'], ['temperature', PA + ' Temperaturfühler 2'],
    ['temperature', P + ' Temperaturfühler mit einem außergewöhnlich langen Zusatz am Fensterbrett'],
    ['illuminance', PA + ' Beleuchtungsstärke 2']].map(([dc, name], i) => {
    const id = 'sensor.qa_lilie_' + i;
    patch[id] = { state: i % 2 ? '146' : '21', attributes: { device_class: dc, friendly_name: name } };
    return id;
  });
  await fakeStates(page, patch, { sticky: true });
  const at = await page.evaluate(async ([p, sensors]) => {
    const ha = document.querySelector('home-assistant');
    const h = await window.loadCardHelpers();
    const el = h.createCardElement({ type: 'custom:button-card', template: 'casora_plant', entity: p, variables: { sensors } });
    el.hass = ha.hass; el.style.cssText = 'position:fixed;left:20px;top:300px;width:170px;height:140px;z-index:99990;';
    ha.shadowRoot.appendChild(el);
    await new Promise((r) => setTimeout(r, 1500));
    const r = el.getBoundingClientRect();
    return r.width > 40 ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
  }, [PLANT, sensors]);
  await need(tag + ': Pflanzen-Kachel gebaut', at);
  await page.touchscreen.tap(at.x, at.y);
  await page.waitForFunction(() => window.casoraPopup && window.casoraPopup.surface
    && window.__pierce('.hui-srow').some((r) => r.getBoundingClientRect().width > 0), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(2500);
  const m = await page.evaluate(() => {
    const s = window.casoraPopup.surface; const c = s.querySelector('.content'); const SR = s.getBoundingClientRect();
    const rows = window.__pierce('.hui-srow').filter((r) => r.getBoundingClientRect().width > 0).map((r) => {
      const b = r.getBoundingClientRect(); const lab = r.querySelector('.hui-inner > div:nth-child(2) > div');
      const kids = [...r.querySelectorAll('.hui-inner > div')]; const v = kids[kids.length - 1].getBoundingClientRect();
      return { label: lab ? lab.textContent : '', ell: lab ? lab.scrollWidth > lab.clientWidth : false, right: Math.round(b.right), vRight: Math.round(v.right) };
    });
    return { sr: Math.round(SR.right), cw: c.clientWidth, sw: c.scrollWidth, rows };
  });
  await check(tag + ': Popup-Inhalt nicht breiter als das Popup', m.sw <= m.cw + 1, m);
  await check(tag + ': beide Temperatur-Zeilen mit Sensornamen da', m.rows.filter((r) => /Temperaturfühler/.test(r.label)).length === 2, m.rows);
  await check(tag + ': jede Zeile samt Wert im Popup', m.rows.every((r) => r.right <= m.sr + 1 && r.vRight <= r.right), m.rows);
  await check(tag + ': Pflanzenname (mit/ohne Umlaut) und „ 2“ weggelassen',
    m.rows.every((r) => !/lilie|sudfenster|südfenster/i.test(r.label) && !/\s2$/.test(r.label)), m.rows.map((r) => r.label));
}
await finish();
