"""Assumptions about Home Assistant, checked against the installed homeassistant package (no running HA).

  "$(tools/ha-venv.sh install)/bin/python" dev/unit/ha_annahmen_test.py     # gate's standard HA version
  dev/qa/ha-annahmen.sh [stable] [beta] [<version>]                          # newest stable + beta
  uv run --python 3.14 --with homeassistant python dev/unit/ha_annahmen_test.py   # CI (newest HA release)

@ha-venv: the gate runs this file with the Python of tools/ha-venv.sh (its standard HA version), not via uv.

Every test names the Casora code that relies on the behaviour ("Casora:"). A red test means: HA changed
that behaviour, look at the named place before users do (issue #25: HA 2026.10 made every device_tracker
diagnostic and the pet field stayed empty). The list with the reasoning is docs/ha-annahmen.md.
Tests that need the frontend package (hass_frontend) are skipped without it; ha-annahmen.sh installs it.
"""

from __future__ import annotations

import asyncio
import glob
import inspect
import json
import logging
import os
import re
import sys
import tempfile
import unittest
import warnings
from datetime import timedelta
from types import MappingProxyType

warnings.simplefilter("ignore")
try:
    import homeassistant  # noqa: F401
except ImportError:
    print("ha_annahmen_test: homeassistant is not installed - run it with the Python of tools/ha-venv.sh")
    sys.exit(2)

from homeassistant import bootstrap, config_entries, loader
from homeassistant.const import EntityCategory, __version__ as HA_VERSION
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_platform
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import label_registry as lr
from homeassistant.helpers.device_registry import DeviceInfo

import homeassistant.components  # noqa: E402

COMPONENTS = os.path.dirname(homeassistant.components.__file__)
logging.basicConfig(level=logging.CRITICAL)


# ── Small real HA: registries, one config entry, entities added through a real EntityPlatform ──────────────
def _entry(domain: str) -> config_entries.ConfigEntry:
    """A config entry; the constructor's required keyword arguments change between versions."""
    vals = {"domain": domain, "title": domain, "data": {}, "options": {}, "source": "user", "version": 1,
            "minor_version": 1, "unique_id": None, "discovery_keys": MappingProxyType({}), "subentries_data": None}
    sig = inspect.signature(config_entries.ConfigEntry)
    return config_entries.ConfigEntry(**{n: vals.get(n) for n, p in sig.parameters.items()
                                         if p.kind == p.KEYWORD_ONLY and p.default is inspect.Parameter.empty})


class HATest(unittest.IsolatedAsyncioTestCase):
    PLATFORM = "tractive"

    async def asyncSetUp(self) -> None:
        self._dir = tempfile.TemporaryDirectory()
        self.hass = HomeAssistant(self._dir.name)
        loader.async_setup(self.hass)
        self.hass.config_entries = config_entries.ConfigEntries(self.hass, {})
        await bootstrap.async_load_base_functionality(self.hass)
        self.entry = _entry(self.PLATFORM)
        self.hass.config_entries._entries[self.entry.entry_id] = self.entry
        self.dev = dr.async_get(self.hass).async_get_or_create(
            config_entry_id=self.entry.entry_id, identifiers={(self.PLATFORM, "hw")}, name="Tracker ABC")

    async def asyncTearDown(self) -> None:
        await self.hass.async_stop(force=True)
        self._dir.cleanup()

    async def add(self, domain: str, entity):
        p = entity_platform.EntityPlatform(hass=self.hass, logger=logging.getLogger(__name__), domain=domain,
                                           platform_name=self.PLATFORM, platform=None,
                                           scan_interval=timedelta(seconds=30), entity_namespace=None)
        p.config_entry = self.entry
        await p.async_add_entities([entity])
        return self.hass.states.get(entity.entity_id), er.async_get(self.hass).async_get(entity.entity_id)

    def display(self) -> dict:
        """hass.entities as the frontend receives it: the real config/entity_registry/list_for_display answer."""
        from homeassistant.components.config.entity_registry import websocket_list_entities_for_display
        sent = []

        class Conn:
            def send_message(self, msg):
                sent.append(msg)

        fn = getattr(websocket_list_entities_for_display, "__wrapped__", websocket_list_entities_for_display)
        msg = {"id": 1, "type": "config/entity_registry/list_for_display"}
        # Through the command's own schema, as the websocket does: from 2026.12 it fills the include/exclude defaults.
        schema = getattr(websocket_list_entities_for_display, "_ws_schema", None)
        fn(self.hass, Conn(), schema(msg) if callable(schema) else msg)
        res = json.loads(sent[0])["result"]
        return {e["ei"]: e for e in res["entities"]} | {"__categories__": res["entity_categories"]}

    def on_device(self):
        return DeviceInfo(identifiers={(self.PLATFORM, "hw")})


def tracker_cls():
    from homeassistant.components.device_tracker import TrackerEntity

    class Tracker(TrackerEntity):
        _attr_has_entity_name = True
        _attr_name = None
        _attr_unique_id = "tracker"
        _attr_latitude = 52.5
        _attr_longitude = 13.4
    return Tracker


def sensor_cls(**kw):
    from homeassistant.components.sensor import SensorEntity
    return type("Sensor", (SensorEntity,), {"_attr_has_entity_name": True, "_attr_native_value": 21.4,
                                            "_attr_unique_id": kw.get("_attr_unique_id", "s1"), **kw})


# ── Entity categories ───────────────────────────────────────────────────────────────────────────────────────
class Categories(HATest):
    async def test_device_tracker_is_diagnostic(self):
        """Every device_tracker is diagnostic (BaseTrackerEntity; already so in 2026.9.4).

        Casora: panel/casora-panel.js listCategory() ignores the category of device_trackers only, so pet
        trackers stay in the device lists (issue #25); dev/casora_mock inherits it from TrackerEntity.
        Red: HA changed the default - listCategory() and the test house may need adjusting."""
        T = tracker_cls()
        T._attr_device_info = self.on_device()
        _, entry = await self.add("device_tracker", T())
        self.assertEqual(entry.entity_category, EntityCategory.DIAGNOSTIC)
        from homeassistant.components.device_tracker import ScannerEntity
        self.assertEqual(type("Scanner", (ScannerEntity,), {})().entity_category, EntityCategory.DIAGNOSTIC)

    async def test_sensor_has_no_default_category(self):
        """Sensors and binary sensors have no category of their own.

        Casora: room/device lists (panel/casora-panel-basis.js, casora-panel-b-plus.js, scripts/casora-core.js
        power sensors, raumklima.py) drop every entity with a category. Red: HA now categorises plain sensors,
        those lists would empty out."""
        S = sensor_cls(_attr_name="Battery", _attr_device_info=self.on_device())
        _, entry = await self.add("sensor", S())
        self.assertIsNone(entry.entity_category)
        from homeassistant.components.binary_sensor import BinarySensorEntity
        B = type("Binary", (BinarySensorEntity,), {"_attr_has_entity_name": True, "_attr_name": "Door",
                                                    "_attr_unique_id": "b1", "_attr_device_info": self.on_device()})
        _, entry = await self.add("binary_sensor", B())
        self.assertIsNone(entry.entity_category)

    async def test_update_default_category(self):
        """Update entities: config with INSTALL, else diagnostic, unless the integration sets one.

        Casora: the Studio's room/device suggestions (casora-panel-basis.js) never offer update entities because
        of this; dev/casora_mock's update entities inherit it from UpdateEntity. Red: check those lists."""
        from homeassistant.components.update import UpdateEntity, UpdateEntityFeature

        class U(UpdateEntity):
            _attr_unique_id = "u1"
            _attr_name = "Firmware"
            _attr_installed_version = "1"
            _attr_latest_version = "2"
            _attr_supported_features = UpdateEntityFeature.INSTALL
        self.assertEqual(U().entity_category, EntityCategory.CONFIG)
        U._attr_supported_features = UpdateEntityFeature(0)
        self.assertEqual(U().entity_category, EntityCategory.DIAGNOSTIC)


# ── hass.entities (entity registry display list) ───────────────────────────────────────────────────────────
class RegistryDisplay(HATest):
    async def test_display_fields(self):
        """config/entity_registry/list_for_display carries the fields Casora reads from hass.entities.

        Wire keys: ei, pl, di, ai, tk, ec (index into entity_categories), hb, en, dp, lb, ic.
        Casora: entity_category/hidden in casora-panel-basis.js (room lists), casora-panel.js listCategory(),
        scripts/casora-core.js; translation_key/platform in scripts/local/00-finder.js (casoraDevice, byKey,
        casoraLaundryFind), 26-haustier.js, 24-klingel.js; area_id/device_id everywhere (rooms);
        display_precision in dashboards/casora/button_card_templates.json. Red: a key was renamed or dropped."""
        area = ar.async_get(self.hass).async_get_or_create("Kitchen")
        label = lr.async_get(self.hass).async_create("Test")
        S = sensor_cls(_attr_name="Battery", _attr_translation_key="battery_level", _attr_device_info=self.on_device(),
                       _attr_entity_category=EntityCategory.DIAGNOSTIC)
        _, entry = await self.add("sensor", S())
        er.async_get(self.hass).async_update_entity(
            entry.entity_id, hidden_by=er.RegistryEntryHider.USER, area_id=area.id, labels={label.label_id},
            icon="mdi:battery")
        er.async_get(self.hass).async_update_entity_options(entry.entity_id, "sensor", {"display_precision": 2})
        d = self.display()
        e = d[entry.entity_id]
        self.assertEqual(e["pl"], self.PLATFORM)
        self.assertEqual(e["di"], self.dev.id)
        self.assertEqual(e["ai"], area.id)
        self.assertEqual(e["tk"], "battery_level")
        self.assertEqual(d["__categories__"][str(e["ec"])], "diagnostic")
        self.assertIs(e["hb"], True)
        self.assertEqual(e["lb"], [label.label_id])
        self.assertEqual(e["ic"], "mdi:battery")
        self.assertEqual(e["dp"], 2)
        self.assertEqual(e["en"], "Battery")

    async def test_disabled_entities_not_listed(self):
        """Disabled entities are missing from hass.entities.

        Casora: checks like `e.disabled_by` on hass.entities (casora-panel-basis.js) are only a safety net;
        Python code (tanken.py, raumklima.py) filters disabled_by on the registry itself. Red: disabled entities
        appear in hass.entities, check that they are filtered everywhere."""
        S = sensor_cls(_attr_name="Battery", _attr_device_info=self.on_device())
        _, entry = await self.add("sensor", S())
        er.async_get(self.hass).async_update_entity(entry.entity_id, disabled_by=er.RegistryEntryDisabler.USER)
        self.assertNotIn(entry.entity_id, self.display())

    async def test_name_is_entity_part_only(self):
        """hass.entities[id].name is the entity's own name part: user name, else its name without the device.

        Casora: "registry name first" in casora-panel-b-ux.js (device list), casora-panel-types.js,
        casora-panel-b-plus.js (scene dialog), casora-panel-b-mehr.js (search). Red: names change in the Studio."""
        S = sensor_cls(_attr_name="Battery", _attr_device_info=self.on_device())
        _, entry = await self.add("sensor", S())
        self.assertEqual(self.display()[entry.entity_id]["en"], "Battery")
        er.async_get(self.hass).async_update_entity(entry.entity_id, name="Bello Akku")
        self.assertEqual(self.display()[entry.entity_id]["en"], "Bello Akku")

    async def test_unnamed_tracker_has_no_name(self):
        """A tracker named after its device (has_entity_name, name None) has no name in hass.entities.

        Casora: panel/casora-panel.js petName() takes hass.entities[id].name as the user's own name for the
        pet, else the pet device. Red: HA fills in a name, the pet field would show "Tracker <id>"."""
        T = tracker_cls()
        T._attr_device_info = self.on_device()
        _, entry = await self.add("device_tracker", T())
        self.assertNotIn("en", self.display()[entry.entity_id])

    async def test_temperature_default_display_precision(self):
        """A temperature sensor in °C without a suggested precision gets display_precision 1 from HA.

        Casora: number formatting in the card templates (display_precision in button_card_templates.json) and
        the test house (it does not set native units, so no dp there). Red: values may show more/fewer digits."""
        S = sensor_cls(_attr_name="Temperature", _attr_device_class="temperature",
                       _attr_native_unit_of_measurement="°C", _attr_device_info=self.on_device())
        _, entry = await self.add("sensor", S())
        self.assertEqual(self.display()[entry.entity_id].get("dp"), 1)


# ── friendly_name ───────────────────────────────────────────────────────────────────────────────────────────
class Floors(HATest):
    def ws(self, fn, msg_type: str):
        sent = []

        class Conn:
            def send_message(self, msg):
                sent.append(msg)

            def send_result(self, msg_id, result=None):
                from homeassistant.helpers.json import json_bytes
                sent.append(json_bytes({"id": msg_id, "result": result}))

        getattr(fn, "__wrapped__", fn)(self.hass, Conn(), {"id": 1, "type": msg_type})
        m = sent[0]
        return json.loads(m if isinstance(m, str) else m.decode())["result"]

    async def test_floor_and_area_lists(self):
        """config/floor_registry/list gives floor_id and name in the user's order (floor_registry/reorder, Settings >
        Areas); config/area_registry/list gives each area's floor_id (None without a floor). The frontend keys
        hass.floors by floor_id in that order and hass.areas by area_id.

        Casora: scripts/local/04-navigation.js casoraRoomFloors (room list grouped by floor, #224: phone sheet and the
        room bar's list on tablet/display). Red: a field was renamed or the order no longer follows the reorder."""
        from homeassistant.components.config.area_registry import websocket_list_areas
        from homeassistant.components.config.floor_registry import websocket_list_floors
        from homeassistant.helpers import floor_registry as fr
        F = fr.async_get(self.hass)
        eg = F.async_create("Ground floor", level=0)
        og = F.async_create("Upper floor", level=1)
        F.async_reorder([og.floor_id, eg.floor_id])
        A = ar.async_get(self.hass)
        kitchen = A.async_create("Kitchen", floor_id=eg.floor_id)
        A.async_create("Garden")
        floors = self.ws(websocket_list_floors, "config/floor_registry/list")
        self.assertEqual([f["floor_id"] for f in floors], [og.floor_id, eg.floor_id])
        self.assertEqual({f["floor_id"]: f["name"] for f in floors}, {og.floor_id: "Upper floor", eg.floor_id: "Ground floor"})
        areas = {a["area_id"]: a for a in self.ws(websocket_list_areas, "config/area_registry/list")}
        self.assertEqual(areas[kitchen.id]["floor_id"], eg.floor_id)
        self.assertEqual(areas[kitchen.id]["name"], "Kitchen")
        self.assertIsNone(next(a for a in areas.values() if a["name"] == "Garden")["floor_id"])

    def test_frontend_keys_floors_by_id(self):
        """The frontend builds hass.floors as {floor_id: entry} from the floor list (same as hass.areas by area_id).

        Casora: casoraRoomFloors reads hass.floors[floor_id].name and Object.keys(hass.floors) as HA's order."""
        try:
            import hass_frontend
        except ImportError:
            self.skipTest("hass_frontend not installed")
        root = os.path.join(os.path.dirname(hass_frontend.__file__), "frontend_latest")
        pat = re.compile(r"for\(const (\w+) of \w+\)\w+\[\1\.floor_id\]=\1;[^;]{0,80}hass\?\.floors")
        hit = False
        for p in sorted(glob.glob(os.path.join(root, "app.*.js"))) + sorted(glob.glob(os.path.join(root, "core.*.js"))):
            with open(p, encoding="utf-8", errors="ignore") as f:
                if pat.search(f.read()):
                    hit = True
                    break
        self.assertTrue(hit, "hass.floors = {floor_id: entry} not found in the frontend")


class FriendlyName(HATest):
    async def test_device_name_in_front(self):
        """friendly_name = device name (name_by_user first) + " " + entity name; device name alone without one.

        Casora: scripts/local/00-finder.js wasteLabel() strips the device name in front of bin sensors (issue #27,
        Waste Collection Schedule), many popups strip the device name from row labels. Red: labels double up
        or lose words."""
        S = sensor_cls(_attr_name="Battery", _attr_device_info=self.on_device())
        ent = S()
        st, _ = await self.add("sensor", ent)
        self.assertEqual(st.attributes["friendly_name"], "Tracker ABC Battery")
        T = tracker_cls()
        T._attr_device_info = self.on_device()
        st2, _ = await self.add("device_tracker", T())
        self.assertEqual(st2.attributes["friendly_name"], "Tracker ABC")
        dr.async_get(self.hass).async_update_device(self.dev.id, name_by_user="Collar")
        await self.hass.async_block_till_done()
        ent.async_write_ha_state()
        self.assertEqual(self.hass.states.get(st.entity_id).attributes["friendly_name"], "Collar Battery")

    async def test_user_name_and_device(self):
        """An entity name the user gave: up to HA 2026.10 the friendly_name is that name alone, since 2026.11
        (entity registry 1.24) the device name (name_by_user first) stands in front of it as well, also when
        the name already starts with the device. hass.entities name is the user's name alone on both.

        Casora: wasteLabel() (00-finder.js) and the Studio picker (casora-panel.js _entMetaRaw) take the
        hass.entities name when the friendly_name is "[device ]name", then drop the device in front, so bin and
        picker names are the same on both versions (dev/unit/abfall_wcs.mjs, ha211). Red: the friendly_name
        or the hass.entities name of user-named entities changed again - look at both places."""
        S = sensor_cls(_attr_name="Battery", _attr_device_info=self.on_device())
        st, entry = await self.add("sensor", S())
        reg = er.async_get(self.hass)
        since_2026_11 = er.STORAGE_VERSION_MINOR >= 24   # the registry version that brought the change
        fn = lambda: self.hass.states.get(st.entity_id).attributes["friendly_name"]  # noqa: E731
        for name, old, new in [("Paper bin", "Paper bin", "Tracker ABC Paper bin"),
                               ("Tracker ABC Paper bin", "Tracker ABC Paper bin", "Tracker ABC Tracker ABC Paper bin")]:
            reg.async_update_entity(entry.entity_id, name=name)
            await self.hass.async_block_till_done()
            self.assertEqual(fn(), new if since_2026_11 else old, name)
            self.assertEqual(self.display()[entry.entity_id]["en"], name, name)
        reg.async_update_entity(entry.entity_id, name="Paper bin")
        dr.async_get(self.hass).async_update_device(self.dev.id, name_by_user="Yard")
        await self.hass.async_block_till_done()
        self.assertEqual(fn(), "Yard Paper bin" if since_2026_11 else "Paper bin")
        self.assertEqual(self.display()[entry.entity_id]["en"], "Paper bin")

    async def test_legacy_name_gets_device_prefix(self):
        """Entities without has_entity_name on a device: friendly_name = device + own name, unless the name
        already starts with the device name (HA 2026.10 naming); hass.entities name is without the device.

        Casora: same places as above, and dev/casora_mock (all its entities are legacy-named, the fixture's
        friendly names already start with the device name). Red: friendly names in the test house change."""
        S = sensor_cls(_attr_has_entity_name=False, _attr_name="Temp", _attr_device_info=self.on_device())
        st, entry = await self.add("sensor", S())
        self.assertEqual(st.attributes["friendly_name"], "Tracker ABC Temp")
        S2 = sensor_cls(_attr_unique_id="s2", _attr_has_entity_name=False, _attr_name="Tracker ABC Humidity",
                        _attr_device_info=self.on_device())
        st2, entry2 = await self.add("sensor", S2())
        self.assertEqual(st2.attributes["friendly_name"], "Tracker ABC Humidity")
        self.assertEqual(self.display()[entry2.entity_id]["en"], "Humidity")


# ── Foreign core integrations: translation keys Casora looks for ────────────────────────────────────────────
# (platform, domain or "*", keys, Casora place). Matched against strings.json "entity" of the integration,
# else as a quoted string in its Python source (some keys have no translation, e.g. La Marzocco "main").
KEYS = [
    ("tractive", "sensor", ["tracker_state", "activity_time", "rest_time", "daily_goal", "minutes_day_sleep",
                            "minutes_night_sleep"], "scripts/local/26-haustier.js P.find (KEYS)"),
    ("tractive", "binary_sensor", ["tracker_power_saving"], "26-haustier.js P.find"),
    ("tractive", "switch", ["live_tracking", "tracker_buzzer", "tracker_led"], "26-haustier.js P.find"),
    ("systemmonitor", "sensor", ["disk_use_percent", "disk_free", "processor_use", "memory_use_percent"],
     "scripts/local/57-system.js S.monitor (System popup, section System)"),
    ("reolink", "camera", ["main", "sub", "snapshots_main", "snapshots_sub"],
     "scripts/casora-core.js casoraCamStill, 24-klingel.js liveCam, casora-panel-b-ux.js bellCam"),
    ("reolink", "binary_sensor", ["visitor", "person", "vehicle", "pet", "animal", "package", "face"],
     "24-klingel.js KL.find, casora-panel-types.js (visitor)"),
    ("reolink", "select", ["play_quick_reply_message", "auto_quick_reply_message", "doorbell_led", "day_night_mode"],
     "24-klingel.js KL.find"),
    ("reolink", "number", ["volume", "volume_speak", "volume_doorbell", "auto_quick_reply_time"], "24-klingel.js KL.find"),
    ("reolink", "switch", ["doorbell_button_sound", "record_audio", "privacy_mode", "ir_lights"], "24-klingel.js KL.find"),
    ("reolink", "light", ["status_led"], "24-klingel.js KL.find"),
    ("reolink", "siren", ["siren"], "24-klingel.js KL.find"),
    ("reolink", "sensor", ["wifi_signal", "day_night_state"], "24-klingel.js KL.find"),
    ("roborock", "sensor", ["status", "current_room", "clean_percent", "cleaning_area", "cleaning_time", "vacuum_error",
                            "dock_error", "last_clean_start", "last_clean_end", "total_cleaning_count",
                            "total_cleaning_time", "total_cleaning_area", "mop_drying_remaining_time",
                            "main_brush_time_left", "side_brush_time_left", "filter_time_left", "sensor_time_left",
                            "strainer_time_left"],
     "00-finder.js casoraDevice.vacuumFields (02-devices.js V.resolve, casora-panel.js find.vac), live_finder.py VACUUM_FIELDS"),
    ("roborock", "*", ["dnd_switch", "dnd_start_time", "dnd_end_time", "cleaning_mode", "mop_intensity", "mop_mode",
                       "dust_collection_mode", "selected_map", "volume", "water_shortage", "dirty_box_full",
                       "clean_box_empty", "mop_attached", "water_box_attached", "reset_main_brush_consumable",
                       "reset_side_brush_consumable", "reset_air_filter_consumable", "reset_sensor_consumable"],
     "00-finder.js vacuumFields/vacuumMap, 02-devices.js V.resolve"),
    ("ecovacs", "sensor", ["stats_area", "stats_time", "error", "total_stats_area", "total_stats_time", "total_stats_cleanings"],
     "00-finder.js casoraDevice.vacuumFields (fallback keys), live_finder.py VACUUM_FIELDS"),
    ("home_connect", "*", ["operation_state", "program_progress", "program_finish_time", "door", "active_program",
                           "selected_program", "pause_program", "resume_program", "stop_program",
                           "bean_amount", "coffee_temperature", "fill_quantity"],
     "00-finder.js casoraLaundryFind.SOURCES (fields + dish for _casoraDish), live_finder.py, 25-coffee.js"),
    ("home_connect", "select", ["active_program", "selected_program"], "00-finder.js SOURCES home_connect.dish"),
    ("home_connect", "button", ["stop_program"], "00-finder.js SOURCES home_connect.dish"),
    ("home_connect", "number", ["start_in_relative"], "00-finder.js SOURCES home_connect.dish startIn (issue #77)"),
    ("home_connect", "switch", ["power", "extra_dry", "half_load", "vario_speed_plus", "silence_on_demand", "hygiene_plus",
                                "intensiv_zone"], "00-finder.js SOURCES home_connect.dish (power_sw, options, issue #77)"),
    ("home_connect", "binary_sensor", ["remote_start"], "00-finder.js SOURCES home_connect.dish remoteStart"),
    ("home_connect", "*", ["oven_current_cavity_temperature", "setpoint_temperature", "child_lock", "fast_pre_heat",
                           "pause_program", "resume_program"],
     "00-finder.js casoraOvenFind.fields (oven tile, Studio, _casoraOven popup), live_finder.py OVEN_FIELDS"),
    ("home_connect", "sensor", ["salt_nearly_empty", "salt_lack", "program_blocked_salt_lack", "rinse_aid_nearly_empty",
                                "rinse_aid_lack", "smart_filter_cleaning_reminder", "machine_care_reminder",
                                "machine_care_and_filter_cleaning_reminder",
                                "machine_care_and_low_maintenance_filter_cleaning_reminder"],
     "00-finder.js SOURCES home_connect.dish (refills/care, 02-devices.js D.fill/onEv: present = due)"),
    ("miele", "*", ["status", "program_id", "program_phase", "drying_step", "remaining_time", "finish", "elapsed_time",
                    "start", "energy_consumption", "spin_speed", "twin_dos_1_level", "pause", "stop",
                    "salt_level", "rinse_aid_level", "power_disk_level"],
     "00-finder.js casoraLaundryFind.SOURCES (also dish), live_finder.py"),
    ("miele", "button", ["start", "stop"], "00-finder.js casoraLaundryFind.SOURCES miele.dish (dishwasher start/stop)"),
    ("smartthings", "*", ["washer_machine_state", "dryer_machine_state", "washer_job_state", "dryer_job_state",
                          "washer_mode", "dryer_mode", "completion_time", "pause", "resume", "stop"],
     "00-finder.js casoraLaundryFind.SOURCES, live_finder.py"),
    ("lg_thinq", "*", ["current_state", "cycle_count", "remain", "total", "running"],
     "00-finder.js casoraLaundryFind.SOURCES, live_finder.py"),
    ("whirlpool", "*", ["washer_state", "dryer_state", "end_time"], "00-finder.js casoraLaundryFind.SOURCES, live_finder.py"),
    ("cookidoo", "*", ["meal_plan", "ingredient_list", "additional_item_list"], "03-popups.js _casoraRecipe, ki.py"),
    ("mealie", "calendar", ["breakfast", "lunch", "dinner", "side", "dessert", "snack", "drink"],
     "03-popups.js _casoraRecipe R.mealieReg (issue #140)"),
    ("mealie", "todo", ["shopping_list"], "03-popups.js _casoraRecipe R.mealieReg/R.todoIds (issue #140)"),
    ("backup", "sensor", ["last_successful_automatic_backup", "next_scheduled_automatic_backup",
                          "last_attempted_automatic_backup", "backup_manager_state"], "03-popups.js (backup row)"),
    ("proximity", "sensor", ["dist_to_zone", "dir_of_travel"], "15-person.js"),
    ("unifi", "*", ["device_state", "wlan_clients", "wan_latency", "device_clients", "wlan_control"], "00-finder.js network"),
    ("fritz", "*", ["kb_s_received", "kb_s_sent", "is_connected", "external_ip", "external_ipv6", "device_uptime"],
     "00-finder.js netFields/network (network tile fields, #98)"),
    ("upnp", "*", ["download_speed", "upload_speed", "wan_status", "external_ip"], "00-finder.js netFields (#98)"),
    ("synology_dsm", "sensor", ["network_up", "network_down"], "00-finder.js netFields; NAS never a network device (#98)"),
    ("lamarzocco", "*", ["brew_active", "start_backflush", "total_coffees_made", "main", "water_tank"], "25-coffee.js K.roles"),
    ("home_connect", "*", ["power", "remote_start", "water_tank_empty", "bean_container_empty", "drip_tray_full",
                           "keep_milk_tank_cool", "descaling_in_10_cups", "calc_n_clean_in10cups", "device_should_be_descaled",
                           "device_descaling_overdue", "coffee_counter", "powder_coffee_counter", "hot_water_cups_counter",
                           "frothy_milk_counter", "ristretto_espresso_counter", "coffee_and_milk_counter"],
     "25-coffee.js K.roles (coffee maker: power, remote start, warnings, counters)"),
]


def _component_keys(platform: str) -> tuple[dict, str]:
    base = os.path.join(COMPONENTS, platform)
    with open(os.path.join(base, "strings.json"), encoding="utf-8") as f:
        ent = json.load(f).get("entity", {})
    src = ""
    for p in glob.glob(os.path.join(base, "*.py")):
        with open(p, encoding="utf-8") as f:
            src += f.read()
    return ent, src


class ForeignKeys(unittest.TestCase):
    def test_translation_keys_exist(self):
        """Translation keys of core integrations that Casora finds entities by (never by entity_id or name).

        Red: the integration renamed or dropped a key - the named Casora place no longer finds the entity."""
        missing = []
        for platform, domain, keys, where in KEYS:
            if not os.path.isdir(os.path.join(COMPONENTS, platform)):
                missing.append(f"{platform}: integration missing ({where})")
                continue
            ent, src = _component_keys(platform)
            for k in keys:
                in_strings = (k in ent.get(domain, {})) if domain != "*" else any(k in v for v in ent.values())
                if not in_strings and not re.search(r"""['"]%s['"]""" % re.escape(k), src):
                    missing.append(f"{platform} {domain} {k} ({where})")
        self.assertEqual(missing, [], "translation keys missing:\n  " + "\n  ".join(missing))

    def test_home_connect_start_selected_program(self):
        """Home Connect (HA core) has no start button for a dishwasher: Casora starts the selected program with the
        action home_connect.start_selected_program (device_id, optional b_s_h_common_option_start_in_relative in
        seconds); the program options stay those set on the selected program. The event sensors report
        present / confirmed / off. Casora: 02-devices.js _casoraDish.startSvc/go (issue #77), D.fill/onEv.
        Red: the action or its field was renamed (start falls back to the active_program select) or the event
        states changed (refill rows wrong)."""
        base = os.path.join(COMPONENTS, "home_connect")
        with open(os.path.join(base, "services.yaml"), encoding="utf-8") as f:
            yml = f.read()
        block = yml.split("start_selected_program:", 1)
        self.assertEqual(len(block), 2, "start_selected_program missing in services.yaml")
        self.assertIn("device_id:", block[1])
        self.assertIn("b_s_h_common_option_start_in_relative:", block[1])
        with open(os.path.join(base, "sensor.py"), encoding="utf-8") as f:
            self.assertIn('EVENT_OPTIONS = ["confirmed", "off", "present"]', f.read())
        with open(os.path.join(base, "number.py"), encoding="utf-8") as f:
            self.assertIn("translation_key=\"start_in_relative\"", f.read())

    def test_mealie_actions(self):
        """Mealie (HA core): the actions get_mealplan (config_entry_id, start_date, end_date) and get_recipe
        (config_entry_id, recipe_id) answer only with a response - {"mealplan": [asdict(...)]} and
        {"recipe": asdict(...)}; the config entry keeps Mealie's address as data[host] (+ verify_ssl).
        Casora: mealie_plan.py async_fetch (week plan and featured recipe of the recipe tile, issue #140),
        CasoraMealieImageView (recipe image through HA from <host>/api/media/recipes/<id>/images/…).
        Red: an action, a field or the response key was renamed (the tile says "Nicht verfügbar"), or the
        address moved out of the entry data (no image)."""
        base = os.path.join(COMPONENTS, "mealie")
        with open(os.path.join(base, "services.yaml"), encoding="utf-8") as f:
            yml = f.read()
        for action, fields in (("get_mealplan", ("config_entry_id:", "start_date:", "end_date:")),
                               ("get_recipe", ("config_entry_id:", "recipe_id:"))):
            block = re.split(r"(?m)^%s:\n" % action, yml)
            self.assertEqual(len(block), 2, f"{action} missing in services.yaml")
            body = re.split(r"(?m)^\S", block[1])[0]
            for fld in fields:
                self.assertIn(fld, body, f"{action} {fld}")
        with open(os.path.join(base, "services.py"), encoding="utf-8") as f:
            src = f.read()
        self.assertIn('return {"mealplan": [asdict(x) for x in mealplans.items]}', src)
        self.assertIn('return {"recipe": asdict(recipe)}', src)
        self.assertEqual(len(re.findall(r"GET_MEALPLAN,.*?supports_response=SupportsResponse.ONLY", src, re.S)[:1]), 1)
        with open(os.path.join(base, "__init__.py"), encoding="utf-8") as f:
            init = f.read()
        self.assertIn("entry.data[CONF_HOST]", init)
        self.assertIn("CONF_VERIFY_SSL", init)
        with open(os.path.join(base, "calendar.py"), encoding="utf-8") as f:
            self.assertIn("self._attr_translation_key = entry_type.name.lower()", f.read())

    def test_tractive_layout(self):
        """Tractive: hardware device "Tracker <id>" (device translation "tracker"), the pet device hangs on it via
        via_device. Casora: casora-panel.js isPetTracker()/petName(), 26-haustier.js P.find (looks behind
        via_device_id). Red: Tractive rebuilt its devices, check where the pet name and the sensors sit."""
        with open(os.path.join(COMPONENTS, "tractive", "strings.json"), encoding="utf-8") as f:
            dev = json.load(f).get("device", {})
        self.assertIn("tracker", dev)
        self.assertIn("{id}", dev["tracker"].get("name", ""))
        with open(os.path.join(COMPONENTS, "tractive", "entity.py"), encoding="utf-8") as f:
            self.assertIn("via_device", f.read())

    def test_androidtv_remote(self):
        """Android TV Remote (HA core, community card "TV remote", #269): the remote entity supports ACTIVITY, lists the
        app names of the options in activity_list, reports the app's name (else the package) as current_activity and
        launches an app on turn_on with activity; its device carries the TV's MAC as a connection (network up to 2026.12,
        Bluetooth from 2027.1 on), the Android Debug Bridge device its LAN/Wi-Fi MAC; both name maker and model, ADB
        with its device type in brackets (Casora matches the two devices by these). Casora:
        00-finder.js casoraTvRemoteFind, 53-tv-remote.js (tile text, apps list, Firemote config).
        Red: the remote changed its attributes or the app launch (tile and app list wrong), or a device lost its MAC
        or its model (the ADB player is no longer found: the popup shows the own remote, the Studio field still works)."""
        base = os.path.join(COMPONENTS, "androidtv_remote")
        with open(os.path.join(base, "remote.py"), encoding="utf-8") as f:
            src = f.read()
        self.assertIn("_attr_supported_features = RemoteEntityFeature.ACTIVITY", src)
        self.assertIn("self._attr_activity_list", src)
        self.assertIn("self._attr_current_activity", src)
        # ATTR_ACTIVITY up to 2026.11, RemoteServiceArgument.ACTIVITY later
        self.assertRegex(src, r"kwargs\.get\((ATTR_ACTIVITY|RemoteServiceArgument\.ACTIVITY)")
        self.assertIn("_send_launch_app_command(activity)", src)
        with open(os.path.join(base, "entity.py"), encoding="utf-8") as f:
            ent = f.read()
        self.assertRegex(ent, r"connections=\{\s*\((CONNECTION_NETWORK_MAC|CONNECTION_BLUETOOTH),")
        self.assertIn('manufacturer=device_info["manufacturer"]', ent)
        self.assertIn('model=device_info["model"]', ent)
        with open(os.path.join(COMPONENTS, "androidtv", "entity.py"), encoding="utf-8") as f:
            adb = f.read()
        self.assertIn("connections = {(CONNECTION_NETWORK_MAC, mac)}", adb)
        self.assertIn('f"{model} ({device_type})"', adb)

    def test_status_leds_are_config(self):
        """The status LEDs of cameras and access points are lights with the config category: Reolink status_led,
        UniFi led_control.

        Casora: panel/casora-panel-basis.js plan() leaves them out by the category (casoraAssist.suggest drops every
        categorised entity); the name rule isStatusLed only catches those without one. Red: they lost the category -
        "Start fresh" would put a camera's LED in the room unless its ID ends in status_led."""
        for platform, key in (("reolink", "status_led"), ("unifi", "led_control")):
            with open(os.path.join(COMPONENTS, platform, "light.py"), encoding="utf-8") as f:
                src = f.read()
            blocks = re.findall(r"translation_key=\"%s\",(.*?)\)" % key, src, re.S)
            self.assertTrue(blocks, f"{platform} light {key} not found")
            for b in blocks:
                self.assertIn("entity_category=EntityCategory.CONFIG", b, f"{platform} {key}")


# ── Frontend: how hass.entities is built from the display list ──────────────────────────────────────────────
class Frontend(unittest.TestCase):
    def test_hass_entities_mapping(self):
        """The frontend maps the display list onto hass.entities field names Casora uses.

        Casora: everything reading hass.entities (entity_category, hidden, name, translation_key, platform,
        device_id, area_id, display_precision). Red: the frontend renamed a field."""
        try:
            import hass_frontend
        except ImportError:
            self.skipTest("hass_frontend not installed")
        root = os.path.join(os.path.dirname(hass_frontend.__file__), "frontend_latest")
        found = None
        for p in sorted(glob.glob(os.path.join(root, "app.*.js"))) + sorted(glob.glob(os.path.join(root, "*.js"))):
            with open(p, encoding="utf-8", errors="ignore") as f:
                m = re.search(r"\{entity_id:(\w+)\.ei,[^{}]*\}", f.read())
            if m:
                # entity_category:void 0!==a.ec?e.entity_categories[a.ec]:void 0 - the first a.<key> counts
                found = {k: a or b for k, a, b in re.findall(r"(\w+):(?:void 0!==\w+\.(\w+)|\w+\.(\w+))", m.group(0))}
                break
        self.assertIsNotNone(found, "mapping {entity_id:x.ei, ...} not found in the frontend")
        want = {"entity_id": "ei", "device_id": "di", "area_id": "ai", "translation_key": "tk", "platform": "pl",
                "entity_category": "ec", "name": "en", "hidden": "hb", "display_precision": "dp"}
        self.assertEqual({k: found.get(k) for k in want}, want)


    def test_integration_page_config_entry_hash(self):
        """HA's integration page opens a config entry from the hash: /config/integrations/integration/<domain>
        #config_entry=<entry_id> (HA links there itself, e.g. after a config flow); its subentries (AI tasks) are listed
        under that entry with their own settings.

        Casora: Studio Settings › AI › AI models, "Change model" (casora-panel-settings.js aiTaskPath, entry from
        ki.py _config_entry). Red: the frontend reads the entry another way, adapt aiTaskPath."""
        try:
            import hass_frontend
        except ImportError:
            self.skipTest("hass_frontend not installed")
        root = os.path.join(os.path.dirname(hass_frontend.__file__), "frontend_latest")
        link = read = False
        for p in sorted(glob.glob(os.path.join(root, "*.js"))):
            with open(p, encoding="utf-8", errors="ignore") as f:
                src = f.read()
            link = link or "/config/integrations/integration/${" in src and "#config_entry=${" in src
            read = read or bool(re.search(r"_hashParams\.get\(\"config_entry\"\)", src))
            if link and read:
                break
        self.assertTrue(link, "no link /config/integrations/integration/<domain>#config_entry=<id> in the frontend")
        self.assertTrue(read, "the integration page no longer reads config_entry from the hash")


class UpdateReleaseNotes(unittest.TestCase):
    def test_release_notes_from_python(self):
        """Full release notes of an update entity: the update component in hass.data[DATA_COMPONENT] finds the
        entity, RELEASE_NOTES (16) says it has notes, async_release_notes() returns them - exactly what the
        websocket command update/release_notes does.

        Casora: update_notes.py entity_notes() collects them for the AI update check (ki/update.yaml) before
        GitHub and the release page. Red: notes come another way now, adapt entity_notes()."""
        from homeassistant.components import update as ha_update
        from homeassistant.components.update import DATA_COMPONENT, UpdateEntity, UpdateEntityFeature

        self.assertEqual(int(UpdateEntityFeature.RELEASE_NOTES), 16)
        self.assertTrue(inspect.iscoroutinefunction(UpdateEntity.async_release_notes))
        src = inspect.getsource(ha_update.websocket_release_notes)
        self.assertIn("hass.data[DATA_COMPONENT].get_entity(", src)
        self.assertIn("UpdateEntityFeature.RELEASE_NOTES", src)
        self.assertIn("await entity.async_release_notes()", src)
        self.assertEqual(str(DATA_COMPONENT), "update")


class RepairIssues(unittest.TestCase):
    def test_issue_registry_api(self):
        """The issue registry lists every issue in .issues {(domain, issue_id): IssueEntry} with .active and fires
        EVENT_REPAIRS_ISSUE_REGISTRY_UPDATED on every change (what HA's own repairs/list_issues reads).

        Casora: updates.py restart_pending_entities() / casora/updates/restarts (restart owed after an install by
        HA's Marketplace). Red: read the issues another way."""
        from homeassistant.helpers import issue_registry as ir

        self.assertEqual(ir.EVENT_REPAIRS_ISSUE_REGISTRY_UPDATED, "repairs_issue_registry_updated")
        self.assertIn("self.issues", inspect.getsource(ir.IssueRegistry))
        self.assertIn("active", inspect.signature(ir.IssueEntry).parameters)

    def test_issue_entry_fields_for_the_system_popup(self):
        """An IssueEntry carries what HA's repairs dashboard shows and filters by: severity (critical, error, warning),
        translation_key + translation_placeholders (title = component.<domain>.issues.<key>.title), issue_domain (icon),
        created, learn_more_url; dismissed_version set = ignored (HA's own list hides it).

        Casora: updates.py open_repairs() / casora/updates/repairs, the System popup's "Probleme" (#379, 57-system.js). Red:
        adapt open_repairs() and the frontend (scripts/casora-core.js casoraRepairs)."""
        from homeassistant.helpers import issue_registry as ir

        params = inspect.signature(ir.IssueEntry).parameters
        for field in ("severity", "translation_key", "translation_placeholders", "issue_domain", "created",
                      "learn_more_url", "dismissed_version", "is_fixable", "breaks_in_ha_version"):
            self.assertIn(field, params, field)
        self.assertEqual([str(s) for s in ir.IssueSeverity], ["critical", "error", "warning"])
        from homeassistant.components.repairs import websocket_api as rws

        self.assertIn('"ignored": issue.dismissed_version is not None', inspect.getsource(rws))

    def test_alerts_are_warnings_with_their_title_as_placeholder(self):
        """HA's alerts (the orjson notice of #379) are issues of homeassistant_alerts with severity warning, translation
        key "alert" whose title is just {title}, and issue_domain = the affected integration.

        Casora: the System popup and the bell list them as warnings (not red; only critical and error are). Red:
        check the severity rule in scripts/casora-core.js casoraRepairs.urgent."""
        # Read, not imported: the component needs the Supervisor client, which a plain venv does not have.
        import homeassistant.components as comps

        base = os.path.join(os.path.dirname(comps.__file__), "homeassistant_alerts")
        src = open(os.path.join(base, "__init__.py"), encoding="utf-8").read()
        self.assertIn("severity=IssueSeverity.WARNING", src)
        self.assertIn('translation_key="alert"', src)
        self.assertIn("issue_domain=alert.integration", src)
        strings = json.load(open(os.path.join(base, "strings.json"), encoding="utf-8"))
        self.assertEqual(strings["issues"]["alert"]["title"], "{title}")


class Marketplace(unittest.TestCase):
    """HA 2026.11+: HACS built into HA as the Marketplace (domain marketplace). Skipped on older versions.

    Casora: update.py store_of/casora_update_entity/store_url, updates.py restart_pending_entities,
    hemma_cleanup.py hacs_repo/call_ws, scripts/local/03-popups.js update search. docs/ha-annahmen.md."""

    def setUp(self):
        try:
            from homeassistant.components import marketplace  # noqa: F401
        except ImportError:
            self.skipTest("no Marketplace in this HA version (before 2026.11)")

    def _src(self, mod):
        import importlib

        return inspect.getsource(importlib.import_module("homeassistant.components.marketplace." + mod))

    def test_registry_keys(self):
        """Device ("marketplace", <GitHub id>), update entity platform marketplace with unique_id = GitHub id; the
        migration rewrites HACS' ("hacs", <id>) entries to that. Red: Casora no longer finds the store's entries."""
        from homeassistant.components.marketplace import const, migration

        self.assertEqual(const.DOMAIN, "marketplace")
        self.assertEqual(migration.LEGACY_HACS_DOMAIN, "hacs")
        ent = self._src("entity")
        self.assertIn("self._attr_unique_id = repository.data.id", ent)
        self.assertIn("identifiers={(DOMAIN, self.repository.data.id)}", ent)
        mig = self._src("migration")
        self.assertIn("(DOMAIN, identifier)", mig)
        self.assertIn("async_update_entity_platform(", mig)

    def test_restart_issue(self):
        """A finished install that waits for a restart: repair issue restart_required_<GitHub id>_<ref> under the
        domain marketplace (2026.11, 2026.12), from 2027.1 on the GitHub id in the set
        hass.data["marketplace_pending_restart"], with the update entity leaving in_progress after that; the update
        entity says nothing (no release notes while pending, no summary).
        Red: casoraNeedsRestart misses the restart (bell, Updates tile/popup)."""
        from homeassistant.components.marketplace import const

        if hasattr(const, "RESTART_ISSUE_PREFIX"):
            self.assertEqual(const.RESTART_ISSUE_PREFIX, "restart_required_")
            self.assertIn('f"{RESTART_ISSUE_PREFIX}{self.data.id}_{self.ref}"', self._src("repositories.integration"))
        else:
            self.assertEqual(str(const.DATA_PENDING_RESTART), "marketplace_pending_restart")
            base = self._src("repositories.base")
            self.assertIn("setdefault(DATA_PENDING_RESTART, set())", base)
            self.assertIn("waiting.add(self.data.id)", base)
            self.assertIn("self._async_dispatch_install_progress(False)", base)
            self.assertIn("self._attr_in_progress = progress is not False", self._src("update"))
        upd = self._src("update")
        self.assertNotIn("release_summary", upd)
        self.assertIn("if self.repository.pending_restart:\n            return None", upd)

    def test_websocket_commands(self):
        """Commands Casora calls: marketplace/info (github_connected), repositories/list (id, installed),
        repository/refresh, repository/uninstall (refuses while config entries of the domain exist). Handlers take
        the Marketplace as a fourth argument from marketplace_command (functools.wraps). Red: update search or
        "remove Hemma" use the wrong command or call shape."""
        from homeassistant.components.marketplace.websocket import repositories, repository

        src = self._src("websocket.repository") + self._src("websocket.repositories") + self._src("websocket")
        for cmd in ("marketplace/info", "marketplace/repositories/list", "marketplace/repository/refresh",
                    "marketplace/repository/uninstall"):
            self.assertIn(f'"{cmd}"', src)
        self.assertIn('"github_connected"', src)
        self.assertIn('"installed": repository.data.installed', src)
        self.assertIn('"id": repository.data.id', src)
        self.assertIn("repository_in_use", self._src("websocket.repository"))
        sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
        from custom_components.casora.hemma_cleanup import _takes_more_than_msg

        for h in (repository.marketplace_repository_uninstall, repositories.marketplace_repositories_list):
            raw = inspect.unwrap(h, stop=_takes_more_than_msg)
            self.assertEqual(raw.__code__.co_varnames[:raw.__code__.co_argcount], ("hass", "connection", "msg"))
            self.assertEqual(raw.__wrapped__.__code__.co_argcount, 4)

    def test_panel_route(self):
        """The Marketplace's panel lives at /marketplace (repository page /marketplace/repository/<GitHub id>, as its
        device's configuration_url says); /hacs/… is only a server redirect. Red: Studio's "Open in HACS" link."""
        init = self._src("__init__")
        self.assertIn("async_register_built_in_panel(", init)
        self.assertIn('hass.http.register_redirect("/hacs", "/marketplace")', init)
        self.assertIn('configuration_url=f"homeassistant://marketplace/repository/{self.repository.data.id}"',
                      self._src("entity"))


class WeatherAttributes(unittest.TestCase):
    """Weather popup (#56). Casora: scripts/local/00-finder.js casoraDevice.weatherSources reads the felt temperature
    and the extra values from the weather entity's state attributes by these names, with the units in
    temperature_unit/wind_speed_unit; the felt curve is the attribute's history (casora-chart, attribute series)."""

    def test_attribute_names(self):
        from homeassistant.components.weather import const
        want = {"ATTR_WEATHER_APPARENT_TEMPERATURE": "apparent_temperature", "ATTR_WEATHER_DEW_POINT": "dew_point",
                "ATTR_WEATHER_WIND_GUST_SPEED": "wind_gust_speed", "ATTR_WEATHER_CLOUD_COVERAGE": "cloud_coverage",
                "ATTR_WEATHER_UV_INDEX": "uv_index", "ATTR_WEATHER_TEMPERATURE": "temperature",
                "ATTR_WEATHER_TEMPERATURE_UNIT": "temperature_unit", "ATTR_WEATHER_WIND_SPEED_UNIT": "wind_speed_unit"}
        self.assertEqual({k: getattr(const, k, None) for k in want}, want)

    def test_entity_offers_apparent_temperature(self):
        from homeassistant.components.weather import WeatherEntity
        self.assertTrue(hasattr(WeatherEntity, "native_apparent_temperature"))
        self.assertTrue(hasattr(WeatherEntity, "native_wind_gust_speed"))


class MediaLibrary(unittest.TestCase):
    """Casora: scripts/local/59-media-library.js (feature bits as numbers, the two websocket commands)."""

    def test_features_and_commands(self) -> None:
        from homeassistant.components import media_player as mp
        f = mp.MediaPlayerEntityFeature
        self.assertEqual((f.PLAY_MEDIA, f.BROWSE_MEDIA, f.MEDIA_ENQUEUE, f.SEARCH_MEDIA), (512, 131072, 2097152, 4194304))
        self.assertEqual(mp.MediaPlayerEnqueue.ADD, "add")
        src = inspect.getsource(mp)
        for word in ("media_player/browse_media", "media_player/search_media", "search_query"):
            self.assertIn(word, src + "".join(open(p, encoding="utf-8").read() for p in glob.glob(
                os.path.join(COMPONENTS, "media_player", "*.py"))), word)
        node = mp.BrowseMedia(media_class="album", media_content_id="1", media_content_type="album", title="A",
                              can_play=True, can_expand=False, children=[]).as_dict()
        for key in ("title", "media_class", "media_content_id", "media_content_type", "can_play", "can_expand", "thumbnail", "children"):
            self.assertIn(key, node)

    def test_music_assistant_play_on(self) -> None:
        """Casora: scripts/local/59-media-library.js L.playOn (music_assistant.play_media with media_id, media_type,
        enqueue "replace", start_item), L.isMA (platform "music_assistant" in hass.entities). start_item from HA 2026.11 on."""
        import yaml
        from homeassistant.components.media_player import MediaClass

        def read(name: str) -> str:
            with open(os.path.join(COMPONENTS, "music_assistant", name), encoding="utf-8") as fh:
                return fh.read()

        # The package itself needs music_assistant_client, which the venv does not carry: the constant is read as text.
        self.assertIn('DOMAIN = "music_assistant"', read("const.py"))
        fields = yaml.safe_load(read("services.yaml"))["play_media"]["fields"]
        for name in ("media_id", "media_type", "enqueue"):
            self.assertIn(name, fields)
        self.assertIn("replace", fields["enqueue"]["selector"]["select"]["options"])
        self.assertEqual((MediaClass.ALBUM, MediaClass.PLAYLIST), ("album", "playlist"))
        browser = read("media_browser.py")
        self.assertIn("media_class=MediaType.ALBUM,", browser)
        self.assertIn("media_class=MediaClass.PLAYLIST,", browser)
        if tuple(int(x) for x in HA_VERSION.split(".")[:2]) < (2026, 11):
            self.skipTest("start_item comes with Home Assistant 2026.11 (docs/ha-annahmen.md)")
        self.assertIn("start_item", fields)
        self.assertIn("START_ITEM): cv.string", read("services.py"))

    def test_bar_features_attributes_and_seek(self) -> None:
        """The bar under the page: pause, seek, volume, next, play; the song's position, its stamp and length; media_seek."""
        from homeassistant.components import media_player as mp
        from homeassistant.components.media_player import const
        f = mp.MediaPlayerEntityFeature
        self.assertEqual((f.PAUSE, f.SEEK, f.VOLUME_SET, f.NEXT_TRACK, f.PLAY), (1, 2, 4, 32, 16384))
        self.assertEqual((const.ATTR_MEDIA_POSITION, const.ATTR_MEDIA_POSITION_UPDATED_AT, const.ATTR_MEDIA_DURATION),
                         ("media_position", "media_position_updated_at", "media_duration"))
        self.assertEqual(mp.SERVICE_MEDIA_SEEK, "media_seek")
        self.assertEqual(const.ATTR_MEDIA_SEEK_POSITION, "seek_position")


class MediaModes(unittest.TestCase):
    """Casora: scripts/casora-core.js mediaMode (shuffle and repeat keys in the media popups)."""

    def test_features_attributes_and_services(self) -> None:
        from homeassistant.components import media_player as mp
        from homeassistant import const
        f = mp.MediaPlayerEntityFeature
        self.assertEqual((f.SHUFFLE_SET, f.REPEAT_SET), (32768, 262144))
        self.assertEqual((mp.ATTR_MEDIA_SHUFFLE, mp.ATTR_MEDIA_REPEAT), ("shuffle", "repeat"))
        self.assertEqual((const.SERVICE_SHUFFLE_SET, const.SERVICE_REPEAT_SET), ("shuffle_set", "repeat_set"))
        self.assertEqual(sorted(m.value for m in mp.RepeatMode), ["all", "off", "one"])


class HazardPushStates(unittest.TestCase):
    """Alarm push for hazard detectors (#377). Casora: hazard_push.py CLASSES/is_active watches binary_sensor with
    these device classes ("on" = detected) and alarm_control_panel going to "triggered"."""

    def test_device_classes_and_triggered(self):
        from homeassistant.components.alarm_control_panel import AlarmControlPanelState
        from homeassistant.components.binary_sensor import BinarySensorDeviceClass as C
        self.assertEqual([C.SMOKE.value, C.GAS.value, C.CO.value, C.MOISTURE.value],
                         ["smoke", "gas", "carbon_monoxide", "moisture"])
        self.assertEqual(AlarmControlPanelState.TRIGGERED.value, "triggered")


class EnergyPrefs(unittest.TestCase):
    """Energy settings (#44). Casora: scripts/local/00-finder.js casoraEnergyHouse takes the house from
    energy/get_prefs: grid, solar and battery sources carry their power sensor in stat_rate (power_config for grid
    and battery), and HA writes the sensor to use into stat_rate (also its own template sensor for an inverted or a
    two sensor power_config). Legacy grid format power: [{ stat_rate }] is still read.
    From 2027.1 the store (EnergyManager.data, read from Python) has "sources" with resource/type and rate_config;
    const.py energy_sources/energy_devices turn it back, energy/get_prefs still sends the old keys as well."""

    def setUp(self):
        from homeassistant.components.energy import data
        self.v2 = hasattr(data, "source_from_legacy")   # 2027.1+
        self.cfg = "rate_config" if self.v2 else "power_config"
        self.src = data.source_from_legacy if self.v2 else dict   # a source as this HA stores it

    def test_store_read_from_python(self):
        """Red: HA stores its Energy settings in another format, the price, the Solar Tip and the Energy coach see none."""
        import importlib.util
        path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../custom_components/casora/const.py")
        spec = importlib.util.spec_from_file_location("casora_const", path)
        const = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(const)
        old = [
            {"type": "grid", "stat_energy_from": "sensor.bezug", "power_config": {"stat_rate": "sensor.netz"}},
            {"type": "solar", "stat_energy_from": "sensor.ertrag"},
            {"type": "battery", "stat_energy_from": "sensor.aus", "stat_energy_to": "sensor.ein"},
            {"type": "gas", "stat_energy_from": "sensor.gas"},
            {"type": "water", "stat_energy_from": "sensor.wasser"},
        ]
        device = {"stat_consumption": "sensor.waschmaschine"}
        prefs = {"energy_sources": old, "device_consumption": [device]}
        if self.v2:
            from homeassistant.components.energy import data
            self.assertEqual(data.STORAGE_VERSION, 2)
            self.assertEqual(set(data.EnergyManager.default_preferences()), {"sources", "devices", "fixed_costs"})
            prefs = {"sources": [data.source_from_legacy(s) for s in old],
                     "devices": [{"resource": "electricity", **device}, {"resource": "water", "stat_consumption": "sensor.x"}]}
        self.assertEqual(const.energy_sources(prefs), old)
        self.assertEqual([d["stat_consumption"] for d in const.energy_devices(prefs)], ["sensor.waschmaschine"])

    def test_source_types(self):
        import typing
        from homeassistant.components.energy import data
        keys = lambda t: set(typing.get_type_hints(t))  # noqa: E731
        rate = data.RateConfig if self.v2 else data.PowerConfig
        self.assertLessEqual({"stat_rate", self.cfg}, keys(data.GridSourceType))
        self.assertIn("stat_rate", keys(data.SolarSourceType))
        self.assertLessEqual({"stat_rate", self.cfg}, keys(data.BatterySourceType))
        self.assertLessEqual({"stat_rate", "stat_rate_inverted", "stat_rate_from", "stat_rate_to"}, keys(rate))
        self.assertLessEqual({"stat_rate", "power_config"}, keys(data.GridPowerSourceType))

    def test_schemas_and_stat_rate(self):
        from homeassistant.components.energy import data
        grid = data.GRID_SOURCE_SCHEMA(self.src({
            "type": "grid", "stat_energy_from": "sensor.bezug", "stat_energy_to": None,
            "stat_cost": None, "entity_energy_price": None, "number_energy_price": None,
            "stat_compensation": None, "entity_energy_price_export": None, "number_energy_price_export": None,
            "power_config": {"stat_rate_inverted": "sensor.zaehler_leistung"}, "cost_adjustment_day": 0,
        }))
        self.assertEqual(grid[self.cfg], {"stat_rate_inverted": "sensor.zaehler_leistung"})
        solar = data.SOLAR_SOURCE_SCHEMA(self.src({"type": "solar", "stat_energy_from": "sensor.ertrag", "stat_rate": "sensor.pv_leistung"}))
        self.assertEqual(solar["stat_rate"], "sensor.pv_leistung")
        battery = data.BATTERY_SOURCE_SCHEMA(self.src({
            "type": "battery", "stat_energy_from": "sensor.aus", "stat_energy_to": "sensor.ein",
            "power_config": {"stat_rate_from": "sensor.entladen", "stat_rate_to": "sensor.laden"},
        }))
        self.assertIn("stat_rate_from", battery[self.cfg])
        mgr = data.EnergyManager.__new__(data.EnergyManager)
        if self.v2:
            mgr._power_sensor_entity_id = lambda prefix, cfg: f"sensor.generated_{prefix}_power"
            grid_rate = battery_rate = lambda src: mgr._process_source_rate(src)["stat_rate"]
        else:
            gen = lambda kind, cfg: f"sensor.generated_{kind}_power"  # noqa: E731
            grid_rate = lambda src: mgr._process_grid_power(src, gen)["stat_rate"]  # noqa: E731
            battery_rate = lambda src: mgr._process_battery_power(src, gen)["stat_rate"]  # noqa: E731
        self.assertEqual(grid_rate(dict(grid)), "sensor.generated_grid_power")
        self.assertEqual(grid_rate({**grid, self.cfg: {"stat_rate": "sensor.netz"}}), "sensor.netz")
        self.assertEqual(battery_rate(dict(battery)), "sensor.generated_battery_power")

    def test_battery_soc_and_capacity(self):
        """#308: a battery source names its charge level sensor (stat_soc, unit %) and optionally its usable capacity
        in kWh (capacity, a float > 0); Casora (00-finder.js casoraEnergyBatterySoc/casoraEnergyUnits/
        casoraEnergySocMix) takes the level from there and weights several batteries by capacity."""
        import typing
        from homeassistant.components.energy import data
        self.assertLessEqual({"stat_soc", "capacity", "name"}, set(typing.get_type_hints(data.BatterySourceType)))
        battery = data.BATTERY_SOURCE_SCHEMA(self.src({
            "type": "battery", "stat_energy_from": "sensor.aus", "stat_energy_to": "sensor.ein",
            "stat_rate": "sensor.akku_leistung", "stat_soc": "sensor.akku_ladestand", "capacity": "2.24",
        }))
        self.assertEqual(battery["stat_soc"], "sensor.akku_ladestand")
        self.assertEqual(battery["capacity"], 2.24)



class VacuumCleanArea(unittest.TestCase):
    """Clean one room (owner 08.12.2026). Casora: vacuum_rooms.py reads the mapping from the entity registry options
    options["vacuum"]["area_mapping"] ({area_id: [segment ids]}), watches vacuum.clean_area calls on the call_service
    event (target merged into service_data) and entity_registry_updated; 02-devices.js casoraVacRooms calls
    vacuum.clean_area with cleaning_area_id and checks the feature bit CLEAN_AREA (16384). Since HA 2026.3."""

    def test_feature_service_and_field(self):
        import yaml
        from homeassistant.components import vacuum
        self.assertEqual(int(vacuum.VacuumEntityFeature.CLEAN_AREA), 16384)
        with open(os.path.join(os.path.dirname(vacuum.__file__), "services.yaml"), encoding="utf-8") as fh:
            svc = yaml.safe_load(fh)
        self.assertIn("cleaning_area_id", svc["clean_area"]["fields"])
        self.assertTrue(svc["clean_area"]["fields"]["cleaning_area_id"]["required"])
        self.assertTrue(svc["clean_area"]["fields"]["cleaning_area_id"]["selector"]["area"]["multiple"])

    def test_mapping_in_registry_options(self):
        from homeassistant.components import vacuum
        here = os.path.dirname(vacuum.__file__)
        src = ""
        for f in ("__init__.py", "services.py"):
            if os.path.exists(os.path.join(here, f)):
                with open(os.path.join(here, f), encoding="utf-8") as fh:
                    src += fh.read()
        self.assertIn('options.get("area_mapping")', src)
        self.assertRegex(src, r"registry_entry\.options\.get\(DOMAIN")
        self.assertEqual(vacuum.DOMAIN, "vacuum")

    def test_call_service_event_carries_target(self):
        from homeassistant import core
        src = inspect.getsource(core.ServiceRegistry.async_call)
        self.assertIn("service_data.update(target)", src)
        self.assertLess(src.index("service_data.update(target)"), src.index("EVENT_CALL_SERVICE"))
        self.assertEqual(er.EVENT_ENTITY_REGISTRY_UPDATED, "entity_registry_updated")


if __name__ == "__main__":
    print(f"HA {HA_VERSION}", flush=True)
    ok = unittest.main(verbosity=2, exit=False).result.wasSuccessful()
    sys.stdout.flush()
    sys.stderr.flush()
    # Plain exit can crash in HA's threads at interpreter shutdown (exit code 139); the result is known here.
    os._exit(0 if ok else 1)
