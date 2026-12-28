// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/smart-row.js#connectedCallback,disconnectedCallback,_init,tabletPending,_whenTabletReady,casora-smart-row
// Reported: tablet tiles jump when the theme or drawer arrives late.
// Expected: even a cached row reconnected during startup first appears in its final position.
// Replay late tablet theme and drawer startup independently, without setting tile geometry.
import { open, casoraDashboard, check, need, finish, usePage, BASE } from './lib.mjs';

const dash = await casoraDashboard(d => d.url === (process.env.CASORA_QA_DASH || 'qa-arbeit'));
await need('Casora dashboard', dash);
const cases = [
  { label: 'late theme', late: 'theme' },
  { label: 'late drawer', late: 'drawer' },
  { label: 'late theme (detach before sort)', late: 'theme', detachAt: 'before' },
  { label: 'late theme (detach after sort)', late: 'theme', detachAt: 'after' },
  { label: 'late drawer (detach before sort)', late: 'drawer', detachAt: 'before' },
  { label: 'late drawer (detach after sort)', late: 'drawer', detachAt: 'after' },
];
for (const { label, late, detachAt } of cases) {
  const { page, context } = await open({ width: 1280, height: 800, touch: true, mobile: false });
  usePage(page);
  await context.addInitScript(({ late, detachAt }) => {
    let resume, sortedAt, marker, detachedRow;
    const trace = window.__tablet = { released: false, early: 0, shown: 0, moves: 0, detached: false, reconnected: false };
    if (late === 'drawer') {
      const define = customElements.define.bind(customElements);
      customElements.define = (name, ...args) => {
        if (name === 'ha-drawer') resume = () => define(name, ...args);
        else define(name, ...args);
      };
    } else {
      // Observing at insertion matters: a frame callback can run after the sort.
      const attach = Element.prototype.attachShadow;
      Element.prototype.attachShadow = function (options) {
        const root = attach.call(this, options);
        if (this.localName === 'hui-root') {
          const observer = new MutationObserver(() => {
            const sheet = [...root.styleSheets].find(s =>
              s.ownerNode?.textContent.includes('--casora-entity-col-width-tablet-landscape'));
            if (!sheet) return;
            observer.disconnect();
            sheet.disabled = true;
            resume = () => { sheet.disabled = false; };
          });
          observer.observe(root, { subtree: true, childList: true, characterData: true });
        }
        return root;
      };
    }
    function detach(row) {
      marker = document.createComment('cached row');
      row.replaceWith(marker);
      trace.detached = !row.isConnected;
      if (trace.detached) detachedRow = row;
    }
    function reconnectWhenResumed() {
      if (!detachedRow) return;
      // The old build only sorts detached after its timer; the fixed row cancels and stores the resume step.
      if (!detachedRow._resumeEntrance && !detachedRow._wrappers?.some(w => w.style.order)) return;
      const row = detachedRow;
      detachedRow = null;
      marker.replaceWith(row);
      trace.reconnected = row.isConnected;
    }
    const positions = new Map();
    function sample(now) {
      reconnectWhenResumed();
      let shown = 0;
      for (const row of window._casoraSmartRows || []) {
        if (detachAt && !trace.armed && getComputedStyle(row).position === 'fixed') {
          if (detachAt === 'before') {
            trace.armed = true;
            row.whenBuilt().then(() => {
              if (row.isConnected && !row._wrappers.some(w => w.style.order)) detach(row);
            });
          } else if (row._wrappers?.some(w => w.style.order)) {
            trace.armed = true;
            detach(row);
            continue;
          }
        }
        for (const w of row._wrappers || []) {
          const card = w.firstElementChild?.shadowRoot?.querySelector('ha-card');
          if (!card || !w.style.order) continue;
          sortedAt ??= now;
          if (!card.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
          const r = card.getBoundingClientRect();
          if (!r.width || !r.height || r.right <= 0 || r.left >= innerWidth || r.bottom <= 0 || r.top >= innerHeight) continue;
          shown++;
          const first = positions.get(card);
          if (!first) positions.set(card, r);
          else if (Math.max(Math.abs(r.x - first.x), Math.abs(r.y - first.y)) >= 8) trace.moves++;
        }
      }
      // Leave several frames after sorting for an early reveal, then watch beyond
      // the observed 700 ms jump. The release must be independent of visibility.
      if (!trace.released) {
        trace.early = Math.max(trace.early, shown);
        if (resume && now - sortedAt >= 400) {
          resume();
          trace.released = now;
        }
      } else {
        trace.shown = shown;
        if (now - trace.released > 1500) { trace.done = true; return; }
      }
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  }, { late, detachAt });
  await page.goto(`${BASE}/${dash.url}/${dash.config.views[0].path || '0'}`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__tablet?.done, null, { timeout: 60000 });
  const trace = await page.evaluate(() => window.__tablet);
  if (detachAt) await need('row detached and reconnected', trace.detached && trace.reconnected);
  await check(`${label}: tablet tiles appear in place and stay there`,
    trace.early === 0 && trace.shown >= 2 && trace.moves === 0, trace);
  await context.close();
}
await finish();
