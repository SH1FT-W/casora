"""Home fuel types (Tanken without a car): settings, one sensor per switched-on type, cleanup and history.

  uv run --python 3.14 --with homeassistant python dev/unit/tanken_home_test.py

A Home fuel type has no car: its price follows the home position, and no sensor of it carries a car device.
Covers the acceptance criteria of the Home fuel types spec for the backend; the Studio page is checked in the Test HA.
"""

from __future__ import annotations

import asyncio
import os
import random
import sys
import time
from datetime import timedelta
from types import SimpleNamespace

from homeassistant.util import dt as dt_util

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, ROOT)
sys.path.insert(0, os.path.join(ROOT, "dev", "unit", "lib"))

from tanken_fake import ent, make  # noqa: E402

from custom_components.casora import tanken  # noqa: E402

os.environ["TZ"] = "Europe/Berlin"
time.tzset()
dt_util.set_default_time_zone(dt_util.get_time_zone("Europe/Berlin"))

KEY = "00000000-0000-0000-0000-000000000000"
HOME_LAT, HOME_LNG = 54.30, 10.0
fails = []
_ORIGINALS = (tanken.er.async_get, tanken.dr.async_get, tanken.Store)  # restored in the finally below


def check(name, cond):
    print(("ok   " if cond else "FAIL ") + name)
    if not cond:
        fails.append(name)


def attrs(name, lat, fuels, updated="2026-11-28T19:45:50.287171"):
    return {"name": name, "brand": "Brand", "latitude": lat, "longitude": HOME_LNG, "available_fuels": fuels,
            "currency": "EUR", "last_updated": updated}


def reg_ent(eid, platform="casora", domain="sensor", unique_id=None, device_id=None, translation_key=None):
    return SimpleNamespace(entity_id=eid, platform=platform, domain=domain, unique_id=unique_id,
                           device_id=device_id, disabled_by=None, translation_key=translation_key)


class Registry:
    """Entity registry for sync_entities: records what the cleanup removes."""

    def __init__(self, ents):
        self.ents = ents
        self.removed = []
        self.entities = SimpleNamespace(values=lambda: self.ents)

    def async_get(self, eid):
        return next((e for e in self.ents if e.entity_id == eid), None)

    def async_get_entity_id(self, domain, platform, uid):
        return next((e.entity_id for e in self.ents if getattr(e, "unique_id", None) == uid), None)

    def async_remove(self, eid):
        self.removed.append(eid)
        self.ents = [e for e in self.ents if e.entity_id != eid]


def backend(ents, states, cfg=None, reg_ents=None):
    """A Tanken on the fake registry, with a sensor sink and the Studio's registry for sync_entities."""
    tk = make(ents, states, cfg)
    reg = Registry(list(ents) + list(reg_ents or []))
    tanken.er.async_get = lambda hass: reg
    tanken.dr.async_get = lambda hass: SimpleNamespace(async_get=lambda dev_id: SimpleNamespace(name_by_user=None, name="Golf"))
    added = []
    tk.attach(lambda new: added.extend(new))
    return tk, reg, added


def fuel_prices_source(extra=()):
    ents = [ent("sensor.fp_a"), *extra]
    states = {"sensor.fp_a": attrs("Station A", 54.31, {"EURO95": 1.799})}
    return ents, states


CAR_ENTS = [
    reg_ent("sensor.golf_fuel_level", platform="volvo", unique_id="fl", device_id="CAR1", translation_key="fuel_level"),
    reg_ent("device_tracker.golf", platform="volvo", domain="device_tracker", unique_id="tr", device_id="CAR1"),
]


def car_states(lat):
    return {"device_tracker.golf": {"latitude": lat, "longitude": HOME_LNG}}


# ── 1) Settings: default off, round trip through the WebSocket get/set ───────────────────────────
class Store:
    def __init__(self, data=None):
        self.data = data
        self.saved = []

    async def async_load(self):
        return self.data

    async def async_save(self, data):
        self.saved.append(data)
        self.data = data


def main() -> None:
    ents, states = fuel_prices_source()
    tk, reg, added = backend(ents, states)
    tanken.Store = lambda *_a, **_k: SimpleNamespace()  # no storage file in this test
    fresh = tanken.Tanken(SimpleNamespace(config=SimpleNamespace(latitude=HOME_LAT, longitude=HOME_LNG)))
    fresh._store, fresh._hstore = Store(), Store()
    asyncio.run(fresh.async_load())
    check("no Home fuel type by default", fresh.cfg.get("home_fuels") == [])
    tk._store, tk._hstore = Store(), Store()
    asyncio.run(tk.async_load())

    asyncio.run(tk.async_set({"type": "casora/tanken/set", "home_fuels": ["diesel", "e10"]}))
    check("set stores the list in fixed order", tk.payload()["home_fuels"] == ["e10", "diesel"])
    check("set is saved", tk._store.saved and tk._store.saved[-1]["home_fuels"] == ["e10", "diesel"])
    asyncio.run(tk.async_set({"type": "casora/tanken/set", "home_fuels": []}))
    check("an empty list switches all off", tk.payload()["home_fuels"] == [])
    tk._store.data = {"home_fuels": ["e5"]}
    asyncio.run(tk.async_load())
    check("the list survives a restart", tk.payload()["home_fuels"] == ["e5"])

    # ── 2) One sensor per switched-on type, for all three Fuel price sources ─────────────────────────
    for label, make_case in [
        ("Fuel Prices", lambda: (fuel_prices_source(), {})),
        ("Tankerkoenig key", lambda: (fuel_prices_source(), {"key": KEY})),
        ("Tankerkoenig integration", lambda: (([ent("sensor.tk_e10", "tankerkoenig")],
                                              {"sensor.tk_e10": {"fuel_type": "E10", "station_name": "Tank A",
                                                                 "latitude": 54.31, "longitude": HOME_LNG,
                                                                 "brand": "B"}}), {})),
    ]:
        (ents, states), cfg = make_case()
        if label == "Tankerkoenig integration":
            states["sensor.tk_e10"] = dict(states["sensor.tk_e10"])
            tkx = backend(ents, {k: v for k, v in states.items()}, {"home_fuels": ["e10"], **cfg})
        else:
            tkx = backend(ents, states, {"home_fuels": ["e10"], **cfg})
        tk, reg, added = tkx
        if label == "Tankerkoenig integration":
            # The integration's price is the sensor state; the fake only knows attributes.
            real_get = tk.hass.states.get
            tk.hass.states.get = lambda eid: SimpleNamespace(state="1.699", attributes=states[eid]) if eid in states else real_get(eid)
        if label == "Tankerkoenig key":
            tk.slots = [{"lat": HOME_LAT, "lng": HOME_LNG, "rad": 5.0, "raw": [
                tanken.make_station("Tank A", "B", 54.31, HOME_LNG, True, {"e10": 1.699})],
                "at": 1000.0, "due": 0.0, "used": 1000.0}]
        tk.attach(lambda new: added.extend(new))
        home = [s for s in added if s.unique_id == "casora_tanken_home_e10"]
        check(f"{label}: one Home sensor for E10", len(home) == 1)
        if home:
            s = home[0]
            s.update_data()
            check(f"{label}: sensor name", s.name == "Zuhause günstigster Preis E10")
            check(f"{label}: origin is home", s._data.get("origin") == "home")
            check(f"{label}: price from the source", s.native_value is not None)
            if label == "Tankerkoenig key":
                check("key: Tankerkoenig radius used", s._data.get("radius_km") == 5.0)
            else:
                check(f"{label}: no radius", s._data.get("radius_km") is None)

    # ── 3) A Connected E10 car away plus Home E10: two sensors, the Home one stays at home ──────────────
    ents, states = fuel_prices_source()
    states.update(car_states(54.90))
    tk, reg, added = backend(ents + CAR_ENTS, {**states}, {"home_fuels": ["e10"]}, reg_ents=[])
    tk.attach(lambda new: added.extend(new))
    uids = sorted(s.unique_id for s in added)
    check("car E10 and Home E10 give two sensors", uids == ["casora_tanken_CAR1_e10", "casora_tanken_home_e10"])
    car = next(s for s in added if s.unique_id == "casora_tanken_CAR1_e10")
    home = next(s for s in added if s.unique_id == "casora_tanken_home_e10")
    car.update_data()
    home.update_data()
    check("the car sensor follows the car (origin car)", car._data.get("origin") == "car")
    check("the Home sensor stays at home (origin home)", home._data.get("origin") == "home"
          and home._data.get("center") == [54.3, 10.0])
    check("no Home sensor carries a car device attribute",
          "car_device_id" not in home.extra_state_attributes and "car_name" not in home.extra_state_attributes)
    check("the car sensor keeps its car attributes", car.extra_state_attributes.get("car_device_id") == "CAR1")
    check("the cleanup keeps both sensors", reg.removed == [] and len(tk.sensors) == 2)
    check("home fuel type never enters the car list", [c["device_id"] for c in tk.cars()] == ["CAR1"])

    # ── 4) Switch off removes the sensor; history of an unwanted key goes after the 14-day window ───────
    ents, states = fuel_prices_source()
    reg_now = [reg_ent("sensor.casora_tanken_zuhause_e10", unique_id="casora_tanken_home_e10")]
    tk, reg, added = backend(ents, states, {"home_fuels": ["e10"]}, reg_ents=reg_now)
    tk.attach(lambda new: added.extend(new))
    check("switched on: the Home sensor exists", "casora_tanken_home_e10" in tk.sensors)

    now = dt_util.utcnow()
    tk.hist["home_e10"] = {}
    tanken.add_sample(tk.hist["home_e10"], now - timedelta(days=3), 1.75)
    tanken.add_sample(tk.hist["home_e10"], now - timedelta(days=20), 1.60)
    tk.hist["home_diesel"] = {}
    tanken.add_sample(tk.hist["home_diesel"], now - timedelta(days=20), 1.50)

    tk.cfg["home_fuels"] = []
    tk.sync_entities()
    check("switched off: the Home sensor is removed", "casora_tanken_home_e10" not in tk.sensors
          and "sensor.casora_tanken_zuhause_e10" in reg.removed)
    check("switched off: history older than the window is removed", len(tk.hist.get("home_e10", {})) == 1)
    check("unwanted history older than the window is dropped entirely", "home_diesel" not in tk.hist)
    check("unwanted history inside the window stays for a switch back on",
          sum(v[1] for v in tk.hist["home_e10"].values()) == 1)

    tk.cfg["home_fuels"] = ["e10"]
    tk.sync_entities()
    check("switched on again: the curve continues from the kept history",
          "casora_tanken_home_e10" in tk.sensors and len(tk.hist["home_e10"]) == 1)

    # ── 4b) Source gone: the Home sensor stays with source null and no price, so the tile can say "No fuel price source" ──
    tk, reg, added = backend([], {}, {"home_fuels": ["e10"]})
    tk.attach(lambda new: added.extend(new))
    gone = [s for s in added if s.unique_id == "casora_tanken_home_e10"]
    check("source gone: the Home sensor stays", len(gone) == 1)
    if gone:
        gone[0].update_data()
        check("source gone: the sensor says no source", gone[0].extra_state_attributes.get("source") is None)
        check("source gone: the sensor has no price", gone[0].native_value is None)
    check("source gone: a car sensor is still not kept", not any(s.unique_id.startswith("casora_tanken_CAR") for s in added))

    # ── 5) The key source fetches for a Home fuel type, though no car is connected ──────────────────────
    ents, states = fuel_prices_source()
    tk, reg, added = backend(ents, states, {"home_fuels": ["e10"], "key": KEY})
    tk.attach(lambda new: added.extend(new))
    tk._store, tk._hstore = Store(), Store()
    fetched = []


    async def fake_fetch(key, lat, lng, rad):
        fetched.append((lat, lng))
        return [tanken.make_station("Tank H", "B", 54.31, HOME_LNG, True, {"e10": 1.649})]


    tk._fetch = fake_fetch
    tk._busy, tk._last_test, tk._rnd = False, 0.0, random.Random(1)
    asyncio.run(tk.async_tick())
    check("tick asks Tankerkoenig around home for a Home fuel type", fetched == [(HOME_LAT, HOME_LNG)])
    home = next(s for s in added if s.unique_id == "casora_tanken_home_e10")
    home.update_data()
    check("the Home sensor gets its price from that request", home.native_value == 1.649)


try:
    main()
finally:
    # Put back what the test patched on the module (tk._fetch is set on one instance, which is then dropped).
    tanken.er.async_get, tanken.dr.async_get, tanken.Store = _ORIGINALS

print("FAIL: " + ", ".join(fails) if fails else "tanken_home: all ok")
sys.exit(1 if fails else 0)
