"""Calendar filter persistence through the settings WebSocket command.

Run: uv run --python 3.14 --with homeassistant python dev/unit/calendar_settings_test.py
"""

import inspect
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from custom_components.casora import settings, share


class CalendarSettingsTest(unittest.IsolatedAsyncioTestCase):
    def test_dashboard_export_leaves_calendar_filter_out(self):
        data = share.build_export(
            title="Mock home", url_path="casora-mock", config={"views": []}, mobile_url=None, mobile=None,
            settings={"calendar_filter": "Termin-bbbbbb ffffff, Termin-hhhhhh", "calendars": [{"entity": "calendar.mock_day"}]}, photos={},
            version="26.11.26", exported="2026-11-13T10:00:00Z",
        )
        self.assertEqual(share.read_file(data)["settings"], {"calendars": [{"entity": "calendar.mock_day"}]})

    async def test_saved_filter_survives_readback_and_can_be_cleared(self):
        data = {}

        async def save(value):
            nonlocal data
            data = value

        store = SimpleNamespace(async_save=save, async_load=AsyncMock(side_effect=lambda: data))
        hass = SimpleNamespace(data={"casora": {"settings_store": store}})
        results = []
        connection = SimpleNamespace(send_result=lambda mid, result: results.append(result))
        command = inspect.unwrap(settings.ws_set)
        await command(hass, connection, {"id": 1, "settings": {
            "calendar_filter": "Termin-bbbbbb ffffff, Termin-hhhhhh", "calendars": [{"entity": "calendar.mock_day"}],
        }})
        self.assertEqual(results[-1]["settings"]["calendar_filter"], "Termin-bbbbbb ffffff, Termin-hhhhhh")
        self.assertEqual((await settings.async_load_settings(hass))["calendar_filter"], "Termin-bbbbbb ffffff, Termin-hhhhhh")
        await command(hass, connection, {"id": 2, "settings": {"calendar_filter": ""}})
        self.assertNotIn("calendar_filter", await settings.async_load_settings(hass))

    async def test_screensaver_filter_is_its_own_section_saved_like_the_filter(self):
        data = {}

        async def save(value):
            nonlocal data
            data = value

        store = SimpleNamespace(async_save=save, async_load=AsyncMock(side_effect=lambda: data))
        hass = SimpleNamespace(data={"casora": {"settings_store": store}})
        connection = SimpleNamespace(send_result=lambda mid, result: None)
        command = inspect.unwrap(settings.ws_set)
        await command(hass, connection, {"id": 1, "settings": {"calendar_filter": "alpha", "calendar_filter_screensaver": "naam vrij"}})
        stored = await settings.async_load_settings(hass)
        self.assertEqual((stored["calendar_filter"], stored["calendar_filter_screensaver"]), ("alpha", "naam vrij"))
        await command(hass, connection, {"id": 2, "settings": {"calendar_filter": "alpha", "calendar_filter_screensaver": ""}})
        stored = await settings.async_load_settings(hass)
        self.assertNotIn("calendar_filter_screensaver", stored)
        self.assertEqual(stored["calendar_filter"], "alpha")

    async def test_timed_first_section_survives_readback_and_off_is_stored(self):
        data = {}

        async def save(value):
            nonlocal data
            data = value

        store = SimpleNamespace(async_save=save, async_load=AsyncMock(side_effect=lambda: data))
        hass = SimpleNamespace(data={"casora": {"settings_store": store}})
        results = []
        connection = SimpleNamespace(send_result=lambda mid, result: results.append(result))
        command = inspect.unwrap(settings.ws_set)
        calendars = [{"entity": "calendar.mock_day"}]
        await command(hass, connection, {"id": 1, "settings": {
            "calendar_filter": "Termin-bbbbbb ffffff", "calendar_options": {"timed_first": True}, "calendars": calendars,
        }})
        stored = await settings.async_load_settings(hass)
        self.assertEqual(stored["calendar_filter"], "Termin-bbbbbb ffffff")
        self.assertEqual(stored["calendar_options"], {"timed_first": True})
        self.assertEqual(stored["calendars"], calendars)
        await command(hass, connection, {"id": 2, "settings": {
            "calendar_filter": "Termin-bbbbbb ffffff", "calendar_options": {"timed_first": False}, "calendars": calendars,
        }})
        self.assertEqual((await settings.async_load_settings(hass))["calendar_options"], {"timed_first": False})

    async def test_stored_calendar_options_survive_a_save_by_casora_26_11_37(self):
        # Rollback test B. The save path of 26.11.37 is the same code as today (git diff v26.11.37 is empty for
        # settings.py except the SECTIONS tuple, which lacked calendar_options). The tuple below is the 26.11.37 one,
        # frozen, so the merge of stored keys outside SECTIONS runs as that release ran it.
        frozen_sections_26_11_37 = ("waste", "calendars", "notify", "scenes", "contacts", "security", "media", "night_entity",
                                    "ebike", "umzug", "basis", "welcome", "community", "climate", "cameras", "calendar_filter")
        data = {"calendar_options": {"timed_first": True}, "calendars": [{"entity": "calendar.mock_day"}]}

        async def save(value):
            nonlocal data
            data = value

        store = SimpleNamespace(async_save=save, async_load=AsyncMock(side_effect=lambda: data))
        hass = SimpleNamespace(data={"casora": {"settings_store": store}})
        connection = SimpleNamespace(send_result=lambda mid, result: None)
        command = inspect.unwrap(settings.ws_set)
        with patch.object(settings, "SECTIONS", frozen_sections_26_11_37):
            await command(hass, connection, {"id": 1, "settings": {"calendar_filter": "Termin-bbbbbb ffffff"}})
        stored = await settings.async_load_settings(hass)
        self.assertEqual(stored["calendar_options"], {"timed_first": True})
        self.assertEqual(stored["calendar_filter"], "Termin-bbbbbb ffffff")

    async def test_bin_types_are_stored_and_an_empty_list_survives(self):
        data = {}

        async def save(value):
            nonlocal data
            data = value

        store = SimpleNamespace(async_save=save, async_load=AsyncMock(side_effect=lambda: data))
        hass = SimpleNamespace(data={"casora": {"settings_store": store}})
        connection = SimpleNamespace(send_result=lambda mid, result: None)
        command = inspect.unwrap(settings.ws_set)
        entry = {"words": ["textil"], "color": "#AF52DE", "icon": "mdi:tshirt-crew"}
        await command(hass, connection, {"id": 1, "settings": {"bin_types": {"list": [entry]}}})
        self.assertEqual((await settings.async_load_settings(hass))["bin_types"], {"list": [entry]})
        # An empty list is a choice (all bin types deleted), not "nothing set".
        await command(hass, connection, {"id": 2, "settings": {"bin_types": {"list": []}}})
        self.assertEqual((await settings.async_load_settings(hass))["bin_types"], {"list": []})

    async def test_bin_types_are_cleaned_on_save(self):
        data = {}

        async def save(value):
            nonlocal data
            data = value

        store = SimpleNamespace(async_save=save, async_load=AsyncMock(side_effect=lambda: data))
        hass = SimpleNamespace(data={"casora": {"settings_store": store}})
        connection = SimpleNamespace(send_result=lambda mid, result: None)
        command = inspect.unwrap(settings.ws_set)
        good = {"words": ["textil"], "color": "var(--casora-color-pink, #ff4d70)", "icon": "mdi:tshirt-crew"}
        sent = [
            good,
            # Bad colour and icon go, the words stay; unknown keys go.
            {"words": [" bio ", "", 5, "x" * 500], "color": "url(https://example.invalid/t.png)", "icon": "trash", "x": 1},
            {"words": ["rest"], "color": "red !important", "icon": 'mdi:x" onload="y'},
            {"words": ["glas"], "color": "\\75 rl(x)"},
            {"words": ["papier"], "color": "rgb(1, 2, 3)", "icon": "hass:delete"},
            # No usable words: dropped.
            {"words": [], "color": "#123456"}, {"words": "textil"}, {"color": "#123456"}, None, "x", 5,
        ]
        await command(hass, connection, {"id": 1, "settings": {"bin_types": {"list": sent, "other": 1}}})
        self.assertEqual((await settings.async_load_settings(hass))["bin_types"], {"list": [
            good, {"words": ["bio"]}, {"words": ["rest"]}, {"words": ["glas"]},
            {"words": ["papier"], "color": "rgb(1, 2, 3)", "icon": "hass:delete"},
        ]})
        # Caps: entries, words per entry, word and colour length.
        many = [{"words": [f"w{i}"]} for i in range(settings.BIN_TYPES_MAX + 5)]
        many[0] = {"words": [f"v{i}" for i in range(settings.BIN_WORDS_MAX + 5)], "color": "#" + "a" * 300}
        await command(hass, connection, {"id": 2, "settings": {"bin_types": {"list": many}}})
        kept = (await settings.async_load_settings(hass))["bin_types"]["list"]
        self.assertEqual(len(kept), settings.BIN_TYPES_MAX)
        self.assertEqual(len(kept[0]["words"]), settings.BIN_WORDS_MAX)
        self.assertNotIn("color", kept[0])
        # A section that is not even a list is not stored.
        await command(hass, connection, {"id": 3, "settings": {"bin_types": {"list": "x"}, "waste": {"duty_months": [3]}}})
        self.assertNotIn("bin_types", await settings.async_load_settings(hass))

if __name__ == "__main__":
    unittest.main()
