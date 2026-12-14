// Arm guard: an arm command without a code on a panel that needs one sends nothing, answers like a cancelled
// Arm warning (no HA error) and opens that panel's alarm popup, where the code is typed. With a code, with
// code_arm_required false, or without code_format the call goes out unchanged.
//   node dev/unit/alarm_arm_code.mjs
// @deckt: custom_components/casora/scripts/casora-core.js#guard
import assert from 'node:assert/strict';
import { armEnv } from './lib/arm_warning_env.mjs';

const { w, set } = armEnv();
set('alarm_control_panel.code', 'disarmed', { code_format: 'number', code_arm_required: true });
set('alarm_control_panel.default_req', 'disarmed', { code_format: 'number' });
set('alarm_control_panel.disarm_only', 'disarmed', { code_format: 'number', code_arm_required: false });
set('alarm_control_panel.nocode', 'disarmed', {});

const sent = [], opened = [];
w._casoraLovelaceCfg = () => ({ views: [] });
w.casoraPopup = { moreInfo: (id) => opened.push(id) };
const conn = { sendMessagePromise: (m) => { sent.push(m); return Promise.resolve({ sent: true }); } };
w.__casoraArmGuard(conn);

const arm = async (id, data = {}) => {
  sent.length = 0; opened.length = 0;
  const r = await conn.sendMessagePromise({ type: 'call_service', domain: 'alarm_control_panel', service: 'alarm_arm_home',
    service_data: data, target: { entity_id: id } });
  return { r, sent: sent.length, opened: opened.slice() };
};

let o = await arm('alarm_control_panel.code');
assert.deepEqual([o.sent, o.opened], [0, ['alarm_control_panel.code']], 'no code: nothing sent, popup opened');
assert.equal(o.r.casora_cancelled, true, 'answers like a cancelled Arm warning');
o = await arm('alarm_control_panel.default_req');
assert.deepEqual([o.sent, o.opened], [0, ['alarm_control_panel.default_req']], 'code_arm_required missing counts as required');
o = await arm('alarm_control_panel.code', { code: '1234' });
assert.deepEqual([o.sent, o.opened], [1, []], 'with a code: sent');
o = await arm('alarm_control_panel.disarm_only');
assert.deepEqual([o.sent, o.opened], [1, []], 'code_arm_required false: sent');
o = await arm('alarm_control_panel.nocode');
assert.deepEqual([o.sent, o.opened], [1, []], 'no code_format: sent');
// Hold menu (22-halten.js) marks its own Arm warning: without a code the popup opens and the mark is cleared,
// so an arm from the popup within 1.5 s still shows the Arm warning once.
w._casoraArmAsked = Date.now();
o = await arm('alarm_control_panel.code');
assert.deepEqual([o.sent, o.opened], [0, ['alarm_control_panel.code']], 'hold menu mark, no code: nothing sent, popup opened');
assert.equal(w._casoraArmAsked, 0, 'hold menu mark, no code: mark cleared');
w._casoraArmAsked = Date.now();
o = await arm('alarm_control_panel.code', { code: '1234' });
assert.deepEqual([o.sent, o.opened], [1, []], 'hold menu mark, with a code: sent without the Arm warning');
console.log('alarm_arm_code: ok');
