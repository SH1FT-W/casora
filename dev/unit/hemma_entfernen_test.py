"""hemma_cleanup.py ohne laufendes HA: Status, Entfernen, Dateien übernehmen.

  uv run --python 3.14 --with homeassistant python dev/unit/hemma_entfernen_test.py

hass, Lovelace (Ressourcen, Dashboards), Config-Einträge und die WebSocket-Befehle von
HACS und Lovelace sind Attrappen; alles Dateisystem in einem temporären Ordner.
Prüft: Status erkennt Hemma, Sicherung (Zip), Ressourcen/Einträge/Dashboards entfernt,
Ordner gelöscht ohne HACS bzw. HACS-Befehl mit HACS, www/hemma bleibt (und wird nur
gelöscht, wenn nichts mehr darauf zeigt), YAML-Modus gemeldet, Kopieren ohne
Überschreiben mit Hash-Abgleich, Verweise umschreiben, und _sync_script_resources
lässt /hemma_scripts/ stehen, solange Hemma installiert ist. Dazu Hemmas Helfer-Paket
(nur Hemmas Teil raus, Eigenes bleibt, Registry-Einträge weg), Theme und das Kopieren
nach www/casora vor dem Löschen, wenn nie umgezogen wurde.
"""

from __future__ import annotations

import asyncio
import json
import os
import sys
import tempfile
import zipfile
from types import SimpleNamespace

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, ROOT)

import custom_components.casora as casora_init  # noqa: E402
from custom_components.casora import hemma_cleanup as hc  # noqa: E402
from custom_components.casora import update as casora_update  # noqa: E402

HACS_DEVICES: set = set()
# HACS keys a repository's device by its GitHub id (update.hacs_knows reads the registries).
casora_update.dr = SimpleNamespace(async_get=lambda h: SimpleNamespace(
    devices=[SimpleNamespace(identifiers={i}) for i in HACS_DEVICES]))
casora_update.er = SimpleNamespace(async_get=lambda h: SimpleNamespace(async_get_entity_id=lambda *a: None))

fails = []


def check(name, cond):
    print(("ok   " if cond else "FAIL ") + name)
    if not cond:
        fails.append(name)


def write(path, data=b"x"):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as fh:
        fh.write(data if isinstance(data, bytes) else data.encode())


class Resources:
    def __init__(self, urls):
        self.items = [{"id": str(i), "url": u, "type": "module"} for i, u in enumerate(urls)]
        self.loaded = True

    async def async_load(self):
        pass

    def async_items(self):
        return list(self.items)

    async def async_delete_item(self, rid):
        self.items = [i for i in self.items if i["id"] != rid]

    async def async_update_item(self, rid, data):
        for i in self.items:
            if i["id"] == rid:
                i.update(data)

    async def async_create_item(self, data):
        self.items.append({"id": str(len(self.items) + 100), "url": data["url"], "type": data["res_type"]})


class YamlResources:
    def __init__(self, urls):
        self.items = [{"id": str(i), "url": u} for i, u in enumerate(urls)]

    def async_items(self):
        return list(self.items)


class Dash:
    def __init__(self, url, cfg, mode="storage"):
        self.mode = mode
        self.config = {"id": "id_" + url, "url_path": url, "title": url.title()}
        self.cfg = cfg
        self.saved = None

    async def async_load(self, force):
        return self.cfg

    async def async_save(self, cfg):
        self.cfg = cfg
        self.saved = cfg


class Entries:
    def __init__(self, entries):
        self.entries = entries
        self.removed = []

    def async_entries(self, domain):
        return [e for e in self.entries if e.domain == domain]

    async def async_remove(self, entry_id):
        self.removed.append(entry_id)
        self.entries = [e for e in self.entries if e.entry_id != entry_id]


def make_hass(tmp, resources, dashboards, entries, hacs_installed=False, store="hacs"):
    async def exe(fn, *a):
        return fn(*a)

    lov = SimpleNamespace(resources=resources, dashboards=dashboards)
    calls = []

    async def dash_delete(hass, conn, msg):
        url = next(u for u, d in list(lov.dashboards.items()) if d.config["id"] == msg["dashboard_id"])
        lov.dashboards.pop(url)
        calls.append(("dash_delete", url))
        conn.send_result(msg["id"])

    async def hacs_remove(hass, conn, msg):
        calls.append(("hacs_remove", msg["repository"]))
        import shutil
        shutil.rmtree(os.path.join(tmp, "custom_components/hemma"))
        conn.send_message({"id": msg["id"], "type": "result", "success": True, "result": {}})

    def wrapped(fn):
        # wie require_admin/async_response: functools.wraps setzt __wrapped__
        def outer(hass, conn, msg):
            raise AssertionError("Dekorierte Fassung darf nicht laufen")
        outer.__wrapped__ = fn
        return outer

    # HA 2026.11 Marketplace: the plain handler takes the loaded Marketplace as a fourth argument,
    # marketplace_command wraps it (functools.wraps) into (hass, connection, msg), then async_response
    # and require_admin wrap that one (homeassistant/components/marketplace/websocket/decorators.py).
    holder = {}

    async def mp_uninstall(hass, conn, msg, marketplace):
        calls.append(("mp_uninstall", msg["repository"], marketplace))
        # The Marketplace refuses while config entries of the domain exist (repository_in_use).
        if holder["hass"].config_entries.async_entries("hemma"):
            conn.send_message({"id": msg["id"], "type": "result", "success": False,
                               "error": {"code": "repository_in_use", "message": "in use"}})
            return
        import shutil
        shutil.rmtree(os.path.join(tmp, "custom_components/hemma"))
        conn.send_message({"id": msg["id"], "type": "result", "success": True, "result": None})

    def marketplace_command(fn):
        import functools

        @functools.wraps(fn)
        async def with_marketplace(hass, conn, msg):
            await fn(hass, conn, msg, "the-marketplace")
        return with_marketplace

    def mp_wrapped(fn):
        import functools

        @functools.wraps(fn)
        def schedule_handler(hass, conn, msg):
            raise AssertionError("async_response-Fassung darf nicht laufen")

        @functools.wraps(schedule_handler)
        def with_admin(hass, conn, msg):
            raise AssertionError("require_admin-Fassung darf nicht laufen")
        return with_admin

    # Lovelace's command is a bound method (StorageCollectionWebsocket.ws_delete_item(self, hass, connection, msg)):
    # its self must not count as a fourth argument when unwrapping (the Marketplace's handlers have four).
    class DashCollectionWs:
        async def ws_delete_item(self, hass, conn, msg):
            await dash_delete(hass, conn, msg)

    def mp_like_wrapped(fn):
        import functools

        @functools.wraps(fn)
        def schedule_handler(hass, conn, msg):
            raise AssertionError("async_response-Fassung darf nicht laufen")
        return schedule_handler

    data = {"lovelace": lov, "websocket_api": {"lovelace/dashboards/delete": (
        mp_like_wrapped(DashCollectionWs().ws_delete_item), None)}}
    HACS_DEVICES.clear()
    if hacs_installed and store == "marketplace":
        data["websocket_api"]["marketplace/repository/uninstall"] = (mp_wrapped(marketplace_command(mp_uninstall)), None)
        HACS_DEVICES.add(("marketplace", hc.HEMMA_REPO_ID))
    elif hacs_installed:
        data["websocket_api"]["hacs/repository/remove"] = (wrapped(hacs_remove), None)
        HACS_DEVICES.add(("hacs", hc.HEMMA_REPO_ID))
    async def svc(domain, service, data=None, blocking=False):
        calls.append(("service", domain, service, dict(data or {})))

    hass = SimpleNamespace(
        states=SimpleNamespace(get=lambda eid: STATES.get(eid)),
        services=SimpleNamespace(async_call=svc),
        data=data,
        config=SimpleNamespace(config_dir=tmp, path=lambda *p: os.path.join(tmp, *p)),
        config_entries=Entries(entries),
        async_add_executor_job=exe,
    )
    holder["hass"] = hass
    return hass, calls


SETTINGS = {"umzug": {"done": [{"src": "hemma-home", "target": "casora-home"}]}}


async def fake_settings(hass):
    return SETTINGS


hc.async_load_settings = fake_settings


class FakeReg:
    def __init__(self):
        self.entities = {}
        self.removed = []

    def add(self, eid, platform, uid):
        self.entities[eid] = SimpleNamespace(entity_id=eid, platform=platform, unique_id=uid)

    def async_remove(self, eid):
        self.removed.append(eid)
        self.entities.pop(eid, None)


REG = FakeReg()
STATES = {}
hc.er = SimpleNamespace(async_get=lambda hass: REG)
hc._collection = lambda hass, dom: None


class _Store:  # Merker für casora/hemma/verify (eigener Test: hemma_verify_test.py)
    async def async_save(self, data):
        pass


hc._removal_store = lambda hass: _Store()

PKG = """# packages/hemma_helpers.yaml – Hemma, dazu eigene Einträge
input_boolean:
  hemma_motion_badges:
    name: Motion Badges
    initial: on
  meine_lampe_hemma:
    name: Eigene
script:
  hemma_restart_toggle:
    sequence: []
template:
  - sensor:
      - name: Plex
        unique_id: plex_recently_added_count
        state: "0"
      - name: Eigener
        unique_id: hemma_eigener_sensor
        state: "1"
automation:
  - alias: "Hemma - Auto clear restart done state 1"
    id: hemma_auto_clear_restart_done_1
    trigger: []
    action: []
rest_command:
  x:
    url: !secret mein_url
"""

HEMMA_CFG = {"views": [{"cards": [{"template": "hemma_room", "variables": {"image": "/local/hemma/rooms/kueche.jpg?v=2"}}]}]}
SHIPPED_ICON = b"<svg>casora</svg>"


def setup_tmp(tmp):
    write(os.path.join(tmp, "custom_components/hemma/__init__.py"), "# hemma")
    write(os.path.join(tmp, "custom_components/hemma/manifest.json"), "{}")
    write(os.path.join(tmp, "www/hemma/rooms/kueche.jpg"), b"kueche")
    write(os.path.join(tmp, "www/hemma/rooms/kueche-night.jpg"), b"kueche-nacht")
    write(os.path.join(tmp, "www/hemma/rooms/bad.jpg"), b"bad-hemma")
    write(os.path.join(tmp, "www/hemma/icons/home.svg"), SHIPPED_ICON)
    write(os.path.join(tmp, "www/hemma/scripts/hemma-notify-local.js"), "js")
    write(os.path.join(tmp, "casora_photos/bad.jpg"), b"bad-hemma")  # schon da, gleich
    write(os.path.join(tmp, "custom_components/casora/assets/icons/home.svg"), SHIPPED_ICON)


def entry(eid, domain="hemma"):
    return SimpleNamespace(entry_id=eid, domain=domain, title="Hemma " + eid, data={}, options={})


async def main():
    # ── Kopieren: ohne Überschreiben, Hash-Abgleich ──────────────────────────
    with tempfile.TemporaryDirectory() as tmp:
        setup_tmp(tmp)
        write(os.path.join(tmp, "www/hemma/rooms/flur.jpg"), b"flur-hemma")
        write(os.path.join(tmp, "casora_photos/flur.jpg"), b"flur-casora")  # anders: Konflikt
        shipped = os.path.join(tmp, "custom_components/casora/assets")
        check("noch nicht vollständig", not hc.files_complete(tmp, shipped))
        r = hc.copy_files(tmp, shipped)
        check("kopiert: Küche + Nachtbild", sorted(r["copied"]) == ["rooms/kueche-night.jpg", "rooms/kueche.jpg"])
        check("gleiche Datei nicht kopiert", r["existing"] == ["rooms/bad.jpg"])
        check("mitgelieferte Datei übersprungen", r["shipped"] == ["icons/home.svg"]
              and not os.path.exists(os.path.join(tmp, "www/casora/icons/home.svg")))
        check("Konflikt nicht überschrieben", r["conflicts"] == ["rooms/flur.jpg"]
              and open(os.path.join(tmp, "casora_photos/flur.jpg"), "rb").read() == b"flur-casora")
        check("scripts/ nicht übernommen", not os.path.exists(os.path.join(tmp, "www/casora/scripts")))
        check("Raumfotos gezählt (ohne Nacht, mit vorhandenem)", r["rooms"] == 2)
        m = r["mapping"]
        check("Zuordnung", m.get("/local/hemma/rooms/kueche.jpg") == "/local/casora/rooms/kueche.jpg"
              and m.get("/local/hemma/icons/home.svg") == "/casora_assets/icons/home.svg"
              and "/local/hemma/rooms/flur.jpg" not in m and "/local/hemma/rooms/" not in m
              and m.get("/local/hemma/icons/") == "/casora_assets/icons/")
        cfg = {"views": [{"cards": [{"variables": {"image": "/local/hemma/rooms/kueche.jpg?v=3",
                                                    "image_night": "/local/hemma/rooms/kueche-night.jpg",
                                                    "other": "/local/hemma/rooms/flur.jpg",
                                                    "icon": "url('/local/hemma/icons/home.svg')"}}]}]}
        new, n = hc.rewrite_refs(cfg, m)
        v = new["views"][0]["cards"][0]["variables"]
        check("Verweise umgeschrieben (?v bleibt)", n == 3 and v["image"] == "/local/casora/rooms/kueche.jpg?v=3"
              and v["image_night"] == "/local/casora/rooms/kueche-night.jpg"
              and v["icon"] == "url('/casora_assets/icons/home.svg')")
        check("Konflikt-Verweis bleibt", v["other"] == "/local/hemma/rooms/flur.jpg")
        check("Original unverändert", cfg["views"][0]["cards"][0]["variables"]["image"].startswith("/local/hemma/"))
        r2 = hc.copy_files(tmp, shipped)
        check("zweiter Lauf kopiert nichts", r2["copied"] == [] and len(r2["existing"]) == 3)

    # ── Status + Entfernen ohne HACS ─────────────────────────────────────────
    with tempfile.TemporaryDirectory() as tmp:
        setup_tmp(tmp)
        res = Resources(["/hemma_scripts/hemma-notify-local.js?v=1", "/local/hemma/scripts/smart-row.js",
                         "/casora_scripts/casora-local.js?v=1", "/hacsfiles/button-card/button-card.js",
                         "/local/hemma-local/beispiel.js?v=2"])
        casora_cfg = {"views": [{"cards": [{"template": "casora_room",
                                             "variables": {"image": "/local/hemma/rooms/kueche.jpg"}}]}]}
        dashes = {
            "hemma-home": Dash("hemma-home", HEMMA_CFG),
            "hemma-home-mobile": Dash("hemma-home-mobile", HEMMA_CFG),
            "hemma-alt": Dash("hemma-alt", HEMMA_CFG),
            "casora-home": Dash("casora-home", casora_cfg),
        }
        hass, calls = make_hass(tmp, res, dashes, [entry("e1"), entry("c1", "casora")])
        check("Hemma vorhanden", await hc.async_hemma_present(hass))
        st = await hc.async_status(hass)
        check("Status: installiert, kein HACS", st["installed"] and st["folder"] and not st["hacs"])
        check("Status: Einträge", [e["entry_id"] for e in st["entries"]] == ["e1"])
        check("Status: Ressourcen", st["resources"] == ["/hemma_scripts/hemma-notify-local.js?v=1", "/local/hemma/scripts/smart-row.js"])
        check("Status: eigenes Modul bleibt (Liste „Bleibt“)", st["own"]["resources"] == ["/local/hemma-local/beispiel.js?v=2"])
        byu = {d["url_path"]: d for d in st["dashboards"]}
        check("Status: Dashboards (Handy gehört dazu)", sorted(byu) == ["hemma-alt", "hemma-home"]
              and byu["hemma-home"]["mobile"] == "hemma-home-mobile")
        check("Status: umgezogen", byu["hemma-home"]["moved_to"] == "casora-home" and not byu["hemma-alt"]["moved_to"])
        check("Status: Dateien noch nicht vollständig", st["files"]["www_hemma"] and not st["files"]["complete"]
              and st["files"]["refs"].get("casora-home") == 1)

        # Dateien übernehmen und das Casora-Dashboard umschreiben (Original bleibt).
        mv = await hc.async_move_files(hass, ["casora-home", "hemma-home"])
        check("move_files: Casora-Dashboard umgeschrieben", mv["rewritten"] == {"casora-home": 1}
              and dashes["casora-home"].cfg["views"][0]["cards"][0]["variables"]["image"] == "/local/casora/rooms/kueche.jpg")
        check("move_files: Hemma-Dashboard unberührt", dashes["hemma-home"].saved is None)
        st = await hc.async_status(hass)
        check("Status: danach vollständig", st["files"]["complete"] and "casora-home" not in st["files"]["refs"])
        check("Löschen blockiert, solange hemma-alt bleibt",
              not hc.www_deletable(True, st["files"]["refs"], {"hemma-home", "hemma-home-mobile"}, []))

        # Standard: nur umgezogene Dashboards, www/hemma bleibt.
        out = await hc.async_remove(hass, None, keep_files=True)
        steps = {s["step"]: s for s in out["steps"]}
        check("Entfernen ok " + json.dumps(out["steps"], default=str)[:300], out["ok"] and out["restart_required"])
        zf = zipfile.ZipFile(out["backup"])
        names = zf.namelist()
        check("Sicherung: Integration + Dashboards", "custom_components/hemma/__init__.py" in names
              and "dashboards/hemma-home.json" in names and "dashboards/hemma-home-mobile.json" in names
              and "resources.json" in names and not any(n.startswith("www/") for n in names))
        check("Sicherung in casora_sicherungen", os.path.dirname(out["backup"]) == os.path.join(tmp, "casora_sicherungen"))
        check("Ressourcen entfernt, andere (auch eigenes Modul) bleiben", [i["url"] for i in res.items] == [
            "/casora_scripts/casora-local.js?v=1", "/hacsfiles/button-card/button-card.js", "/local/hemma-local/beispiel.js?v=2"])
        check("Schritt „Bleibt“ nennt das eigene Modul",
              steps["own"]["resources"] == ["/local/hemma-local/beispiel.js?v=2"])
        check("Config-Eintrag entfernt (nur hemma)", hass.config_entries.removed == ["e1"])
        check("Ordner gelöscht (ohne HACS)", steps["integration"]["via"] == "folder"
              and not os.path.exists(os.path.join(tmp, "custom_components/hemma"))
              and os.path.isdir(os.path.join(tmp, "custom_components/casora")))
        check("nur umgezogenes Dashboard (+Handy) gelöscht", sorted(dashes) == ["casora-home", "hemma-alt"]
              and ("dash_delete", "hemma-home-mobile") in calls)
        check("www/hemma bleibt", os.path.isdir(os.path.join(tmp, "www/hemma/rooms")) and steps["files"]["kept"])
        check("Hemma danach nicht mehr vorhanden", not await hc.async_hemma_present(hass))

        # Löschen gewünscht, aber hemma-alt zeigt noch darauf → bleibt, als Fehler gemeldet.
        out = await hc.async_remove(hass, [], keep_files=False)
        f = {s["step"]: s for s in out["steps"]}["files"]
        check("www/hemma bleibt, wenn noch gebraucht", f["error"] == "still_needed" and os.path.isdir(os.path.join(tmp, "www/hemma")))
        # hemma-alt mit entfernen → darf weg, Sicherung enthält www/hemma.
        out = await hc.async_remove(hass, ["hemma-alt"], keep_files=False)
        f = {s["step"]: s for s in out["steps"]}["files"]
        names = zipfile.ZipFile(out["backup"]).namelist()
        check("www/hemma gelöscht, in Sicherung", f["ok"] and not f["kept"] and not os.path.exists(os.path.join(tmp, "www/hemma"))
              and "www/hemma/rooms/kueche.jpg" in names)
        check("www/casora unberührt", os.path.isfile(os.path.join(tmp, "casora_photos/kueche.jpg")))

    # ── Hemmas Paket, Theme, www/hemma ohne Umzug ────────────────────────────
    with tempfile.TemporaryDirectory() as tmp:
        setup_tmp(tmp)
        write(os.path.join(tmp, "packages/hemma_helpers.yaml"), PKG)
        write(os.path.join(tmp, "packages/hemma_energie.yaml"), "input_boolean:\n  hemma_eigen:\n    name: x\n")
        write(os.path.join(tmp, "themes/hemma/hemma.yaml"), "Hemma:\n  primary-color: red\n")
        res = Resources(["/local/hemma/fonts/hanken-grotesk.css", "/casora_scripts/casora-local.js?v=1"])
        REG.add("input_boolean.hemma_motion_badges", "input_boolean", "hemma_motion_badges")
        REG.add("input_boolean.meine_lampe_hemma", "input_boolean", "meine_lampe_hemma")
        REG.add("sensor.plex", "template", "plex_recently_added_count")
        REG.add("sensor.eigener", "template", "hemma_eigener_sensor")
        REG.add("automation.hemma_auto_clear_restart_done_state_1", "automation", "hemma_auto_clear_restart_done_1")
        REG.add("input_boolean.hemma_eigen", "input_boolean", "hemma_eigen")
        hass, calls = make_hass(tmp, res, {"hemma-alt": Dash("hemma-alt", HEMMA_CFG)}, [entry("e1")])
        st = await hc.async_status(hass)
        pk = {p["file"]: p for p in st["package"]}
        check("Status: Paket erkannt (nur Hemmas Teil)", list(pk) == ["packages/hemma_helpers.yaml"]
              and sorted(pk["packages/hemma_helpers.yaml"]["items"]) == ["automation.hemma_auto_clear_restart_done_1",
              "input_boolean.hemma_motion_badges", "script.hemma_restart_toggle", "template.plex_recently_added_count"]
              and not pk["packages/hemma_helpers.yaml"]["delete"])
        check("Status: Theme + Eigenes", st["themes"] == ["themes/hemma/hemma.yaml"]
              and "packages/hemma_energie.yaml" in st["own"]["files"] and "input_boolean.hemma_eigen" in st["own"]["entities"]
              and "input_boolean.hemma_motion_badges" not in st["own"]["entities"])
        check("Schrift-Ressource zählt zu Hemma", st["resources"] == ["/local/hemma/fonts/hanken-grotesk.css"])
        out = await hc.async_remove(hass, ["hemma-alt"], keep_files=False)
        steps = {s["step"]: s for s in out["steps"]}
        text = open(os.path.join(tmp, "packages/hemma_helpers.yaml")).read()
        check("Paket: Hemma-Teile raus, Eigenes + !secret bleibt", steps["helpers"]["ok"] and "hemma_motion_badges" not in text
              and "plex_recently_added_count" not in text and "hemma_restart_toggle" not in text and "hemma_auto_clear" not in text
              and "meine_lampe_hemma" in text and "hemma_eigener_sensor" in text and "!secret mein_url" in text)
        check("Eigenes Paket unberührt", os.path.isfile(os.path.join(tmp, "packages/hemma_energie.yaml")))
        check("Registry: nur Hemmas Einträge entfernt", sorted(REG.removed) == ["automation.hemma_auto_clear_restart_done_state_1",
              "input_boolean.hemma_motion_badges", "sensor.plex"])
        check("Theme entfernt", steps["theme"]["ok"] and not os.path.exists(os.path.join(tmp, "themes/hemma")))
        names = zipfile.ZipFile(out["backup"]).namelist()
        check("Sicherung: Paket-Original + Theme", "packages/hemma_helpers.yaml" in names and "themes/hemma/hemma.yaml" in names)
        check("ohne Umzug: erst nach www/casora kopiert, dann www/hemma gelöscht", steps["files"]["ok"]
              and not os.path.exists(os.path.join(tmp, "www/hemma"))
              and open(os.path.join(tmp, "casora_photos/kueche.jpg"), "rb").read() == b"kueche")
        # Nur-Hemma-Paket: Datei verschwindet ganz.
        write(os.path.join(tmp, "packages/hemma_helpers.yaml"), "input_boolean:\n  hemma_motion_badges:\n    name: x\n")
        hass, calls = make_hass(tmp, Resources([]), {}, [])
        out = await hc.async_remove(hass, [], keep_files=True)
        check("reines Hemma-Paket gelöscht", not os.path.exists(os.path.join(tmp, "packages/hemma_helpers.yaml")))

    # ── Alte YAML-Dashboards/-Vorlagen (Hemma ohne HACS) ─────────────────────
    with tempfile.TemporaryDirectory() as tmp:
        setup_tmp(tmp)
        write(os.path.join(tmp, "dashboards/hemma/hemma.yaml"), "views: []\n")
        write(os.path.join(tmp, "dashboards/templates/button_cards/cards/hemma_light.yaml"), "hemma_light: {}\n")
        write(os.path.join(tmp, "dashboards/templates/includes/hemma_navbar_mobile.yaml"), "x: 1\n")
        write(os.path.join(tmp, "dashboards/templates/button_cards/cards/meine_karte.yaml"), "meine: {}\n")
        write(os.path.join(tmp, "dashboards/backups/eigene.json"), "{}")
        hass, _ = make_hass(tmp, Resources([]), {}, [])
        st = await hc.async_status(hass)
        check("YAML-Reste erkannt (nur hemma*-Dateien)", st["yaml_files"] == [
            "dashboards/hemma/hemma.yaml", "dashboards/templates/button_cards/cards/hemma_light.yaml",
            "dashboards/templates/includes/hemma_navbar_mobile.yaml"] and st["leftovers"])
        # Lädt ein YAML-Dashboard sie noch, bleiben sie.
        write(os.path.join(tmp, "configuration.yaml"), "lovelace:\n  dashboards:\n    hemma-y:\n      filename: dashboards/hemma/hemma.yaml\n")
        st = await hc.async_status(hass)
        check("YAML-Dashboard in Gebrauch: bleibt", st["yaml_files"] == [] and st["yaml_held"] == ["configuration.yaml"])
        os.remove(os.path.join(tmp, "configuration.yaml"))
        out = await hc.async_remove(hass, [], keep_files=True)
        steps = {s["step"]: s for s in out["steps"]}
        names = zipfile.ZipFile(out["backup"]).namelist()
        check("YAML-Reste entfernt, Eigenes bleibt", steps["yaml"]["ok"] and len(steps["yaml"]["removed"]) == 3
              and not os.path.exists(os.path.join(tmp, "dashboards/hemma"))
              and not os.path.exists(os.path.join(tmp, "dashboards/templates/includes"))
              and os.path.isfile(os.path.join(tmp, "dashboards/templates/button_cards/cards/meine_karte.yaml"))
              and os.path.isfile(os.path.join(tmp, "dashboards/backups/eigene.json")))
        check("YAML-Reste in der Sicherung", "dashboards/hemma/hemma.yaml" in names
              and "dashboards/templates/button_cards/cards/hemma_light.yaml" in names)
        st = await hc.async_status(hass)
        check("danach kein YAML-Rest", st["yaml_files"] == [])

    # ── HACS + YAML-Ressourcen ───────────────────────────────────────────────
    with tempfile.TemporaryDirectory() as tmp:
        setup_tmp(tmp)
        res = YamlResources(["/hemma_scripts/hemma-core.js"])
        dashes = {"hemma-y": Dash("hemma-y", HEMMA_CFG, mode="yaml")}
        hass, calls = make_hass(tmp, res, dashes, [entry("e1")], hacs_installed=True)
        st = await hc.async_status(hass)
        check("Status: HACS erkannt", st["hacs"] and st["hacs_repo"]["id"] == hc.HEMMA_REPO_ID and not st["resources_writable"])
        out = await hc.async_remove(hass, ["hemma-y"], keep_files=True)
        steps = {s["step"]: s for s in out["steps"]}
        check("HACS-Befehl statt Ordner löschen", ("hacs_remove", hc.HEMMA_REPO_ID) in calls and steps["integration"]["via"] == "hacs"
              and steps["integration"]["ok"])
        check("YAML-Ressourcen gemeldet", not steps["resources"]["ok"] and steps["resources"]["manual"] == ["/hemma_scripts/hemma-core.js"])
        check("YAML-Dashboard gemeldet, nicht gelöscht", steps["dashboards"]["manual"] == ["hemma-y"] and "hemma-y" in dashes)
        check("Gesamt nicht ok (manuelle Schritte)", out["ok"] is False and out["restart_required"])

    # HA 2026.11: HACS is HA's Marketplace. It took over HACS' registry entries (device ("marketplace", <id>)) and
    # uninstalls through marketplace/repository/uninstall – only after Hemma's config entries are gone.
    with tempfile.TemporaryDirectory() as tmp:
        setup_tmp(tmp)
        hass, calls = make_hass(tmp, Resources(["/hemma_scripts/hemma-core.js"]), {}, [entry("e1")], hacs_installed=True,
                                store="marketplace")
        check("Marketplace: Hemma erkannt", hc.hacs_repo(hass, tmp) == {
            "id": hc.HEMMA_REPO_ID, "full_name": "willsanderson/Hemma", "source": "registry", "store": "marketplace"})
        st = await hc.async_status(hass)
        check("Marketplace: Status zeigt HACS-Paket", st["hacs"] and st["hacs_repo"]["store"] == "marketplace")
        out = await hc.async_remove(hass, [], keep_files=True)
        i = {s["step"]: s for s in out["steps"]}["integration"]
        check("Marketplace: über marketplace/repository/uninstall entfernt (mit dem Marketplace als 4. Argument)",
              ("mp_uninstall", hc.HEMMA_REPO_ID, "the-marketplace") in calls and i["ok"] and i["via"] == "hacs"
              and i.get("store") == "marketplace")
        check("Marketplace: erst nach den Config-Einträgen", hass.config_entries.removed == ["e1"]
              and not os.path.isdir(os.path.join(tmp, "custom_components/hemma")))
        check("Marketplace: kein hacs/-Befehl", not any(c[0] == "hacs_remove" for c in calls))
    # Marketplace not loaded: its command answers not_loaded – an error, the folder stays.
    with tempfile.TemporaryDirectory() as tmp:
        setup_tmp(tmp)
        hass, calls = make_hass(tmp, Resources([]), {}, [])
        HACS_DEVICES.add(("marketplace", hc.HEMMA_REPO_ID))
        out = await hc.async_remove(hass, [], keep_files=True)
        i = {s["step"]: s for s in out["steps"]}["integration"]
        check("Marketplace nicht geladen: Fehler, Ordner bleibt", not i["ok"] and i.get("store") == "marketplace"
              and os.path.isdir(os.path.join(tmp, "custom_components/hemma")))

    # HACS only in the registry (HACS not running): recognised, removing reports an error instead of deleting the folder.
    with tempfile.TemporaryDirectory() as tmp:
        setup_tmp(tmp)
        hass, calls = make_hass(tmp, Resources([]), {}, [])
        HACS_DEVICES.add(("hacs", hc.HEMMA_REPO_ID))
        check("HACS aus der Registry", hc.hacs_repo(hass, tmp) == {
            "id": hc.HEMMA_REPO_ID, "full_name": "willsanderson/Hemma", "source": "registry", "store": "hacs"})
        out = await hc.async_remove(hass, [], keep_files=True)
        i = {s["step"]: s for s in out["steps"]}["integration"]
        check("ohne laufendes HACS: Fehler, Ordner bleibt", not i["ok"] and os.path.isdir(os.path.join(tmp, "custom_components/hemma")))

    # Sicherung scheitert → nichts weiter.
    with tempfile.TemporaryDirectory() as tmp:
        setup_tmp(tmp)
        write(os.path.join(tmp, "casora_sicherungen"), "Datei statt Ordner")
        res = Resources(["/hemma_scripts/hemma-core.js"])
        hass, calls = make_hass(tmp, res, {}, [entry("e1")])
        out = await hc.async_remove(hass, [], keep_files=True)
        check("ohne Sicherung kein Schritt", not out["ok"] and len(out["steps"]) == 1 and len(res.items) == 1
              and hass.config_entries.removed == [])

    # ── Eigene Module: erkannt, nie entfernt, ohne Hemma auf ladbare Adresse ──
    check("eigenes Modul: hemma-local", hc.is_own_module("/local/hemma-local/beispiel.js?v=3"))
    check("eigenes Modul: hemma_local", hc.is_own_module("/hemma_local/beispiel.js"))
    check("eigenes Modul: in Hemmas Skript-Ordner, nicht von Hemma", hc.is_own_module("/hemma_scripts/mein-modul.js?v=1")
          and hc.is_own_module("/local/hemma/scripts/mein-modul.js"))
    check("eigenes Modul: sonst JS unter www/hemma…", hc.is_own_module("/local/hemma/eigenes/kachel.js")
          and hc.is_own_module("/local/hemma2/x.mjs"))
    check("Hemmas Skripte sind keine eigenen", not hc.is_own_module("/hemma_scripts/hemma-core.js?v=1")
          and not hc.is_own_module("/local/hemma/scripts/smart-row.js") and not hc.is_own_module("/hemma_scripts/local/01-basis.js")
          and not hc.is_own_module("/local/hemma/fonts/x.css") and not hc.is_own_module("/hacsfiles/button-card/button-card.js"))
    check("is_hemma_resource ohne eigene", hc.is_hemma_resource("/hemma_scripts/hemma-core.js")
          and not hc.is_hemma_resource("/hemma_scripts/mein-modul.js"))
    with tempfile.TemporaryDirectory() as tmp:
        setup_tmp(tmp)
        write(os.path.join(tmp, "custom_components/hemma/scripts/mein-modul.js"), "window._hemmaMein = {};")
        write(os.path.join(tmp, "www/hemma/scripts/zweites.js"), "window._hemmaZwei = {};")
        res = Resources(["/hemma_scripts/hemma-core.js", "/hemma_scripts/mein-modul.js?v=1", "/hemma_scripts/zweites.js",
                         "/local/hemma-local/beispiel.js"])
        hass, calls = make_hass(tmp, res, {}, [entry("e1")])
        out = await hc.async_remove(hass, [], keep_files=True)
        urls = [i["url"] for i in res.items]
        own = {s["step"]: s for s in out["steps"]}["own"]
        check("Entfernen: Hemmas Skript weg, eigene bleiben registriert " + json.dumps(urls),
              "/hemma_scripts/hemma-core.js" not in urls and "/local/hemma-local/beispiel.js" in urls
              and "/local/hemma-local/mein-modul.js?v=1" in urls and "/local/hemma/scripts/zweites.js" in urls)
        check("Entfernen: Modul aus Hemmas Ordner nach www/hemma-local kopiert",
              open(os.path.join(tmp, "www/hemma-local/mein-modul.js")).read() == "window._hemmaMein = {};"
              and not os.path.exists(os.path.join(tmp, "custom_components/hemma")))
        check("Entfernen: „Bleibt“ nennt die Module", len(own["resources"]) == 3 and len(own["moved"]) == 2)

    # ── Pfade, die Automationen benutzen, bleiben in www/hemma ───────────────
    with tempfile.TemporaryDirectory() as tmp:
        setup_tmp(tmp)
        write(os.path.join(tmp, "www/hemma/snapshots/kamera_beispiel.jpg"), b"bild")
        write(os.path.join(tmp, "www/hemma/eigen/plan.png"), b"plan")
        write(os.path.join(tmp, "automations.yaml"),
              "- id: '1'\n  alias: Standbild\n  actions:\n  - action: camera.snapshot\n    target:\n      entity_id: camera.beispiel\n"
              "    data:\n      filename: /config/www/hemma/snapshots/{{ trigger.entity_id.split('.')[1] }}.jpg\n")
        write(os.path.join(tmp, "packages/plan.yaml"), "shell_command:\n  plan: cp /tmp/p.png /config/www/hemma/eigen/plan.png\n")
        t = hc.write_targets(tmp)
        check("Schreibziele: Ordner aus Vorlage, Datei aus Paket", t == {"snapshots/": ["automations.yaml"], "eigen/plan.png": ["packages/plan.yaml"]})
        shipped = os.path.join(tmp, "custom_components/casora/assets")
        r = hc.copy_files(tmp, shipped)
        check("Schreibziele nicht kopiert", not os.path.exists(os.path.join(tmp, "www/casora/snapshots"))
              and not os.path.exists(os.path.join(tmp, "www/casora/eigen/plan.png"))
              and "rooms/kueche.jpg" in r["copied"])
        check("Schreibziele gemeldet", [x["path"] for x in r["write_kept"]] == ["www/hemma/eigen/plan.png", "www/hemma/snapshots/"]
              and r["write_kept"][1]["sources"] == ["automations.yaml"])
        cfg = {"views": [{"cards": [{"variables": {"snapshot_path": "/local/hemma/snapshots/kamera_beispiel.jpg",
                                                    "image": "/local/hemma/rooms/kueche.jpg"}}]}]}
        new, n = hc.rewrite_refs(cfg, r["mapping"])
        v = new["views"][0]["cards"][0]["variables"]
        check("Pfad mit Schreib-Automation bleibt, Foto umgeschrieben", n == 1
              and v["snapshot_path"] == "/local/hemma/snapshots/kamera_beispiel.jpg" and v["image"] == "/local/casora/rooms/kueche.jpg")
        check("www/hemma gilt nicht als vollständig (bleibt)", not hc.files_complete(tmp, shipped))
        hass, _ = make_hass(tmp, Resources([]), {}, [])
        st = await hc.async_status(hass)
        check("Status nennt Schreibziele", [x["path"] for x in st["files"]["write_targets"]] == ["www/hemma/eigen/plan.png", "www/hemma/snapshots/"])
        # Hält nur ein Schreibziel www/hemma fest, ist das kein Rest – sonst bietet das Studio
        # „Hemma entfernen“ endlos wieder an (gemeldet 16.10.2026).
        check("Schreibziel allein ist kein Hemma-Rest", st["leftovers"] is False)
    check("Schreibziel-Teilpfade", hc._write_prefix("snapshots") == "snapshots/" and hc._write_prefix("{{ x }}.jpg") == ""
          and hc._write_prefix("a/b/c.jpg") == "a/b/c.jpg" and hc._write_prefix("a/{% if %}") == "a/")

    # ── __init__: /hemma_scripts/ bleiben, solange Hemma installiert ist ────
    with tempfile.TemporaryDirectory() as tmp:
        scripts = os.path.join(tmp, "scripts")
        write(os.path.join(scripts, "casora-local.js"), "js")
        for keep in (True, False):
            res = Resources(["/hemma_scripts/hemma-notify-local.js?v=1", "/local/hemma/scripts/hemma-notify-local.js",
                             "/local/hemma-local/beispiel.js"])
            hass, _ = make_hass(tmp, res, {}, [])
            await casora_init._sync_script_resources(hass, scripts, keep_hemma=keep)
            urls = [i["url"] for i in res.items]
            hemma_left = [u for u in urls if "hemma" in u and "hemma-local" not in u]
            if keep:
                check("Hemma installiert: Ressourcen bleiben", len(hemma_left) == 2)
            else:
                check("ohne Hemma: Ressourcen entfernt", hemma_left == [])
            check("eigenes Modul bleibt (keep=%s)" % keep, "/local/hemma-local/beispiel.js" in urls)
            check("Casora-Ressource eingetragen (keep=%s)" % keep, any(u.startswith("/casora_scripts/casora-local.js?v=") for u in urls))

    # casora-core.js imports casora-time.js: a newer casora-time.js must change core's ?v= (and the loader's).
    with tempfile.TemporaryDirectory() as tmp:
        scripts = os.path.join(tmp, "scripts")
        for n in ("casora-core.js", "casora-time.js", "casora-local.js"):
            write(os.path.join(scripts, n), "js")
        os.utime(os.path.join(scripts, "casora-core.js"), (1000, 1000))
        os.utime(os.path.join(scripts, "casora-local.js"), (1000, 1000))
        os.utime(os.path.join(scripts, "casora-time.js"), (5000, 5000))
        res = Resources([])
        hass, _ = make_hass(tmp, res, {}, [])
        await casora_init._sync_script_resources(hass, scripts)
        urls = [i["url"] for i in res.items]
        check("casora-core.js: ?v= folgt casora-time.js", "/casora_scripts/casora-core.js?v=5000" in urls)
        check("casora-time.js ist keine eigene Ressource", not any("casora-time.js" in u for u in urls))
        check("Lader-?v= zählt casora-time.js", "/casora_scripts/casora-local.js?v=5000" in urls)


asyncio.run(main())
print("\n" + ("ALLES OK" if not fails else f"{len(fails)} FEHLER: {fails}"))
sys.exit(1 if fails else 0)
