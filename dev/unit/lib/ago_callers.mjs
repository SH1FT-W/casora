// Every place that says "how long ago", loaded as it stands in the source, with the shared clock under it.
//   loadAgoCallers(clock, root) → { callers, minutes: { name: (ms) => text } }
// minutes: the places that say the age under an hour only, and a clock time („seit 14:42“) from then on.
// clock: { now } in epoch ms, read at every call. root: the tree to read (default: this one). The older design's
// wrappers take a time string, a number or a Date; every caller here takes the event's epoch ms.
import fs from 'node:fs';
import assert from 'node:assert/strict';

const HERE = new URL('../../../', import.meta.url);

// The code from `head` to the `;` (or, for a method, the closing brace) that ends it. Strings and comments are skipped.
export function statement(src, head, from = 0, method = false) {
  const a = src.indexOf(head, from);
  assert.ok(a >= 0, head);
  let depth = 0;
  for (let i = a; i < src.length; i++) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '/') i = src.indexOf('\n', i);
    else if (c === '/' && src[i + 1] === '*') i = src.indexOf('*/', i) + 1;
    else if (c === "'" || c === '"' || c === '`') { while (src[++i] !== c) if (src[i] === '\\') i++; }
    else if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') { depth--; if (method && c === '}' && !depth) return src.slice(a, i + 1); }
    else if (c === ';' && !depth && !method) return src.slice(a, i + 1);
  }
  throw new Error('no end: ' + head);
}

export function loadAgoCallers(clock, root = HERE) {
  const read = (p) => fs.readFileSync(new URL(p, root), 'utf8');
  const script = (f) => read('custom_components/casora/scripts/' + f);
  const core = script('casora-core.js');
  const templates = JSON.parse(read('dashboards/casora/button_card_templates.json'));
  const RealDate = Date;
  class FakeDate extends RealDate {
    constructor(...a) { super(...(a.length ? a : [clock.now])); }
    static now() { return clock.now; }
  }
  const window = {};
  const run = (code, ...names) => new Function('window', 'Date', ...names, code)(window, FakeDate);
  new Function('window', 'document', 'Date', script('casora-time.js'))(window, { querySelector: () => null }, FakeDate);
  run(core.slice(core.indexOf('// casora-clock:begin'), core.indexOf('// casora-clock:end')));
  run(core.slice(core.indexOf('  function ago('), core.indexOf('  var ALARM_WORD = ')));
  run(statement(core, 'window.casoraAgoMin = function'));
  if (core.includes('window.casoraDaysAgo = function')) run(statement(core, 'window.casoraDaysAgo = function'));

  const iso = (ms) => new RealDate(ms).toISOString();
  const callers = {};
  // A function declared in `src` as `head…;`, handed the event time the way that place takes it.
  const fn = (name, src, head, arg = iso, from = 0) => {
    const f = run('var F = {}, KL = {}, C = {};\n' + statement(src, head, from) + '\nreturn ' + head.match(/(?:var|const) (\w+)|^([\w.]+)/).slice(1).find(Boolean) + ';');
    callers[name] = (ms) => f(arg(ms));
  };
  const number = (ms) => ms;

  const devices = script('local/02-devices.js');
  fn('devices aquarium', devices, 'const ago = (ts) =>');
  fn('devices appliances', devices, 'var ago = function (d)', (ms) => new RealDate(ms));

  const popups = script('local/03-popups.js');
  let n = 0;
  for (const m of popups.matchAll(/var (ago|agoMs) = function/g)) {
    n++;
    fn('popups ' + n, popups, `var ${m[1]} = function`, m[1] === 'ago' ? iso : number, m.index);
  }
  assert.equal(n, 10, 'relative times in 03-popups.js');

  const nav = script('local/04-navigation.js');
  fn('navigation scenes badge', nav, 'var ago = function (ts)');
  const sceneAgo = new Function('window', 'Date', 'return { ' + statement(nav, '_sceneAgo(id)', 0, true) + ' };')(window, FakeDate)._sceneAgo;
  callers['navigation scene sheet'] = (ms) => sceneAgo.call({ _hass: { states: { s: { state: iso(ms) } } } }, 's');

  fn('ventilation', script('local/05-standard-medien.js'), 'var ago = function (ts)');
  fn('soft more', script('local/05-weich-mehr.js'), 'var ago = function (ts)');
  fn('soft compact', script('local/08-weich-kompakt.js'), 'var ago = function (ts)');
  fn('soft scenes', script('local/08-weich-szenen.js'), 'var ago = function (ts)');

  const frigate = script('local/23-frigate.js');
  fn('frigate', frigate, 'F.ago = function', number);
  const frigateShort = run('var F = {};\n' + statement(frigate, 'F.ago = function') + '\nreturn F.ago;');
  callers['frigate short'] = (ms) => frigateShort(ms, undefined, true);
  fn('doorbell', script('local/24-klingel.js'), 'KL.ago = function', number);
  fn('camera events', script('local/47-media-extra.js'), 'C.ago = function', number);

  // The templates keep their code as strings, popups a second level deep.
  const code = (s) => s.replace(/\\n/g, '\n');
  for (const name of ['casora_badge_scene', 'casora_badge_scene_group']) {
    fn(name, code(templates[name].name), 'const rel = (iso) =>');
  }
  for (const name of ['casora_popup_network', 'casora_popup_updates']) {
    fn(name, code(templates[name].tap_action.casora_popup.content), 'const ago = (ts) =>');
  }
  const sceneSrc = code(templates.casora_scene_core.variables.casora_scene_core_guard.value);
  const last = sceneSrc.includes('const last = this.lastActive') ? statement(sceneSrc, 'const last = this.lastActive') : '';
  const scene = last + statement(sceneSrc, 'const ago = ');
  const sceneCore = new Function('window', 'Date', 'sceneId', 'states', scene + '\nreturn ago;');
  callers.casora_scene_core = (ms) => sceneCore.call({ lastActive: () => ms }, window, FakeDate, 's', {});

  const co = run('var ago;\n' + statement(script('local/42-co.js'), 'ago = function (t') + '\nreturn ago;');
  callers['CO detector'] = (ms) => co(ms, clock.now);

  const minutes = {};
  for (const [name, v, out] of [['casora_media', 'gT', 'gSince'], ['casora_switch', 'lc', 'since']]) {
    const src = code(templates[name].tap_action.casora_popup.content);
    const a = src.indexOf('const m = (window.casoraAgoMin', src.indexOf(`isFinite(${v})`));
    assert.ok(a > 0, name);
    const body = src.slice(a, src.indexOf(statement(src, out + ' = ', a), a)) + statement(src, out + ' = ', a);
    const f = new Function('window', 'Date', v, `let ${out} = null;\n${body}\nreturn ${out};`);
    minutes[name] = (ms) => f(window, FakeDate, ms);
  }
  window.casoraSinceMs = (cur) => cur.ms;
  const since = run('return { ' + statement(core, '_sinceText(cur) {', 0, true) + ' };')._sinceText;
  minutes['popup head'] = (ms) => since({ ms });
  const meter = run('var F = {};\n' + statement(script('local/50-smart-meter.js'), 'var ago = function (t') + '\nreturn ago;');
  minutes['smart meter'] = (ms) => meter(ms);

  return { window, callers, minutes };
}
