// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/casora-local.js#_casoraCalmLoad custom_components/casora/scripts/casora-core.js#casoraKick custom_components/casora/scripts/casora-i18n.js#casoraTrState custom_components/casora/scripts/casora-local.js#casoraHuiStyle custom_components/casora/scripts/casora-local.js#casoraHuiRoot custom_components/casora/scripts/casora-local.js#casoraFindDeep
// User report: on a first page load the cards show German text, then the user's language.
// Expected, with Dutch remembered and no phrase file yet: no German text is visible on the tablet or the phone in any
// painted frame. The phrase file is held back until a card has drawn its German text, so the race is certain: without
// the calm first load the German text is visible at that moment. Frames are sampled from the page's first script on,
// until the cards have been there for 8 more frames. If the phrase file fails or never answers, the cards show after
// the 3 s limit, measured in painted frames from the first hide. Cases: a (tablet and phone, phrase file held; the limit
// is lifted so a slow machine does not race the phrase file), b (answers 500), c (never answers). Nothing is saved.
import fs from 'node:fs';
import { open, casoraDashboard, usePage, check, need, finish, BASE } from './lib.mjs';

// German source texts that the Dutch phrase file translates (a key equal to its value is no German text).
const PHRASES = JSON.parse(fs.readFileSync(new URL('../../../custom_components/casora/scripts/i18n/nl.json', import.meta.url), 'utf8')).exact;
const GERMAN_LIST = Object.keys(PHRASES).filter((k) => k.length >= 4 && PHRASES[k] !== k);

// Every rendered text node in every button-card (inside shadow roots too), and whether it is visible.
const TEXTS = `(() => {
  const cards = (root, d, out) => {
    if (!root || d > 30 || !root.querySelectorAll) return out;
    for (const el of root.querySelectorAll('*')) { if (el.localName === 'button-card' && el.shadowRoot) out.push(el); if (el.shadowRoot) cards(el.shadowRoot, d + 1, out); }
    return out;
  };
  const out = [];
  for (const c of cards(document, 0, [])) {
    const w = document.createTreeWalker(c.shadowRoot, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const p = n.parentElement;
      if (!/\S/.test(n.data) || !p || /^(STYLE|SCRIPT)$/.test(p.tagName) || !p.getClientRects().length) continue;
      out.push({ t: n.data.trim(), vis: p.checkVisibility({ opacityProperty: true, visibilityProperty: true }) });
    }
  }
  return out;
})()`;
const VISIBLE_ANY = `${TEXTS}.some((x) => x.vis)`;
// German drawn, hidden or not: the cards have drawn their German text before the phrase file is released.
const DRAWN_GERMAN = `(() => { const G = new Set(${JSON.stringify(GERMAN_LIST)}); return ${TEXTS}.some((x) => G.has(x.t)); })()`;
// Runs in every painted frame from the page's first script on: counts the frames and keeps the visible German of each
// frame that has some. hideAt is the frame time (rAF clock) of the first frame with the calm style in the hui-root,
// shownAt the first frame after that with a visible card text; their difference is the wait for the cards.
const SAMPLER = `(() => {
  const G = new Set(${JSON.stringify(GERMAN_LIST)});
  window.__calm = { n: 0, hits: [], hideAt: null, shownAt: null };
  const frame = (ts) => {
    window.__calm.n++;
    const all = ${TEXTS};
    const shown = all.filter((x) => x.vis && G.has(x.t)).map((x) => x.t);
    if (shown.length) window.__calm.hits.push({ n: window.__calm.n, t: shown.slice(0, 5) });
    const r = window.casoraHuiRoot && window.casoraHuiRoot();
    if (window.__calm.hideAt === null && r && r.shadowRoot && r.shadowRoot.querySelector('#casora-calm-first-load')) window.__calm.hideAt = ts;
    if (window.__calm.hideAt !== null && window.__calm.shownAt === null && all.some((x) => x.vis)) window.__calm.shownAt = ts;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
})();`;
// Case a only: the calm block's LIMIT timer (3 s from the first hide) is lifted to 2 min, so a slow machine cannot show German while the phrase file is held. Only the timer whose callback removes the calm style (styleEl.remove()) is changed.
const LIMIT_LIFTED = `(() => {
  const set = window.setTimeout;
  window.setTimeout = function (fn, ms, ...rest) {
    if (ms === 3000 && typeof fn === 'function' && /styleEl\\.remove\\(\\)/.test(Function.prototype.toString.call(fn))) ms = 120000;
    return set.call(this, fn, ms, ...rest);
  };
})();`;

const dash = await casoraDashboard();
await need('Casora dashboard with a phone version', dash && dash.phone);
const path = (d) => { const v = (d.config.views || [])[0] || {}; return '/' + d.url + '/' + (v.path || '0'); };
const TABLET = { width: 1097, height: 685, mobile: false };
const PHONE = { width: 393, height: 852, mobile: true };

// One first load in Dutch. hold: the phrase file is answered once a card has drawn its German text (hidden or not).
// fail: it answers 500. never: it never answers. Waits get 60 s, so a slow machine can meet them.
const load = async (d, size, mode) => {
  const o = await open({ ...size, touch: size.mobile, httpCache: true, scale: 1, lang: 'nl', locale: 'nl' });
  usePage(o.page);
  await o.context.addInitScript(SAMPLER);
  if (mode === 'hold') await o.context.addInitScript(LIMIT_LIFTED);
  const info = { held: 0, drawn: false };
  await o.context.route(/\/casora_scripts\/i18n\/nl\.json/, async (route) => {
    info.held++;
    if (mode === 'fail') return route.fulfill({ status: 500, body: 'no' });
    if (mode === 'never') return new Promise(() => {});
    info.drawn = await o.page.waitForFunction(DRAWN_GERMAN, null, { timeout: 60000, polling: 20 }).then(() => true, () => false);
    return route.continue();
  });
  const t0 = Date.now();
  await o.page.goto(BASE + path(d), { waitUntil: 'domcontentloaded', timeout: 60000 });
  const shown = await o.page.waitForFunction(VISIBLE_ANY, null, { timeout: 60000, polling: 50 }).then(() => true, () => false);
  const shownMs = Date.now() - t0;
  // The cards have been there for 8 more painted frames (a frame count, not a time).
  if (shown) {
    const at = await o.page.evaluate(() => window.__calm.n);
    await o.page.waitForFunction((k) => window.__calm.n >= k + 8, at, { timeout: 60000, polling: 'raf' });
  }
  const calm = await o.page.evaluate(() => window.__calm);
  const block = await o.page.evaluate(() => !!window._casoraCalmLoad);
  return { info, shown, shownMs, calm, block, page: o.page };
};

// a) Dutch first load: no German text is visible in any painted frame, before the phrase file comes in or after.
for (const [label, d, size] of [['tablet', dash, TABLET], ['phone', dash.phone, PHONE]]) {
  const r = await load(d, size, 'hold');
  usePage(r.page);
  await need(`a ${label}: the phrase file was asked for, and held while a card had drawn its German text`, r.info.held > 0 && r.info.drawn && r.calm.n > 0, r.info);
  await check(`a ${label}: no German text is visible in any painted frame`, r.calm.hits.length === 0, r.calm.hits.slice(0, 5));
  await check(`a ${label}: the cards show`, r.shown, r.shownMs);
}

// b) and c) The phrase file fails, or never answers: the cards still show, 3 s after the first hide (measured in painted
// frames, with 3 s of room for a slow machine). Without the calm first load nothing is hidden: only the cards are checked.
for (const mode of ['fail', 'never']) {
  const r = await load(dash, TABLET, mode);
  usePage(r.page);
  const what = mode === 'fail' ? 'fails' : 'never answers';
  if (!r.block) {
    await check(`${mode}: the cards show when the phrase file ${what} (no calm first load in this build, nothing is hidden)`, r.shown, r.shownMs);
    continue;
  }
  const waitMs = r.calm.hideAt !== null && r.calm.shownAt !== null ? r.calm.shownAt - r.calm.hideAt : null;
  await check(`${mode}: the cards show within 6 s of the first hide when the phrase file ${what}`,
    waitMs !== null && waitMs <= 6000, waitMs === null ? 'the cards were never hidden or never shown' : Math.round(waitMs));
}
await finish();
