// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/local/38-search.js#open,close,fitViewport,glide,iconFor,tileLook,rowFor, dashboards/casora/button_card_templates.json#casora_mobile_weather
// Phone search, variant B (owner, 29.11.2026): the field glides up from the Home's field to the top, the results sit
// right under it and reach down to the keyboard, the page behind is dimmed like the phone's menus (not a cream wash),
// group headings in sentence case, rows with the tile's own symbol and tone. Expected on a 390×844 phone (WebKit):
// the scrim covers the whole screen (a point beside and below the results hits the scrim, never a tile), the field's
// top near the top (no empty area above it), the results start at most 16 px under the field, the heading is not
// upper case (13/600), plant and energy rows show the tile's symbol (not HA's mdi:eye) in green, "Abbrechen" closes
// and the Home's field is visible again. qa-arbeit has no plant or energy tile on the phone: the test hands the
// search a copy of the config with one of each (nothing is saved).
import { open, usePage, casoraDashboard, dashboard, check, need, shot, finish } from './lib.mjs';

const dash = await casoraDashboard((d) => true);
await need('Casora-Dashboard mit Handy-Gegenstück', dash && dash.phone);
const phoneUrl = dash.phone.url + '/' + (dash.phone.config.views[0].path || '0');

const { page } = await open({ width: 390, height: 844, mobile: true, safari: true });
usePage(page);
await page.addInitScript(() => { try { localStorage.removeItem('casora.search.recent'); localStorage.setItem('casora_mobile_filter', 'all'); } catch (e) { /* none */ } });
await dashboard(page, phoneUrl);
await page.waitForFunction(() => window.__pierce('[data-casora-search]').length > 0, null, { timeout: 20000 }).catch(() => {});
await need('Suchfeld auf Home', await page.evaluate(() => window.__pierce('[data-casora-search]').length > 0));

const homeField = () => page.evaluate(() => {
  const f = window.__pierce('[data-casora-search]')[0];
  if (!f) return null;
  const r = f.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height, vis: getComputedStyle(f).visibility };
});
await page.evaluate(() => window._casoraSearch.reveal(true));
await page.waitForTimeout(450);
const hf = await homeField();
await need('Suchfeld sichtbar', hf && hf.h >= 40, hf);
await page.touchscreen.tap(hf.x + hf.w / 2, hf.y + hf.h / 2);
const gliding = await page.evaluate(() => {
  const f = document.querySelector('.cs-root .cs-field');
  return !!(f && f.getAnimations && f.getAnimations().length);
});
await page.waitForTimeout(600);
await check('Das Feld gleitet nach oben (Animation läuft nach dem Tipp)', gliding);

const typeIn = async (q) => {
  await page.evaluate(() => { const i = document.querySelector('.cs-in'); i.value = ''; i.dispatchEvent(new Event('input')); });
  await page.keyboard.type(q, { delay: 30 });
  await page.waitForTimeout(300);
};
const geo = () => page.evaluate(() => {
  const root = document.querySelector('.cs-root');
  if (!root) return null;
  const R = (el) => { const r = el && el.getBoundingClientRect(); return r ? { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) } : null; };
  const field = R(root.querySelector('.cs-field')), panel = root.querySelector('.cs-panel'), pr = R(panel), scrim = R(root.querySelector('.cs-scrim'));
  const at = (x, y) => { const e = document.elementFromPoint(x, y); return e ? (e.className && typeof e.className === 'string' ? e.className : e.localName) : null; };
  const sec = root.querySelector('.cs-sec');
  const cs = sec && getComputedStyle(sec);
  return { field, panel: pr, hidden: panel.hidden, scrim, vw: innerWidth, vh: innerHeight,
    beside: at(4, Math.round((pr.top + pr.bottom) / 2)), below: pr.bottom < innerHeight - 12 ? at(195, pr.bottom + 8) : 'cs-scrim',
    corner: at(innerWidth - 2, innerHeight - 2),
    sec: cs ? { text: sec.textContent, tt: cs.textTransform, fs: cs.fontSize, fw: cs.fontWeight } : null };
});

let g = await geo();
await check('Feld oben ohne leere Fläche darüber', g && g.field.top <= 24, g && g.field);
await check('Abdunkelung deckt den ganzen Bildschirm', g && g.scrim.top <= 0 && g.scrim.left <= 0 && g.scrim.bottom >= g.vh && g.scrim.right >= g.vw, g && g.scrim);

// A query with results in several groups: the kitchen (room) and what is in it.
await typeIn('kuche');
g = await geo();
await need('Treffer für „kuche“', g && !g.hidden, g);
await check('Ergebnisse direkt unter dem Feld (≤ 16 px)', g.panel.top - g.field.bottom >= 0 && g.panel.top - g.field.bottom <= 16, { field: g.field, panel: g.panel });
await check('Neben und unter den Ergebnissen liegt die Abdunkelung, keine Kachel', /cs-scrim/.test(g.beside) && /cs-scrim/.test(g.below) && /cs-scrim/.test(g.corner), g);
await check('Gruppenüberschrift in Satzschreibung 13/600', g.sec && g.sec.tt !== 'uppercase' && g.sec.fs === '13px' && Number(g.sec.fw) === 600, g.sec);
await shot('handy-b-treffer');

// When the results do not fit, the last visible row is cut about in half (scroll hint).
const cut = await page.evaluate(() => {
  const p = document.querySelector('.cs-panel');
  if (p.scrollHeight <= p.clientHeight + 1) return { fits: true };
  const b = p.getBoundingClientRect().bottom;
  const row = [...p.querySelectorAll('.cs-row')].find((r) => { const x = r.getBoundingClientRect(); return x.top < b && x.bottom > b; });
  if (!row) return { fits: false, row: null };
  const x = row.getBoundingClientRect();
  return { fits: false, part: Math.round(((b - x.top) / x.height) * 100) / 100 };
});
if (!cut.fits) await check('Volle Liste: letzte Zeile halb angeschnitten', cut.part >= 0.3 && cut.part <= 0.7, cut);

// Plant and energy rows: the tile's symbol in green, not HA's state icon (mdi:eye for a plain sensor).
const made = await page.evaluate(() => {
  const S = window._casoraSearch, h = document.querySelector('home-assistant').hass, st = h.states;
  const ids = Object.keys(st);
  const plant = ids.find((i) => /^plant\./.test(i)) || ids.find((i) => /^sensor\./.test(i) && !st[i].attributes.device_class && !st[i].attributes.icon);
  const energy = ids.find((i) => /^sensor\./.test(i) && /^(power|energy)$/.test(st[i].attributes.device_class || '') && i !== plant)
    || ids.find((i) => /^sensor\./.test(i) && i !== plant);
  if (!plant || !energy) return null;
  const cfg = JSON.parse(JSON.stringify(S._configNow()));
  if (!cfg.button_card_templates || !cfg.button_card_templates.casora_plant) return { noTemplates: true };
  cfg.views[0].cards.push({ type: 'custom:button-card', template: 'casora_mobile_header', name: 'QA Prüfraum' },
    { type: 'custom:casora-smart-row', cards: [
      { type: 'custom:button-card', template: 'casora_plant', entity: plant, name: 'QA Monstera' },
      { type: 'custom:button-card', template: 'casora_energy', entity: energy, name: 'QA Stromzähler' }] });
  S.close(true);
  S.open({ config: cfg });
  return { plant, energy };
});
await need('Pflanzen- und Energie-Kachel im Testhaus angelegt', made && !made.noTemplates, made);
await page.waitForTimeout(500);
await typeIn('qa monstera');
const rowLook = (id) => page.evaluate((id) => {
  const r = document.querySelector('.cs-row[data-id="' + id + '"]');
  const ic = r && r.querySelector('.cs-ic');
  if (!ic) return null;
  const si = ic.querySelector('ha-state-icon');
  return { icon: ic.dataset.icon || null, tone: ic.dataset.tone || null, mask: !!ic.querySelector('i'), stateIcon: !!si,
    color: getComputedStyle(ic).color, green: getComputedStyle(document.querySelector('.cs-root')).getPropertyValue('--casora-tone-energy').trim() };
}, id);
let lk = await rowLook(made.plant);
await check('Pflanze: Symbol der Kachel (plant), grün, kein mdi:eye', lk && lk.icon === 'plant' && lk.tone === 'energy' && lk.mask && !lk.stateIcon, lk);
await typeIn('qa stromz');
lk = await rowLook(made.energy);
await check('Energie: Symbol der Kachel (energy), grün, kein mdi:eye', lk && lk.icon === 'energy' && lk.tone === 'energy' && lk.mask && !lk.stateIcon, lk);
// Found by the entity's own name: that name shows in a second line, marked.
const alias = await page.evaluate(() => {
  const S = window._casoraSearch, h = document.querySelector('home-assistant').hass;
  const idx = S.index(S._configNow(), h, h.user, { url: location.pathname.split('/')[1] });
  const fold = (x) => S.fold(x).s;
  for (const d of idx.devices) {
    for (const a of d.alias || []) {
      const w = fold(a).split(/[^a-z0-9]+/).find((x) => x.length > 3 && !fold(d.name).includes(x) && !fold(d.room || '').includes(x));
      if (w) return { id: d.id, q: w };
    }
  }
  return null;
});
if (alias) {
  await typeIn(alias.q);
  const al = await page.evaluate((id) => {
    const r = document.querySelector('.cs-row[data-id="' + id + '"]');
    const a = r && r.querySelector('.cs-alias');
    return a ? { text: a.textContent, mark: a.querySelector('mark')?.textContent || null } : null;
  }, alias.id);
  await check('Treffer über den Entitätsnamen: zweite Zeile mit Markierung', al && !!al.mark, { alias, al });
}

// "Abbrechen" closes; the Home's field is there again.
await page.evaluate(() => document.querySelector('.cs-cancel').click());
await page.waitForTimeout(600);
const after = await homeField();
await check('„Abbrechen“ schließt, Home-Feld wieder sichtbar', !(await page.evaluate(() => !!document.querySelector('.cs-root'))) && after && after.vis === 'visible', after);
await finish();
