// #266 (#281): a garage door that only opens and closes (supported_features 3, no SET_POSITION = 4) opened the blind
// popup: a position dial and the moons Auf · Zu sent cover.set_cover_position, and HA answered „Entity … does not
// support action cover.set_cover_position“. Now a cover without feature 4 gets no position control and no percent:
// Auf / Zu send cover.open_cover / cover.close_cover. In a mixed group only the covers that can be positioned are
// positioned. Both popup copies, v3 and the older look. Popup evaluated with stand-ins.
//   node dev/unit/cover_popup_no_position.mjs
// @deckt: dashboards/casora/button_card_templates.json#casora_popup_cover,casora_cover
import fs from 'node:fs';
import assert from 'node:assert/strict';

const tpl = JSON.parse(fs.readFileSync(new URL('../../dashboards/casora/button_card_templates.json', import.meta.url), 'utf8'));

// Every service a popup offers, wherever it sits (stage, moons, slider, segments).
const svcsIn = (o, out = []) => {
  if (!o || typeof o !== 'object') return out;
  if (typeof o.domain === 'string' && typeof o.service === 'string') out.push(o);
  for (const v of Object.values(o)) svcsIn(v, out);
  return out;
};
const ids = (s) => [].concat((s.target && s.target.entity_id) || (s.data && s.data.entity_id) || []);

for (const name of ['casora_popup_cover', 'casora_cover']) {
  const src = tpl[name].tap_action.casora_popup.content.trim().replace(/^\[\[\[/, '').replace(/\]\]\]$/, '');
  for (const variant of ['v3', 'a']) {
    let seen = [];
    const any = () => '';
    const rec = (kind) => (...a) => { seen.push({ kind, a }); return kind.toUpperCase(); };
    const UI = new Proxy({ stage: (t, o) => { seen.push({ kind: 'stage', t, a: [o] }); return 'STAGE'; },
      slider: rec('slider'), segments: rec('segments'), soft: () => true, group: () => 'GROUP', label: (t) => t,
      popupNames: () => (x) => x }, { get: (o, k) => (k in o ? o[k] : any) });
    const window = { _casoraUI: UI, innerWidth: 1200,
      casoraCoverControls: (S, L, v) => ({ shown: (x) => x, flip: false, attr: 'current_position', open: 'Auf', close: 'Zu',
        shade: 50, shadeText: 'Beschatten 50 %', scope: '', closedWord: '' }),
      casoraCoverRowWords: (W) => W, casoraCoverKind: () => ({ key: 'garage', label: 'Garagentore', open: 'a', closed: 'b' }) };
    const localStorage = { getItem: () => variant };
    const run = (states, variables, entity = null) => {
      seen = [];
      new Function('window', 'localStorage', 'states', 'hass', 'variables', 'entity', 'user', src)(
        window, localStorage, states, { entities: {} }, variables, entity, {});
      return { all: svcsIn(seen.map((x) => x.a)), seen };
    };
    const tag = `${name} (${variant})`;
    const garage = (state) => ({ state, attributes: { supported_features: 3, device_class: 'garage' } });
    const blind = (state, pos) => ({ state, attributes: { current_position: pos, supported_features: 15 } });

    // The reported door alone: open / close only, never a position, never a percent dial.
    let r = run({ 'cover.qa_garage': garage('closed') }, {}, { entity_id: 'cover.qa_garage' });
    assert.ok(!r.all.some((s) => s.service === 'set_cover_position'), tag + ': no set_cover_position for a cover without feature 4 '
      + JSON.stringify(r.all.filter((s) => s.service === 'set_cover_position')));
    assert.ok(r.all.some((s) => s.service === 'open_cover' && ids(s).includes('cover.qa_garage')), tag + ': Auf sends open_cover');
    assert.ok(r.all.some((s) => s.service === 'close_cover' && ids(s).includes('cover.qa_garage')), tag + ': Zu sends close_cover');
    assert.ok(!r.seen.some((x) => x.kind === 'slider' || (x.kind === 'stage' && x.t === 'position')), tag + ': no position control');

    // A mixed group: the blind is positioned, the door never gets set_cover_position.
    r = run({ 'cover.qa_garage': garage('open'), 'cover.qa_blind': blind('open', 40) }, { covers: ['cover.qa_garage', 'cover.qa_blind'] });
    for (const s of r.all.filter((x) => x.service === 'set_cover_position' || x.service === 'set_cover_tilt_position')) {
      assert.ok(!ids(s).includes('cover.qa_garage'), tag + ': mixed group, the door is never positioned ' + JSON.stringify(s));
    }
    assert.ok(r.all.some((s) => s.service === 'set_cover_position' && ids(s).includes('cover.qa_blind')), tag + ': the blind keeps its position control');
    for (const svc of ['open_cover', 'close_cover']) {
      assert.ok(r.all.some((s) => s.service === svc && ids(s).includes('cover.qa_garage') && ids(s).includes('cover.qa_blind')),
        tag + ': mixed group, ' + svc + ' moves both');
    }

    // Blinds with a position: unchanged, Auf / Zu are positions 100 / 0.
    r = run({ 'cover.qa_blind': blind('open', 40) }, {}, { entity_id: 'cover.qa_blind' });
    const pos = r.all.filter((s) => s.service === 'set_cover_position' && s.data && 'position' in s.data).map((s) => s.data.position);
    assert.ok(pos.includes(100) && pos.includes(0), tag + ': a blind still opens to 100 and closes to 0');
    assert.ok(!r.all.some((s) => s.service === 'open_cover' || s.service === 'close_cover'), tag + ': a blind keeps set_cover_position');
  }
}
console.log('cover_popup_no_position: ok');
