"""Tanken: the time-of-day curve only takes fresh prices (Fuel Prices) and is only reported when well covered.

  uv run --python 3.14 --with homeassistant python dev/unit/tanken_fresh_test.py
"""

from __future__ import annotations

import os
import sys
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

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
    # Like pyfuelprices: datetime.now().isoformat(), the process's local time without a zone.
    when = datetime.now() - timedelta(minutes=age_min)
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

# HA set to another zone than the process (Docker without TZ): a fresh stamp stays fresh.
_zone = dt_util.DEFAULT_TIME_ZONE
dt_util.set_default_time_zone(ZoneInfo("Pacific/Kiritimati"))
tk = make({"sensor.a": station("Fresh", 1.70, 10)})
tk.data_for(CAR)
check("HA zone other than the process zone: a fresh stamp is still fresh", samples(tk) == 1)
dt_util.set_default_time_zone(_zone)

# Coverage (Fuel Prices): from 3 days on the curve needs 14 of the 17 tip hours (06 to 22).
def hist_with(hours, days=8, first=1):
    now = dt_util.now()
    h = {}
    for dd in range(first, first + days):
        day = (now - timedelta(days=dd)).strftime("%Y-%m-%d")
        for hr in hours:
            h[f"{day}T{hr:02d}"] = [3.4, 2]
    return h


def typ(hours, days=8):
    tk = make({"sensor.a": station("Old", 1.50, 300)})
    tk.hist["D_e10"] = hist_with(hours, days)
    return tk.data_for(CAR)


d = typ(range(19))
check("13 of the 17 tip hours filled: no curve", d["typical"] is None and d["low"] is None and d["high"] is None)
d = typ(range(20))
check("14 of the 17 tip hours filled: curve as today", d["typical"][0] == 1.7 and d["typical"][20] is None and d["low"] == 1.7)
d = typ(range(20), days=3)
check("during the learning days the curve is unchanged", d["learn_days_left"] > 0 and d["typical"][0] == 1.7)

# Tankerkönig: where every station closes at night only the day hours fill in; that curve stays (14 of the 17 tip hours are enough).
from custom_components.casora import tanken  # noqa: E402

d = tanken.typical_day(hist_with(range(6, 22)), dt_util.utcnow())
check("Tankerkönig, stations closed 22 to 6: the curve stays", d["learn_days_left"] == 0 and d["typical"] is not None
      and d["typical"][12] == 1.7 and d["typical"][2] is None)

# A slow source (Fuel Prices): a slow history is "sparse" (no curve, no countdown promise).
NOW = dt_util.utcnow()
d = tanken.typical_day(hist_with([12, 18], days=12), NOW, slow=True)
check("sparse, 12 days of 1-2 hours a day: sparse, no curve, no countdown",
      d.get("sparse") is True and d["typical"] is None and d["learn_days_left"] == 0)
d = tanken.typical_day(hist_with([12, 18], days=3), NOW, slow=True)
check("sparse, same pattern for 3 days: sparse, no countdown", d.get("sparse") is True and d["learn_days_left"] == 0)
d = tanken.typical_day(hist_with([12, 18], days=2), NOW, slow=True)
check("two days of sparse data: still counting down", d.get("sparse") is False and d["learn_days_left"] == 5)

two = hist_with(range(18, 24), days=2)  # the older day starts in the evening
two.update({k: v for k, v in hist_with(range(24), days=1).items()})
d = tanken.typical_day(two, NOW, slow=True)
check("two days of data starting in the evening: not sparse, countdown as today",
      d.get("sparse") is False and d["learn_days_left"] == 5 and d["typical"] is not None)

d = tanken.typical_day(hist_with(list(range(6, 23)), days=12), NOW, slow=True)
check("Tankerkönig-like, empty nights, 06-22 filled: curve as today",
      d.get("sparse") is False and d["learn_days_left"] == 0 and d["typical"][12] == 1.7 and d["typical"][3] is None
      and d["low"] == 1.7)
d = tanken.typical_day(hist_with(list(range(6, 23)), days=3), NOW, slow=True)
check("Tankerkönig-like, only 3 days: countdown as today", d.get("sparse") is False and d["learn_days_left"] == 4)

d = tanken.typical_day(hist_with(range(24), days=12), NOW, slow=True)
check("fully filled: unchanged", d.get("sparse") is False and d["learn_days_left"] == 0 and d["typical"][0] == 1.7)
d = tanken.typical_day(hist_with([12, 18], days=14, first=0), NOW, slow=True)
check("sparse, the full 14 days of 1-2 hours a day: sparse, no curve, no countdown",
      d.get("sparse") is True and d["typical"] is None and d["learn_days_left"] == 0)


def drifting(start):
    """One fresh hour a day, moving +1 clock hour each day for 14 days (a 24 h source whose fetch time drifts)."""
    h = {}
    for i in range(14):
        day = (dt_util.now() - timedelta(days=i)).strftime("%Y-%m-%d")
        h[f"{day}T{(start + i) % 24:02d}"] = [3.4, 2]
    return h


d = tanken.typical_day(drifting(6), NOW, slow=True)
check("drifting hour from 06: 14 different tip hours fill, so not sparse and the curve comes (the rule counts hours, not days)",
      d.get("sparse") is False and d["typical"] is not None and sum(d["typical"][h] is not None for h in range(6, 23)) == 14)
d = tanken.typical_day(drifting(12), NOW, slow=True)
check("drifting hour from 12: only 11 tip hours fill (the rest fall at 23 and 0-1), so sparse",
      d.get("sparse") is True and d["typical"] is None and d["learn_days_left"] == 0)

d = tanken.typical_day({}, NOW, slow=True)
check("empty history: not sparse, countdown", d.get("sparse") is False and d["learn_days_left"] == 7)

# Tankerkönig (key or integration) reads every 10 minutes: an empty hour means every station was closed, not a slow
# source. Stations open only 7 to 20 fill 13 of the 17 tip hours; that curve and tip stay as before the sparse rule.
tk = make({"sensor.a": station("Old", 1.50, 300)})
tk.cfg["key"] = "00000000-0000-4000-8000-000000000000"
tk.hist["D_e10"] = hist_with(range(7, 20), days=12)
d = tk.data_for(CAR)
check("Tankerkönig key, stations open 7 to 20: not sparse, the curve stays",
      d["source"] == "key" and d.get("sparse") is False and d["learn_days_left"] == 0 and d["typical"] is not None
      and d["typical"][7] == 1.7 and d["typical"][20] is None)
tk = make({"sensor.a": station("Old", 1.50, 300)})
tk.hist["D_e10"] = hist_with(range(7, 20), days=12)
d = tk.data_for(CAR)
check("Fuel Prices, the same 13 tip hours: sparse", d["source"] == "fuel_prices" and d.get("sparse") is True
      and d["typical"] is None)

print("FAIL: " + ", ".join(fails) if fails else "tanken_fresh: all ok")
sys.exit(1 if fails else 0)
