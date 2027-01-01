// @deckt: custom_components/casora/scripts/local/53-tv-remote.js custom_components/casora/scripts/local/00-finder.js#casoraTvRemoteFind
// TV remote card (card request #269, scripts/local/53-tv-remote.js): the Android TV Remote remote found by its platform
// (never by entity id), the ADB player Firemote drives found on the same device, tile text („An · Netflix“), app names,
// Firemote's config (family by the device's maker, model, scale, the remote as android_tv_remote_entity, Studio fields
// win), the popup's decision (Firemote card / own remote with the reason), popup v3 parts (Firemote hosted in the stage
// slot, own pad with send_command keys, apps as rows with remote.turn_on activity, the Firemote row) and the wiring.
//   node dev/unit/tv_remote.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ROOT = new URL('../../', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, ROOT), 'utf8');
const stub = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : stub()), apply: () => stub() });
const defined = new Set();
const win = { innerWidth: 1440, innerHeight: 1000, customElements: { get: (n) => (defined.has(n) ? function () {} : undefined) } };
const sent = [];
const doc = { querySelector: (s) => (s === 'home-assistant' ? { hass: { callService: (d, s2, data) => sent.push([d, s2, data]) } } : null) };
const box = { window: win, document: doc, setTimeout, console, getComputedStyle: () => ({}), localStorage: { getItem: () => null } };
vm.createContext(box);
for (const f of ['00-finder.js', '53-tv-remote.js']) vm.runInContext(read('custom_components/casora/scripts/local/' + f), box);
const T = win._casoraTvRemote, FIND = win.casoraTvRemoteFind;
const eq = (a, b, msg) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b, msg);
assert.ok(T && FIND, 'module and finder load');

// Made-up house: ids say nothing, the platform decides.
const st = (state, a) => ({ state, attributes: a || {} });
const remoteAttrs = (cur, extra) => Object.assign({ activity_list: ['YouTube', 'Netflix', 'Prime Video'], current_activity: cur, supported_features: 4 }, extra || {});
const hass = {
  states: {
    'remote.a1': st('on', remoteAttrs('Netflix')),
    'media_player.a2': st('idle', {}),
    'media_player.a3': st('playing', {}),
    'remote.b1': st('off', remoteAttrs(null)),
    'remote.c1': st('on', {}),
    'media_player.own': st('idle', {}),
  },
  entities: {
    'remote.a1': { device_id: 'd1', platform: 'androidtv_remote' },
    'media_player.a2': { device_id: 'd1', platform: 'androidtv' },
    'media_player.a3': { device_id: 'd1', platform: 'androidtv_remote' },
    'remote.b1': { device_id: 'd2', platform: 'androidtv_remote' },
    'remote.c1': { device_id: 'd3', platform: 'harmony' },
    'remote.x9': { device_id: 'd1', platform: 'androidtv_remote', disabled_by: 'user' },
    'media_player.own': { device_id: 'd9', platform: 'androidtv' },
  },
  devices: { d1: { name: 'Box A', manufacturer: 'NVIDIA', model: 'SHIELD Android TV' }, d2: { name: 'TV B', manufacturer: 'Sony', model: 'BRAVIA 4K' },
    d3: { name: 'Hub' } },
};
const ent = (id) => Object.assign({ entity_id: id }, hass.states[id]);

// Finder.
eq(FIND.remotes(hass), ['remote.a1', 'remote.b1'], 'only androidtv_remote remotes, not disabled ones, not other remotes');
assert.equal(FIND.present(hass), true);
assert.equal(FIND.present({ entities: { 'remote.c1': { platform: 'harmony' } } }), false, 'another remote is not enough');
assert.equal(FIND.isRemote(hass, 'remote.c1'), false);
assert.equal(FIND.adb(hass, 'remote.a1'), 'media_player.a2', 'ADB player on the same device (not the Android TV Remote player)');
assert.equal(FIND.adb(hass, 'remote.b1'), null, 'no ADB player on that device');

// HA 2026.10+: every integration has a device of its own, also for the same TV, so the player is matched by device data.
{
  const mk = (devices, extra) => ({ devices, states: { 'media_player.p1': st('idle'), 'media_player.p2': st('idle') }, entities: Object.assign({
    'remote.r1': { device_id: 'r1', platform: 'androidtv_remote' }, 'media_player.p1': { device_id: 'p1', platform: 'androidtv' } }, extra || {}) });
  const P2 = { 'media_player.p2': { device_id: 'p2', platform: 'androidtv' } };
  const MAC = 'aa:bb:cc:dd:ee:01';
  assert.equal(FIND.adb(mk({ r1: { connections: [['mac', MAC]] }, p1: { connections: [['mac', MAC]] } }), 'remote.r1'), 'media_player.p1', 'two devices, same MAC');
  assert.equal(FIND.adb(mk({ r1: { connections: [['bluetooth', MAC.toUpperCase()]] }, p1: { connections: [['mac', MAC]] } }), 'remote.r1'),
    'media_player.p1', 'HA 2027.1: the remote has its MAC as a Bluetooth connection, in capitals');
  // The remote knows the Bluetooth MAC, ADB the one of LAN/Wi-Fi: maker and model decide, if they fit only one pair.
  const box = (k, mac, maker, model) => ({ connections: [[k, mac]], manufacturer: maker, model });
  const R1 = box('bluetooth', 'AA:BB:CC:DD:EE:02', 'NVIDIA', 'SHIELD Android TV');
  const same = { r1: R1, p1: box('mac', MAC, 'NVIDIA', 'SHIELD Android TV (Android TV)'), p2: box('mac', 'aa:bb:cc:dd:ee:03', 'Sony', 'BRAVIA 4K (Android TV)') };
  assert.equal(FIND.adb(mk(same, P2), 'remote.r1'), 'media_player.p1', 'same maker and model');
  assert.equal(FIND.adb(mk(Object.assign({}, same, { p1: same.p2 })), 'remote.r1'), null, 'another TV is never taken');
  assert.equal(FIND.adb(mk(Object.assign({}, same, { p2: same.p1 }), P2), 'remote.r1'), null, 'two equal players: no guess');
  assert.equal(FIND.adb(mk(Object.assign({}, same, { r2: R1 }), { 'remote.r2': { device_id: 'r2', platform: 'androidtv_remote' } }), 'remote.r1'), null,
    'two equal remotes, one player: no guess');
  assert.equal(FIND.adb(mk(Object.assign({}, same, { p2: Object.assign({}, same.p1, { connections: [['mac', 'aa:bb:cc:dd:ee:02']] }) }), P2), 'remote.r1'),
    'media_player.p2', 'the MAC beats the model');
  assert.equal(FIND.adb(mk({ r1: { connections: [] }, p1: { connections: [] } }), 'remote.r1'), null, 'nothing known: no match');
}

// Tile text and app names.
assert.equal(T.tileState(ent('remote.a1')), 'An · Netflix');
assert.equal(T.tileState(ent('remote.b1')), 'Aus');
assert.equal(T.tileState(Object.assign(ent('remote.a1'), { state: 'unavailable' })), 'Nicht verfügbar');
assert.equal(T.tileState(Object.assign(ent('remote.a1'), { state: 'unknown' })), 'Unbekannt');
assert.equal(T.tileState(null), '', 'entity missing: quiet');
assert.equal(T.tileState(st('on', remoteAttrs('com.netflix.ninja'))), 'An · Netflix', 'a package reads as its app');
assert.equal(T.tileState(st('on', remoteAttrs('com.google.android.apps.tv.launcherx'))), 'An · Startseite', 'the launcher reads as home');
assert.equal(T.tileState(st('on', remoteAttrs('org.example.unknownapp'))), 'An · org.example.unknownapp', 'an unknown package stays as it is');
assert.equal(T.tileState(st('on', remoteAttrs(null))), 'An', 'on without an app');
assert.equal(T.tileState(st('off', remoteAttrs('Netflix'))), 'Aus', 'off: no app');
eq(T.apps(ent('remote.a1')), ['YouTube', 'Netflix', 'Prime Video']);
eq(T.apps(st('on', { activity_list: ['A'], supported_features: 0 })), ['A'], 'a list without the feature still counts');
eq(T.apps(st('on', {})), [], 'no apps');

// Firemote config.
eq(T.firemote(hass, 'remote.a1', {}, 1000), { type: 'custom:firemote-card', entity: 'media_player.a2', device_family: 'nvidia-shield',
  device_type: 'shield-tv-pro-2019', compatibility_mode: 'default', scale: veryScale(1000), android_tv_remote_entity: 'remote.a1' },
  'ADB player as entity, the remote as helper, family from the maker');
function veryScale(vh) { return T.scale(vh); }
assert.ok(T.scale(768) < T.scale(1000) && T.scale(768) >= 45 && T.scale(3000) === 100, 'scale fits the window, 45…100');
assert.equal(T.firemote(hass, 'remote.b1', {}, 1000), null, 'no ADB player: no Firemote');
const own = T.firemote(hass, 'remote.b1', { firemote_entity: 'media_player.own', firemote_family: 'onn', firemote_type: 'onn-full-hd-streaming-stick' }, 900);
eq([own.entity, own.device_family, own.device_type, own.android_tv_remote_entity], ['media_player.own', 'onn', 'onn-full-hd-streaming-stick', 'remote.b1'],
  'Studio fields win');
const fire = T.firemote(hass, 'remote.a1', { firemote_family: 'amazon-fire' }, 900);
eq([fire.device_type, 'android_tv_remote_entity' in fire], ['fire_tv_stick_4k_max_second_gen', false], 'Amazon Fire: no Android TV Remote helper');
assert.equal(T.firemote(hass, 'remote.a1', { firemote_family: 'bogus' }, 900).device_family, 'nvidia-shield', 'an unknown family falls back');
assert.equal(T.firemote(hass, 'remote.a1', { firemote_entity: 'media_player.gone' }, 900).entity, 'media_player.a2', 'a stale Studio player falls back');
const fam = (manufacturer, model) => T.family({ entities: { 'remote.z': { device_id: 'dz' } }, devices: { dz: { manufacturer, model } } }, 'remote.z');
eq([fam('Google', 'Chromecast'), fam('onn', '4K Box'), fam('Xiaomi', 'MIBOX4'), fam('Homatics', 'Box R 4K'), fam('Amazon', 'AFTKA'), fam('Sony', 'BRAVIA')],
  ['chromecast', 'onn', 'xiaomi', 'homatics', 'amazon-fire', 'chromecast'], 'family by maker, Google TV look for the rest');
Object.values(T.TYPES).forEach((t) => assert.match(t, /^[a-z0-9_-]+$/));

// Popup decision.
eq(T.mode(hass, 'remote.a1', {}, false, 900), { kind: 'own', hint: 'install' }, 'no Firemote card: own remote, hint to install');
eq(T.mode(hass, 'remote.b1', {}, true, 900), { kind: 'own', hint: 'adb' }, 'Firemote without ADB player: own remote, hint ADB');
assert.equal(T.mode(hass, 'remote.a1', {}, true, 900).kind, 'firemote', 'Firemote and ADB player: the card');
defined.add('firemote-card');
assert.equal(T.hasCard(), true, 'hasCard reads customElements');
defined.delete('firemote-card');
assert.equal(T.hasCard(), false);

// Popup v3 parts through a recording UI stub.
const calls = [];
win._casoraUI = { stage: (t, o) => { calls.push([t, o]); return 'S:' + t + ':' + (o.html || o.text || ''); }, line: (w, rest) => 'L:' + w + '|' + rest.join(),
  group: (rs, l) => ({ rows: rs, l }), more: () => 'MORE' };
const mounted = [];
win._casoraStageCard = (el, cfg) => mounted.push(cfg);
assert.equal(T.sec('line', { id: 'remote.a1' }, hass.states, hass), 'L:An|Netflix', 'head: state word and app');
assert.equal(T.sec('line', { id: 'remote.b1' }, hass.states, hass), 'L:Aus|');
const cfg = T.firemote(hass, 'remote.a1', {}, 900);
let html = T.sec('stage', { id: 'remote.a1', cfg }, hass.states, hass, {});
assert.equal(calls.pop()[0], 'content', 'Firemote in an S8 stage');
assert.match(html, /data-casora-stage-card=""/, 'the stage has the slot the card is created into');
assert.equal(mounted.pop(), cfg, 'the Firemote config goes to _casoraStageCard');
assert.match(html, new RegExp('min-height:' + Math.round(600 * cfg.scale / 100) + 'px'), 'slot as high as the remote (nothing jumps)');
html = T.sec('stage', { id: 'remote.b1', hint: 'adb' }, hass.states, hass, {});
let [t, o] = calls.pop();
assert.equal(t, 'content');
assert.equal(o.state, null, 'off: the pad stays usable');
const keys = [...html.matchAll(/data-tvr-key="(\w+)"/g)].map((m) => m[1]);
eq(keys, ['up', 'left', 'ok', 'right', 'down', 'back', 'home', 'play', 'voldown', 'mute', 'volup'], 'd-pad with OK, back, home, play/pause, volume');
assert.match(html, /class="tvr" data-casora-nodismiss="">/, "off: keys enabled");
assert.equal((html.match(/aria-label="/g) || []).length, keys.length, 'every key has a name for screen readers');
assert.equal(mounted.length, 0, 'own remote: no card mounted');
hass.states['remote.b1'] = st('unavailable', {});
html = T.sec('stage', { id: 'remote.b1', hint: 'adb' }, hass.states, hass, {});
[t, o] = calls.pop();
assert.equal(o.state, 'na', 'unavailable: stage greyed');
assert.match(html, /class="tvr" data-casora-nodismiss="" aria-disabled="true"/, 'unavailable: keys do nothing');
hass.states['remote.b1'] = st('off', remoteAttrs(null));
T.sec('stage', { id: 'remote.gone' }, hass.states, hass, {});
assert.equal(calls.pop()[0], 'status', 'entity gone: S7 fallback, no TypeError');

// A key press sends the androidtv_remote command; a greyed pad sends nothing.
const keyEl = (k, dis) => ({ getAttribute: (n) => ({ 'data-tvr-ent': 'remote.a1', 'data-tvr-key': k }[n]), closest: () => (dis ? {} : null) });
T.press({ preventDefault() {}, stopPropagation() {} }, keyEl('up'));
T.press(null, keyEl('home'));
T.press(null, keyEl('ok', true));
T.press(null, keyEl('nope'));
eq(sent.splice(0), [['remote', 'send_command', { entity_id: 'remote.a1', command: 'DPAD_UP' }], ['remote', 'send_command', { entity_id: 'remote.a1', command: 'HOME' }]]);
// Touch (#307): a finger tap sends on touchend, the click echo after it is swallowed, a moved finger sends nothing.
const tev = (type, x, y) => ({ type, cancelable: true, preventDefault() {}, stopPropagation() {}, touches: [{ clientX: x, clientY: y }], changedTouches: [{ clientX: x, clientY: y }] });
T.touch(tev('touchstart', 10, 10));
T.press(tev('touchend', 12, 11), keyEl('back'));
T.press(tev('click', 12, 11), keyEl('back'));
T.touch(tev('touchstart', 10, 10));
T.press(tev('touchend', 10, 40), keyEl('down'));
eq(sent.splice(0).map((x) => x[2].command), ['BACK'], 'one command per finger tap, none for a scroll');
eq(T.svc('remote.a1', 'volup'), { domain: 'remote', service: 'send_command', data: { entity_id: 'remote.a1', command: 'VOLUME_UP' } });

// Apps: rows with remote.turn_on activity, the running one highlighted.
let apps = T.sec('apps', { id: 'remote.a1' }, hass.states, hass);
assert.equal(apps.l, 'Apps');
eq(apps.rows.map((r) => [r.label, !!r.active, r.svc.service, r.svc.data.activity]),
  [['YouTube', false, 'turn_on', 'YouTube'], ['Netflix', true, 'turn_on', 'Netflix'], ['Prime Video', false, 'turn_on', 'Prime Video']]);
eq(apps.rows.map((r) => r.value || ''), ['', 'Läuft', ''], 'the running app says so');
hass.states['remote.a1'] = st('on', remoteAttrs('com.amazon.amazonvideo.livingroom'));
apps = T.sec('apps', { id: 'remote.a1' }, hass.states, hass);
eq(apps.rows.filter((r) => r.active).map((r) => r.label), ['Prime Video'], 'a running package matches its app name');
hass.states['remote.a1'] = st('unavailable', remoteAttrs('Netflix'));
apps = T.sec('apps', { id: 'remote.a1' }, hass.states, hass);
assert.ok(apps.rows.every((r) => !r.svc && !r.active), 'unavailable: apps not tappable');
hass.states['remote.a1'] = st('on', remoteAttrs('Netflix', { activity_list: Array.from({ length: 14 }, (_, i) => 'App ' + i) }));
const many = T.sec('apps', { id: 'remote.a1' }, hass.states, hass);
assert.ok(typeof many === 'string' || many.rows, 'many apps');
hass.states['remote.a1'] = st('on', remoteAttrs('Netflix'));
assert.equal(T.sec('apps', { id: 'remote.c1' }, hass.states, hass), '', 'no apps: no section');

// The Firemote row: what is missing, as a ↗ row.
const hi = T.sec('hint', { id: 'remote.a1', hint: 'install' }, hass.states, hass);
eq([hi.l, hi.rows[0].label, /HA-Firemote/.test(hi.rows[0].url)], ['Firemote', 'Volle Fernbedienung mit Firemote', true]);
const ha = T.sec('hint', { id: 'remote.b1', hint: 'adb' }, hass.states, hass);
eq([ha.rows[0].label, /integrations\/androidtv\/$/.test(ha.rows[0].url)], ['Firemote braucht ADB', true]);
assert.equal(T.sec('hint', { id: 'remote.a1' }, hass.states, hass), '', 'Firemote shown: no hint');

// The whole popup: Firemote alone in one column, the own remote with apps and the row right.
const layouts = [];
win._casoraSoftKit = { secCard: (watch, code) => ({ watch, code }), layout: (o) => { layouts.push(o); return o; } };
win._casoraUI.soft = () => true;
let p = T.popup(ent('remote.a1'), hass, {});
eq([p.stage, p.right], ['stage', ['apps', 'hint']], 'no Firemote card: pad left, apps and hint right');
assert.match(p.fields.stage.card.code, /"hint":"install"/);
defined.add('firemote-card');
p = T.popup(ent('remote.a1'), hass, {});
eq([p.right, Object.keys(p.fields)], [[], ['line', 'stage']], 'Firemote: only the card (one column)');
eq(p.fields.stage.card.watch, [], 'the Firemote stage watches nothing (drawn once, the card follows hass)');
assert.match(p.fields.stage.card.code, /"entity":"media_player.a2"/);
p = T.popup(ent('remote.b1'), hass, {});
eq(p.right, ['apps', 'hint'], 'Firemote without ADB player: own remote');
assert.match(p.fields.stage.card.code, /"hint":"adb"/);
win._casoraUI.soft = () => false;
eq(T.popup(ent('remote.a1'), hass, {}).cards[0].type, 'custom:firemote-card', 'other looks: Firemote as it is');
defined.delete('firemote-card');
eq(T.popup(ent('remote.a1'), hass, {}).cards[0], { type: 'entities', entities: ['remote.a1'] }, 'other looks without Firemote: HA row');

// Head switch: the TV on/off through the remote.
const hook = win._casoraHeadSwitchHooks[win._casoraHeadSwitchHooks.length - 1];
const r = hook({ _config: { template: ['casora_tv_remote'] }, _stateObj: { entity_id: 'remote.a1' } }, hass);
eq(r.entities, ['remote.a1']);
const hsCalls = [];
r.toggle(true, ['remote.a1'], { callService: (...a) => hsCalls.push(a) });
r.toggle(false, ['remote.a1'], { callService: (...a) => hsCalls.push(a) });
eq(hsCalls, [['remote', 'turn_off', { entity_id: ['remote.a1'] }], ['remote', 'turn_on', { entity_id: ['remote.a1'] }]]);
assert.equal(hook({ _config: { template: ['casora_light'] }, _stateObj: { entity_id: 'light.x' } }, hass), null, 'other tiles untouched');

// Wiring.
assert.ok(read('custom_components/casora/scripts/casora-local.js').includes("'53-tv-remote'"), 'module in MODULES');
const tpl = JSON.parse(read('dashboards/casora/button_card_templates.json'));
eq(tpl.casora_tv_remote.template, ['casora_entity', 'casora_popup_tv_remote']);
eq([tpl.casora_tv_remote.variables.icon, tpl.casora_tv_remote.variables.mobile_filter_category], ['tv_remote', 'media']);
assert.equal(tpl.casora_tv_remote.icon_tap_action.action, 'toggle', 'the symbol switches the TV');
assert.equal(tpl.casora_tv_remote.icon_tap_action.haptic, 'light');
assert.ok(fs.existsSync(new URL('custom_components/casora/assets/icons/tv_remote.svg', ROOT)), 'own icon');
assert.match(tpl.casora_tv_remote.state_display, /return T \? fit\(T\.tileState\(entity\)\)/);
assert.equal(tpl.casora_popup_tv_remote.tap_action.casora_popup.variant, 'v3');
assert.match(tpl.casora_popup_tv_remote.tap_action.casora_popup.content, /window\._casoraTvRemote\.popup/);
const built = JSON.parse(read('custom_components/casora/panel/casora-templates.json')).templates;
eq([built.casora_tv_remote.template, !!built.casora_popup_tv_remote], [tpl.casora_tv_remote.template, true], 'templates built');
const types = read('custom_components/casora/panel/casora-panel-types.js');
assert.match(types, /id: "casora_tv_remote"[\s\S]{0,400}casoraTvRemoteFind\.present/, 'Studio: only offered with Android TV Remote');
assert.match(types, /"tv_remote",\n/, 'icon in CASORA_EXTRA_ICONS');
assert.match(read('custom_components/casora/panel/casora-panel.js'), /casora_tv_remote: \{ domain: "remote", anchors: [^\n]*casoraTvRemoteFind\.remotes/, 'main entity by platform');
const mod = read('custom_components/casora/scripts/local/53-tv-remote.js');
assert.ok(!/remote\.[a-z0-9_]{3,}/.test(mod.replace(/remote\.(turn_on|turn_off|send_command)/g, '')), 'no entity ids in the module');

// English for every German text the module shows.
const en = JSON.parse(read('custom_components/casora/translations/dashboard/phrases/en.json')).exact;
const texts = new Set(['Fernbedienung', 'Fernbedienung fehlt', 'Apps', 'Firemote', 'Startseite', 'An', 'Aus', 'Nicht verfügbar', 'Unbekannt']);
for (const mm of mod.matchAll(/(?:label|sub|text): '([^']*[a-zäöüß][^']*)'(?! \+)/g)) texts.add(mm[1]);
for (const mm of mod.matchAll(/(?:up|down|left|right|back|home|play|voldown|mute|volup): '([^']+)'/g)) if (!/^(mdi:|[A-Z_]+$)/.test(mm[1])) texts.add(mm[1]);
const miss = [...texts].filter((x) => !(x in en));
eq(miss, [], 'English phrases missing');
console.log('ok tv_remote');
