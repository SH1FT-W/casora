// Arm guard: Home Assistant refuses an arm command without a code (code_arm_required) – the panel's popup opens, where the
// code is typed, and the caller sees a cancelled command, no error. Every command goes out first: a panel with a default
// code (entity option) says in its attributes that it needs one and arms without. Other errors reach the caller.
//   node dev/unit/alarm_arm_code.mjs
// @deckt: custom_components/casora/scripts/casora-core.js#guard
import assert from 'node:assert/strict';
import { armEnv } from './lib/arm_warning_env.mjs';

const { w, set } = armEnv();
const CODE = { code_format: 'number', code_arm_required: true };
['code', 'default_code', 'broken'].forEach((n) => set('alarm_control_panel.' + n, 'disarmed', CODE));
set('alarm_control_panel.nocode', 'disarmed', {});

const sent = [], opened = [];
w._casoraLovelaceCfg = () => ({ views: [] });
w.casoraPopup = { moreInfo: (id) => opened.push(id) };
// Home Assistant's answer: the error as the WebSocket sends it.
const conn = { sendMessagePromise: (m) => {
  sent.push(m);
  const id = m.target.entity_id;
  if (id === 'alarm_control_panel.code' && !m.service_data.code) return Promise.reject({ code: 'service_validation_error', translation_key: 'code_arm_required', translation_domain: 'alarm_control_panel', message: 'x' });
  if (id === 'alarm_control_panel.broken') return Promise.reject({ code: 'home_assistant_error', message: 'offline' });
  return Promise.resolve({ sent: true });
} };
w.__casoraArmGuard(conn);

const arm = async (id, data = {}) => {
  sent.length = 0; opened.length = 0;
  let r = null, err = null;
  try { r = await conn.sendMessagePromise({ type: 'call_service', domain: 'alarm_control_panel', service: 'alarm_arm_home', service_data: data, target: { entity_id: id } }); } catch (e) { err = e; }
  return { r, err, sent: sent.length, opened: opened.slice() };
};

let o = await arm('alarm_control_panel.code');
assert.deepEqual([o.sent, o.opened, o.err], [1, ['alarm_control_panel.code'], null], 'refused for the missing code: popup, no error');
assert.equal(o.r.casora_cancelled, true, 'answers like a cancelled Arm warning');
o = await arm('alarm_control_panel.default_code');
assert.deepEqual([o.sent, o.opened, o.r], [1, [], { sent: true }], 'default code: arms, no popup');
o = await arm('alarm_control_panel.code', { code: '1234' });
assert.deepEqual([o.sent, o.opened, o.r], [1, [], { sent: true }], 'with a code: sent');
o = await arm('alarm_control_panel.nocode');
assert.deepEqual([o.sent, o.opened], [1, []], 'no code needed: sent');
o = await arm('alarm_control_panel.broken');
assert.deepEqual([o.opened, o.err && o.err.message], [[], 'offline'], 'another error reaches the caller');
// After the hold menu's own question (22-halten.js) the same.
w._casoraArmAsked = Date.now();
o = await arm('alarm_control_panel.code');
assert.deepEqual([o.sent, o.opened, w._casoraArmAsked], [1, ['alarm_control_panel.code'], 0], 'hold menu: popup, mark cleared');
console.log('alarm_arm_code: ok');
