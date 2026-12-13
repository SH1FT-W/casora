// @deckt: custom_components/casora/scripts/local/46-screensaver.js#html,kindAt,has,pool,sample,head,context
// Screensavers (46-screensaver.js): a kind listed in window._casoraSaver.KINDS may bring its own draw function
// (draw(ctx)), so a module outside this file can add a whole screensaver kind. The built-in kinds draw as before.
//   node dev/unit/screensaver_own_draw.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { loadCalendars } from './lib/calendars_block.mjs';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const win = { matchMedia: () => ({ matches: false }) };
const box = { window: win, console, Intl, Date, Math, parseFloat, isFinite, isNaN, parseInt, String, Number, JSON, setInterval: () => 0, clearInterval() {}, location: { search: '', pathname: '/' } };
vm.createContext(box);
loadCalendars(win);
// The Display zone helpers (casora-time.js): the dashboard core loads them before any local module.
const TIME = new URL('../../custom_components/casora/scripts/casora-time.js', import.meta.url);
win.casoraLocale = () => 'de-DE';   // the dashboard language (casora-i18n.js gives de-DE until it is there)
if (fs.existsSync(TIME)) new Function('window', 'document', fs.readFileSync(TIME, 'utf8'))(win, { querySelector: () => null });
vm.runInContext(read('custom_components/casora/scripts/local/46-screensaver.js'), box);
const S = win._casoraSaver;

const now = new Date('2026-11-10T16:42:00');
const ctx = S.context({ hass: { states: {} }, now, vars: {}, sun: null, rooms: [], cals: [], events: [] });

// A test kind with its own draw function, listed the way a module outside the file adds one.
let seen = null;
S.KINDS.push({ id: 'testkind', label: 'Test', icon: 'mdi:test-tube', tone: '#336699', draw: (c) => { seen = c; return '<p class="own">own</p>'; } });

// The kind is on show when picked, and its markup comes from its own draw function with the same ctx.
assert.equal(S.kindAt('testkind', now), 'testkind', 'a listed kind is on show when picked');
const html = S.html('testkind', ctx);
assert.ok(html.includes('<p class="own">own</p>'), 'drawn by the kind\'s own function');
assert.ok(html.includes('data-kind="testkind"') && html.includes('cs-testkind'), 'wrapped like the built-in kinds');
assert.equal(seen, ctx, 'the own draw gets the same context the built-in kinds get');

// A built-in kind keeps its own drawing, even when a listed kind claims its id.
S.KINDS.push({ id: 'himmel', label: 'Clash', icon: 'mdi:x', tone: '#000000', draw: () => '<p class="clash">clash</p>' });
const sky = S.html('himmel', ctx);
assert.ok(!sky.includes('clash'), 'a built-in kind is not replaced by a listed kind with the same id');
assert.ok(sky.includes('cs-sv cs-himmel'), 'the built-in sky still draws');

// A listed kind with neither a built-in drawing nor an own draw function does not throw: it shows the sky.
S.KINDS.push({ id: 'bare', label: 'Bare', icon: 'mdi:x', tone: '#000000' });
const bare = S.html('bare', ctx);
assert.ok(bare.includes('data-kind="bare"') && bare.includes('cs-sv cs-bare'), 'a kind without any drawing is wrapped');
assert.ok(bare.length > 'cs-bare'.length + 40, 'a kind without any drawing shows content, not an empty box');

// A listed id goes into the attributes, so it is escaped there (a quote cannot leave the attribute).
S.KINDS.push({ id: 'evil"x', label: 'Evil', icon: 'mdi:x', tone: '#000000', draw: () => '<p>e</p>' });
const evil = S.html('evil"x', ctx);
assert.ok(!evil.includes('data-kind="evil"x"'), 'an id with a quote does not break the attribute');
assert.ok(evil.includes('data-kind="evil&quot;x"'), 'the id is escaped in data-kind');

// A listed kind may say itself whether it has something to show: with nothing it is left out of the turn, and picked on its
// own it shows the sky; a built-in kind ignores a listed has() with its id.
let open = false;
S.KINDS.push({ id: 'maybe', label: 'Maybe', icon: 'mdi:x', tone: '#000000', draw: () => '<p class="maybe">m</p>', has: (c) => open && c.now === 7 });
assert.equal(S.has('maybe', { now: 7 }), false, 'nothing to show: not in the turn');
assert.deepEqual([...S.pool({ casora_screensaver_mix: ['maybe', 'wort'] }, (id) => S.has(id, { now: 7 }))], ['wort'], 'left out of the pool');
assert.ok(S.html('maybe', ctx).includes('cs-himmel'), 'picked with nothing to show: the sky');
open = true;
assert.equal(S.has('maybe', { now: 7 }), true, 'something to show: in the turn');
assert.ok(S.html('maybe', S.context({ hass: { states: {} }, now: new Date(7), vars: {}, sun: null, rooms: [], cals: [], events: [] })).includes('class="maybe"'), 'drawn by its own function');
S.KINDS.push({ id: 'wort', label: 'Clash', icon: 'mdi:x', tone: '#000000', has: () => false });
assert.equal(S.has('wort', {}), true, 'a built-in kind keeps its own rule');

// A has() that needs the photo rooms: the pool and the drawing see the same rooms, so a kind the pool picked is drawn.
S.KINDS.push({ id: 'roomkind', label: 'Rooms', icon: 'mdi:x', tone: '#000000', has: (c) => !!(c.rooms && c.rooms.length), draw: (c) => '<p class="rooms">' + c.rooms.length + '</p>' });
const withRooms = S.context({ hass: { states: {} }, now, vars: {}, sun: null, rooms: [{ name: 'Wohnzimmer', url: '/x.jpg', ref: 'r1' }], cals: [], events: [] });
assert.deepEqual([...S.pool({ casora_screensaver_mix: ['roomkind'] }, (id) => S.has(id, { rooms: withRooms.rooms }))], ['roomkind'], 'the pool keeps it when the rooms are there');
assert.ok(S.html('roomkind', withRooms).includes('<p class="rooms">1</p>'), 'a kind the pool picked is drawn, not the sky');

// An own kind draws the screensaver's standard frame: title top-left, the clock top-right (shared time and date formats).
const frame = S.head(ctx, 'Own title', 'own sub', true);
assert.ok(frame.includes('<div class="sv-head">') && frame.includes('Own title') && frame.includes('own sub') && frame.includes('cs-accent'), 'the frame carries the title, the sub line and the accent');
assert.ok(frame.includes('16:42'), 'the frame carries the shared clock');

// An own kind gives sample data for the Studio preview: S.sample asks every listed kind with a sample(ctx) function.
const sampled = S.context({ hass: { states: {} }, now, vars: {}, sun: null, rooms: [], cals: [], events: [] });
S.KINDS.push({ id: 'samplekind', label: 'Sample', icon: 'mdi:test-tube', tone: '#336699', sample: (c) => { c.ownRows = ['a', 'b']; }, draw: (c) => '<p>' + (c.ownRows || []).length + '</p>' });
S.sample(sampled);
assert.deepEqual(sampled.ownRows, ['a', 'b'], 'the kind\'s sample fills the context in the preview');
assert.ok(S.html('samplekind', sampled).includes('<p>2</p>'), 'the own draw sees the sample data');

// In the preview a kind whose has() finds nothing in the real house is still drawn with its example, not the sky.
S.KINDS.push({ id: 'sampledhas', label: 'Example', icon: 'mdi:x', tone: '#000000', has: () => false, sample: (c) => { c.ownRows = ['a']; }, draw: (c) => '<p class="ex">' + c.ownRows.length + '</p>' });
const preview = S.sample(S.context({ hass: { states: {} }, now, vars: {}, sun: null, rooms: [], cals: [], events: [] }));
assert.ok(S.html('sampledhas', preview).includes('<p class="ex">1</p>'), 'the preview draws the example, not the sky');

console.log('screensaver_own_draw: ok');
