// #312: the car popup's fuel prices page („Tanken“, 12-tanken.js) writes its title and status line once. The popup's
// own repaints wrote the car's title (theme change → _paintSoft) and status line (hass update → _mirrorHead) back over
// it while the page was still shown. Expected: a sub page drawn in place claims the head (_claimHead); while claimed,
// _paintSoft keeps off title and ring, and with status: true _mirrorHead/_headFallback keep off the status line.
// Leaving (_releaseHead) paints the popup's own head again, in its current state.
//   node dev/unit/sub_page_head.mjs
// @deckt: casora-core.js#CasoraPopup,_paintSoft,_mirrorHead,_headFallback,_dedupeHead,_claimHead,_releaseHead custom_components/casora/scripts/local/12-tanken.js#K.open,K.leave custom_components/casora/scripts/local/13-schloss.js#L.open,L.leave
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (p) => fs.readFileSync(new URL('../../custom_components/casora/scripts/' + p, import.meta.url), 'utf8');
const core = read('casora-core.js');

// The popup's head methods, from _paintSoft up to _syncHeadLine, as a class with stand-ins for their helpers.
const m0 = core.indexOf('    _paintSoft(fresh) {');
const m1 = core.indexOf('    _syncHeadLine() {', m0);
assert.ok(m0 > 0 && m1 > m0, 'head methods found');
const win = { _casoraSoft: () => true, casoraEsc: (s) => String(s) };
const doc = { querySelector: () => ({ hass: { states: {} } }) };
const Head = new Function('window', 'document', 'ringFor', 'ringOff', 'roomLabelOf', 'stripRoom', 'inkOn', 'inkContrast', 'headFit',
  'return class {\n' + core.slice(m0, m1) + '\n};')(win, doc, () => null, () => false, () => '', (t) => t, () => '#000', () => '#000', () => {});

const strip = (h) => String(h).replace(/<[^>]*>/g, '');
const node = () => {
  const n = { hidden: false, _html: '', attrs: {}, style: { setProperty() {}, removeProperty() {} },
    toggleAttribute(a, on) { n.attrs[a] = !!on; }, querySelectorAll: () => [] };
  Object.defineProperty(n, 'innerHTML', { get: () => n._html, set: (v) => { n._html = String(v); } });
  Object.defineProperty(n, 'textContent', { get: () => strip(n._html), set: (v) => { n._html = String(v); } });
  return n;
};
const pop = Object.assign(new Head(), {
  _headerTitle: node(), _headerEyebrow: node(), _headerRing: node(), _headerStatus: node(), _header: { hidden: false },
  style: { setProperty() {}, removeProperty() {} }, container: null,
  _cfgTitle: 'Testauto', _cfgEyebrow: '', _cfgRing: { icon: 'mdi:car' }, _hasHeader: true, _ringSrc: null,
  _syncHeadSwitch() {}, getAttribute: () => null, hasAttribute: (a) => a === 'open' || a === 'soft', toggleAttribute() {},
});
// The car's status line in its content, which the popup mirrors into the head.
pop._headLine = { isConnected: true, innerHTML: '<b>Verriegelt</b> · 64 %' };
pop._paintSoft(true);
pop._mirrorHead();
const head = () => ({ title: pop._headerTitle.textContent, status: pop._headerStatus.textContent, ring: pop._headerRing.innerHTML });
assert.equal(head().title, 'Testauto', 'car popup: its title');
assert.equal(head().status, 'Verriegelt · 64 %', 'car popup: its status line');
const carRing = head().ring;

// The fuel prices page opens in place (as K.open does).
const claim = (o, opts) => { if (typeof pop._claimHead === 'function') pop._claimHead(o, opts); };
claim('tanken', { status: true });
pop._headerTitle.textContent = 'Tanken';
pop._headerStatus.innerHTML = 'ab 1,69 € · Super E10';
pop._headerRing.innerHTML = '<span class="g"></span>';

// Theme change on <html> (MutationObserver → _paintSoft(false)).
pop._paintSoft(false);
assert.equal(head().title, 'Tanken', 'theme change: the title stays the page\'s');
assert.equal(head().ring, '<span class="g"></span>', 'theme change: the ring stays the page\'s');
// hass update while open (350 ms timer → _headHtml = null, _mirrorHead / _headFallback).
pop._headLine.innerHTML = '<b>Offen</b> · 63 %';
pop._headHtml = null; pop._mirrorHead();
assert.equal(head().status, 'ab 1,69 € · Super E10', 'hass update: the status line stays the page\'s');
const line = pop._headLine; pop._headLine = null;
pop._headHtml = null; pop._headFallback(true);
assert.equal(head().status, 'ab 1,69 € · Super E10', 'hass update without a line: the status line stays the page\'s');
pop._headLine = line;

// Back to the car page: the car's head again, as it is now (not as it was when the page opened).
pop._releaseHead('tanken');
assert.deepEqual(head(), { title: 'Testauto', status: 'Offen · 63 %', ring: carRing }, 'back: the car popup\'s head, current');
pop._headerTitle.textContent = 'x';
pop._paintSoft(false);
assert.equal(head().title, 'Testauto', 'after leaving: repaints work again');

// A page that claims title and ring only (lock view): the popup's status line keeps following hass.
pop._claimHead('lock');
pop._headerTitle.textContent = 'Haustür';
pop._headLine.innerHTML = '<b>Verriegelt</b> · 63 %';
pop._headHtml = null; pop._mirrorHead(); pop._paintSoft(false);
assert.equal(head().title, 'Haustür', 'lock view: title stays');
assert.equal(head().status, 'Verriegelt · 63 %', 'lock view: status line still mirrored');
// Another owner cannot release it.
pop._releaseHead('tanken');
assert.ok(pop._ownHead, 'a foreign release leaves the claim');
pop._releaseHead('lock');
assert.equal(pop._ownHead, null, 'released by its owner');
assert.equal(head().title, 'Testauto');

// A new config drops a claim a page left behind, before the head is painted.
const o0 = core.indexOf('      this._ownHead = null;\n      this._headerTitle.textContent = cfg.title');
assert.ok(o0 > 0 && o0 < core.indexOf('      this._paintSoft(true);', o0), 'open(): claim dropped before painting');

// The pages claim and release.
const tank = read('local/12-tanken.js');
const ko = tank.slice(tank.indexOf('  K.open = function'), tank.indexOf('  K.leave = function'));
const kl = tank.slice(tank.indexOf('  K.leave = function'), tank.indexOf('  K.active = function'));
assert.match(ko, /pop\._claimHead\('tanken', \{ status: true \}\)/, 'Tanken claims title, ring and status line');
assert.match(kl, /v\.pop\._releaseHead\('tanken'\)/, 'Tanken releases on leaving');
const lock = read('local/13-schloss.js');
const lo = lock.slice(lock.indexOf('  L.open = function'), lock.indexOf('  L.leave = function'));
const ll = lock.slice(lock.indexOf('  L.leave = function'), lock.indexOf('  L.active = function'));
assert.match(lo, /pop\._claimHead\('lock'\)/, 'lock view claims title and ring');
assert.match(ll, /v\.pop\._releaseHead\('lock'\)/, 'lock view releases on leaving');
console.log('ok sub_page_head');
