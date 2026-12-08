"""Clean one room (vacuum_rooms.py) without a running HA.

  uv run --python 3.14 --with homeassistant python dev/unit/vacuum_rooms_test.py

The mapping comes from the vacuum's registry options (area_mapping, only areas with segments); a clean_area call
starts a room clean for the vacuums it names (else the mapped vacuums that know one of the areas); start/clean_spot
end it; at rest (docked/idle) for QUIET_S it is over, a mid-run dock is not. The tracker on HA's real bus: a
clean_area call and a registry update reach it, the store keeps runs over a restart.
"""

from __future__ import annotations

import asyncio
import os
import sys
import tempfile
import warnings
from datetime import datetime, timedelta, timezone

warnings.simplefilter("ignore")
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, ROOT)

from custom_components.casora.vacuum_rooms import (  # noqa: E402
    QUIET_S, RoomCleanTracker, as_list, mapped_areas, prune, targets,
)

FAILS: list[str] = []


def check(name: str, cond: bool, detail: object = "") -> None:
    print(("ok   " if cond else "FAIL ") + name + (f"  ({detail})" if detail != "" and not cond else ""))
    if not cond:
        FAILS.append(name)


T0 = datetime(2026, 12, 8, 10, 0, tzinfo=timezone.utc)

# ── pure parts ───────────────────────────────────────────────────────────────
opts = {"vacuum": {"area_mapping": {"kueche": ["1"], "flur": ["2", "3"], "keller": []}, "last_seen_segments": []}}
check("mapping: areas with segments, in order", mapped_areas(opts) == ["kueche", "flur"], mapped_areas(opts))
check("mapping: none without options", mapped_areas({}) == [] and mapped_areas(None) == [])
check("mapping: a broken value is no mapping", mapped_areas({"vacuum": {"area_mapping": ["kueche"]}}) == [])
check("as_list: string, comma list, list", as_list("a") == ["a"] and as_list("a, b") == ["a", "b"] and as_list(["a", "b"]) == ["a", "b"])

areas = {"vacuum.unten": ["kueche", "flur"], "vacuum.oben": ["bad"]}
check("targets: the call's entity_id", targets({"entity_id": ["vacuum.oben"]}, areas, ["kueche"]) == ["vacuum.oben"])
check("targets: without entity_id the vacuums that know an area", targets({"area_id": "x"}, areas, ["flur"]) == ["vacuum.unten"])
check("targets: all", targets({"entity_id": "all"}, areas, []) == ["vacuum.oben", "vacuum.unten"])

old = (T0 - timedelta(days=4)).isoformat()
runs = [{"areas": ["a"], "at": T0.isoformat()}, {"areas": ["b"], "at": old}, {"at": "kaputt"}]
check("prune: drops old and broken runs", prune(runs, T0) == [{"areas": ["a"], "at": T0.isoformat()}])
check("prune: at most 10, newest first",
      [r["at"] for r in prune([{"areas": [], "at": (T0 - timedelta(minutes=i)).isoformat()} for i in range(15)], T0)]
      == [(T0 - timedelta(minutes=i)).isoformat() for i in range(10)])


# ── tracker logic (no bus) ───────────────────────────────────────────────────
class Store:
    def __init__(self, data=None):
        self.data = data
        self.saved = None

    async def async_load(self):
        return self.data

    def async_delay_save(self, fn, delay):
        self.saved = fn()


t = RoomCleanTracker(None, store=Store())
t.areas = dict(areas)
check("clean_area starts a room clean", t.service_called("clean_area", {"entity_id": "vacuum.unten", "cleaning_area_id": ["kueche", "flur"]}, T0)
      and t.active["vacuum.unten"]["areas"] == ["kueche", "flur"])
check("…and lands in the runs", t.runs["vacuum.unten"][0]["areas"] == ["kueche", "flur"])
t.service_called("clean_area", {"cleaning_area_id": ["kueche", "bad"]}, T0)
check("one call, two robots: each its own rooms", t.active["vacuum.unten"]["areas"] == ["kueche"] and t.active["vacuum.oben"]["areas"] == ["bad"],
      t.active)
t.service_called("start", {"entity_id": "vacuum.oben"}, T0)
check("vacuum.start ends the room clean", "vacuum.oben" not in t.active and t.runs["vacuum.oben"][0]["areas"] == [])
check("other vacuum services change nothing", not t.service_called("locate", {"entity_id": "vacuum.unten"}, T0))

later = T0 + timedelta(seconds=QUIET_S + 5)
check("cleaning: not over", not t.rested("vacuum.unten", "cleaning", T0, later))
check("mid-run dock shorter than the quiet time: not over",
      not t.rested("vacuum.unten", "docked", later - timedelta(seconds=60), later))
check("docked for the quiet time: over", t.rested("vacuum.unten", "docked", T0 + timedelta(seconds=2), later + timedelta(seconds=5)))
check("a call while docked counts from the call, not from the dock",
      not t.rested("vacuum.unten", "docked", T0 - timedelta(hours=3), T0 + timedelta(seconds=30)))
check("a start that never moved the robot is forgotten after 12 h",
      t.rested("vacuum.unten", "unavailable", T0, T0 + timedelta(hours=13)))


# ── on HA's real bus ─────────────────────────────────────────────────────────
async def on_bus() -> None:
    from homeassistant import bootstrap, config_entries, loader
    from homeassistant.core import HomeAssistant
    from homeassistant.helpers import entity_registry as er

    hass = HomeAssistant(tempfile.mkdtemp())
    loader.async_setup(hass)
    hass.config_entries = config_entries.ConfigEntries(hass, {})
    await bootstrap.async_load_base_functionality(hass)
    reg = er.async_get(hass)
    ent = reg.async_get_or_create("vacuum", "test", "robo1", suggested_object_id="robo")
    store = Store({"runs": {"vacuum.robo": [{"areas": ["bad"], "at": datetime.now(timezone.utc).isoformat()}]}})
    tr = RoomCleanTracker(hass, store=store)
    await tr.async_start()
    check("bus: runs survive a restart", tr.runs.get("vacuum.robo", [{}])[0].get("areas") == ["bad"], tr.runs)
    check("bus: no mapping yet", tr.areas == {})
    seen = []
    tr.listeners.append(lambda: seen.append(1))
    reg.async_update_entity_options(ent.entity_id, "vacuum", {"area_mapping": {"kueche": ["1"]}, "last_seen_segments": []})
    await hass.async_block_till_done()
    check("bus: registry update brings the mapping", tr.areas == {"vacuum.robo": ["kueche"]} and seen, tr.areas)
    hass.states.async_set("vacuum.robo", "docked")
    hass.services.async_register("vacuum", "clean_area", lambda call: None)
    await hass.services.async_call("vacuum", "clean_area", {"cleaning_area_id": ["kueche"]},
                                   target={"entity_id": "vacuum.robo"}, blocking=True)
    await hass.async_block_till_done()
    check("bus: clean_area call (target merged into the data) starts the room clean",
          tr.active.get("vacuum.robo", {}).get("areas") == ["kueche"], tr.active)
    check("bus: saved", (store.saved or {}).get("active", {}).get("vacuum.robo", {}).get("areas") == ["kueche"])
    hass.states.async_set("vacuum.robo", "cleaning")
    await hass.async_block_till_done()
    check("bus: cleaning keeps it", "vacuum.robo" in tr.active and "vacuum.robo" not in tr._timers)
    hass.states.async_set("vacuum.robo", "docked")
    await hass.async_block_till_done()
    check("bus: docked waits for the quiet time", "vacuum.robo" in tr.active and "vacuum.robo" in tr._timers)
    tr.stop()
    await hass.async_stop(force=True)


asyncio.run(on_bus())

print("vacuum_rooms_test:", "FAIL" if FAILS else "ok", len(FAILS))
sys.exit(1 if FAILS else 0)
