// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/casora-core.js#casoraCoverTrim,casoraCoverFrame
// Cover frame (Hemma 2.6.4 idea, 10.12.2026): album covers with a white or black band baked into all four edges looked
// clipped in Casora's round/rounded cover boxes. Expected (desktop 1440): the media tile shows a framed cover without
// its band (a cut picture, smaller than the original), an unframed cover exactly as before (its own URL).
import { open, casoraDashboards, dashboard, check, need, finish, usePage, fakeStates } from './lib.mjs';

const all = await casoraDashboards();
const desk = all.find((d) => !d.mobile && d.url === 'qa-arbeit') || all.find((d) => !d.mobile);
await need('ein Casora-Dashboard', desk, all.map((d) => d.url));
const { page } = await open({ width: 1440, height: 900, theme: 'Casora' });
usePage(page);
await dashboard(page, desk.url);
const mp = await page.evaluate(() => Object.keys(document.querySelector('home-assistant').hass.states).find((k) => k.startsWith('media_player.')));
await need('Mediaplayer im Testhaus', mp, mp);

// Covers drawn in the browser (no files in the test HA), served same-origin under /local/qa-r9733/ like HA's proxy.
const png = await page.evaluate(() => {
  const draw = (band, color) => {
    const c = document.createElement('canvas'); c.width = c.height = 600;
    const x = c.getContext('2d');
    x.fillStyle = color; x.fillRect(0, 0, 600, 600);
    const g = x.createLinearGradient(band, band, 600 - band, 600 - band); g.addColorStop(0, '#d9507a'); g.addColorStop(1, '#6f8ae0');
    x.fillStyle = g; x.fillRect(band, band, 600 - 2 * band, 600 - 2 * band);
    x.fillStyle = '#2a1f4f'; x.beginPath(); x.arc(300, 300, 150, 0, 7); x.fill();
    return c.toDataURL('image/png').split(',')[1];
  };
  return { weiss: draw(42, '#ffffff'), schwarz: draw(36, '#000000'), ohne: draw(0, '#000000') };
});
await page.route('**/local/qa-r9733/*.png', (r) => {
  const n = new URL(r.request().url()).pathname.split('/').pop().replace('.png', '');
  return png[n] ? r.fulfill({ contentType: 'image/png', body: Buffer.from(png[n], 'base64') }) : r.continue();
});

const tile = async (name) => {
  const url = '/local/qa-r9733/' + name + '.png';
  await fakeStates(page, { [mp]: { state: 'playing', attributes: { entity_picture: url, entity_picture_local: null, media_title: 'Titel', media_artist: 'Sender',
    media_content_type: 'music', supported_features: 152511 } } }, { sticky: true });
  return page.evaluate(async ({ mp, url }) => {
    const ha = document.querySelector('home-assistant');
    if (window.__r9733el) window.__r9733el.remove();
    const el = window.__r9733el = document.createElement('button-card');
    el.setConfig({ type: 'custom:button-card', template: 'casora_media', entity: mp });
    el.hass = ha.hass;
    el.style.cssText = 'position:fixed;left:20px;top:20px;width:320px;height:200px;z-index:9999;';
    document.body.appendChild(el);
    // Wait for the result, not the clock: the cover is read once, then the tile is patched.
    const img = () => el.shadowRoot && el.shadowRoot.querySelector('img#icon');
    for (let i = 0; i < 60; i++) {
      await new Promise((r) => setTimeout(r, 150));
      const im = img();
      if (im && im.complete && im.naturalWidth && (/^blob:/.test(im.src) || (i > 25 && window.casoraCoverTrim && window.casoraCoverTrim.box(url) === null))) break;
    }
    const im = img();
    return im ? { src: im.src, w: im.naturalWidth, h: im.naturalHeight, box: window.casoraCoverTrim ? window.casoraCoverTrim.box(url) : 'kein casoraCoverTrim', url: new URL(url, location.href).href } : null;
  }, { mp, url });
};

const w = await tile('weiss');
await need('Medien-Kachel mit Cover', w, w);
await check('weißer Rahmen: Kachel zeigt das Cover ohne Rahmen (ausgeschnittenes Bild)', /^blob:/.test(w.src) && w.w < 600 && w.w > 500 && w.h === w.w, w);
const s = await tile('schwarz');
await check('schwarzer Rahmen: Kachel zeigt das Cover ohne Rahmen', s && /^blob:/.test(s.src) && s.w < 600 && s.w > 500, s);
const o = await tile('ohne');
await check('ohne Rahmen: Kachel zeigt das Cover unverändert (eigene Adresse, volle Größe)', o && o.src === o.url && o.w === 600 && o.box === null, o);
await page.evaluate(() => { if (window.__r9733el) window.__r9733el.remove(); });
await finish();
