"""A made-up Google TV box with HA's Android TV Remote integration (community card "TV remote", card request #269).

HA's androidtv_remote gives the TV a remote entity: on/off, activity_list (the apps named in the integration's
options), current_activity (that app's name, else the running package) and supported_features ACTIVITY (4)
(homeassistant/components/androidtv_remote/remote.py). The box also has the Android Debug Bridge integration's media
player (platform androidtv) on the same device, the entity the Firemote card drives. Both are registered under those
platforms (registry_platform) with their states written directly; no androidtv integration is loaded.

setup() answers the remote's services the popup calls (call_service event, as smart_heating.py): remote.turn_on (with
an activity: that app runs), remote.turn_off and remote.send_command (HOME returns to the launcher; the last command is
kept in the attribute casora_mock_last_command for the regress test). Names and model are invented.
"""
from __future__ import annotations

DEV = "teststreamer"
REMOTE = f"remote.{DEV}"
PLAYER = f"media_player.{DEV}_adb"
APPS = ["YouTube", "Netflix", "Prime Video", "Spotify"]
LAUNCHER = "com.google.android.apps.tv.launcherx"


def _e(eid, state, attrs, name, platform, key=None):
    return {"entity_id": eid, "state": state, "attributes": {"friendly_name": name, **attrs}, "platform": "casora_mock",
            "device": DEV, "area": None, "original_name": None, "name": None, "icon": None, "device_class": None,
            "unit": None, "hidden": False, "translation_key": key, "entity_category": None,
            "registry_platform": platform, "unique_id": f"tvr_mock_{eid.split('.', 1)[1]}"}


def _remote_attrs(activity: str | None) -> dict:
    return {"activity_list": list(APPS), "current_activity": activity, "supported_features": 4}


def extra(now) -> dict:
    ents = [
        _e(REMOTE, "on", _remote_attrs("Netflix"), "Teststreamer", "androidtv_remote"),
        _e(PLAYER, "idle", {"source_list": [], "supported_features": 22961, "adb_response": None, "hdmi_input": None},
           "Teststreamer ADB", "androidtv"),
    ]
    return {
        "devices": [{"key": DEV, "name": "Teststreamer", "manufacturer": "Streamwerk", "model": "Stream Box 4K", "area": None}],
        "entities": ents,
    }


def setup(hass, mock) -> None:
    from homeassistant.core import callback

    def ours(data: dict) -> bool:
        ids = data.get("entity_id") or []
        ids = [ids] if isinstance(ids, str) else list(ids)
        return REMOTE in ids

    @callback
    def called(event) -> None:
        d = event.data
        if d.get("domain") != "remote":
            return
        data = d.get("service_data") or {}
        if not ours(data):
            return
        svc = d.get("service")
        if svc == "turn_on":
            act = data.get("activity")
            cur = (hass.states.get(REMOTE).attributes or {}).get("current_activity") if hass.states.get(REMOTE) else None
            mock.set(REMOTE, "on", current_activity=act or cur or LAUNCHER)
            mock.set(PLAYER, "playing" if act else "idle")
        elif svc == "turn_off":
            mock.set(REMOTE, "off")
            mock.set(PLAYER, "off")
        elif svc == "send_command":
            cmd = data.get("command")
            cmd = cmd[0] if isinstance(cmd, list) and cmd else cmd
            extra = {"current_activity": LAUNCHER} if cmd == "HOME" else {}
            mock.set(REMOTE, None, casora_mock_last_command=str(cmd), **extra)

    async def reset(call) -> None:
        mock.set(REMOTE, "on", **_remote_attrs("Netflix"), casora_mock_last_command="")
        mock.set(PLAYER, "idle")

    hass.bus.async_listen("call_service", called)
    hass.services.async_register("casora_mock", "tv_remote_reset", reset)
