"""Critical push for hazard detectors (hazard_push.py, #377).

  uv run --python 3.14 --with pytest-homeassistant-custom-component pytest dev/pytest/test_hazard_push.py -q

Covers: detector off → on sends a critical alert to the chosen notify services (iOS critical sound and
interruption level, Android alarm_stream / ttl 0 / priority high); a detector already on before a restart stays
silent, one that was off before the restart and is on after it alarms; back off sends the all-clear with the same
tag after one minute; on again within that minute continues the episode; no recipients, no push; an alarm panel
going to "triggered"; unavailable → on does not alarm.
"""

from __future__ import annotations

from datetime import timedelta

from ha_common import MockConfigEntry

from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util

try:
    from pytest_homeassistant.common import async_fire_time_changed
except ImportError:  # HA 2026.10 and older
    from pytest_homeassistant_custom_component.common import async_fire_time_changed

DOMAIN = "casora"
PHONE = "notify.mobile_app_testphone"
SMOKE = "binary_sensor.kitchen_smoke"


def _entry(hass: HomeAssistant, targets: list[str] | None = None) -> MockConfigEntry:
    opts = {"gefahr_push": targets} if targets is not None else {}
    entry = MockConfigEntry(domain=DOMAIN, title="Casora", data={}, options=opts, version=1, minor_version=2)
    entry.add_to_hass(hass)
    return entry


def _notify(hass: HomeAssistant, name: str = "mobile_app_testphone") -> list[ServiceCall]:
    calls: list[ServiceCall] = []

    async def handler(call: ServiceCall) -> None:
        calls.append(call)

    hass.services.async_register("notify", name, handler)
    return calls


def _smoke(hass: HomeAssistant, state: str, eid: str = SMOKE, cls: str = "smoke") -> None:
    hass.states.async_set(eid, state, {"device_class": cls, "friendly_name": "Kitchen smoke detector"})


async def _start(hass: HomeAssistant, entry: MockConfigEntry):
    from custom_components.casora.hazard_push import HazardPush  # noqa: PLC0415

    p = HazardPush(hass, entry)
    await p.async_start()
    await hass.async_block_till_done()
    return p


def _later(hass: HomeAssistant, seconds: float) -> None:
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=seconds))


async def test_alarm_critical_then_all_clear_same_tag(hass: HomeAssistant) -> None:
    hass.config.language = "de"
    area = ar.async_get(hass).async_create("Küche")
    er.async_get(hass).async_get_or_create("binary_sensor", "test", "smoke1", suggested_object_id="kitchen_smoke")
    er.async_get(hass).async_update_entity(SMOKE, area_id=area.id)
    calls = _notify(hass)
    _smoke(hass, "off")
    p = await _start(hass, _entry(hass, [PHONE]))
    assert calls == []

    _smoke(hass, "on")
    await hass.async_block_till_done()
    assert len(calls) == 1
    alarm = calls[0].data
    assert alarm["title"] == "Rauch erkannt: Küche" and alarm["message"] == "Kitchen smoke detector"
    d = alarm["data"]
    assert d["push"]["interruption-level"] == "critical"
    assert d["push"]["sound"] == {"name": "default", "critical": 1, "volume": 1.0}
    assert d["ttl"] == 0 and d["priority"] == "high" and d["channel"] == "alarm_stream"
    assert d["apns_headers"]["apns-collapse-id"] == d["tag"] and len(d["tag"]) <= 64
    assert d["url"] == d["clickAction"] == "/"

    # Still on (attribute change): no repeat.
    hass.states.async_set(SMOKE, "on", {"device_class": "smoke", "friendly_name": "Kitchen smoke detector", "x": 1})
    await hass.async_block_till_done()
    assert len(calls) == 1

    # Off: the all-clear waits one minute, then replaces the alarm (same tag), not critical.
    _smoke(hass, "off")
    await hass.async_block_till_done()
    assert len(calls) == 1
    _later(hass, 61)
    await hass.async_block_till_done()
    assert len(calls) == 2
    clear = calls[1].data
    assert clear["title"] == "Rauch vorbei: Küche"
    assert clear["message"].startswith("Kitchen smoke detector, ") and " bis " in clear["message"]
    assert clear["data"]["tag"] == d["tag"] and clear["data"]["apns_headers"]["apns-collapse-id"] == d["tag"]
    assert "push" not in clear["data"] and "channel" not in clear["data"] and "ttl" not in clear["data"]
    assert p.episodes == {}
    p.stop()


async def test_flapping_continues_episode(hass: HomeAssistant) -> None:
    calls = _notify(hass)
    _smoke(hass, "off")
    p = await _start(hass, _entry(hass, [PHONE]))
    _smoke(hass, "on")
    await hass.async_block_till_done()
    _smoke(hass, "off")
    await hass.async_block_till_done()
    _later(hass, 30)
    _smoke(hass, "on")  # back within the minute: same episode, no second alarm
    await hass.async_block_till_done()
    _later(hass, 120)
    await hass.async_block_till_done()
    assert len(calls) == 1
    _smoke(hass, "off")
    await hass.async_block_till_done()
    _later(hass, 200)
    await hass.async_block_till_done()
    assert len(calls) == 2 and calls[1].data["data"]["tag"] == calls[0].data["data"]["tag"]
    p.stop()


async def test_restart_with_detector_already_on_stays_silent(hass: HomeAssistant, hass_storage) -> None:
    from custom_components.casora.hazard_push import STORE_KEY  # noqa: PLC0415

    # Before the restart the detector was on (episode open); after it, it comes back on.
    hass_storage[STORE_KEY] = {"version": 1, "minor_version": 1, "key": STORE_KEY,
                               "data": {"known": {SMOKE: True},
                                        "episodes": {SMOKE: {"start": dt_util.utcnow().isoformat(), "end": None,
                                                             "kind": "smoke"}}}}
    calls = _notify(hass)
    p = await _start(hass, _entry(hass, [PHONE]))
    hass.states.async_set(SMOKE, "unavailable", {"device_class": "smoke"})
    await hass.async_block_till_done()
    _smoke(hass, "on")
    await hass.async_block_till_done()
    assert calls == []
    # Its all-clear still comes once it goes off.
    _smoke(hass, "off")
    await hass.async_block_till_done()
    _later(hass, 61)
    await hass.async_block_till_done()
    assert len(calls) == 1 and "push" not in calls[0].data["data"]
    p.stop()


async def test_first_sight_on_stays_silent(hass: HomeAssistant) -> None:
    # Nothing known about the detector (new install or first start): already on is no alarm.
    calls = _notify(hass)
    _smoke(hass, "on")
    p = await _start(hass, _entry(hass, [PHONE]))
    hass.states.async_set(SMOKE, "unavailable", {"device_class": "smoke"})
    await hass.async_block_till_done()
    _smoke(hass, "on")
    await hass.async_block_till_done()
    assert calls == []
    p.stop()


async def test_off_before_restart_on_after_alarms(hass: HomeAssistant, hass_storage) -> None:
    from custom_components.casora.hazard_push import STORE_KEY  # noqa: PLC0415

    hass_storage[STORE_KEY] = {"version": 1, "minor_version": 1, "key": STORE_KEY,
                               "data": {"known": {SMOKE: False}, "episodes": {}}}
    calls = _notify(hass)
    _smoke(hass, "on")  # turned on while Home Assistant was down
    p = await _start(hass, _entry(hass, [PHONE]))
    assert len(calls) == 1 and calls[0].data["data"]["push"]["interruption-level"] == "critical"
    p.stop()


async def test_unavailable_to_on_needs_known_off(hass: HomeAssistant) -> None:
    calls = _notify(hass)
    _smoke(hass, "off")
    p = await _start(hass, _entry(hass, [PHONE]))
    # Drops off the network and comes back on: the last real state was off, so it alarms.
    hass.states.async_set(SMOKE, "unavailable", {"device_class": "smoke"})
    await hass.async_block_till_done()
    _smoke(hass, "on")
    await hass.async_block_till_done()
    assert len(calls) == 1
    p.stop()


async def test_no_recipients_no_push(hass: HomeAssistant) -> None:
    calls = _notify(hass)
    _smoke(hass, "off")
    p = await _start(hass, _entry(hass))
    _smoke(hass, "on")
    await hass.async_block_till_done()
    _smoke(hass, "off")
    await hass.async_block_till_done()
    _later(hass, 61)
    await hass.async_block_till_done()
    assert calls == []
    p.stop()


async def test_other_device_classes(hass: HomeAssistant) -> None:
    hass.config.language = "en"
    calls = _notify(hass)
    for eid, cls in (("binary_sensor.gas", "gas"), ("binary_sensor.co", "carbon_monoxide"),
                     ("binary_sensor.leak", "moisture"), ("binary_sensor.door", "door")):
        hass.states.async_set(eid, "off", {"device_class": cls, "friendly_name": eid})
    p = await _start(hass, _entry(hass, [PHONE]))
    for eid, cls in (("binary_sensor.gas", "gas"), ("binary_sensor.co", "carbon_monoxide"),
                     ("binary_sensor.leak", "moisture"), ("binary_sensor.door", "door")):
        hass.states.async_set(eid, "on", {"device_class": cls, "friendly_name": eid})
    await hass.async_block_till_done()
    titles = sorted(c.data["title"] for c in calls)
    assert titles == ["Carbon monoxide detected: binary_sensor.co", "Gas detected: binary_sensor.gas",
                      "Water detected: binary_sensor.leak"]
    p.stop()


async def test_tamper_is_an_ordinary_message(hass: HomeAssistant) -> None:
    """#369: a doorbell or sensor somebody opens is reported, but never with the critical alarm sound."""
    hass.config.language = "en"
    calls = _notify(hass)
    eid = "binary_sensor.doorbell_tamper"
    hass.states.async_set(eid, "off", {"device_class": "tamper", "friendly_name": "Doorbell"})
    p = await _start(hass, _entry(hass, [PHONE]))
    hass.states.async_set(eid, "on", {"device_class": "tamper", "friendly_name": "Doorbell"})
    await hass.async_block_till_done()
    assert [c.data["title"] for c in calls] == ["Tampering detected: Doorbell"]
    d = calls[0].data["data"]
    assert d["push"] == {"interruption-level": "time-sensitive"} and "channel" not in d
    p.stop()


async def test_alarm_panel_triggered(hass: HomeAssistant) -> None:
    hass.config.language = "en"
    calls = _notify(hass)
    panel = "alarm_control_panel.house"
    hass.states.async_set(panel, "armed_away", {"friendly_name": "House alarm"})
    p = await _start(hass, _entry(hass, [PHONE]))
    hass.states.async_set(panel, "pending", {"friendly_name": "House alarm"})
    await hass.async_block_till_done()
    assert calls == []
    hass.states.async_set(panel, "triggered", {"friendly_name": "House alarm"})
    await hass.async_block_till_done()
    assert len(calls) == 1
    assert calls[0].data["title"] == "Alarm triggered: House alarm"
    assert calls[0].data["data"]["channel"] == "alarm_stream"
    hass.states.async_set(panel, "disarmed", {"friendly_name": "House alarm"})
    await hass.async_block_till_done()
    _later(hass, 61)
    await hass.async_block_till_done()
    assert len(calls) == 2 and calls[1].data["title"] == "Alarm over: House alarm"
    assert calls[1].data["message"].startswith("House alarm, ") and " to " in calls[1].data["message"]
    p.stop()


async def test_past_alarms_kept_for_the_bell(hass: HomeAssistant, hass_ws_client, hass_storage) -> None:
    """No recipients, no browser open: the alarm of the night is still known in the morning, also after a restart."""
    from homeassistant.setup import async_setup_component  # noqa: PLC0415

    from custom_components.casora import hazard_push as hp  # noqa: PLC0415

    assert await async_setup_component(hass, "websocket_api", {})
    entry = _entry(hass)
    _smoke(hass, "off")
    p = await hp.async_start(hass, entry)
    hass.data[DOMAIN]["hazard_push"] = p
    client = await hass_ws_client(hass)
    await client.send_json_auto_id({"type": "casora/past_alarms/subscribe"})
    assert (await client.receive_json())["success"]
    assert (await client.receive_json())["event"] == {"alarms": []}
    _smoke(hass, "on")
    await hass.async_block_till_done()
    on = hass.states.get(SMOKE).last_changed.isoformat()
    _smoke(hass, "off")
    await hass.async_block_till_done()
    off = hass.states.get(SMOKE).last_changed.isoformat()
    _later(hass, 61)
    await hass.async_block_till_done()
    want = [{"entity": SMOKE, "kind": "smoke", "start": on, "end": off}]
    assert (await client.receive_json())["event"] == {"alarms": want}
    hass.bus.async_fire("homeassistant_final_write")
    await hass.async_block_till_done()
    p.stop()
    again = await _start(hass, entry)
    assert again.past() == want
    # Older than 30 days: gone; never more than 20.
    again.ended = [{**want[0], "end": (dt_util.utcnow() - timedelta(days=31)).isoformat()}] + want * 25
    assert len(again.past()) == hp.ENDED_MAX and all(x == want[0] for x in again.past())
    again.stop()


async def test_past_alarms_only_of_readable_entities(hass: HomeAssistant, hass_ws_client, hass_read_only_access_token,
                                                     hass_read_only_user) -> None:
    from homeassistant.setup import async_setup_component  # noqa: PLC0415

    from custom_components.casora import hazard_push as hp  # noqa: PLC0415

    assert await async_setup_component(hass, "websocket_api", {})
    p = await hp.async_start(hass, _entry(hass))
    hass.data[DOMAIN]["hazard_push"] = p
    now = dt_util.utcnow().isoformat()
    p.ended = [{"entity": SMOKE, "kind": "smoke", "start": now, "end": now}]
    hass_read_only_user.mock_policy({"entities": {"domains": {"light": True}}})
    client = await hass_ws_client(hass, hass_read_only_access_token)
    await client.send_json_auto_id({"type": "casora/past_alarms/subscribe"})
    assert (await client.receive_json())["success"]
    assert (await client.receive_json())["event"] == {"alarms": []}
    p.stop()


async def test_texts_in_every_language_without_dashes() -> None:
    from custom_components.casora.hazard_push import KINDS, TEXT  # noqa: PLC0415
    from custom_components.casora.live_activity import LANGS  # noqa: PLC0415

    assert set(TEXT) == set(LANGS)
    for lang, t in TEXT.items():
        assert set(t) == {*KINDS, "span"}, lang
        flat = [x for v in t.values() for x in (v if isinstance(v, tuple) else (v,))]
        assert not any("–" in x or "—" in x for x in flat), lang
        assert all("{n}" in x for k in KINDS for x in t[k]), lang
