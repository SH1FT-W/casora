"""Tanken reads the Fuel Prices integration (ha-fuelprices, platform fuel_prices) as the third source.

  uv run --python 3.14 --with homeassistant python dev/unit/tanken_fuelprices_test.py

Order: Tankerkönig integration, Tankerkönig key, Fuel Prices; the first one present wins.
"""

from __future__ import annotations

import os
import sys
from types import SimpleNamespace

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, ROOT)

from custom_components.casora import tanken  # noqa: E402

fails = []


def check(name, cond):
    print(("ok   " if cond else "FAIL ") + name)
    if not cond:
        fails.append(name)


def ent(eid, platform="fuel_prices", domain="sensor", disabled=None):
    return SimpleNamespace(entity_id=eid, device_id=None, platform=platform, domain=domain, disabled_by=disabled)


def attrs(name, lat, fuels, currency="EUR", updated="2026-11-28T19:45:50.287171"):
    return {"name": name, "brand": "Brand", "latitude": lat, "longitude": 10.0, "available_fuels": fuels,
            "currency": currency, "last_updated": updated}


def make(ents, states, cfg=None):
    reg = SimpleNamespace(entities=SimpleNamespace(values=lambda: ents),
                          async_get=lambda eid: next((e for e in ents if e.entity_id == eid), None))
    tanken.er.async_get = lambda hass: reg
    tk = tanken.Tanken.__new__(tanken.Tanken)
    tk.hass = SimpleNamespace(
        states=SimpleNamespace(get=lambda eid: SimpleNamespace(state="x", attributes=states[eid]) if eid in states else None),
        config=SimpleNamespace(latitude=54.30, longitude=10.0))
    tk.cfg = {"key": None, "radius": 5.0, "cars": {}, "last_request": 0.0, **(cfg or {})}
    tk.hist, tk.last_price, tk._last_sample, tk.slots = {}, {}, {}, []
    tk.status = {"ok": None, "error": None}
    tk._now = lambda: 1000.0
    tk._save_hist = lambda: None
    return tk


CAR = {"device_id": "D", "name": "Car", "fuel": "e10", "tracker": None}

# 1) Only fuel_prices sensors: the Fuel Prices source, cheapest price, all stations, no radius filter.
ents = [ent("sensor.fp_a"), ent("sensor.fp_b")]
states = {"sensor.fp_a": attrs("Station A", 54.30, {"EURO95": 2.099}),
          "sensor.fp_b": attrs("Station B", 54.90, {"EURO95": 1.999})}  # ~67 km away
tk = make(ents, states)
d = tk.data_for(CAR)
check("source is fuel_prices", tk.source == "fuel_prices" and d["source"] == "fuel_prices")
check("cheapest price", d["price"] == 1.999)
check("both stations listed, far one too", sorted(s["n"] for s in d["stations"]) == ["Station A", "Station B"])
check("stations carry location and are open", len(d["stations"]) == 2 and all(s["lat"] is not None and s["o"] for s in d["stations"]))

# 2) The first source present wins; sources are never mixed.
fp = [ent("sensor.fp_a")]
fp_states = {"sensor.fp_a": attrs("Station A", 54.30, {"EURO95": 2.099})}
tk = make(fp + [ent("sensor.tk_a", "tankerkoenig")], fp_states)
check("Tankerkoenig integration wins over fuel_prices", tk.source == "integration")
tk = make(fp, fp_states, {"key": "00000000-0000-0000-0000-000000000000"})
d = tk.data_for(CAR)
check("valid Tankerkoenig key wins over fuel_prices", tk.source == "key" and d["source"] == "key" and d["stations"] == [])
tk = make(fp, fp_states, {"key": "not-a-key"})
check("invalid key does not win", tk.source == "fuel_prices")
tk = make([], {})
check("no source at all", tk.source is None)

# 3) Fuel table, 0 price, skips.
fuels = {"E5": 1.8, "E10": 1.7, "DIESEL": 1.6, "B7": 1.5, "EURO98": 1.9, "EURO95": 1.75,
         "CNG": 1.0, "DIESEL_SPECIAL": 0.9, "AUTOGAS": 0.8}
tk = make([ent("sensor.fp_a")], {"sensor.fp_a": attrs("Station A", 54.30, fuels)})
raw = tk._fuelprices_raw()[0]
check("table: E5/EURO98 -> e5, E10/EURO95 -> e10, DIESEL/B7 -> diesel; others ignored",
      len(raw) == 1 and raw[0]["prices"] == {"e5": 1.8, "e10": 1.7, "diesel": 1.5})
check("EURO98 alone gives e5", make([ent("sensor.fp_a")], {"sensor.fp_a": attrs("S", 54.3, {"EURO98": 1.9})})
      ._fuelprices_raw()[0][0]["prices"] == {"e5": 1.9})
check("price 0 is no price", make([ent("sensor.fp_a")], {"sensor.fp_a": attrs("S", 54.3, {"E10": 0, "DIESEL": 1.6})})
      ._fuelprices_raw()[0][0]["prices"] == {"diesel": 1.6})
tk = make([ent("sensor.ok"), ent("sensor.usd"), ent("sensor.gone"), ent("sensor.off", disabled="user"),
           ent("sensor.nostate")],
          {"sensor.ok": attrs("Ok", 54.3, {"E10": 1.7}), "sensor.usd": attrs("Usd", 54.3, {"E10": 1.7}, currency="USD"),
           "sensor.gone": {"area": "x"}, "sensor.off": attrs("Off", 54.3, {"E10": 1.7})})
check("non-EUR, unavailable, disabled and stateless sensors are skipped",
      [s["name"] for s in tk._fuelprices_raw()[0]] == ["Ok"])
check("price list has only the EUR station", [s["n"] for s in tk.data_for(CAR)["stations"]] == ["Ok"])

# 4) Newest last_updated is the "as of" time; the sensor says where the data came from.
tk = make([ent("sensor.fp_a"), ent("sensor.fp_b")],
          {"sensor.fp_a": attrs("A", 54.3, {"E10": 1.7}, updated="2026-11-28T19:45:50.287171"),
           "sensor.fp_b": attrs("B", 54.3, {"E10": 1.8}, updated="2026-11-28T21:10:00")})
d = tk.data_for(CAR)
check("updated is the newest last_updated", d["updated"] == "2026-11-28T21:10:00")
tk = make([ent("sensor.fp_a")], {"sensor.fp_a": attrs("A", 54.3, {"E10": 1.7}, updated="garbage")})
check("unparsable last_updated gives no time", tk.data_for(CAR)["updated"] is None)

# 5) Studio settings (casora/tanken/get payload): source and station count of the Fuel Prices source.
tk = make([ent("sensor.fp_a"), ent("sensor.fp_b"), ent("sensor.gone")],
          {"sensor.fp_a": attrs("A", 54.3, {"E10": 1.7}), "sensor.fp_b": attrs("B", 54.9, {"E10": 1.8}),
           "sensor.gone": {"area": "x"}})
tk.cars = lambda: []
pl = tk.payload()
check("payload reports the fuel_prices source", pl["source"] == "fuel_prices")
check("payload counts the stations with prices", pl["integration"]["stations"] == 0 and pl["fuel_prices"]["stations"] == 2)

print("FAIL: " + ", ".join(fails) if fails else "tanken_fuelprices: all ok")
sys.exit(1 if fails else 0)
