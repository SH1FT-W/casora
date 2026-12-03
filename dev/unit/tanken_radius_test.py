"""Tanken radius rule per Fuel price source: Home fuel types use the Studio radius, Connected cars keep their rule.

  uv run --python 3.14 --with homeassistant python dev/unit/tanken_radius_test.py

Same two stations behind each of the three sources (one near home, one ~67 km away and cheaper).
A Home fuel type keeps only the near one and sets radius_km with every source; a Connected car at home
keeps today's rule (key: Studio radius; integration and Fuel Prices: no radius, both stations listed).
The day curve takes its sample from the stations that stay in the list.
"""

from __future__ import annotations

import os
import sys
import unittest
from types import SimpleNamespace

from homeassistant.util import dt as dt_util

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, ROOT)
sys.path.insert(0, os.path.join(ROOT, "dev", "unit", "lib"))

from tanken_fake import ent, make  # noqa: E402

from custom_components.casora import tanken  # noqa: E402

KEY = "00000000-0000-0000-0000-000000000000"
HOME_LNG = 10.0
NEAR, FAR = ("Near", 54.31, 1.999), ("Far", 54.90, 1.799)  # name, latitude, E10 price
CAR = {"device_id": "D", "name": "Car", "fuel": "e10", "tracker": None}


def fuel_prices():
    now = dt_util.now().isoformat()
    ents = [ent("sensor.fp_near"), ent("sensor.fp_far")]
    states = {e.entity_id: {"name": n, "brand": "B", "latitude": lat, "longitude": HOME_LNG,
                            "available_fuels": {"EURO95": p}, "currency": "EUR", "last_updated": now}
              for e, (n, lat, p) in zip(ents, (NEAR, FAR))}
    return make(ents, states)


def key():
    tk = make([], {}, {"key": KEY})
    stations = [tanken.make_station(n, "B", lat, HOME_LNG, True, {"e10": p}) for n, lat, p in (NEAR, FAR)]
    tk.slots = [{"lat": 54.30, "lng": HOME_LNG, "rad": 5.0, "raw": stations, "at": 1000.0, "due": 0.0, "used": 1000.0}]
    return tk


def integration():
    ents = [ent("sensor.tk_near", "tankerkoenig"), ent("sensor.tk_far", "tankerkoenig")]
    states = {e.entity_id: {"fuel_type": "E10", "station_name": n, "brand": "B", "latitude": lat,
                            "longitude": HOME_LNG}
              for e, (n, lat, _) in zip(ents, (NEAR, FAR))}
    tk = make(ents, states)
    price = {"sensor.tk_near": str(NEAR[2]), "sensor.tk_far": str(FAR[2])}
    tk.hass.states.get = lambda eid: SimpleNamespace(state=price[eid], attributes=states[eid])  # the price is the state
    return tk


# source: (builder, radius a Connected car gets, stations a Connected car lists)
SOURCES = {
    "key": (key, 5.0, ["Near"]),
    "integration": (integration, None, ["Near", "Far"]),
    "fuel_prices": (fuel_prices, None, ["Near", "Far"]),
}


def curve_sum(tk, hist_key):
    """Sum of the samples the day curve took for this sensor (one sample per call)."""
    return round(sum(b[0] for b in tk.hist[hist_key].values()), 3)


class TankenRadiusRule(unittest.TestCase):
    def setUp(self):
        self._orig = tanken.er.async_get

    def tearDown(self):
        tanken.er.async_get = self._orig

    def test_home_fuel_type_uses_the_studio_radius_with_every_source(self):
        for name, (build, _, _) in SOURCES.items():
            with self.subTest(source=name):
                tk = build()
                d = tk.home_data("e10")
                self.assertEqual(tk.source, name)
                self.assertEqual([s["n"] for s in d["stations"]], ["Near"])
                self.assertEqual(d["count"], 1)
                self.assertEqual(d["radius_km"], 5.0)
                self.assertEqual(d["price"], NEAR[2])
                self.assertEqual(curve_sum(tk, "home_e10"), NEAR[2])  # the far station feeds neither price nor curve

    def test_home_fuel_type_radius_follows_the_studio_setting(self):
        tk = fuel_prices()
        tk.cfg["radius"] = 100.0
        d = tk.home_data("e10")
        self.assertEqual(d["radius_km"], 100.0)
        self.assertEqual([s["n"] for s in d["stations"]], ["Far", "Near"])

    def test_connected_car_keeps_its_rule_with_every_source(self):
        for name, (build, radius, listed) in SOURCES.items():
            with self.subTest(source=name):
                tk = build()
                d = tk.data_for(CAR)
                self.assertEqual(tk.source, name)
                self.assertEqual(d["radius_km"], radius)
                self.assertCountEqual([s["n"] for s in d["stations"]], listed)
                expected = min(p for n, _, p in (NEAR, FAR) if n in listed)
                self.assertEqual(d["price"], expected)

    def test_connected_car_curve_sample_ignores_the_radius_with_every_source(self):
        for name, (build, _, listed) in SOURCES.items():
            with self.subTest(source=name):
                tk = build()
                tk.data_for(CAR)
                # Fuel Prices: the fresh far station still feeds the car's curve; the others sample the list price.
                expected = min(p for n, _, p in (NEAR, FAR) if n in listed)
                self.assertEqual(curve_sum(tk, "D_e10"), expected)


if __name__ == "__main__":
    unittest.main()
