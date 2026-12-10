// @deckt: custom_components/casora/scripts/casora-core.js#casoraCoverFrame,casoraCoverTrim,casoraCoverPixels
// Cover frame (Hemma 2.6.4 idea, 10.12.2026): album covers with a solid white or black band baked into all four
// edges looked clipped inside Casora's rounded cover boxes. casoraCoverFrame finds such a band, casoraCoverTrim cuts
// it where covers are shown. Every other cover must stay exactly as it is: no frame, a band thicker than 12 % (a white
// cover with a small motif), transparent edges (an icon), a band on three sides only, and pixels that cannot be read
// (a foreign cover without CORS headers taints the canvas).
//   node dev/unit/cover_frame_trim.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const core = fs.readFileSync(new URL('../../custom_components/casora/scripts/casora-core.js', import.meta.url), 'utf8');

// ── Pictures as RGBA arrays ──
const S = 600;
function picture({ band = 0, color = [255, 255, 255, 255], sides = 'ltrb', edgeAlpha = 255 } = {}) {
  const px = new Uint8ClampedArray(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const inBand = (sides.includes('l') && x < band) || (sides.includes('r') && x >= S - band)
      || (sides.includes('t') && y < band) || (sides.includes('b') && y >= S - band);
    // Art: a diagonal gradient with rings, never one even colour along an edge.
    const t = (x + y) / (2 * S), ring = Math.hypot(x - 300, y - 300) % 90 < 45;
    const art = ring ? [230 - 120 * t, 80 + 60 * t, 120 + 110 * t, 255] : [40 + 150 * t, 160 - 90 * t, 60, 255];
    const edge = x === 0 || y === 0 || x === S - 1 || y === S - 1;
    const v = inBand ? color : art;
    px.set([v[0], v[1], v[2], edge && !band ? edgeAlpha : v[3]], (y * S + x) * 4);
  }
  return { naturalWidth: S, naturalHeight: S, width: S, height: S, _px: px };
}

// ── Fake canvas (area averaging); taint = getImageData throws like a cross-origin picture ──
function makeCanvas(taint) {
  const cv = {
    width: 0, height: 0, _px: null,
    getContext() {
      return {
        drawImage(s, ...a) {
          const W = s.naturalWidth || s.width, H = s.naturalHeight || s.height;
          let sx = 0, sy = 0, sw = W, sh = H, dx, dy, dw, dh;
          if (a.length === 8) [sx, sy, sw, sh, dx, dy, dw, dh] = a; else if (a.length === 4) [dx, dy, dw, dh] = a; else { [dx, dy] = a; dw = W; dh = H; }
          if (!cv._px) cv._px = new Uint8ClampedArray(cv.width * cv.height * 4);
          const sp = s._px;
          for (let y = 0; y < dh; y++) for (let x = 0; x < dw; x++) for (let k = 0; k < 4; k++) {
            const a0 = Math.floor(sx + x * sw / dw), a1 = Math.max(a0 + 1, Math.floor(sx + (x + 1) * sw / dw));
            const b0 = Math.floor(sy + y * sh / dh), b1 = Math.max(b0 + 1, Math.floor(sy + (y + 1) * sh / dh));
            let t = 0, n = 0;
            for (let yy = b0; yy < b1; yy++) for (let xx = a0; xx < a1; xx++) { t += sp[(yy * W + xx) * 4 + k]; n++; }
            cv._px[((dy + y) * cv.width + dx + x) * 4 + k] = t / n;
          }
        },
        getImageData() {
          if (taint) throw new Error('SecurityError: tainted canvas');
          return { data: new Uint8ClampedArray(cv._px) };
        },
      };
    },
    toBlob(cb) { cb({ w: cv.width, h: cv.height }); },
  };
  return cv;
}

function env({ taint = false, pics = {}, session = {} } = {}) {
  const document = { createElement: () => makeCanvas(taint), querySelectorAll: () => [] };
  const win = { document };
  win.window = win;
  let blobs = 0;
  const URLx = class extends URL {};
  URLx.createObjectURL = () => 'blob:http://ha.local/' + (++blobs);
  URLx.revokeObjectURL = () => {};
  const loads = [];
  class FakeImage {
    set src(u) {
      loads.push(u);
      const key = Object.keys(pics).find((k) => u.indexOf(k) > -1);
      const p = pics[key];
      Object.assign(this, p ? { naturalWidth: p.naturalWidth, naturalHeight: p.naturalHeight, width: p.width, height: p.height, _px: p._px } : {});
      Promise.resolve().then(() => (p ? this.onload && this.onload() : this.onerror && this.onerror()));
    }
  }
  const store = { ...session };
  const box = { window: win, document, Image: FakeImage, URL: URLx, console, Math, JSON, Uint8ClampedArray, String, Number, Object, Promise,
    CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
    location: { href: 'http://ha.local/lovelace/home', origin: 'http://ha.local' },
    sessionStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } } };
  win.dispatchEvent = () => {};
  vm.createContext(box);
  for (const [from, to] of [['  window.casoraCoverPixels = function', '\n  };\n'], ['  // casora-cover-trim:begin', '  // casora-cover-trim:end']]) {
    const a = core.indexOf(from), b = core.indexOf(to, a);
    assert.ok(a > 0 && b > a, from.trim() + ' found in casora-core.js');
    vm.runInContext(core.slice(a, b + to.length), box);
  }
  return { win, loads, store };
}

const tick = () => new Promise((r) => setTimeout(r, 5));
const { win } = env();
const frame = (p) => win.casoraCoverFrame(win.casoraCoverPixels(p, 160), 160);

// Detection.
const white = frame(picture({ band: 42 }));
assert.ok(white, 'white frame found');
for (const s of 'ltrb') assert.ok(white[s] >= 42 / 600 && white[s] <= 42 / 600 + 2.5 / 160, 'white band cut on ' + s + ': ' + white[s]);
const black = frame(picture({ band: 36, color: [0, 0, 0, 255] }));
assert.ok(black && Math.abs(black.l - 36 / 600) < 2.5 / 160, 'black frame found: ' + JSON.stringify(black));
assert.equal(frame(picture()), null, 'no frame: unchanged');
assert.equal(frame(picture({ band: 90 })), null, 'band of 15 % (> 12 %) is design: unchanged');
assert.equal(frame(picture({ band: 42, color: [255, 255, 255, 0] })), null, 'transparent band (an icon): unchanged');
assert.equal(frame(picture({ band: 42, sides: 'ltr' })), null, 'band on three sides only: unchanged');
assert.equal(frame(picture({ band: 2 })), null, 'a hairline (below 2 analysis pixels) is no frame');
assert.equal(win.casoraCoverFrame(null, 160), null);

// Where covers are shown: first call starts the reading, then src/css give the cut.
{
  const e = env({ pics: { '/weiss.png': picture({ band: 42 }), '/ohne.png': picture() } });
  const T = e.win.casoraCoverTrim;
  assert.equal(T.src('/local/weiss.png?token=a'), '/local/weiss.png?token=a', 'unknown yet: url unchanged');
  assert.equal(T.css('/local/ohne.png'), '');
  await tick();
  assert.match(T.src('/local/weiss.png?token=b'), /^blob:/, 'framed cover: cut blob, also with a new token');
  assert.match(T.css('/local/weiss.png'), /^background-size:1\d\d\.\d+% 1\d\d\.\d+%;background-position:50\.000% 50\.000%;$/, 'framed cover: css');
  assert.equal(T.src('/local/ohne.png'), '/local/ohne.png', 'no frame: url unchanged');
  assert.equal(T.css('/local/ohne.png'), '', 'no frame: no css');
  assert.equal(T.src('/icon.svg'), '/icon.svg');
  // Verdict kept for the next page load: a known cover is cut on first paint (css at once), a known plain one is
  // not even loaded again.
  const again = env({ pics: { '/weiss.png': picture({ band: 42 }), '/ohne.png': picture() }, session: e.store });
  assert.match(again.win.casoraCoverTrim.css('/local/weiss.png?token=c'), /^background-size/, 'known frame: css on first paint');
  assert.equal(again.win.casoraCoverTrim.css('/local/ohne.png'), '');
  assert.ok(!again.loads.some((u) => u.indexOf('ohne') > -1), 'known plain cover is not read again');
}

// Unreadable pixels (cross-origin without CORS) and a failed load leave the cover as it is.
{
  const e = env({ taint: true, pics: { 'cdn.example': picture({ band: 42 }) } });
  const T = e.win.casoraCoverTrim, u = 'https://cdn.example/cover.jpg';
  T.src(u); await tick();
  assert.equal(T.src(u), u, 'tainted canvas: url unchanged');
  assert.equal(T.css(u), '', 'tainted canvas: no css');
  assert.equal(T.box(u), null);
  T.src('/missing.png'); await tick();
  assert.equal(T.src('/missing.png'), '/missing.png', 'failed load: url unchanged');
}

console.log('ok: cover frame trim (white ' + JSON.stringify(white) + ', black, plain, thick band, transparent, three sides, tainted)');
