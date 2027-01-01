"""Konstanten der Casora-Integration (Fork von Hemma)."""

import json
from pathlib import Path

DOMAIN = "casora"
# Casoras öffentliches Repo – Updates und Karten-Updates kommen anonym aus dessen
# Releases (update_source.py).
UPDATE_REPO = "SH1FT-W/casora"
# Its GitHub id: HACS keys the repository's device and update entity by it (update.hacs_repo_id).
UPDATE_REPO_ID = "1404244036"

# manifest.json is the single source of truth: HACS reads it.
VERSION = json.loads(
    (Path(__file__).parent / "manifest.json").read_text(encoding="utf-8")
)["version"]

URL_BASE = "/casora_panel"

SCRIPTS_URL_BASE = "/casora_scripts"
SCRIPTS_DIR = f"custom_components/{DOMAIN}/scripts"

# Order matters: casora-core defines what the others build on, and casora-i18n
# wants to be in place before core flushes its waiter queue.
SHARED_SCRIPTS = (
    "casora-i18n.js",
    "casora-core.js",
    "casora-icons.js",
    "casora-redirect.js",
    "layout-offsets.js",
    "layout-card-modified.js",
    "smart-row.js",
    "filter-overlay.js",
    # Casora: eigene Karten und eigene Erweiterungen (Lader für scripts/local/)
    "casora-swipe-card.js",
    "casora-chart.js",
    "casora-local.js",
    # Übergang: alte Namen für nicht umgestellte Dashboards
    "casora-kompat.js",
)

# Files casora-core.js loads itself (not resources, so not in SHARED_SCRIPTS): their change time counts into
# core's ?v=, which core puts on the import, so a changed file is fetched anew.
CORE_PARTS = ("casora-time.js",)

# Dashboard translation: the runtime plus one phrases file per language (scripts/i18n/<lang>.json),
# fetched with the runtime's ?v= – its stamp counts the language files too.
I18N_SCRIPT = "casora-i18n.js"
I18N_DIR = "i18n"

# Lader, dessen ?v= aus der jüngsten Änderung seiner Module berechnet wird.
LOCAL_LOADER = "casora-local.js"
LOCAL_MODULES_DIR = "local"

# Frühere Ressourcen aus www/, die jetzt die Integration ausliefert und die
# sonst doppelt laden würden – werden beim Start entfernt.
LEGACY_RESOURCES = ("/local/hemma/scripts/hemma-notify-local.js",)
# Ressourcen aus Hemma bzw. Casora ≤ 0.1 (alte Adresse /hemma_scripts): werden entfernt.
LEGACY_SCRIPT_BASES = ("/hemma_scripts/",)

ASSETS_URL_BASE = "/casora_assets"
ASSETS_DIR = f"custom_components/{DOMAIN}/assets"
USER_ASSETS_DIR = "www/casora"
# Frühere Ablage (Casora): füllt Lücken, wenn www/casora eine Datei nicht hat.
LEGACY_USER_ASSETS_DIR = "www/hemma"
# Uploaded room photos: outside www (HA serves www as /local without auth), next to Casora's
# other data folders (casora_sicherungen, casora_versionen). Served only by images.CasoraPhotoView.
PHOTOS_DIR = "casora_photos"
PHOTO_URL_BASE = "/api/casora/photo"

# The panel keeps the url it was given in 2.0.5; only its title changed.
PANEL_URL = "casora-studio"
PANEL_TITLE = "Casora Studio"
PANEL_ICON = "mdi:view-dashboard-edit"

# Registered at /casora before the rename, so setup removes the old one.
LEGACY_PANEL_URL = "hemma"

# Energy source type before Home Assistant 2027.1, by resource and type of the newer format.
_ENERGY_SOURCE_TYPES = {
    ("electricity", "meter"): "grid",
    ("electricity", "production"): "solar",
    ("electricity", "storage"): "battery",
    ("gas", "meter"): "gas",
    ("water", "meter"): "water",
}


def energy_sources(prefs) -> list:
    """Sources of HA's Energy settings in the format before 2027.1 ("type": "grid", "power_config").

    From HA 2027.1 they are under "sources" with "resource" and "type" ("electricity"/"meter"),
    and the power sensor settings under "rate_config"."""
    if not isinstance(prefs, dict):
        return []
    if "sources" not in prefs:
        return [s for s in prefs.get("energy_sources") or [] if isinstance(s, dict)]
    found = []
    for src in prefs.get("sources") or []:
        if not isinstance(src, dict):
            continue
        kind = _ENERGY_SOURCE_TYPES.get((src.get("resource"), src.get("type")))
        if kind is None:
            continue
        old = {k: v for k, v in src.items() if k not in ("resource", "rate_config")}
        old["type"] = kind
        if "rate_config" in src:
            old["power_config"] = src["rate_config"]
        found.append(old)
    return found


def energy_devices(prefs) -> list:
    """Electricity devices of HA's Energy settings: "device_consumption", from HA 2027.1 "devices"."""
    if not isinstance(prefs, dict):
        return []
    if "devices" not in prefs:
        return [d for d in prefs.get("device_consumption") or [] if isinstance(d, dict)]
    return [
        d for d in prefs.get("devices") or []
        if isinstance(d, dict) and d.get("resource") == "electricity"
    ]
