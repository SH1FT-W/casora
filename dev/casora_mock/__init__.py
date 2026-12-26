"""Casora Mock – Test-Integration für das Test-HA.

Legt aus fixture.json (anonymisierter Schnappschuss) Räume, Geräte und
Entitäten an, reagiert auf die üblichen Dienste (Licht, Jalousie, Schloss …)
und bietet Szenarien zum Nachstellen typischer Zustände.

Nur für Tests – gehört nie in ein Release.
"""
from __future__ import annotations

import json
import logging
from datetime import timedelta
from pathlib import Path

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.config_entries import SOURCE_IMPORT, ConfigEntry
from homeassistant.const import EntityCategory
from homeassistant.core import Event, HomeAssistant, ServiceCall, callback
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.event import async_track_state_change_event, async_track_time_change
from homeassistant.util import dt as dt_util

from .entity import PLATFORMS, build_classes
from .haus import compose, skip_entity
from .registry_rules import (clear_old_platform_entry, entity_category_for, hidden_by_for, registry_platform_for,
                             sensor_options_for, writes_state_directly)

DOMAIN = "casora_mock"
_LOGGER = logging.getLogger(__name__)
HERE = Path(__file__).parent

CONFIG_SCHEMA = vol.Schema({DOMAIN: vol.Schema({}, extra=vol.ALLOW_EXTRA)}, extra=vol.ALLOW_EXTRA)


def _skip_list() -> list[str]:
    f = HERE / "skip.txt"
    return f.read_text(encoding="utf-8").split() if f.exists() else []


def _load(name: str):
    return json.loads((HERE / name).read_text(encoding="utf-8"))


def _load_optional(name: str) -> dict:
    # scenarios.json ist privat (Testhaus); ohne sie gibt es eben keine Szenarien.
    return _load(name) if (HERE / name).exists() else {}


async def async_setup(hass: HomeAssistant, config) -> bool:
    # Fake-Tankerkönig (tankerkoenig.py): Casora fragt im Testhaus nur dort, nie im Netz.
    from .tankerkoenig import setup as tankerkoenig_setup
    tankerkoenig_setup(hass)
    # Fake Open Charge Map (openchargemap.py): chargers near the car, asked only there in the test house.
    from .openchargemap import setup as openchargemap_setup
    openchargemap_setup(hass)
    if DOMAIN in config and not hass.config_entries.async_entries(DOMAIN):
        hass.async_create_task(
            hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_IMPORT}, data={})
        )
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    fixture = await hass.async_add_executor_job(_load, "fixture.json")
    scenarios = await hass.async_add_executor_job(_load_optional, "scenarios.json")
    # Stresshaus (dev/stress/stress_fixture.py): nur im Zustand „stress“ vorhanden, sonst nichts.
    stress = await hass.async_add_executor_job(_load_optional, "stress.json")
    # Nur auf Wunsch: HACS-artige Update-Entität für Casora (hacs_casora.py).
    hacs_cfg = await hass.async_add_executor_job(_load_optional, "hacs_casora.json")
    # Fixture plus the made-up devices of the modules beside it (haus.py, shared with the unit tests).
    compose(fixture, dt_util.utcnow(), stress or None, hacs_cfg or None)
    fixture["_skip"] = await hass.async_add_executor_job(_skip_list)
    mock = CasoraMock(hass, entry, fixture, scenarios)
    hass.data[DOMAIN] = mock
    mock.classes = await hass.async_add_import_executor_job(build_classes, hass)
    mock.build_registry()
    mock.apply_fixture()
    platforms = sorted({eid.split(".")[0] for eid in mock.store} & set(PLATFORMS))
    platforms.append("ai_task")  # Test-KI für den Geräte-Assistenten
    await hass.config_entries.async_forward_entry_setups(entry, platforms)
    mock.register_services()
    mock.register_websocket()
    from .frigate import setup as frigate_setup
    frigate_setup(hass, mock)
    from .klingel import setup as klingel_setup
    klingel_setup(hass, mock)
    # Kamerabilder Tag/Dämmerung/Nacht (kamerabild.py), Testdienst casora_mock.kamerabild.
    from .kamerabild import setup as kamerabild_setup
    kamerabild_setup(hass, mock)
    from .coffee import setup as coffee_setup
    coffee_setup(hass, mock)
    # home_connect.start_selected_program for the test dishwasher (dishwasher.py, issue #77).
    from .dishwasher import setup as dishwasher_setup
    dishwasher_setup(hass, mock)
    # Velair's WebSocket commands and services for the test air conditioner (velair.py).
    if any(e.get("registry_platform") == "velair" for e in fixture["entities"]):
        from .velair import setup as velair_setup
        velair_setup(hass, mock)
    # Smart Heating Control's services and profile select for the test room (smart_heating.py, #240).
    if any(e.get("registry_platform") == "advanced_climate" for e in fixture["entities"]):
        from .smart_heating import setup as smart_heating_setup
        smart_heating_setup(hass, mock)
    # The Android TV Remote remote's services for the test TV box (tv_remote.py, #269).
    if any(e.get("registry_platform") == "androidtv_remote" for e in fixture["entities"]):
        from .tv_remote import setup as tv_remote_setup
        tv_remote_setup(hass, mock)
    from .live import setup as live_setup
    live_setup(hass, mock)
    # Repair issues on demand for the Updates popup (repairs.py, #379).
    from .repairs import setup as repairs_setup
    repairs_setup(hass)
    mock.track_derived()
    mock.backfill_history()
    # Test readiness (dev/qa/bereit.mjs --recorder): whether the demo history and statistics are written yet.
    websocket_api.async_register_command(
        hass, "casora_mock/history",
        callback(lambda hass_, conn, msg: conn.send_result(msg["id"], {"state": mock.history_state})),
        websocket_api.BASE_COMMAND_MESSAGE_SCHEMA.extend({vol.Required("type"): "casora_mock/history"}),
    )
    _LOGGER.warning(
        "Casora Mock: %s Entitäten, %s Geräte geladen (nur Test!)",
        len(fixture["entities"]), len(fixture["devices"]),
    )
    return True


class _EntityRegistry:
    """The Home Assistant entity registry as registry_rules.clear_old_platform_entry needs it."""

    def __init__(self, ents) -> None:
        self._ents = ents

    def entity_id_for(self, domain, platform, unique_id):
        return self._ents.async_get_entity_id(domain, platform, unique_id)

    def remove(self, entity_id) -> None:
        self._ents.async_remove(entity_id)


class CasoraMock:
    def __init__(self, hass: HomeAssistant, entry: ConfigEntry, fixture: dict, scenarios: dict) -> None:
        self.hass = hass
        self.entry = entry
        self.fixture = fixture
        self.scenarios = scenarios
        skip = set(fixture.get("_skip", []))
        # Entitäten, die im Test-HA echt existieren (Helfer/Skripte aus Paketen), auslassen.
        # skip.txt: entity id or platform:<registry platform>, see README.md in this folder.
        self.entities = {e["entity_id"]: e for e in fixture["entities"] if not skip_entity(e, skip)}
        fixture["entities"] = list(self.entities.values())
        self.store: dict[str, list] = {}
        self.objs: dict = {}
        # Demo history and statistics (backfill_history): "none", "pending", then "done" once the recorder has
        # written them; asked by dev/qa/bereit.mjs through casora_mock/history (r303, r320).
        self.history_state = "none"
        self.classes: dict = {}

    # ── Registry ────────────────────────────────────────────────────────
    def build_registry(self) -> None:
        areas = ar.async_get(self.hass)
        area_ids = {name: areas.async_get_or_create(name).id for name in self.fixture["areas"] if name}
        devices = dr.async_get(self.hass)
        dev_ids: dict[str, str] = {}
        for d in self.fixture["devices"]:
            dev = devices.async_get_or_create(
                config_entry_id=self.entry.entry_id,
                # Extra identifiers of a fixture device (testspeaker.py: Sonos and Music Assistant player of one speaker).
                identifiers={(DOMAIN, d["key"]), *(tuple(i) for i in d.get("identifiers", []))},
                name=d.get("name") or d["key"],
                manufacturer=d.get("manufacturer"),
                model=d.get("model"),
                sw_version=d.get("sw_version"),
            )
            if d.get("area") in area_ids and dev.area_id != area_ids[d["area"]]:
                devices.async_update_device(dev.id, area_id=area_ids[d["area"]])
            dev_ids[d["key"]] = dev.id
        # Geräteverknüpfung (z. B. AMS hängt am Drucker) wie im echten System.
        for d in self.fixture["devices"]:
            if d.get("via") in dev_ids:
                devices.async_update_device(dev_ids[d["key"]], via_device_id=dev_ids[d["via"]])

        ents = er.async_get(self.hass)
        registry = _EntityRegistry(ents)
        for e in self.fixture["entities"]:
            domain, object_id = e["entity_id"].split(".", 1)
            if domain in ("input_boolean", "input_select", "input_number", "input_text",
                          "input_datetime", "sun", "automation"):
                continue  # echte Helfer/Kern-Entitäten, siehe configuration.yaml
            # registry_platform: another integration's entity (Velair, velair.py) – state written directly, no object,
            # except calendars with fixture events (registry_rules.registry_platform_for).
            # A house that loaded the export before: free the exported entity_id from the old platform first.
            clear_old_platform_entry(registry, e, domain, DOMAIN)
            entry = ents.async_get_or_create(
                domain, registry_platform_for(e, domain, DOMAIN), e.get("unique_id") or e["entity_id"],
                suggested_object_id=object_id,
                config_entry=self.entry,
                device_id=dev_ids.get(e.get("device")),
                original_name=e.get("original_name"),
                original_device_class=e.get("device_class"),
                unit_of_measurement=e.get("unit"),
                translation_key=e.get("translation_key"),
            )
            if entry.entity_id != e["entity_id"]:
                _LOGGER.warning("Entitäts-ID weicht ab: %s → %s", e["entity_id"], entry.entity_id)
            upd = {}
            if e.get("area") in area_ids and entry.area_id != area_ids[e["area"]]:
                upd["area_id"] = area_ids[e["area"]]
            if e.get("icon") and entry.icon != e["icon"]:
                upd["icon"] = e["icon"]
            if e.get("name") and entry.name != e["name"]:
                upd["name"] = e["name"]
            # Fixture "hidden": true sets hidden_by INTEGRATION; a user's own hiding stays (registry_rules.py).
            hidden_by = hidden_by_for(e, entry.hidden_by)
            if hidden_by != entry.hidden_by:
                upd["hidden_by"] = er.RegistryEntryHider(hidden_by) if hidden_by else None
            # Fixture "entity_category" goes into the registry for every entity (other integrations have no object).
            category = entity_category_for(e, entry.entity_category)
            if category != entry.entity_category:
                upd["entity_category"] = EntityCategory(category)
            if upd:
                try:
                    ents.async_update_entity(entry.entity_id, **upd)
                except ValueError:
                    # HA 2026.10: Entität ohne eigenen Namen darf keinen eigenen Bereich haben
                    # (gilt dann der des Geräts) – ohne Bereich weiter, sonst bricht der Aufbau ab.
                    upd.pop("area_id", None)
                    if upd:
                        ents.async_update_entity(entry.entity_id, **upd)
            # Another integration's sensor has no sensor object: its suggested precision goes into the registry.
            # Our own sensors return it from MSensor.suggested_display_precision, and HA writes it.
            if e.get("registry_platform") and domain == "sensor":
                current = entry.options.get("sensor")
                wanted = sensor_options_for(e, current)
                if wanted != (current or None):
                    ents.async_update_entity_options(entry.entity_id, "sensor", wanted)

    # ── Zustände ────────────────────────────────────────────────────────
    def apply_fixture(self) -> None:
        for eid, e in self.entities.items():
            if eid.split(".")[0] in ("input_boolean", "input_select", "input_number",
                                     "input_text", "input_datetime", "sun", "automation"):
                continue
            self.store[eid] = [e["state"], dict(e["attributes"])]
            domain = eid.split(".")[0]
            if eid in self.objs:
                self.objs[eid].async_write_ha_state()
            elif writes_state_directly(e, domain, domain in PLATFORMS):
                self.hass.states.async_set(eid, e["state"], dict(e["attributes"]))

    def set(self, eid: str, state: str | None = None, **attrs) -> None:
        if eid not in self.store:
            return
        cur = self.store[eid]
        if state is not None:
            cur[0] = state
        cur[1].update({k: v for k, v in attrs.items() if v is not None})
        if eid in self.objs:
            self.objs[eid].async_write_ha_state()
        else:
            self.hass.states.async_set(eid, cur[0], dict(cur[1]))

    # ── Dienste ─────────────────────────────────────────────────────────
    @staticmethod
    def _targets(call: ServiceCall) -> list[str]:
        ids = call.data.get("entity_id", [])
        if isinstance(ids, str):
            ids = [i.strip() for i in ids.split(",")]
        return [i for i in ids if i.startswith(call.domain + ".") or call.domain == "homeassistant"]

    def register_services(self) -> None:
        h = self.hass
        reg = h.services.async_register

        async def generic(call: ServiceCall) -> None:
            self.handle(call.domain, call.service, self._targets(call), dict(call.data))

        # Kern-Domains (light, switch …) beantworten die echten Entitätsklassen.
        # Hier nur Dienste fremder Integrationen, die unsere Popups aufrufen.
        services = {
            "ha_washdata": ["pause_cycle", "resume_cycle", "end_cycle", "set_program"],
        }
        for domain, names in services.items():
            for name in names:
                if not h.services.has_service(domain, name):
                    reg(domain, name, generic)

        # Test-Handy: Push-Meldungen landen in /config/notify_test.log (eine JSON-Zeile je Meldung)
        # und als letzte Meldungen in sensor.casora_mock_testhandy (live.py).
        async def notify(call: ServiceCall) -> None:
            line = json.dumps({"target": call.service, **call.data}, ensure_ascii=False, default=str)
            path = h.config.path("notify_test.log")
            await h.async_add_executor_job(lambda: open(path, "a", encoding="utf-8").write(line + "\n"))
            from .live import note_notify
            note_notify(h, call)

        if not h.services.has_service("notify", "mobile_app_testhandy"):
            reg("notify", "mobile_app_testhandy", notify)

        async def scenario(call: ServiceCall) -> None:
            self.run_scenario(call.data.get("name", ""))

        async def reset(call: ServiceCall) -> None:
            self.apply_fixture()

        reg(DOMAIN, "scenario", scenario, vol.Schema({vol.Required("name"): vol.In([k for k in self.scenarios if not k.startswith("_")])}))
        reg(DOMAIN, "reset", reset)

    def handle(self, domain: str, service: str, targets: list[str], data: dict) -> None:
        _LOGGER.info("Casora Mock: %s.%s für %s", domain, service, targets)

    # ── Drucker-Tasten wirken auf den Druckstatus ──────────────────────
    # IDs aus scenarios.json → "_drucker" (privat, wie die Fixture): status, step,
    # effective, pause, resume, stop.
    @property
    def printer(self) -> dict:
        return self.scenarios.get("_drucker", {})

    def on_button(self, eid: str) -> None:
        for target, state in self.fixture.get("_buttons", {}).get(eid, {}).items():
            # A dict sets attributes too: {"state": …, "attrs": {…}} (Tumble's care sensors: due → false).
            if isinstance(state, dict):
                self.set(target, state.get("state"), **(state.get("attrs") or {}))
            else:
                self.set(target, state)
        p = self.printer
        if not p:
            return
        if eid == p.get("pause"):
            self.set(p["status"], "pause")
            self.set(p["step"], "paused_user")
            self.set(p["resume"], "unknown")
        elif eid == p.get("resume"):
            self.set(p["status"], "running")
            self.set(p["step"], "printing")
            self.set(p["resume"], "unavailable")
        elif eid == p.get("stop"):
            self.run_scenario("drucker_abgebrochen")

    # ── Abgeleitete Werte (in echt Template-Helfer) ────────────────────
    def track_derived(self) -> None:
        p = self.printer

        @callback
        def printer(_event: Event) -> None:
            status = self.hass.states.get(p["status"])
            step = self.hass.states.get(p["step"])
            if not status or not step:
                return
            active = status.state in ("running", "pause", "prepare", "init", "slicing")
            keep = step.state in ("offline", "unavailable", "unknown")
            self.set(p["effective"], step.state if (active or keep) else "idle")

        if p.get("status") and p.get("step") and p.get("effective"):
            self.entry.async_on_unload(async_track_state_change_event(
                self.hass, [p["status"], p["step"]], printer))

        @callback
        def tick(now) -> None:
            # sensor.time / sensor.date laufen im echten HA über time_date.
            local = dt_util.as_local(now)
            self.set("sensor.time", local.strftime("%H:%M"))
            self.set("sensor.date", local.strftime("%Y-%m-%d"))

        tick(dt_util.utcnow())
        self.entry.async_on_unload(async_track_time_change(self.hass, tick, second=0))

    # ── Verlauf fürs Demo-Haus ──────────────────────────────────────────
    # Mock-Werte stehen still, Diagramme in Popups wären flache Linien. Die Demo-Fixture
    # (dev/demo/demo_fixture.py) legt unter „_history“ je Entität eine Tageskurve fest;
    # beim Start schreibt der Mock daraus vergangene Zustände in den Recorder – nur die
    # Lücke seit dem letzten gespeicherten Wert (höchstens 48 h), also kein Doppeln bei
    # Neustarts. Die Kurve endet beim Wert der Fixture.
    #   {"sensor.x": {"base": 21.5, "day": 0.9, "peak": 16, "wave": 0.25, "noise": 0.05,
    #                 "bumps": [[7.5, 6, 0.7]], "digits": 1}}
    # day: Tagesschwankung um base (Höchstwert zur Stunde peak), wave: langsame Welle,
    # bumps: [Stunde, Höhe, Breite in h] (z. B. Duschen am Morgen), noise: Rauschen,
    # anchor: False = nicht beim Wert der Fixture enden (Solar soll nachts nicht hochrutschen).
    # now_hour: 13 = der Start gilt als 13 Uhr – die letzten Stunden zeigen immer den Vormittag.
    # Ohne „_history“ (Testhaus) entsteht die Kurve automatisch je Messgröße (_auto_history), dazu
    # 30 Tage Langzeitstatistik (Stundenmittel, Zählerstände) für 7/30-Tage-Diagramme und Tagesbalken.
    def _auto_history(self) -> dict:
        out = {}
        for eid, (state, attrs) in self.store.items():
            if not eid.startswith("sensor.") or attrs.get("state_class") != "measurement":
                continue
            try:
                v = float(state)
            except (TypeError, ValueError):
                continue
            dc = attrs.get("device_class")
            pct = attrs.get("unit_of_measurement") == "%"
            cfg = {
                "temperature": {"day": 0.8, "peak": 16, "wave": 0.25, "noise": 0.05, "digits": 1},
                "humidity": {"day": 4, "peak": 5, "wave": 1.5, "noise": 0.5, "digits": 0},
                "power": {"wave": v * 0.25 + 10, "noise": max(3.0, v * 0.08), "digits": 0, "min": 0,
                          "bumps": [[7.5, v * 1.2 + 300, 0.6], [12.5, v * 0.8 + 500, 0.8], [19.5, v + 600, 1.4]]},
                "moisture": {"wave": 3, "noise": 0.3, "digits": 0},
                "illuminance": {"day": max(150.0, v), "peak": 13, "noise": 5, "digits": 0, "min": 0},
                "battery": {"noise": 0.05, "digits": 0},
                "data_rate": {"wave": v * 0.5 + 5, "noise": v * 0.3 + 2, "digits": 1, "min": 0},
                "carbon_dioxide": {"day": 180, "peak": 22, "noise": 15, "digits": 0, "min": 400},
                # CO detector (#124): a few ppm, raised for a while every evening (cooking) – „Zuletzt erhöht“.
                "carbon_monoxide": {"wave": 1, "noise": 0.4, "digits": 0, "min": 0, "bumps": [[18.5, 36, 0.35]]},
            }.get(dc)
            if cfg is None:
                continue
            cfg = dict(cfg, base=v)
            if pct:
                cfg.update(min=max(cfg.get("min", 0), 0), max=100)
            out[eid] = cfg
        return out

    def backfill_history(self) -> None:
        spec = dict(self.fixture.get("_history") or self._auto_history() or {})
        # Feste Zustandsfolgen der Zusatzgeräte (Mähroboter: Mähfahrten), {"steps": [[Std. zurück, Zustand], …]}.
        spec.update(self.fixture.get("_history_extra") or {})
        if not spec or "recorder" not in self.hass.config.components:
            return
        self.history_state = "pending"
        import math
        import random

        from homeassistant.helpers.start import async_at_started

        boot = dt_util.utcnow().timestamp()
        step, span = 600, 48 * 3600

        def curve(eid: str, cfg: dict):
            if cfg.get("steps"):
                return [(float(int(boot - h * 3600)), st) for h, st in cfg["steps"]]
            rnd = random.Random(eid)
            def raw(ts: float) -> float:
                if cfg.get("now_hour") is not None:
                    # Uhrzeit relativ zum Start: „jetzt“ ist now_hour (Demo-Bild unabhängig von der Uhr).
                    hour = (cfg["now_hour"] + (ts - boot) / 3600) % 24
                else:
                    h = dt_util.as_local(dt_util.utc_from_timestamp(ts))
                    hour = h.hour + h.minute / 60
                v = cfg.get("base", 0) + cfg.get("day", 0) * math.cos(2 * math.pi * (hour - cfg.get("peak", 15)) / 24)
                v += cfg.get("wave", 0) * math.sin(2 * math.pi * ts / (4.7 * 3600))
                for at, height, width in cfg.get("bumps", []):
                    d = min(abs(hour - at), 24 - abs(hour - at))
                    v += height * math.exp(-(d / width) ** 2)
                return v
            try:
                end = float(self.store[eid][0])
            except (KeyError, TypeError, ValueError):
                end = raw(boot)
            # „anchor“: False – Kurve in Tagesform (z. B. Solar), nicht auf den aktuellen Wert verschoben.
            shift = end - raw(boot) if cfg.get("anchor", True) else 0.0
            lo, hi = cfg.get("min"), cfg.get("max")
            out = []
            for ts in range(int(boot - span), int(boot), step):
                v = raw(ts) + shift + rnd.gauss(0, cfg.get("noise", 0))
                if lo is not None:
                    v = max(lo, v)
                if hi is not None:
                    v = min(hi, v)
                out.append((float(ts), round(v, cfg.get("digits", 1))))
            return out

        async def run(_hass) -> None:
            try:
                await fill()
            finally:
                self.history_state = "done"

        async def fill() -> None:
            from sqlalchemy import func
            from homeassistant.components.recorder import get_instance
            from homeassistant.components.recorder.db_schema import States, StatesMeta
            from homeassistant.helpers.recorder import session_scope

            inst = get_instance(self.hass)
            if not await inst.async_db_ready:
                return
            await inst.async_block_till_done()  # Startzustände sind gespeichert → StatesMeta gibt es
            series = {eid: curve(eid, cfg) for eid, cfg in spec.items() if eid in self.store}

            def job() -> int:
                n = 0
                with session_scope(session=inst.get_session()) as s:
                    for eid, pts in series.items():
                        meta = s.query(StatesMeta.metadata_id).filter(StatesMeta.entity_id == eid).scalar()
                        if meta is None:
                            continue
                        last = s.query(func.max(States.last_updated_ts)).filter(
                            States.metadata_id == meta, States.last_updated_ts < boot - 5).scalar() or 0
                        # Attribute (Einheit) wie der aktuelle Zustand – ohne sie meldet die Statistik
                        # „Einheit geändert“ und rechnet für den Sensor nicht weiter.
                        attr = s.query(States.attributes_id).filter(States.metadata_id == meta) \
                            .order_by(States.last_updated_ts.desc()).limit(1).scalar()
                        rows = [States(metadata_id=meta, state=str(v), last_updated_ts=ts, last_changed_ts=ts,
                                       attributes_id=attr, origin_idx=0) for ts, v in pts if ts > last]
                        s.add_all(rows)
                        n += len(rows)
                return n

            import asyncio
            for attempt in range(3):  # SQLite kann kurz gesperrt sein, während der Recorder schreibt
                try:
                    n = await inst.async_add_executor_job(job)
                    _LOGGER.warning("Casora Mock: Demo-Verlauf ergänzt (%s Werte)", n)
                    break
                except Exception as err:  # noqa: BLE001 – nur Demo-Schmuck, darf den Start nie stören
                    _LOGGER.warning("Casora Mock: Demo-Verlauf nicht geschrieben (Versuch %s): %s", attempt + 1, err)
                    await asyncio.sleep(5)
            try:
                self._import_statistics(spec, curve, boot)
            except Exception as err:  # noqa: BLE001
                _LOGGER.warning("Casora Mock: Statistik nicht importiert: %s", err)
            # The statistics import is queued as recorder tasks: done once the recorder has run them.
            await inst.async_block_till_done()

        self.entry.async_on_unload(async_at_started(self.hass, run))

    # 30 Tage Stundenstatistik (je Entität mehr über „_stats_days“, z. B. 400 für den Jahres-Zeitraum der
    # Diagramm-Karte): Messgrößen als Mittel/Min/Max aus derselben Kurve, Energiezähler (kWh, total_increasing)
    # als Stand/Summe mit Tagesgang und Jahresgang (Winter mehr) – Balken je Stunde/Tag/Monat.
    # Bis zur letzten vollen Stunde; ein Neustart schreibt dieselben Stunden neu (kein Doppeln).
    def _import_statistics(self, spec: dict, curve, boot: float) -> None:
        import math
        import random
        from datetime import datetime, timezone

        from homeassistant.components.recorder.models import StatisticMeanType
        from homeassistant.components.recorder.statistics import async_import_statistics

        try:
            from homeassistant.components.recorder.statistics import _get_unit_class as unit_class
        except ImportError:  # ältere/neuere HA: ohne Einheitenklasse
            def unit_class(_u):
                return None
        end = int(boot // 3600) * 3600
        days_of = self.fixture.get("_stats_days") or {}
        hours_of = lambda eid: range(end - int(days_of.get(eid, 30)) * 24 * 3600, end, 3600)  # noqa: E731
        utc = lambda ts: datetime.fromtimestamp(ts, timezone.utc)  # noqa: E731
        n = 0
        for eid, cfg in spec.items():
            st = self.store.get(eid)
            if not st or cfg.get("steps"):  # Zustandsfolgen haben keine Statistik
                continue
            unit = st[1].get("unit_of_measurement")
            # Kurve über 30 Tage: curve() liefert 48 h in 10-min-Schritten, also die Tagesform wiederholen.
            pts = curve(eid, cfg)
            day = [v for ts, v in pts[-144:]] or [cfg.get("base", 0)]
            rows = []
            for i, h in enumerate(hours_of(eid)):
                k = (i * 6) % len(day)
                vals = day[k:k + 6] or day[:6]
                rows.append({"start": utc(h), "mean": sum(vals) / len(vals), "min": min(vals), "max": max(vals)})
            async_import_statistics(self.hass, {
                "has_mean": True, "mean_type": StatisticMeanType.ARITHMETIC, "has_sum": False, "name": None,
                "source": "recorder", "statistic_id": eid, "unit_class": unit_class(unit), "unit_of_measurement": unit,
            }, rows)
            n += 1
        # Counters that rise in steps (an appliance's cycles and their energy, "_stats_events": eid → [[hours ago,
        # amount], …]): sums with those steps instead of the house-sized energy curve below.
        events = self.fixture.get("_stats_events") or {}
        for eid, steps in events.items():
            st = self.store.get(eid)
            if not st:
                continue
            unit = st[1].get("unit_of_measurement")
            at = {end - int(ago) * 3600: float(v) for ago, v in steps}
            hours = list(hours_of(eid))
            use = [at.get(h, 0.0) for h in hours]
            total = sum(use)
            try:
                start_v = max(0.0, float(st[0]) - total)
            except (TypeError, ValueError):
                start_v = 0.0
            acc, rows = 0.0, []
            for h, u in zip(hours, use):
                acc += u
                rows.append({"start": utc(h), "state": start_v + acc, "sum": acc - total})
            async_import_statistics(self.hass, {
                "has_mean": False, "mean_type": StatisticMeanType.NONE, "has_sum": True, "name": None,
                "source": "recorder", "statistic_id": eid, "unit_class": unit_class(unit), "unit_of_measurement": unit,
            }, rows)
            n += 1
        # Daily counters that reset at local midnight (smart meter, card request 208, "_stats_daily"), see below.
        daily = self.fixture.get("_stats_daily") or {}
        n += self._import_daily_stats(daily, list(hours_of("")), utc, unit_class)
        for eid, (state, attrs) in self.store.items():
            if not eid.startswith("sensor.") or attrs.get("device_class") != "energy" \
                    or attrs.get("state_class") not in ("total_increasing", "total"):
                continue
            if eid in events or eid in daily:
                continue
            try:
                now_v = float(state)
            except (TypeError, ValueError):
                continue
            unit = attrs.get("unit_of_measurement") or "kWh"
            scale = {"Wh": 1000.0, "MWh": 0.001}.get(unit, 1.0)
            rnd = random.Random(eid)
            hours = hours_of(eid)
            use = []
            # Demo household devices (demo_fixture.py DEVICE_PROFILES): their own day and week shape instead of the
            # common one – consumption per device then looks like a home.
            prof = (self.fixture.get("_stats_profile") or {}).get(eid)
            for h in hours:
                at = datetime.fromtimestamp(h)
                hour = at.hour
                if prof:
                    v = prof.get("base", 0.0)
                    for b0, b1, kwh, days in prof.get("blocks", []):
                        if b0 <= hour < b1 and (days is None or at.weekday() in days):
                            v += kwh * (0.8 + 0.4 * rnd.random())
                    use.append(v * scale)
                    continue
                base = 0.12 + 0.35 * math.exp(-((hour - 19.5) / 2.2) ** 2) + 0.25 * math.exp(-((hour - 7.5) / 1.2) ** 2)
                # Jahresgang: Januar ~ +30 %, Juli ~ −30 % – Monatsbalken sehen nach Verbrauch aus.
                season = 1 + 0.3 * math.cos(2 * math.pi * (at.timetuple().tm_yday - 15) / 365)
                use.append(base * season * (0.6 + 0.8 * rnd.random()) * scale)
            total = sum(use)
            start_v = max(0.0, now_v - total)
            # Die Summen enden bei 0: Die erste eigene Stunde des Recorders nach dem Import beginnt ihre Summe bei 0
            # (noch keine Kurzzeitstatistik) – endete die Summe bei „total“, stand in dieser Stunde −total (negative Balken).
            acc, rows = 0.0, []
            for h, u in zip(hours, use):
                acc += u
                rows.append({"start": utc(h), "state": start_v + acc, "sum": acc - total})
            async_import_statistics(self.hass, {
                "has_mean": False, "mean_type": StatisticMeanType.NONE, "has_sum": True, "name": None,
                "source": "recorder", "statistic_id": eid, "unit_class": unit_class(unit), "unit_of_measurement": unit,
            }, rows)
            n += 1
        _LOGGER.warning("Casora Mock: Statistik für %s Sensoren importiert (30 Tage, %s länger)", n, len(days_of))

    # Daily counters (smart meter, card request 208): hourly use from a profile ("elec" household, "gas" heating), a cost
    # as another counter's use × rate, a constant (the standing charge, all day) and a total (other counters + constant).
    # Rows: state = the day's sum so far (back to 0 at local midnight), sum = the running total ending at 0 (as above).
    # Today's states are set to the sums since midnight, so the sensors and their statistics agree.
    def _import_daily_stats(self, daily: dict, hours: list, utc, unit_class) -> int:
        import math
        import random

        from homeassistant.components.recorder.models import StatisticMeanType
        from homeassistant.components.recorder.statistics import async_import_statistics

        if not daily or not hours:
            return 0
        day_of = [dt_util.as_local(utc(h)).date() for h in hours]
        hour_of = [dt_util.as_local(utc(h)).hour for h in hours]
        use: dict = {}

        def profile(eid: str, kind: str) -> list:
            rnd = random.Random(eid)
            out = []
            for hr in hour_of:
                if kind == "gas":
                    v = 0.15 + 1.6 * math.exp(-((hr - 6.5) / 1.2) ** 2) + 1.2 * math.exp(-((hr - 18.5) / 2.0) ** 2)
                else:
                    v = 0.12 + 0.35 * math.exp(-((hr - 19.5) / 2.2) ** 2) + 0.25 * math.exp(-((hr - 7.5) / 1.2) ** 2)
                out.append(round(v * (0.6 + 0.8 * rnd.random()), 3))
            return out

        def uses(eid: str) -> list:
            if eid in use:
                return use[eid]
            spec = daily.get(eid) or {}
            if spec.get("profile"):
                use[eid] = profile(eid, spec["profile"])
            elif spec.get("of"):
                use[eid] = [round(u * float(spec.get("rate", 0)), 4) for u in uses(spec["of"])]
            else:
                use[eid] = [0.0] * len(hours)
            return use[eid]

        def states(eid: str) -> list:
            spec = daily.get(eid) or {}
            out, acc, prev = [], 0.0, None
            parts = [states(x) for x in spec.get("sum", [])]
            for i, u in enumerate(uses(eid)):
                if day_of[i] != prev:
                    acc, prev = 0.0, day_of[i]
                acc += u
                v = acc + float(spec.get("const", 0)) + sum(p[i] for p in parts)
                out.append(round(v, 4))
            return out

        n = 0
        for eid in daily:
            st = self.store.get(eid)
            if not st:
                continue
            unit = st[1].get("unit_of_measurement")
            vals = states(eid)
            # The running sum: what the counter added each hour, a fall at midnight is a reset (no use).
            rise = [max(0.0, v - (vals[i - 1] if i and day_of[i] == day_of[i - 1] else 0.0)) for i, v in enumerate(vals)]
            if daily[eid].get("const") is not None and not daily[eid].get("sum"):
                rise = [0.0] * len(vals)  # a constant never rises
            total, acc, rows = sum(rise), 0.0, []
            for h, v, r in zip(hours, vals, rise):
                acc += r
                rows.append({"start": utc(h), "state": v, "sum": acc - total})
            async_import_statistics(self.hass, {
                "has_mean": False, "mean_type": StatisticMeanType.NONE, "has_sum": True, "name": None,
                "source": "recorder", "statistic_id": eid, "unit_class": unit_class(unit), "unit_of_measurement": unit,
            }, rows)
            # Today's value: the last row when it is today, else a fresh day.
            today = dt_util.as_local(dt_util.utcnow()).date()
            spec = daily[eid]
            now_v = vals[-1] if day_of[-1] == today else float(spec.get("const", 0))
            self.set(eid, str(round(now_v, 2)))
            n += 1
        return n

    def run_scenario(self, name: str) -> None:
        for eid, state in self.scenarios.get(name, {}).items():
            self.set(eid, state)
        _LOGGER.info("Casora Mock: Szenario %s", name)

    # ── WebSocket-Attrappen ─────────────────────────────────────────────
    def register_websocket(self) -> None:
        base = websocket_api.BASE_COMMAND_MESSAGE_SCHEMA

        def cmd(kind: str, fn):
            schema = base.extend({vol.Required("type"): kind}, extra=vol.ALLOW_EXTRA)

            @callback
            def handler(hass, connection, msg):
                connection.send_result(msg["id"], fn(msg))

            websocket_api.async_register_command(self.hass, kind, handler, schema)

        now = dt_util.utcnow()

        def cycles(_msg):
            # Wie ha_washdata/get_device_cycles: neueste zuerst, Energie in Wh.
            progs = ["Baumwolle 40", "Eco 40-60", "Baumwolle 40", "Pflegeleicht", None, "Baumwolle 40",
                     "Schnell 30", "Eco 40-60", "Baumwolle 40", "Pflegeleicht", "Eco 40-60", "Baumwolle 40"]
            out = []
            for i, name in enumerate(progs):
                start = now - timedelta(days=i * 1.6 + 0.3, hours=3)
                minutes = {"Baumwolle 40": 98, "Eco 40-60": 165, "Pflegeleicht": 72, "Schnell 30": 31}.get(name, 84) + (i % 3) * 4
                out.append({
                    "id": f"mock-{i}", "start_time": start.isoformat(),
                    "end_time": (start + timedelta(minutes=minutes)).isoformat(),
                    "duration": minutes * 60, "status": "interrupted" if i == 4 else "completed",
                    "profile_name": name,
                    "energy_wh": {"Baumwolle 40": 820, "Eco 40-60": 610, "Pflegeleicht": 540, "Schnell 30": 230}.get(name, 700) + i * 9,
                })
            return {"cycles": out, "total": len(out), "has_more": False}

        def maint(_msg):
            # Wie ha_washdata/get_maintenance_log (0.5.8+ mit status): fällig, Erinnerungen, Durchgänge seit dem
            # letzten Mal. Alle Testgeräte hängen an einem Config-Eintrag, die Antwort gilt also für jedes.
            status = [
                {"id": "filter_clean", "custom": False, "name": None, "cycles_interval": 20, "days_interval": 0,
                 "cycles_since": 23, "days_since": 61},
                {"id": "drum_clean", "custom": False, "name": None, "cycles_interval": 30, "days_interval": 0,
                 "cycles_since": 12, "days_since": 30},
                {"id": "descale", "custom": False, "name": None, "cycles_interval": 60, "days_interval": 0,
                 "cycles_since": 41, "days_since": 95},
            ]
            return {
                "log": [{"type": "descale", "timestamp": (now - timedelta(days=95)).isoformat()}],
                "due": ["filter_clean"],
                "event_types": ["descale", "filter_clean", "drum_clean", "bearing_service", "other"],
                "reminders": {"descale": 60, "filter_clean": 20, "drum_clean": 30},
                "cycles_since": {"descale": 41, "filter_clean": 23, "drum_clean": 12},
                "custom_tasks": [], "status": status, "programs_available": [], "programs": {},
                "lifetime_cycle_count": 214, "limits": {},
            }

        cmd("ha_washdata/get_device_cycles", cycles)
        cmd("ha_washdata/get_maintenance_log", maint)
        cmd("ha_washdata/add_maintenance_event", lambda m: {"ok": True})
