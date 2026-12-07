// @zustand: arbeit
// @deckt: custom_components/casora/scripts/casora-redirect.js#maybeRedirect,isTyping
// #353: on a landscape tablet (1097x685) the soft keyboard shrinks the WebView to ~1097x318, the height query
// matched and the phone redirect closed the popup the user was typing in. Expected: with a text field focused
// (inside a shadow root, like a popup field) the desktop dashboard stays; without focus the same size switches
// to the phone dashboard; rotating to portrait while typing still switches.
import { open, usePage, casoraDashboard, dashboard, fakeStates, check, need, finish } from './lib.mjs';

const TOGGLE = 'input_boolean.casora_dashboard_redirect';
const dash = await casoraDashboard((d) => true);
await need('Casora dashboard with a phone counterpart', dash && dash.phone);

const view = dash.config.views[0].path || '0';
const { page } = await open({ width: 1097, height: 685 });
usePage(page);
const panel = () => page.evaluate(() => location.pathname.split('/')[1]);
const fresh = async () => {
  await page.setViewportSize({ width: 1097, height: 685 });
  await dashboard(page, dash.url + '/' + view);
  // Switch on only in this browser; nothing is saved in HA.
  await fakeStates(page, { [TOGGLE]: { state: 'on' } }, { sticky: true });
};
// A field inside an open shadow root, attached like a Casora popup window.
const focusField = () => page.evaluate(() => {
  let host = document.querySelector('#qa-r9729');
  if (!host) {
    host = document.createElement('div'); host.id = 'qa-r9729';
    host.attachShadow({ mode: 'open' }).innerHTML = '<input type="search" style="position:fixed;top:4px;left:4px">';
    document.body.appendChild(host);
  }
  host.shadowRoot.querySelector('input').focus();
  return document.activeElement === host && host.shadowRoot.activeElement?.tagName === 'INPUT';
});
const blur = () => page.evaluate(() => document.querySelector('#qa-r9729')?.shadowRoot.querySelector('input').blur());
const size = async (width, height) => { await page.setViewportSize({ width, height }); await page.waitForTimeout(800); };

// 1) Keyboard opens while typing: stays; field blurs, keyboard closes: still the desktop dashboard.
await fresh();
await need('starts on the desktop dashboard', (await panel()) === dash.url, await panel());
await need('field focused', await focusField());
await size(1097, 318);
await check('keyboard open while typing: desktop dashboard stays', (await panel()) === dash.url, await panel());
await blur();
await page.waitForTimeout(300);
await size(1097, 685);
await check('keyboard closed after blur: desktop dashboard stays', (await panel()) === dash.url, await panel());

// 2) Same size without focus: switches to the phone dashboard (unchanged behaviour).
await size(1097, 318);
await check('small height without focus: phone dashboard', (await panel()) === dash.phone.url, await panel());

// 3) Rotation to portrait while typing: switches.
await fresh();
await need('field focused (rotation)', await focusField());
await size(1097, 318);
await size(685, 1000);
await check('rotation to portrait while typing: phone dashboard', (await panel()) === dash.phone.url, await panel());

await finish();
