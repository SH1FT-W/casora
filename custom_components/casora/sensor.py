"""Ergebnis-Sensoren der Casora-KI (gleiche Attribute wie die früheren Template-Sensoren).

Die Sensoren hören auf dieselben Events (casora_*_result) und heißen wie bisher
(sensor.casora_energie_coach …), damit Dashboard und Popups unverändert bleiben.
Laufen alte Casora-Pakete noch, hören die Sensoren zusätzlich auf deren Events.
"""

from __future__ import annotations

import re
from typing import Any

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import EntityCategory
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.restore_state import RestoreEntity
from homeassistant.util import dt as dt_util

from .const import DOMAIN
from .ai_jobs import AI_MCP, LOST
from .ki import FEATURES, LEGACY, LEGACY_UPDATE_EVENTS, OPT_AI, OPT_AI_WEB, OPT_PLAN_UPDATE

# Features that ask the AI with web search (ki.py: ai_entity(web=True)).
WEB_FEATURES = ("update", "rezept")
_KEYED = ("kameras", "pflanzen", "becken", "analysen")


def lost_jobs(attrs: dict[str, Any]) -> dict[str, Any]:
    """After a restart a job for your own assistant is gone (ai_jobs.py keeps them in memory only):
    a restored "running" becomes an error instead of waiting forever."""
    out = dict(attrs)
    if out.get("status") == "running":
        out["status"] = "error"
        out["fehler"] = LOST
    for key in _KEYED:
        items = out.get(key)
        if isinstance(items, list):
            out[key] = [{**it, "status": "error", "error": LOST} if isinstance(it, dict) and it.get("status") == "running"
                        else it for it in items]
    return out


def _cut(value: Any, n: int) -> str:
    s = "" if value is None else str(value)
    return s if len(s) <= n else s[: n - 1].rstrip() + "…"


# A clause of the recipe reason about the AI's own search (link, URL, web search) – process talk, not a reason
# (owner 11.12.2026: „…; ein geprüfter Cookidoo-Link konnte nicht gefunden werden.“ stood under the idea).
_SEARCH_TALK = re.compile(r"link|\burl\b|web.?such|web.?search|internetsuche", re.IGNORECASE)


def _reason(value: Any) -> str:
    """The recipe's reason without clauses about the search; unchanged when there is none."""
    s = "" if value is None else str(value).strip()
    parts = re.split(r"(?<=[.;!?])\s+", s)
    keep = [p for p in parts if not _SEARCH_TALK.search(p)]
    if len(keep) == len(parts):
        return s
    out = " ".join(keep).strip()
    return re.sub(r"[;,:]$", ".", out)


def _list(value: Any, n: int) -> list:
    return list(value or [])[:n] if isinstance(value, (list, tuple)) else []


NAMES = {
    "energie": ("Energie-Coach", "mdi:lightning-bolt-circle"),
    "heizung": ("Heizungs-Coach", "mdi:radiator"),
    "lueftung": ("Lüftungs-Coach", "mdi:weather-windy"),
    "rezept": ("Rezept der Woche", "mdi:chef-hat"),
    "kamera": ("Kamera-KI", "mdi:cctv"),
    "pflanzen": ("Pflanzen-KI", "mdi:sprout-outline"),
    "update": ("Update-KI-Analyse", "mdi:robot-outline"),
    "aquarium": ("Aquarium-KI", "mdi:fishbowl-outline"),
    "ebike": ("E-Bike-KI", "mdi:bicycle-electric"),
}


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    async_add_entities([KiSensor(key, entry) for key in FEATURES])
    pause = hass.data[DOMAIN].get("media_pause")
    if pause:
        async_add_entities([MediaPauseSensor(pause)])
    timers = hass.data[DOMAIN].get("timers")
    if timers:
        async_add_entities([TimerSensor(timers)])
    vrooms = hass.data[DOMAIN].get("vacuum_rooms")
    if vrooms:
        async_add_entities([VacuumRoomsSensor(vrooms)])

    # Tanken: günstigster Preis je Auto/Kraftstoff (tanken.py), kommen und gehen mit der Einrichtung.
    tk = hass.data[DOMAIN].get("tanken")
    if tk:
        tk.attach(async_add_entities)

    rk = hass.data[DOMAIN]["raumklima"]

    @callback
    def _vent() -> None:
        if rk.vent_enabled and rk.rooms:
            async_add_entities([VentSensor(rk)])

    # Erst suchen, wenn HA läuft – dann gibt es alle Zustände.
    rk.when_ready(_vent)


class VentSensor(SensorEntity):
    """Lüften: Anzahl Räume, die jetzt gelüftet bzw. geschlossen werden sollen."""

    _attr_should_poll = False
    _attr_unique_id = f"{DOMAIN}_lueften"
    _attr_has_entity_name = True
    _attr_translation_key = "lueften"
    _attr_icon = "mdi:window-open-variant"

    def __init__(self, rk) -> None:
        self.rk = rk
        self.entity_id = "sensor.casora_lueften"

    async def async_added_to_hass(self) -> None:
        self.rk.listeners.append(self.async_write_ha_state)
        self.async_on_remove(lambda: self.rk.listeners.remove(self.async_write_ha_state))

    @property
    def native_value(self) -> int:
        return self.rk.vent["count"]

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        v = self.rk.vent
        return {"aussen": v["aussen"], "rooms": v["rooms"], "alerts": v["alerts"]}


class MediaPauseSensor(SensorEntity):
    """Pausiert seit je Media-Player und offen seit je Kontakt (media_pause.py),
    für window._casoraPausedSince und window._casoraOpenSince."""

    _attr_should_poll = False
    _attr_unique_id = f"{DOMAIN}_media_paused"
    _attr_has_entity_name = True
    _attr_translation_key = "media_paused"
    _attr_icon = "mdi:pause-circle-outline"
    _attr_entity_category = EntityCategory.DIAGNOSTIC
    # Ändert sich bei jedem Pausieren – nicht in die Datenbank.
    _unrecorded_attributes = frozenset({"players", "contacts"})

    def __init__(self, pause) -> None:
        self.pause = pause
        self.entity_id = "sensor.casora_media_paused"

    async def async_added_to_hass(self) -> None:
        self.pause.listeners.append(self.async_write_ha_state)
        self.async_on_remove(lambda: self.pause.listeners.remove(self.async_write_ha_state))

    @property
    def native_value(self) -> int:
        return len(self.pause.players)

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        return {"players": dict(self.pause.players), "contacts": dict(self.pause.contacts)}


class TimerSensor(SensorEntity):
    """Aktive Zeitschalter (zeitschalter.py): Anzahl, Attribut timers {entity_id: {at, action, start}}."""

    _attr_should_poll = False
    _attr_unique_id = f"{DOMAIN}_timers"
    _attr_has_entity_name = True
    _attr_translation_key = "timers"
    _attr_icon = "mdi:timer-outline"
    _attr_entity_category = EntityCategory.DIAGNOSTIC
    _unrecorded_attributes = frozenset({"timers"})

    def __init__(self, timers) -> None:
        self.tracker = timers
        self.entity_id = "sensor.casora_timers"

    async def async_added_to_hass(self) -> None:
        self.tracker.listeners.append(self.async_write_ha_state)
        self.async_on_remove(lambda: self.tracker.listeners.remove(self.async_write_ha_state))

    @property
    def native_value(self) -> int:
        return len(self.tracker.timers)

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        return {"timers": {k: dict(v) for k, v in self.tracker.timers.items()}}


class VacuumRoomsSensor(SensorEntity):
    """Clean one room (vacuum_rooms.py): number of vacuums with rooms; attributes areas, active, runs
    for window.casoraVacRooms (02-devices.js) and the bell."""

    _attr_should_poll = False
    _attr_unique_id = f"{DOMAIN}_vacuum_rooms"
    _attr_has_entity_name = True
    _attr_translation_key = "vacuum_rooms"
    _attr_icon = "mdi:robot-vacuum"
    _attr_entity_category = EntityCategory.DIAGNOSTIC
    _unrecorded_attributes = frozenset({"areas", "active", "runs"})

    def __init__(self, tracker) -> None:
        self.tracker = tracker
        self.entity_id = "sensor.casora_vacuum_rooms"

    async def async_added_to_hass(self) -> None:
        self.tracker.listeners.append(self.async_write_ha_state)
        self.async_on_remove(lambda: self.tracker.listeners.remove(self.async_write_ha_state))

    @property
    def native_value(self) -> int:
        return len(self.tracker.areas)

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        t = self.tracker
        return {"areas": {k: list(v) for k, v in t.areas.items()},
                "active": {k: dict(v) for k, v in t.active.items()},
                "runs": {k: [dict(r) for r in v] for k, v in t.runs.items()}}


class KiSensor(RestoreEntity, SensorEntity):
    """Hält das letzte KI-Ergebnis einer Funktion."""

    _attr_should_poll = False

    def __init__(self, key: str, entry: ConfigEntry | None = None) -> None:
        self.key = key
        # Update-Check: Zeitplan als Attribut (zeitplan: off/daily/manual). Bei „off“ zeigt
        # das Update-Popup keine KI-Zeilen und sperrt keine Updates.
        self._plan = (entry.options.get(OPT_PLAN_UPDATE) if entry else None) or "off"
        # Your own assistant over MCP answers this feature (ai_jobs.py): attribute assistent: mcp, so the
        # dashboard offers the feature without an ai_task and says it waits for the assistant while running.
        opts = entry.options if entry else {}
        ai = (opts.get(OPT_AI_WEB) if key in WEB_FEATURES else None) or opts.get(OPT_AI)
        self._mcp = ai == AI_MCP
        obj = FEATURES[key]["object"]
        name, icon = NAMES[key]
        self._attr_unique_id = f"{DOMAIN}_{key}"
        # Name aus translations/<sprache>.json (entity.sensor.<key>), deutsch = NAMES.
        self._attr_has_entity_name = True
        self._attr_translation_key = key
        self._attr_icon = icon
        self.entity_id = f"sensor.{obj}"
        self._attrs: dict[str, Any] = {}
        self._state: Any = None
        if key != "rezept":
            self._attr_device_class = SensorDeviceClass.TIMESTAMP

    @property
    def native_value(self):
        return self._state

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        attrs = {**self._attrs, "assistent": AI_MCP} if self._mcp else self._attrs
        if self.key == "update":
            return {**attrs, "zeitplan": self._plan}
        return attrs

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        # War der Name beim Anlegen belegt (z. B. vom alten Template-Sensor), ist er aber
        # inzwischen frei: auf sensor.casora_… zurückbenennen, das Dashboard erwartet ihn.
        want = "sensor." + FEATURES[self.key]["object"]
        reg = er.async_get(self.hass)
        if self.entity_id != want and not reg.async_get(want) and self.hass.states.get(want) is None:
            reg.async_update_entity(self.entity_id, new_entity_id=want)
            return
        last = await self.async_get_last_state()
        if last:
            self._attrs = {k: v for k, v in last.attributes.items()
                           if k not in ("friendly_name", "icon", "device_class", "assistent")}
            # A reload (options saved) keeps the open jobs and the running flows; only after a real
            # restart (no reload, empty queue) is a restored "running" truly lost.
            data = self.hass.data.get(DOMAIN, {})
            jobs = data.get("ai_jobs")
            if self._mcp and not data.get("reloading") and not (jobs and jobs.jobs):
                self._attrs = lost_jobs(self._attrs)
            if self.key == "rezept":
                self._state = last.state if last.state not in ("unknown", "unavailable") else None
            else:
                self._state = dt_util.parse_datetime(last.state) if last.state not in ("unknown", "unavailable") else None
        # Eigene Events und – solange alte Casora-Pakete laufen – deren Events.
        events = {FEATURES[self.key]["event"], LEGACY[self.key][1]}
        if self.key == "update":
            events |= {"casora_update_ai_prune", "casora_update_ai_ack"} | set(LEGACY_UPDATE_EVENTS)
        for ev in events:
            self.async_on_remove(self.hass.bus.async_listen(ev, self._event))

    @callback
    def _event(self, event: Event) -> None:
        getattr(self, "_on_" + {"energie": "coach", "heizung": "coach", "lueftung": "coach"}.get(self.key, self.key))(event)
        self.async_write_ha_state()

    # Coaches (Energie, Heizung, Lüftung)
    def _on_coach(self, event: Event) -> None:
        e = event.data
        r = e.get("result") or {}
        a = dict(self._attrs)
        a["status"] = e.get("status", "done")
        if r:
            a["fazit"] = _cut(r.get("fazit"), 300)
            a["erkenntnisse"] = _list(r.get("erkenntnisse"), 5)
            a["tipps"] = _list(r.get("tipps"), 4)
            if self.key == "energie":
                a["ersparnis_eur"] = r.get("ersparnis_eur")
            else:
                a["zustand"] = r.get("zustand", "")
            if self.key == "lueftung":
                rooms = []
                for z in r.get("raeume") or []:
                    p = str(z).split("|")
                    if len(p) >= 3:
                        rooms.append({"n": p[0].strip(), "zustand": p[1].strip().lower(),
                                      "fazit": _cut(p[2].strip(), 240),
                                      "tipp": _cut(p[3].strip(), 240) if len(p) > 3 else ""})
                a["raeume"] = rooms
            a["erstellt"] = dt_util.now().isoformat()
        if e.get("error"):
            a["fehler"] = _cut(e.get("error"), 200)
        elif r:
            a.pop("fehler", None)
        self._attrs = a
        self._state = dt_util.now()

    def _on_rezept(self, event: Event) -> None:
        e = event.data
        r = e.get("result") or {}
        a = dict(self._attrs)
        a["status"] = e.get("status", "done")
        if r:
            self._state = _cut(r.get("name") or self._state, 120)
            a["minuten"] = r.get("minutes")
            a["link"] = r.get("link", "")
            a["warum"] = _cut(_reason(r.get("reason")), 300)
            a["zutaten"] = _list(r.get("ingredients"), 10)
            a["erstellt"] = dt_util.now().isoformat()
        self._attrs = a

    def _keyed(self, attr: str, item_id: str, item: dict | None) -> None:
        old = [it for it in (self._attrs.get(attr) or []) if it.get("id") != item_id]
        if item:
            old.append(item)
        self._attrs = {**self._attrs, attr: old}
        self._state = dt_util.now()

    def _on_kamera(self, event: Event) -> None:
        e = event.data
        cid = e.get("entity_id", "")
        if not cid:
            return
        r = e.get("result") or {}
        self._keyed("kameras", cid, {
            "id": cid, "status": e.get("status", "done"),
            "text": _cut(r.get("beschreibung"), 400) if r else "",
            "alert": bool(r.get("auffaellig")) if r else False,
            "error": _cut(e.get("error"), 200) if e.get("error") else "",
            "at": dt_util.now().isoformat(),
        })

    def _on_pflanzen(self, event: Event) -> None:
        e = event.data
        pid = e.get("plant", "")
        if not pid:
            return
        r = e.get("result") or {}
        self._keyed("pflanzen", pid, {
            "id": pid, "status": e.get("status", "done"),
            "zustand": r.get("zustand", "") if r else "",
            "fazit": _cut(r.get("fazit"), 300) if r else "",
            "punkte": _list(r.get("punkte"), 5) if r else [],
            "tipps": _list(r.get("tipps"), 4) if r else [],
            "error": _cut(e.get("error"), 200) if e.get("error") else "",
            "at": dt_util.now().isoformat(),
        })

    def _on_aquarium(self, event: Event) -> None:
        """Je Becken (Temperaturfühler als Schlüssel) die letzte Einschätzung."""
        e = event.data
        tid = e.get("temp") or e.get("id") or e.get("entity_id") or ""
        if not tid:
            return
        r = e.get("result") or {}
        self._keyed("becken", tid, {
            "id": tid, "status": e.get("status", "done"),
            "zustand": r.get("zustand", "") if r else "",
            "fazit": _cut(r.get("fazit"), 300) if r else "",
            "punkte": _list(r.get("punkte"), 5) if r else [],
            "tipps": _list(r.get("tipps"), 4) if r else [],
            "at": dt_util.now().isoformat(),
        })

    def _on_ebike(self, event: Event) -> None:
        e = event.data
        r = e.get("result") or {}
        a = dict(self._attrs)
        a["status"] = e.get("status", "done")
        if r:
            a["zustand"] = r.get("zustand", "")
            a["fazit"] = _cut(r.get("fazit"), 300)
            a["punkte"] = _list(r.get("punkte"), 5)
            a["tipps"] = _list(r.get("tipps"), 4)
            a["erstellt"] = dt_util.now().isoformat()
            a.pop("fehler", None)
        if e.get("error"):
            a["fehler"] = _cut(e.get("error"), 200)
        self._attrs = a
        self._state = dt_util.now()

    def _on_update(self, event: Event) -> None:
        """Wie der frühere Template-Sensor: Einträge fallen raus, sobald das Update
        installiert ist oder eine neuere Version erscheint; ack gibt „Aktualisieren“ frei."""
        e = event.data
        # Art aus dem Namensende – gilt für eigene und alte Casora-Events gleichermaßen.
        et = event.event_type.rsplit("_ai_", 1)[-1]
        eid = e.get("entity_id", "")
        out = []
        for it in self._attrs.get("analysen") or []:
            st = self.hass.states.get(it.get("id", ""))
            if not st or st.state != "on" or str(st.attributes.get("latest_version")) != str(it.get("to")):
                continue
            if it.get("id") == eid and et == "ack":
                out.append({**it, "ack": True, "ack_at": dt_util.now().isoformat()})
            elif it.get("id") != eid or et != "result":
                out.append(it)
        if eid and et == "result":
            r = e.get("result") or {}
            out.append({
                "id": eid, "name": e.get("name", eid), "from": str(e.get("from", "")), "to": str(e.get("version", "")),
                "status": e.get("status", "done"), "level": r.get("level", "unknown"),
                "headline": _cut(r.get("headline"), 90), "summary": _cut(r.get("summary"), 600),
                "affects": _list(r.get("affects"), 6), "todo": _list(r.get("todo"), 6),
                "source": str(r.get("source", "") or ""), "error": _cut(e.get("error"), 200),
                "ack": False, "checked": dt_util.now().isoformat(),
            })
        self._attrs = {**self._attrs, "analysen": out}
        self._state = dt_util.now()
