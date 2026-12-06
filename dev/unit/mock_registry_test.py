"""Registry values of the test house's entities (dev/casora_mock/registry_rules.py) without HA.

  python3 dev/unit/mock_registry_test.py

1. "hidden" in the fixture: hidden_by INTEGRATION; a user's hiding always stays; "hidden": false un-hides only
   what the integration hid; a fixture entity without the key leaves the registry alone.
2. "display_precision" in the fixture: options.sensor.suggested_display_precision; the user's display_precision
   stays; a missing key clears only the suggested value.
3. "entity_category" in the fixture: the registry entry gets it, also for another integration's entity (no
   object to set it); a fixture entity without a usable category leaves the registry's category alone.
"""

from __future__ import annotations

import importlib.util
import os
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
_spec = importlib.util.spec_from_file_location(
    "mock_registry_rules", os.path.join(ROOT, "dev", "casora_mock", "registry_rules.py"))
rules = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(rules)
_haus_spec = importlib.util.spec_from_file_location(
    "mock_haus", os.path.join(ROOT, "dev", "casora_mock", "haus.py"))
haus = importlib.util.module_from_spec(_haus_spec)
_haus_spec.loader.exec_module(haus)


class HiddenByTest(unittest.TestCase):
    def test_fixture_hidden_becomes_integration(self):
        self.assertEqual(rules.hidden_by_for({"hidden": True}, None), "integration")

    def test_fixture_hidden_stays_integration(self):
        self.assertEqual(rules.hidden_by_for({"hidden": True}, "integration"), "integration")

    def test_fixture_not_hidden_leaves_visible_entity_visible(self):
        self.assertIsNone(rules.hidden_by_for({"hidden": False}, None))

    def test_fixture_not_hidden_unhides_what_the_integration_hid(self):
        self.assertIsNone(rules.hidden_by_for({"hidden": False}, "integration"))

    def test_user_hidden_stays_hidden_when_fixture_not_hidden(self):
        self.assertEqual(rules.hidden_by_for({"hidden": False}, "user"), "user")

    def test_user_hidden_stays_hidden_when_fixture_hidden(self):
        self.assertEqual(rules.hidden_by_for({"hidden": True}, "user"), "user")

    def test_missing_key_keeps_integration_hiding_from_ha(self):
        # HA hides some entities as integration itself (entity_registry_visible_default=False); a fixture
        # without the key (the maintainer's) must not un-hide them on every start.
        self.assertEqual(rules.hidden_by_for({}, "integration"), "integration")

    def test_missing_key_keeps_user_hiding(self):
        self.assertEqual(rules.hidden_by_for({}, "user"), "user")

    def test_missing_key_on_visible_entity_stays_visible(self):
        self.assertIsNone(rules.hidden_by_for({}, None))


class EntityCategoryTest(unittest.TestCase):
    def test_fixture_diagnostic_goes_into_the_registry(self):
        # An entity of another integration (registry_platform) has no object: the category must come from here.
        entity = {"registry_platform": "tasmota", "entity_category": "diagnostic"}
        self.assertEqual(rules.entity_category_for(entity, None), "diagnostic")

    def test_fixture_config_replaces_the_registry_category(self):
        self.assertEqual(rules.entity_category_for({"entity_category": "config"}, "diagnostic"), "config")

    def test_missing_key_keeps_the_registry_category(self):
        self.assertEqual(rules.entity_category_for({}, "diagnostic"), "diagnostic")
        self.assertIsNone(rules.entity_category_for({}, None))

    def test_null_category_keeps_the_registry_category(self):
        # The mock's own fixtures write "entity_category": None; the entity class and HA set theirs.
        self.assertEqual(rules.entity_category_for({"entity_category": None}, "diagnostic"), "diagnostic")

    def test_unknown_category_keeps_the_registry_category(self):
        self.assertEqual(rules.entity_category_for({"entity_category": "other"}, "config"), "config")
        self.assertIsNone(rules.entity_category_for({"entity_category": "other"}, None))


class SensorOptionsTest(unittest.TestCase):
    def test_suggested_precision_written_when_registry_has_none(self):
        self.assertEqual(rules.sensor_options_for({"display_precision": 1}, None),
                         {"suggested_display_precision": 1})

    def test_user_display_precision_is_kept(self):
        self.assertEqual(rules.sensor_options_for({"display_precision": 1}, {"display_precision": 2}),
                         {"display_precision": 2, "suggested_display_precision": 1})

    def test_user_display_precision_is_never_overwritten(self):
        current = {"display_precision": 2, "suggested_display_precision": 0}
        self.assertEqual(rules.sensor_options_for({"display_precision": 1}, current),
                         {"display_precision": 2, "suggested_display_precision": 1})

    def test_missing_key_clears_only_the_suggested_value(self):
        current = {"display_precision": 2, "suggested_display_precision": 1}
        self.assertEqual(rules.sensor_options_for({}, current), {"display_precision": 2})

    def test_missing_key_without_user_value_leaves_no_sensor_options(self):
        self.assertIsNone(rules.sensor_options_for({}, {"suggested_display_precision": 1}))
        self.assertIsNone(rules.sensor_options_for({}, None))

    def test_other_sensor_options_are_kept(self):
        current = {"custom_unit_of_measurement": "kWh", "suggested_display_precision": 1}
        self.assertEqual(rules.sensor_options_for({}, current), {"custom_unit_of_measurement": "kWh"})

    def test_current_dict_is_not_changed(self):
        current = {"display_precision": 2, "suggested_display_precision": 1}
        rules.sensor_options_for({"display_precision": 3}, current)
        self.assertEqual(current, {"display_precision": 2, "suggested_display_precision": 1})


class FakeRegistry:
    def __init__(self, entries):
        self.entries = dict(entries)

    def platform_of(self, entity_id):
        entry = self.entries.get(entity_id)
        return entry[0] if entry else None

    def entity_id_for(self, domain, platform, unique_id):
        return next((entity_id for entity_id, identity in self.entries.items()
                     if (entity_id.split(".", 1)[0], *identity) == (domain, platform, unique_id)), None)

    def remove(self, entity_id):
        self.entries.pop(entity_id)


class OldPlatformEntryTest(unittest.TestCase):
    def test_foreign_entity_at_exported_id_survives(self):
        entity = {"entity_id": "calendar.naam", "registry_platform": "local_calendar",
                  "unique_id": "own", "events": []}
        registry = FakeRegistry({"calendar.naam": ("local_calendar", "foreign")})
        rules.clear_old_platform_entry(registry, entity, "calendar", "casora_mock")
        self.assertEqual(registry.entries, {"calendar.naam": ("local_calendar", "foreign")})

    def test_own_old_entry_is_removed_even_if_renamed(self):
        entity = {"entity_id": "calendar.naam", "registry_platform": "local_calendar",
                  "unique_id": "own", "events": []}
        registry = FakeRegistry({"calendar.renamed": ("local_calendar", "own")})
        rules.clear_old_platform_entry(registry, entity, "calendar", "casora_mock")
        self.assertEqual(registry.entries, {})

    def test_missing_unique_id_uses_entity_id(self):
        entity = {"entity_id": "calendar.naam", "registry_platform": "local_calendar", "events": []}
        registry = FakeRegistry({"calendar.naam": ("local_calendar", "calendar.naam")})
        rules.clear_old_platform_entry(registry, entity, "calendar", "casora_mock")
        self.assertEqual(registry.entries, {})


class SnapshotHiddenTest(unittest.TestCase):
    """haus.py snapshot() is hass.entities as the frontend gets it: "hidden" follows the fixture."""

    def hidden_in_snapshot(self, entity: dict) -> bool:
        fixture = {"areas": [], "devices": [], "entities": [dict(entity, entity_id="sensor.test", state="1")]}
        return haus.snapshot(fixture)["entities"]["sensor.test"]["hidden"]

    def test_fixture_hidden_true_is_hidden(self):
        self.assertIs(self.hidden_in_snapshot({"hidden": True}), True)

    def test_fixture_hidden_false_is_visible(self):
        self.assertIs(self.hidden_in_snapshot({"hidden": False}), False)

    def test_missing_key_is_visible(self):
        self.assertIs(self.hidden_in_snapshot({}), False)



class CalendarPlatformDriftTest(unittest.TestCase):
    """haus.snapshot() repeats the calendar rule of registry_rules.registry_platform_for; this keeps them equal.

    The shapes are those of CalendarObjectTest (dev/unit/mock_calendar_replay_test.py).
    """

    SHAPES = [
        {"entity_id": "calendar.naam_kalender", "registry_platform": "local_calendar", "state": "off",
         "events": [{"summary": "Termin-ABCDEF", "start": "2054-11-09T09:30:00+01:00",
                     "end": "2054-11-09T10:30:00+01:00"}]},
        {"entity_id": "calendar.naam_alt", "registry_platform": "local_calendar", "state": "off"},
        {"entity_id": "calendar.naam_leer", "registry_platform": "google", "state": "off", "events": []},
        {"entity_id": "calendar.naam_plain", "state": "off", "events": []},
        {"entity_id": "sensor.naam_messwert", "registry_platform": "velair", "state": "1", "events": []},
    ]

    def test_snapshot_platform_equals_registry_platform_for(self):
        fixture = {"areas": [], "devices": [], "entities": [dict(e) for e in self.SHAPES]}
        entities = haus.snapshot(fixture)["entities"]
        for shape in self.SHAPES:
            eid = shape["entity_id"]
            domain = eid.split(".", 1)[0]
            with self.subTest(entity=eid):
                expected = rules.registry_platform_for(shape, domain, "casora_mock")
                self.assertEqual(entities[eid]["platform"], expected)


class SnapshotSkipTest(unittest.TestCase):
    """haus.py snapshot() reads the same skip.txt lines as the mock startup."""

    ENTITIES = [
        {"entity_id": "sensor.test_lamp", "state": "on"},
        {"entity_id": "sensor.test_example", "registry_platform": "example_integration", "state": "3"},
        {"entity_id": "input_boolean.test_helper", "state": "off"},
    ]

    def ids(self, skip=()) -> set[str]:
        fixture = {"areas": [], "devices": [], "entities": [dict(e) for e in self.ENTITIES]}
        return set(haus.snapshot(fixture, skip)["entities"])

    def test_without_skip_only_the_real_domains_are_left_out(self):
        self.assertEqual(self.ids(), {"sensor.test_lamp", "sensor.test_example"})

    def test_entity_id_skips_only_that_entity(self):
        self.assertEqual(self.ids(["sensor.test_lamp"]), {"sensor.test_example"})

    def test_platform_line_skips_that_platform(self):
        self.assertEqual(self.ids(["platform:example_integration"]), {"sensor.test_lamp"})

    def test_platform_line_for_the_mocks_own_entities(self):
        self.assertEqual(self.ids(["platform:casora_mock"]), {"sensor.test_example"})


if __name__ == "__main__":
    unittest.main()
