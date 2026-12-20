"""The Studio for an AI (studio_ai.py): read a dashboard's settings, propose changes, the Studio takes them once.

  uv run --python 3.14 --with homeassistant python dev/unit/studio_ai_test.py

- Every value is checked as the Studio would (bool, fixed options, range, entity of the right domain that exists);
  a value equal to the default means "back to the default" (None, the key goes).
- Admins only: without a user or as a plain user both tools answer with an error and store nothing.
- A proposal is never written into the dashboard: it waits for the Studio (casora/studio/proposal), which takes it once.
- The tool parameters convert to the JSON schema HA's MCP server sends (voluptuous_openapi).
- studio_schema.py lists every dashboard-wide Studio setting of the supported kinds (built from the panel).
"""

from __future__ import annotations

import asyncio
import os
import sys
import unittest
from types import SimpleNamespace

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, ROOT)

from homeassistant.helpers import llm  # noqa: E402

from custom_components.casora import studio_ai as sa  # noqa: E402
from custom_components.casora.studio_schema import FIELDS  # noqa: E402

try:
    import probatio as schema
except ImportError:
    import voluptuous as schema


def dash(**vars_):
    """A Casora desktop dashboard: two room views, the settings on each first card."""
    room = lambda path: {"path": path, "cards": [{"type": "custom:button-card", "template": "casora_room", "variables": dict(vars_)}]}
    return {"views": [room("home"), room("kitchen")]}


class FakeHass:
    def __init__(self, admin=True):
        self.data = {}
        self.states = SimpleNamespace(async_all=lambda: [SimpleNamespace(entity_id=e) for e in
                                                         ("media_player.living_tv", "binary_sensor.hall_motion", "light.hall")])
        users = {"admin": SimpleNamespace(is_admin=True), "plain": SimpleNamespace(is_admin=False)}

        async def get_user(uid):
            return users.get(uid)
        self.auth = SimpleNamespace(async_get_user=get_user)


def ctx(user):
    return SimpleNamespace(context=SimpleNamespace(user_id=user), language="en")


class StudioAiTest(unittest.TestCase):
    def setUp(self):
        self.dashes = {"casora-home": ("Home", dash(casora_screensaver="10", casora_screensaver_wake="binary_sensor.hall_motion"))}

        async def fake(hass):
            return self.dashes
        self._orig = sa._dashboards
        sa._dashboards = fake

    def tearDown(self):
        sa._dashboards = self._orig

    def run_(self, coro):
        return asyncio.run(coro)

    def test_schema(self):
        keys = {f["key"] for f in FIELDS}
        for k in ("laundry_inside", "casora_screensaver_wake_except", "casora_screensaver", "hold_timers", "use_12h"):
            self.assertIn(k, keys)
        self.assertTrue(all(f["type"] in ("bool", "select", "text", "range", "entity", "entities") for f in FIELDS))
        self.assertEqual(sa.FIELD["laundry_inside"]["where"], "Tapping & tablet › Washer and dryer")

    def test_check(self):
        st = {"media_player.living_tv": 1, "light.hall": 1}
        self.assertEqual(sa.check("laundry_inside", "4h", st), "4h")
        self.assertIsNone(sa.check("laundry_inside", "", st), "the default option")
        with self.assertRaises(sa.Refused):
            sa.check("laundry_inside", "3h", st)
        self.assertEqual(sa.check("casora_screensaver_wake_except", "media_player.living_tv", st), "media_player.living_tv")
        with self.assertRaises(sa.Refused):
            sa.check("casora_screensaver_wake_except", "light.hall", st)  # wrong domain
        with self.assertRaises(sa.Refused):
            sa.check("casora_screensaver_wake_except", "media_player.gone", st)  # does not exist
        b = next(f for f in FIELDS if f["type"] == "bool" and f["default"] is True)
        self.assertIsNone(sa.check(b["key"], True, st), "a bool at its default goes")
        self.assertIs(sa.check(b["key"], "false", st), False)
        with self.assertRaises(sa.Refused):
            sa.check("no_such_setting", 1, st)

    def test_read_and_propose(self):
        hass = FakeHass()
        r = self.run_(sa.async_read(hass))
        self.assertEqual(r["dashboard"]["url_path"], "casora-home")
        vals = {s["key"]: s["value"] for s in r["settings"]}
        self.assertEqual(vals["casora_screensaver_wake"], "binary_sensor.hall_motion")
        self.assertIsNone(vals["laundry_inside"])
        p = self.run_(sa.async_propose(hass, None, [{"key": "laundry_inside", "value": "2h"},
                                                     {"key": "casora_screensaver_wake_except", "value": "media_player.living_tv"},
                                                     {"key": "casora_screensaver", "value": "10"}]))
        self.assertEqual(set(p["changes"]), {"laundry_inside", "casora_screensaver_wake_except"}, "unchanged values left out")
        self.assertEqual(self.dashes["casora-home"][1]["views"][0]["cards"][0]["variables"].get("laundry_inside"), None,
                         "nothing written into the dashboard")
        # A second proposal adds to the first; the Studio takes both, once.
        self.run_(sa.async_propose(hass, "Home", [{"key": "laundry_inside", "value": "off"}]))
        got = sa.take(hass, "casora-home")
        self.assertEqual(got["changes"], {"laundry_inside": "off", "casora_screensaver_wake_except": "media_player.living_tv"})
        self.assertIsNone(sa.take(hass, "casora-home"), "handed over once")
        with self.assertRaises(sa.Refused):
            self.run_(sa.async_propose(hass, "Kitchen tablet", [{"key": "laundry_inside", "value": "2h"}]))

    def test_several_dashboards(self):
        self.dashes["casora-tablet"] = ("Tablet", dash())
        r = self.run_(sa.async_read(FakeHass()))
        self.assertEqual({d["url_path"] for d in r["dashboards"]}, {"casora-home", "casora-tablet"})
        with self.assertRaises(sa.Refused):
            self.run_(sa.async_propose(FakeHass(), None, [{"key": "laundry_inside", "value": "2h"}]))

    def test_tools_admin_only_and_schema(self):
        read, propose = sa.tools(llm, schema)
        for tool in (read, propose):
            # What HA's MCP server sends as inputSchema (mcp_server/server.py _format_tool).
            if hasattr(schema, "to_openapi"):
                out = schema.to_openapi(tool.parameters, openapi_version="3.1.0")
            else:
                from voluptuous_openapi import convert
                out = convert(tool.parameters)
            self.assertIn("properties", out)
        self.assertTrue(read.annotations.read_only)
        self.assertFalse(propose.annotations.destructive)
        hass = FakeHass()
        args = llm.ToolInput(tool_name=propose.name, tool_args={"changes": [{"key": "laundry_inside", "value": "2h"}]})
        for user in (None, "plain"):
            out = self.run_(propose.async_call(hass, args, ctx(user)))
            self.assertIn("error", out, user)
        self.assertEqual(hass.data.get(sa.DATA_KEY) or {}, {}, "nothing stored for a non-admin")
        out = self.run_(propose.async_call(hass, args, ctx("admin")))
        self.assertIn("laundry_inside", out["changes"])
        out = self.run_(read.async_call(hass, llm.ToolInput(tool_name=read.name, tool_args={}), ctx("admin")))
        self.assertEqual(out["pending_proposal"], {"laundry_inside": "2h"})


if __name__ == "__main__":
    unittest.main(verbosity=1)
