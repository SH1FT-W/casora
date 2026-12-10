// @deckt: custom_components/casora/scripts/casora-core.js#casoraCoverPixels, custom_components/casora/scripts/local/09-weich-wiedergabe.js#pickColor, custom_components/casora/scripts/local/46-screensaver.js#coverColor,dominant
// Cover colour per browser (Hemma 2.6.4 idea, 10.12.2026): the Now Playing tint (09 pickColor) and the screensaver
// tint (46 coverColor) drew the cover straight onto a 24×24 canvas, so the downscale filter was the engine's.
// WebKit interpolates from a few source pixels (bilinear), Chromium averages the area: a cover with fine detail
// (1 px purple lines on brown) came out purple in one and mauve in the other (hue 288 vs 316, measured with
// Playwright). Both now sample through casoraCoverPixels. Here two fake canvas engines, one bilinear (WebKit-like)
// and one area-averaging (Chromium-like), must give the same colour, and that colour must match the exact average.
//   node dev/unit/cover_color_engines.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const core = read('custom_components/casora/scripts/casora-core.js');
const src09 = read('custom_components/casora/scripts/local/09-weich-wiedergabe.js');
const src46 = read('custom_components/casora/scripts/local/46-screensaver.js');

// ── Fake canvas: pixels as RGBA arrays, drawImage scales with the engine's filter ──
const pixelsOf = (s) => s._px;
const sizeOf = (s) => [s.naturalWidth || s.width, s.naturalHeight || s.height];
function makeCanvas(engine) {
  const cv = {
    width: 0, height: 0, _px: null,
    getContext() {
      return {
        imageSmoothingEnabled: true,
        drawImage(s, ...a) {
          const [W, H] = sizeOf(s);
          let sx = 0, sy = 0, sw = W, sh = H, dx, dy, dw, dh;
          if (a.length === 8) [sx, sy, sw, sh, dx, dy, dw, dh] = a;
          else if (a.length === 4) [dx, dy, dw, dh] = a;
          else { [dx, dy] = a; dw = W; dh = H; }
          if (!cv._px) cv._px = new Uint8ClampedArray(cv.width * cv.height * 4);
          const sp = pixelsOf(s), at = (x, y, k) => sp[(Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))) * 4 + k];
          for (let y = 0; y < dh; y++) for (let x = 0; x < dw; x++) {
            const o = ((dy + y) * cv.width + dx + x) * 4;
            for (let k = 0; k < 4; k++) {
              let v;
              if (engine === 'bilinear') {
                const fx = sx + (x + 0.5) * sw / dw - 0.5, fy = sy + (y + 0.5) * sh / dh - 0.5;
                const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
                v = (at(x0, y0, k) * (1 - tx) + at(x0 + 1, y0, k) * tx) * (1 - ty) + (at(x0, y0 + 1, k) * (1 - tx) + at(x0 + 1, y0 + 1, k) * tx) * ty;
              } else {
                const a0 = Math.floor(sx + x * sw / dw), a1 = Math.max(a0 + 1, Math.floor(sx + (x + 1) * sw / dw));
                const b0 = Math.floor(sy + y * sh / dh), b1 = Math.max(b0 + 1, Math.floor(sy + (y + 1) * sh / dh));
                let t = 0, n = 0;
                for (let yy = b0; yy < b1; yy++) for (let xx = a0; xx < a1; xx++) { t += at(xx, yy, k); n++; }
                v = t / n;
              }
              cv._px[o + k] = v;
            }
          }
        },
        getImageData(x, y, w, h) {
          assert.ok(x === 0 && y === 0 && w === cv.width && h === cv.height, 'whole canvas read');
          return { data: new Uint8ClampedArray(cv._px) };
        },
      };
    },
  };
  return cv;
}

// A 600×600 cover: 1 px diagonal purple lines on brown, every third pixel purple.
const N = 600, P = [123, 44, 191], BR = [92, 60, 40];
const cover = new Uint8ClampedArray(N * N * 4);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) cover.set([...((x + y) % 3 === 0 ? P : BR), 255], (y * N + x) * 4);
const exact = new Uint8ClampedArray(24 * 24 * 4);
for (let i = 0; i < exact.length; i += 4) exact.set([(P[0] + 2 * BR[0]) / 3, (P[1] + 2 * BR[1]) / 3, (P[2] + 2 * BR[2]) / 3, 255], i);

function env(engine) {
  const img = { naturalWidth: N, naturalHeight: N, width: N, height: N, _px: cover };
  const document = { createElement: () => makeCanvas(engine) };
  const win = { document, matchMedia: () => ({ matches: false }) };
  class FakeImage { set src(u) { this._u = u; Promise.resolve().then(() => this.onload && this.onload()); } }
  Object.assign(FakeImage.prototype, img);
  const box = { window: win, document, Image: FakeImage, console, Math, JSON, Uint8ClampedArray, String, Number, Date, Intl,
    parseFloat, isFinite, isNaN, parseInt, setInterval: () => 0, clearInterval() {}, location: { search: '', pathname: '/' } };
  win.window = win;
  vm.createContext(box);
  const a = core.indexOf('  window.casoraCoverPixels = function'), b = core.indexOf('\n  };\n', a);
  assert.ok(a > 0 && b > a, 'casoraCoverPixels found in casora-core.js');
  vm.runInContext(core.slice(a, b + 5), box);
  const p0 = src09.indexOf('  function pickColor(img)'), p1 = src09.indexOf('  // Farbe zum Bild');
  assert.ok(p0 > 0 && p1 > p0, 'pickColor found in 09');
  const pickColor = vm.runInContext('(function () {' + src09.slice(p0, p1) + '\nreturn pickColor; })()', box);
  vm.runInContext(src46, box);
  return { img, pickColor, S: win._casoraSaver, win };
}

const hsl = (s) => s.match(/-?\d+/g).map(Number);
const near = (a, b, tol, what) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= tol, `${what}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`));

const wk = env('bilinear'), cr = env('area');
// The shared sampler: block averages, the same in both engines and equal to the exact average.
near(Array.from(wk.win.casoraCoverPixels(wk.img, 24)), Array.from(exact), 2, 'bilinear engine vs exact average');
near(Array.from(cr.win.casoraCoverPixels(cr.img, 24)), Array.from(exact), 2, 'area engine vs exact average');

// Now Playing tint (09).
const tW = wk.pickColor(wk.img), tC = cr.pickColor(cr.img);
near(hsl(tW), hsl(tC), 2, 'Now Playing tint, bilinear vs area engine');

// Screensaver tint (46): coverColor reads the picture on load and caches it.
const url = '/api/media_player_proxy/media_player.x?token=t';
assert.equal(wk.S.coverColor(url), null); assert.equal(cr.S.coverColor(url), null);
await new Promise((r) => setTimeout(r, 0));
const sW = wk.S.coverColor(url), sC = cr.S.coverColor(url);
assert.ok(sW && sC, 'screensaver tint read: ' + sW + ' / ' + sC);
near(hsl(sW), hsl(sC), 2, 'screensaver tint, bilinear vs area engine');
near(hsl(sC), wk.S.dominant(exact), 2, 'screensaver tint vs exact average');

// Small pictures (below the halving size) and a non-square one still work.
const small = { naturalWidth: 10, naturalHeight: 7, _px: new Uint8ClampedArray(10 * 7 * 4).fill(200) };
const sp = wk.win.casoraCoverPixels(small, 24);
assert.equal(sp.length, 24 * 24 * 4);
assert.ok(sp.every((v) => v === 200), 'a picture smaller than 24 px is spread, not left black');
assert.equal(wk.win.casoraCoverPixels({ naturalWidth: 0, naturalHeight: 0 }, 24), null);

console.log('ok: cover colour identical with bilinear and area downscale (' + tW + ', ' + sW + ')');
