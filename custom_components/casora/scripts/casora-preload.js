// Casora – early fetch of the dashboard's core scripts (Ladezeit stage 3.2).
//
// HA loads this small module on every page right after its own app code (frontend.add_extra_js_url, like
// casora-theme.js). casora-core.js, the translation runtime and the module loader are Lovelace resources:
// HA only asks for them once the frontend is connected and has read the resource list, on a phone seconds
// later. Here they are announced as <link rel="modulepreload"> with exactly the resource URLs (passed in this
// file's own URL as ?u=…), so the browser fetches and compiles them in parallel to HA's frontend. Nothing
// runs here: the Lovelace resource stays the one that runs them, and one URL is one module, so it never
// runs twice. The phrase file of the remembered language is announced the same way (rel="preload" as="fetch"),
// with casora-i18n.js's own ?v= and credentials, so its later fetch is answered by this download. Pages that are
// no dashboard (settings, developer tools, Studio …) get nothing.
(function () {
  if (window._casoraPreload) return;
  window._casoraPreload = true;
  // First path segment of HA pages that are no Lovelace dashboard.
  var NOT_DASHBOARD = /^\/(config|hacs|marketplace|developer-tools|hassio|profile|casora-studio|hemma|history|logbook|map|energy|media-browser|todo|calendar|auth|onboarding\.html|api|local)(\/|$)/;
  // The languages with a phrase file (scripts/i18n/); dev/unit/lader_stufen.mjs fails when one is missing here.
  var FILES = ['en', 'es', 'fr', 'it', 'nb', 'nl', 'pl', 'pt', 'sk'];
  // The language's phrase file, as casora-i18n.js's prefetch() asks for it without HA: the one used last time here,
  // else HA's stored choice, else the browser's. German is the source text: no file. Any other language: English.
  function phrases(v) {
    var g = null;
    try { g = localStorage.getItem('casora.i18n.lang'); } catch (e) { /* private mode */ }
    if (!g) { try { g = JSON.parse(localStorage.getItem('selectedLanguage') || 'null'); } catch (e) { /* private mode */ } }
    if (!g) g = navigator.language;
    var base = String(g || '').split('-')[0];
    if (!base || base === 'de') return;
    if (FILES.indexOf(base) < 0) base = 'en';
    var l = document.createElement('link');
    l.rel = 'preload';
    l.as = 'fetch';
    l.crossOrigin = 'anonymous';
    l.href = '/casora_scripts/i18n/' + base + '.json' + (v ? '?v=' + encodeURIComponent(v) : '');
    document.head.appendChild(l);
  }
  try {
    if (NOT_DASHBOARD.test(location.pathname)) return;
    // Added to a page that already runs Casora (HA hands new extra modules to open pages after a reload of
    // the integration): that page will not run the new URLs before it reloads.
    if (window.casoraEsc || window._casoraBootErrorGuard) return;
    var own = new URL(import.meta.url);
    var list = (own.searchParams.get('u') || '').split(',').filter(Boolean);
    list.forEach(function (u) {
      var href = new URL(u, location.href);
      // Only Casora's own scripts on this server.
      if (href.origin !== location.origin || href.pathname.indexOf('/casora_scripts/') !== 0) return;
      var l = document.createElement('link');
      l.rel = 'modulepreload';
      l.href = href.href;
      document.head.appendChild(l);
      if (href.pathname === '/casora_scripts/casora-i18n.js') phrases(href.searchParams.get('v'));
    });
  } catch (e) { /* a speed-up only */ }
})();
