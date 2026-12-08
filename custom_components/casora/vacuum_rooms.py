"""Clean one room: which vacuum cleans which HA area, and which rooms a vacuum is cleaning now.

Since HA 2026.3 a vacuum with VacuumEntityFeature.CLEAN_AREA (16384) cleans HA areas: the action
vacuum.clean_area with cleaning_area_id (list of area ids). The user maps the robot's segments to areas in
the entity's settings; HA keeps that in the entity registry, options["vacuum"]["area_mapping"]
({area_id: [segment_id, ...]}). The frontend's hass.entities has no options, so this module reads the
mapping here and hands it to every dashboard through sensor.casora_vacuum_rooms:

  areas   {vacuum_id: [area_id, ...]}   areas with at least one segment (the room button, the robot's chips)
  active  {vacuum_id: {areas, at}}      the room clean in progress (tile "Saugt gerade", popup "Küche · läuft")
  runs    {vacuum_id: [{areas, at}]}    recent starts, newest first (the bell: "Küche gesaugt")

A start is any vacuum.clean_area call (dashboard, automation, voice), seen on the call_service event. A plain
vacuum.start or clean_spot ends the room clean (the robot now cleans something else). The room clean also ends
when the robot has rested (docked/idle) for QUIET_S without moving again: robots dock mid-run to wash the mop
or empty the bin, the same rule the bell uses (VAC_QUIET_MS in casora-core.js).
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any, Callable, Iterable

STORAGE_KEY = "casora_vacuum_rooms"
STORAGE_VERSION = 1
CLEAN_AREA = 16384
QUIET_S = 600
REST = ("docked", "idle")
KEEP_RUNS = 10
KEEP_DAYS = 3
# A start that never got the robot moving (refused call, robot offline) is forgotten after this.
STALE_S = 12 * 3600
OTHER_STARTS = ("start", "clean_spot")


def mapped_areas(options: dict[str, Any] | None) -> list[str]:
    """Areas of a vacuum's registry options that have at least one segment, in the user's order."""
    m = ((options or {}).get("vacuum") or {}).get("area_mapping")
    if not isinstance(m, dict):
        return []
    return [str(a) for a, segs in m.items() if a and isinstance(segs, list) and segs]


def as_list(v: Any) -> list[str]:
    """A service field that may be a string, a comma list or a list."""
    if v is None:
        return []
    if isinstance(v, str):
        return [x.strip() for x in v.split(",") if x.strip()]
    if isinstance(v, (list, tuple, set)):
        return [str(x) for x in v if x]
    return []


def targets(data: dict[str, Any], areas_by_vac: dict[str, list[str]], wanted: Iterable[str]) -> list[str]:
    """Vacuums a clean_area call addresses: its entity_id, else (area/device/label target, which HA resolves
    itself) every mapped vacuum that knows one of the wanted areas."""
    ids = [e for e in as_list(data.get("entity_id")) if e.startswith("vacuum.")]
    if ids:
        return ids
    if str(data.get("entity_id") or "").lower() == "all":
        return sorted(areas_by_vac)
    want = set(wanted)
    return sorted(v for v, a in areas_by_vac.items() if want & set(a))


def prune(runs: list[dict[str, Any]], now: datetime) -> list[dict[str, Any]]:
    """Newest first, at most KEEP_RUNS, none older than KEEP_DAYS."""
    edge = now - timedelta(days=KEEP_DAYS)
    out = []
    for r in runs:
        try:
            at = datetime.fromisoformat(str(r.get("at")))
        except (TypeError, ValueError):
            continue
        if at >= edge:
            out.append({"areas": list(r.get("areas") or []), "at": at.isoformat()})
    out.sort(key=lambda r: r["at"], reverse=True)
    return out[:KEEP_RUNS]


def _shared_store(hass):
    """One Store per HA run, like media_pause.py: a reload reads a still pending save from it."""
    from homeassistant.helpers.storage import Store

    from .const import DOMAIN

    data = hass.data.setdefault(DOMAIN, {})
    if "vacuum_rooms_store" not in data:
        data["vacuum_rooms_store"] = Store(hass, STORAGE_VERSION, STORAGE_KEY)
    return data["vacuum_rooms_store"]


class RoomCleanTracker:
    """Mapping from the registry, room cleans from the bus; listeners redraw the sensor."""

    def __init__(self, hass, store=None) -> None:
        self.hass = hass
        self.store = store if store is not None else _shared_store(hass)
        self.areas: dict[str, list[str]] = {}
        self.active: dict[str, dict[str, Any]] = {}
        self.runs: dict[str, list[dict[str, Any]]] = {}
        self.listeners: list[Callable[[], None]] = []
        self._unsubs: list[Callable[[], None]] = []
        self._timers: dict[str, Callable[[], None]] = {}

    # ── mapping ──────────────────────────────────────────────────────────────
    def read_mapping(self) -> bool:
        from homeassistant.helpers import entity_registry as er

        reg = er.async_get(self.hass)
        out: dict[str, list[str]] = {}
        for ent in list(reg.entities.values()):
            if ent.domain != "vacuum" or ent.disabled_by is not None:
                continue
            a = mapped_areas(ent.options)
            if a:
                out[ent.entity_id] = a
        if out == self.areas:
            return False
        self.areas = out
        return True

    # ── room cleans ──────────────────────────────────────────────────────────
    def started(self, vid: str, areas: list[str], now: datetime) -> None:
        run = {"areas": list(areas), "at": now.isoformat()}
        if areas:
            self.active[vid] = run
        else:
            self.active.pop(vid, None)
        self.runs[vid] = prune([run] + self.runs.get(vid, []), now)

    def service_called(self, service: str, data: dict[str, Any], now: datetime) -> bool:
        if service == "clean_area":
            wanted = as_list(data.get("cleaning_area_id"))
            vids = targets(data, self.areas, wanted)
            for vid in vids:
                # Only the areas this robot knows: two robots on one call each clean their own part.
                known = self.areas.get(vid)
                self.started(vid, [a for a in wanted if not known or a in known], now)
            return bool(vids)
        if service in OTHER_STARTS:
            vids = [e for e in as_list(data.get("entity_id")) if e.startswith("vacuum.")]
            for vid in vids:
                self.started(vid, [], now)
            return bool(vids)
        return False

    def rested(self, vid: str, state: str | None, since: datetime, now: datetime) -> bool:
        """True when the room clean of vid is over: at rest for QUIET_S, or a start that is too old."""
        run = self.active.get(vid)
        if not run:
            return False
        try:
            at = datetime.fromisoformat(run["at"])
        except (TypeError, ValueError, KeyError):
            return True
        if state in REST and (now - max(since, at)).total_seconds() >= QUIET_S:
            return True
        return (now - at).total_seconds() >= STALE_S and state not in ("cleaning", "returning", "paused")

    # ── wiring ───────────────────────────────────────────────────────────────
    async def async_start(self) -> None:
        data = await self.store.async_load() or {}
        now = datetime.now(timezone.utc)
        self.active = {k: v for k, v in (data.get("active") or {}).items() if isinstance(v, dict) and v.get("areas")}
        self.runs = {k: prune(v, now) for k, v in (data.get("runs") or {}).items() if isinstance(v, list)}
        self.runs = {k: v for k, v in self.runs.items() if v}
        self.read_mapping()

        from homeassistant.const import EVENT_CALL_SERVICE, EVENT_STATE_CHANGED
        from homeassistant.core import callback
        from homeassistant.helpers import entity_registry as er

        for vid in list(self.active):
            self._check(vid)

        @callback
        def _is_vacuum_call(d) -> bool:
            return d.get("domain") == "vacuum"

        @callback
        def _call(event) -> None:
            d = event.data
            if self.service_called(str(d.get("service") or ""), dict(d.get("service_data") or {}),
                                   datetime.now(timezone.utc)):
                for vid in list(self.active):
                    self._check(vid)
                self._changed()

        @callback
        def _is_vacuum(d) -> bool:
            return str(d.get("entity_id", "")).startswith("vacuum.")

        @callback
        def _registry(event) -> None:
            if self.read_mapping():
                self._changed()

        @callback
        def _state(event) -> None:
            eid = event.data.get("entity_id", "")
            if eid in self.active:
                self._check(eid)

        self._unsubs = [
            self.hass.bus.async_listen(EVENT_CALL_SERVICE, _call, event_filter=_is_vacuum_call),
            self.hass.bus.async_listen(er.EVENT_ENTITY_REGISTRY_UPDATED, _registry, event_filter=_is_vacuum),
            self.hass.bus.async_listen(EVENT_STATE_CHANGED, _state, event_filter=_is_vacuum),
        ]

    def _check(self, vid: str) -> None:
        """End the room clean when the robot rested long enough, else look again when it would have."""
        from homeassistant.helpers.event import async_call_later

        old = self._timers.pop(vid, None)
        if old:
            old()
        if vid not in self.active:
            return
        st = self.hass.states.get(vid)
        now = datetime.now(timezone.utc)
        state = st.state if st else None
        since = st.last_changed if st else now
        if self.rested(vid, state, since, now):
            self.active.pop(vid, None)
            self._changed()
            return
        if state in REST:
            at = datetime.fromisoformat(self.active[vid]["at"])
            wait = QUIET_S - (now - max(since, at)).total_seconds() + 1
            self._timers[vid] = async_call_later(self.hass, max(1.0, wait), lambda _now: self._check(vid))

    def _changed(self) -> None:
        self.store.async_delay_save(lambda: {"active": dict(self.active), "runs": dict(self.runs)}, 5)
        for fn in list(self.listeners):
            fn()

    def stop(self) -> None:
        for u in self._unsubs:
            u()
        self._unsubs = []
        for t in self._timers.values():
            t()
        self._timers = {}
