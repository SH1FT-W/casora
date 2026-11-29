"""Tanken reads the Fuel Prices integration (ha-fuelprices, platform fuel_prices) as the third source.

  uv run --python 3.14 --with homeassistant python dev/unit/tanken_fuelprices_test.py

Order: Tankerkönig integration, Tankerkönig key, Fuel Prices; the first one present wins.
"""

from __future__ import annotations

import os
import sys
import time
from datetime import datetime, timezone

from homeassistant.util import dt as dt_util

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, ROOT)
sys.path.insert(0, os.path.join(ROOT, "dev", "unit", "lib"))

from tanken_fake import ent, make  # noqa: E402

# pyfuelprices writes last_updated in the process's local time: the process and Home Assistant both on Berlin here.
os.environ["TZ"] = "Europe/Berlin"
time.tzset()
dt_util.set_default_time_zone(dt_util.get_time_zone("Europe/Berlin"))


def parse(iso):
    return datetime.fromisoformat(iso)


def local(*ymdhm):
    return datetime(*ymdhm, tzinfo=dt_util.DEFAULT_TIME_ZONE)


fails = []


def check(name, cond):
    print(("ok   " if cond else "FAIL ") + name)
    if not cond:
        fails.append(name)


def attrs(name, lat, fuels, currency="EUR", updated="2026-11-28T19:45:50.287171"):
    return {"name": name, "brand": "Brand", "latitude": lat, "longitude": 10.0, "available_fuels": fuels,
            "currency": currency, "last_updated": updated}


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

# 2b) Present only with at least one usable station: EUR, a price > 0 for a supported fuel, enabled, available.
def only(*pairs, **kw):
    ents = [ent(f"sensor.s{i}") for i, _ in enumerate(pairs)]
    return make(ents, {e.entity_id: a for e, (_, a) in zip(ents, pairs)}, **kw)


bad = [("usd", attrs("U", 54.3, {"E10": 1.7}, currency="USD")), ("zero", attrs("Z", 54.3, {"E10": 0})),
       ("cng", attrs("C", 54.3, {"CNG": 1.0})), ("nofuels", {"name": "N", "currency": "EUR"})]
for label, a in bad:
    check(f"fuel_prices with only a {label} station is no source", only((label, a)).source is None)
tk = make([ent("sensor.fp_a")], {"sensor.fp_a": attrs("A", 54.3, {"E10": 1.7})}, unavailable={"sensor.fp_a"})
check("fuel_prices with only an unavailable station is no source", tk.source is None)
tk = make([ent("sensor.fp_a", disabled="user")], {"sensor.fp_a": attrs("A", 54.3, {"E10": 1.7})})
check("fuel_prices with only a disabled station is no source", tk.source is None)
tk = only(("zero", attrs("Z", 54.3, {"E10": 0})), ("ok", attrs("A", 54.3, {"E10": 1.7})))
check("one usable station is enough", tk.source == "fuel_prices")
tk = only(("zero", attrs("Z", 54.3, {"E10": 0})), ("zero2", attrs("Z", 54.3, {"CNG": 1.0})), ("ok", attrs("A", 54.3, {"E10": 1.7})))
tk.cars = lambda: []
check("payload counts only usable stations", tk.payload()["fuel_prices"]["stations"] == 1)
tk = only(("zero", attrs("Z", 54.3, {"E10": 0})), cfg={"key": "00000000-0000-0000-0000-000000000000"})
check("no usable station and a valid key: the key source", tk.source == "key")

# 3) Fuel table, 0 price, skips.
fuels = {"E5": 1.8, "E10": 1.7, "DIESEL": 1.6, "B7": 1.5, "EURO98": 1.9, "EURO95": 1.75,
         "CNG": 1.0, "DIESEL_SPECIAL": 0.9, "AUTOGAS": 0.8}
tk = make([ent("sensor.fp_a")], {"sensor.fp_a": attrs("Station A", 54.30, fuels)})
raw = tk._fuelprices_raw()
check("table: E5/EURO98 -> e5, E10/EURO95 -> e10, DIESEL/B7 -> diesel; others ignored",
      len(raw) == 1 and raw[0]["prices"] == {"e5": 1.8, "e10": 1.7, "diesel": 1.5})
check("EURO98 alone gives e5", make([ent("sensor.fp_a")], {"sensor.fp_a": attrs("S", 54.3, {"EURO98": 1.9})})
      ._fuelprices_raw()[0]["prices"] == {"e5": 1.9})
check("price 0 is no price", make([ent("sensor.fp_a")], {"sensor.fp_a": attrs("S", 54.3, {"E10": 0, "DIESEL": 1.6})})
      ._fuelprices_raw()[0]["prices"] == {"diesel": 1.6})
tk = make([ent("sensor.ok"), ent("sensor.usd"), ent("sensor.gone"), ent("sensor.off", disabled="user"),
           ent("sensor.nostate")],
          {"sensor.ok": attrs("Ok", 54.3, {"E10": 1.7}), "sensor.usd": attrs("Usd", 54.3, {"E10": 1.7}, currency="USD"),
           "sensor.gone": {"area": "x"}, "sensor.off": attrs("Off", 54.3, {"E10": 1.7})})
check("non-EUR, unavailable, disabled and stateless sensors are skipped",
      [s["name"] for s in tk._fuelprices_raw()] == ["Ok"])
check("price list has only the EUR station", [s["n"] for s in tk.data_for(CAR)["stations"]] == ["Ok"])

# 4) Newest last_updated is the "as of" time; the sensor says where the data came from.
tk = make([ent("sensor.fp_a"), ent("sensor.fp_b")],
          {"sensor.fp_a": attrs("A", 54.3, {"E10": 1.7}, updated="2026-11-28T19:45:50.287171"),
           "sensor.fp_b": attrs("B", 54.3, {"E10": 1.8}, updated="2026-11-28T21:10:00")})
d = tk.data_for(CAR)
check("updated is the newest last_updated", parse(d["updated"]) == local(2026, 11, 28, 21, 10))
tk = make([ent("sensor.fp_a")], {"sensor.fp_a": attrs("A", 54.3, {"E10": 1.7}, updated="garbage")})
check("unparsable last_updated gives no time", tk.data_for(CAR)["updated"] is None)

# 4b) "As of" is the newest last_updated among the stations that carry the car's fuel.
tk = make([ent("sensor.fp_a"), ent("sensor.fp_b")],
          {"sensor.fp_a": attrs("A", 54.3, {"E10": 1.7}, updated="2026-11-28T19:00:00"),
           "sensor.fp_b": attrs("B", 54.3, {"DIESEL": 1.6}, updated="2026-11-28T21:00:00")})
d = tk.data_for(CAR)
check("updated ignores stations without the car's fuel", parse(d["updated"]) == local(2026, 11, 28, 19, 0))
d = tk.data_for({**CAR, "fuel": "diesel"})
check("updated follows the car's fuel", parse(d["updated"]) == local(2026, 11, 28, 21, 0))

# 4c) "updated" carries a time zone: the naive last_updated is the process's local time.
d = make([ent("sensor.fp_a")], {"sensor.fp_a": attrs("A", 54.3, {"E10": 1.7}, updated="2026-07-01T12:30:00")}).data_for(CAR)
check("updated is an aware ISO string", datetime.fromisoformat(d["updated"]).tzinfo is not None)
check("updated is local time (Berlin summer = UTC+2)", parse(d["updated"]) == datetime(2026, 7, 1, 10, 30, tzinfo=timezone.utc))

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
