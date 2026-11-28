"""Tanken: the time-of-day curve only takes fresh prices (Fuel Prices) and is only reported when well covered.

  uv run --python 3.14 --with homeassistant python dev/unit/tanken_fresh_test.py
"""

from __future__ import annotations

import os
import sys
from datetime import timedelta

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, ROOT)
sys.path.insert(0, os.path.join(ROOT, "dev", "unit", "lib"))

from homeassistant.util import dt as dt_util  # noqa: E402

from tanken_fake import ent, make as make_with  # noqa: E402


def make(states):
    return make_with([ent(e) for e in states], states)


fails = []


def check(name, cond):
    print(("ok   " if cond else "FAIL ") + name)
    if not cond:
        fails.append(name)


def station(name, price, age_min):
    when = dt_util.now().replace(tzinfo=None) - timedelta(minutes=age_min)
    return {"name": name, "brand": "B", "latitude": 54.30, "longitude": 10.0, "available_fuels": {"E10": price},
            "currency": "EUR", "last_updated": when.isoformat()}


CAR = {"device_id": "D", "name": "Car", "fuel": "e10", "tracker": None}


def samples(tk):
    return sum(int(n) for s, n in tk.hist.get("D_e10", {}).values())


# Freshness (Fuel Prices source)
tk = make({"sensor.a": station("Old", 1.50, 300)})
d = tk.data_for(CAR)
check("stale price adds no sample", samples(tk) == 0)
check("stale price still shows in the list", d["price"] == 1.50 and [s["n"] for s in d["stations"]] == ["Old"])

tk = make({"sensor.a": station("Fresh", 1.70, 10)})
tk.data_for(CAR)
check("fresh price adds a sample", samples(tk) == 1)

tk = make({"sensor.a": station("Old", 1.50, 300), "sensor.b": station("Fresh", 1.70, 10)})
tk.data_for(CAR)
check("cheaper stale station is skipped, fresh one is sampled",
      list(tk.hist["D_e10"].values()) == [[1.7, 1]])

# Coverage (all sources): after the learning days the curve needs 20 of 24 hours.
def hist_with(hours, days=8):
    now = dt_util.now()
    h = {}
    for dd in range(1, days + 1):
        day = (now - timedelta(days=dd)).strftime("%Y-%m-%d")
        for hr in hours:
            h[f"{day}T{hr:02d}"] = [3.4, 2]
    return h


def typ(hours, days=8):
    tk = make({"sensor.a": station("Old", 1.50, 300)})
    tk.hist["D_e10"] = hist_with(hours, days)
    return tk.data_for(CAR)


d = typ(range(19))
check("19 filled hours: no curve", d["typical"] is None and d["low"] is None and d["high"] is None)
d = typ(range(20))
check("20 filled hours: curve as today", d["typical"][0] == 1.7 and d["typical"][20] is None and d["low"] == 1.7)
d = typ(range(19), days=3)
check("during the learning days the curve is unchanged", d["learn_days_left"] > 0 and d["typical"][0] == 1.7)

print("FAIL: " + ", ".join(fails) if fails else "tanken_fresh: all ok")
sys.exit(1 if fails else 0)
