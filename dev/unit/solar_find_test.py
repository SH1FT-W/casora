"""Solar Tip: sources and free power from the Energy settings (raumklima.py find_solar / solar_free).

  uv run --python 3.14 --with homeassistant python dev/unit/solar_find_test.py

Runs over dev/unit/solar_tip_cases.json: one case per Energy settings layout that decides something.
"""

from __future__ import annotations

import asyncio
import json
import os
import sys
from types import SimpleNamespace

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, ROOT)

from custom_components.casora import raumklima as R  # noqa: E402

ENTITIES: list[dict] = []  # the case's registry entries (solar storage devices); none by default
R.er = SimpleNamespace(async_get=lambda _h: SimpleNamespace(
    entities={e["entity_id"]: SimpleNamespace(domain="sensor", disabled_by=None, **e) for e in ENTITIES}))

fails = 0


def check(label, ok, info=None):
    global fails
    print(("  ok     " if ok else "  FAIL   ") + label + ("" if ok or info is None else f" – {info}"))
    fails += not ok


class States:
    def __init__(self, raw):
        self.d = {k: SimpleNamespace(state=str(v[0]), attributes={"unit_of_measurement": v[1]}) for k, v in raw.items()}

    def get(self, eid):
        return self.d.get(eid)

    def async_all(self, _domain=None):
        return list(self.d.values())


with open(os.path.join(ROOT, "dev", "unit", "solar_tip_cases.json"), encoding="utf-8") as f:
    cases = json.load(f)

for case in cases:
    hass = SimpleNamespace(states=States(case["states"]), data={})
    ENTITIES[:] = case.get("entities", [])
    src = R.find_solar(hass, {"energy_sources": case["sources"]})
    want = case["expect"]
    if want is None:
        check(case["name"] + ": no tip", src is None, src)
        continue
    if src is None:
        check(case["name"], False, "no source found")
        continue
    check(case["name"] + ": mode", src["mode"] == want.get("mode", "energy"), src["mode"])
    if "grid" in want:
        got = {k: src[k] for k in ("grid", "battery")}
        check(case["name"] + ": sources", got == {"grid": want["grid"], "battery": want["battery"]}, got)
    free, soc = R.solar_free(hass, src)
    check(case["name"] + ": free power and level", (free, soc) == (want["free"], want["soc"]), (free, soc))


# The same cases in the format of HA 2027.1: "sources" with resource/type, power settings in "rate_config".
V2_TYPES = {"grid": ("electricity", "meter"), "solar": ("electricity", "production"),
            "battery": ("electricity", "storage")}


def v2(source):
    out = {k: v for k, v in source.items() if k != "power_config"}
    out["resource"], out["type"] = V2_TYPES[source["type"]]
    if "power_config" in source:
        out["rate_config"] = source["power_config"]
    return out


for case in cases:
    if any("flow_from" in s or "power" in s for s in case["sources"]):
        continue  # the old grid format with lists is gone long before 2027.1
    hass = SimpleNamespace(states=States(case["states"]), data={})
    ENTITIES[:] = case.get("entities", [])
    want, src = case["expect"], R.find_solar(hass, {"sources": [v2(s) for s in case["sources"]], "devices": []})
    if want is None or src is None:
        check(case["name"] + " (2027.1): " + ("no tip" if want is None else "source found"),
              (src is None) == (want is None), src)
        continue
    check(case["name"] + " (2027.1): free power and level", R.solar_free(hass, src) == (want["free"], want["soc"]),
          R.solar_free(hass, src))

# A power sensor that disappears after start must switch the tip off (no stale "on", no lost sources).
async def _stale() -> None:
    prefs = {"energy_sources": [{"type": "grid", "stat_rate": "sensor.grid"}, {"type": "solar", "stat_energy_from": "sensor.pv_kwh"}]}

    async def get_prefs(_h):
        return prefs

    R._energy_prefs = get_prefs
    hass = SimpleNamespace(states=States({"sensor.grid": [-1500, "W"]}), data={})
    rk = R.Raumklima(hass, SimpleNamespace(options={}))
    rk.solar_enabled = True
    await rk.async_find()
    rk.compute()
    check("stale: free power shows the tip", rk.solar_state["raw"] is True, rk.solar_state)
    del hass.states.d["sensor.grid"]  # integration reload: the sensor has no state for a moment
    await rk._refind()
    rk.compute()
    check("stale: sensor gone, raw tip goes off", rk.solar_state["raw"] is False, rk.solar_state)
    check("stale: sources survive the re-check", rk.solar is not None)

    # A re-check that finds no sources (Energy prefs empty after an error) must switch a tip that is on off.
    hass.states.d["sensor.grid"] = SimpleNamespace(state="-1500", attributes={"unit_of_measurement": "W"})
    await rk._refind()
    rk.compute()
    check("no source: tip is on before the re-check", rk.solar_state["raw"] is True, rk.solar_state)
    prefs.clear()  # _energy_prefs answers {} on an error
    await rk._refind()
    rk.compute()
    check("no source: tip goes off", rk.solar_state == {"raw": False, "frei_w": 0, "akku": None}, rk.solar_state)


asyncio.run(_stale())

print("FAIL:", fails) if fails else print("all ok")
sys.exit(1 if fails else 0)
