"""Shared fake for the Tanken unit tests: a Tanken backend on a fake Home Assistant (entity registry + states).

Import: sys.path.insert(0, <repo>/dev/unit/lib); from tanken_fake import make
"""

from __future__ import annotations

import os
import sys
from types import SimpleNamespace

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
sys.path.insert(0, ROOT)

from custom_components.casora import tanken  # noqa: E402


def ent(eid, platform="fuel_prices", domain="sensor", disabled=None):
    return SimpleNamespace(entity_id=eid, device_id=None, platform=platform, domain=domain, disabled_by=disabled)


def make(ents, states, cfg=None, unavailable=()):
    """A Tanken on `ents` (registry entries) and `states` ({entity_id: attributes}); no network, no storage.

    Entities in `unavailable` have the state "unavailable" (attributes kept, as Home Assistant does).
    """
    reg = SimpleNamespace(entities=SimpleNamespace(values=lambda: ents),
                          async_get=lambda eid: next((e for e in ents if e.entity_id == eid), None))
    tanken.er.async_get = lambda hass: reg
    tk = tanken.Tanken.__new__(tanken.Tanken)
    tk.hass = SimpleNamespace(
        states=SimpleNamespace(get=lambda eid: SimpleNamespace(state="unavailable" if eid in unavailable else "x", attributes=states[eid]) if eid in states else None),
        config=SimpleNamespace(latitude=54.30, longitude=10.0))
    tk.cfg = {"key": None, "radius": 5.0, "cars": {}, "last_request": 0.0, **(cfg or {})}
    tk.hist, tk.last_price, tk._last_sample, tk.slots = {}, {}, {}, []
    tk.status = {"ok": None, "error": None}
    tk.sensors, tk._add = {}, None
    tk._now = lambda: 1000.0
    tk._save_hist = lambda: None
    return tk
