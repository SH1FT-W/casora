"""The Casora integration."""

from __future__ import annotations

import logging
import os

from homeassistant.components.frontend import (
    async_register_built_in_panel,
    async_remove_panel,
)
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import async_get_platforms

from .assets import CasoraAssetsView
from .scripts_view import STUDIO_LOADER, STUDIO_LOADER_KEY, CasoraPanelView, CasoraScriptsView, studio_loader, studio_stamp
from .actions import SERVICES as ACTION_SERVICES, async_setup_actions
from .helfer import async_setup_helfer, async_unload_helfer
from .preload import async_set_preload, async_unload_preload
from .theme import async_setup_theme, async_unload_theme, remove_old_theme_file
from .lueften_push import async_start as async_start_lueften_push
from .update_push import async_start as async_start_update_push
from .hazard_push import async_start as async_start_hazard_push
from .raumklima import async_start as async_start_raumklima
from .settings import async_setup_settings
from .kachelart import async_setup_kachelart
from .versions import async_setup_versions
from .share import async_setup_share
from .frontend_version import async_setup_frontend_version, set_frontend_stamp
from .dashboard_kinds import async_setup_dashboard_kinds
from .updates import async_setup_updates
from .options import async_setup_options
from .entity_renames import async_setup_entity_renames, async_unload_entity_renames
from .template_refresh import async_setup_template_refresh
from .phone_badges import async_setup_phone_badges
from .mealie_plan import CasoraMealieImageView, async_setup_mealie_plan
from .update_source import LEGACY_OPTIONS
from .ki import KiRunner
from .ai_jobs import async_remove_ai_jobs, async_setup_ai_jobs, async_unload_ai_jobs
from .setup_overview import async_setup_setup_overview
from .setup_plan import async_setup_setup_plan
from .umstellen import async_setup_umstellen
from .hemma_cleanup import async_hemma_present, async_keep_own_modules, async_setup_hemma_cleanup, is_own_module
from .fonts import CasoraFontsView
from .images import CasoraImagesView, CasoraPhotoView, async_migrate_rooms, async_setup_photos_ws
from .room_icons import CasoraRoomIconsView
from .templates import CasoraTemplatesView
from .const import (
    ASSETS_DIR,
    CORE_PARTS,
    DOMAIN,
    PANEL_ICON,
    PANEL_TITLE,
    LEGACY_PANEL_URL,
    LEGACY_RESOURCES,
    LEGACY_SCRIPT_BASES,
    I18N_DIR,
    I18N_SCRIPT,
    LOCAL_LOADER,
    LOCAL_MODULES_DIR,
    PANEL_URL,
    SCRIPTS_DIR,
    SCRIPTS_URL_BASE,
    SHARED_SCRIPTS,
    URL_BASE,
    VERSION,
)

_LOGGER = logging.getLogger(__name__)

PLATFORMS = ["sensor", "binary_sensor", "update"]


def _lovelace_resources(hass: HomeAssistant):
    """Lovelace's resource collection, or None.

    Read only. The shape has moved between HA versions - a dict in older ones,
    a dataclass now - and resources are read-only when Lovelace runs in yaml
    mode, so every access is defensive: a wrong guess here must never stop the
    integration loading.
    """
    try:
        data = hass.data.get("lovelace")
        if data is None:
            return None
        res = getattr(data, "resources", None)
        if res is None and isinstance(data, dict):
            res = data.get("resources")
        return res if hasattr(res, "async_items") else None
    except Exception:  # noqa: BLE001 - never break setup over a log line
        return None


async def _set_preload(hass: HomeAssistant, scripts_dir: str, urls: dict[str, str] | None) -> None:
    try:
        await async_set_preload(hass, scripts_dir, urls)
    except Exception:  # noqa: BLE001 - a speed-up only, never block setup
        _LOGGER.exception("Casora: early script fetch not set up")


async def _sync_script_resources(hass: HomeAssistant, scripts_dir: str, keep_hemma: bool = False) -> None:
    """Point Lovelace at the scripts this integration serves.

    Resources are read-only in yaml mode, so there the URLs are reported and
    the user adds them. An entry still loading from /local is repointed rather
    than duplicated: two entries for one script run it twice.

    keep_hemma: Hemma ist noch installiert – dann bleiben seine Ressourcen
    (/hemma_scripts/…), sonst trägt Hemma sie bei jedem Start wieder ein und
    Casora löscht sie wieder. Entfernen: Studio → Einstellungen → Hemma.
    """
    def _present() -> dict[str, int]:
        found = {}
        for n in SHARED_SCRIPTS:
            path = os.path.join(scripts_dir, n)
            if os.path.isfile(path):
                found[n] = int(os.path.getmtime(path))
        # casora-core.js imports its parts (CORE_PARTS) with its own ?v=: count them in.
        if "casora-core.js" in found:
            for n in CORE_PARTS:
                path = os.path.join(scripts_dir, n)
                if os.path.isfile(path):
                    found["casora-core.js"] = max(found["casora-core.js"], int(os.path.getmtime(path)))
        # casora-i18n.js fetches its language files (scripts/i18n/*.json) with its own ?v=: count them in.
        i18n_dir = os.path.join(scripts_dir, I18N_DIR)
        if I18N_SCRIPT in found and os.path.isdir(i18n_dir):
            for m in os.listdir(i18n_dir):
                if m.endswith(".json"):
                    found[I18N_SCRIPT] = max(found[I18N_SCRIPT], int(os.path.getmtime(os.path.join(i18n_dir, m))))
        # Der Lader reicht seine Version an die Module weiter: jüngste Änderung zählt.
        # Seit 1.0.5 auch die der übrigen Casora-Skripte – so steht im ?v= des Laders der
        # Stand des ganzen Dashboard-Codes, und der Hinweis „Casora wurde aktualisiert“
        # (casora-core.js) vergleicht nur diese eine Zahl (frontend_version.py).
        mod_dir = os.path.join(scripts_dir, LOCAL_MODULES_DIR)
        if LOCAL_LOADER in found:
            found[LOCAL_LOADER] = max(found.values())
            if os.path.isdir(mod_dir):
                for m in os.listdir(mod_dir):
                    if m.endswith(".js"):
                        found[LOCAL_LOADER] = max(found[LOCAL_LOADER], int(os.path.getmtime(os.path.join(mod_dir, m))))
        return found

    stamps = await hass.async_add_executor_job(_present)
    names = list(stamps)
    if not names:
        _LOGGER.warning(
            "Casora: no shared scripts found in %s; the dashboard needs them",
            scripts_dir,
        )
        await _set_preload(hass, scripts_dir, None)
        return

    wanted = {n: f"{SCRIPTS_URL_BASE}/{n}?v={stamps[n]}" for n in names}
    res = _lovelace_resources(hass)
    # Stand für casora/version. Im yaml-Modus trägt der Nutzer die Adressen selbst ein,
    # dort gäbe der Hinweis nach „Neu laden“ keine Ruhe – also keiner.
    writable = res is not None and hasattr(res, "async_create_item")
    set_frontend_stamp(hass, stamps.get(LOCAL_LOADER) if writable else None)

    if not writable:
        await _set_preload(hass, scripts_dir, None)
        _LOGGER.warning(
            "Casora: Lovelace resources are not writable (yaml mode). Add these "
            "under lovelace: resources: as type module (from HA 2026.12 together with "
            "lovelace: resource_mode: yaml): %s",
            ", ".join(wanted[n] for n in names),
        )
        return

    try:
        if not getattr(res, "loaded", False):
            await res.async_load()
            res.loaded = True
    except Exception:  # noqa: BLE001 - a resource list must never block setup
        _LOGGER.exception("Casora: could not read the Lovelace resource list")
        await _set_preload(hass, scripts_dir, None)
        return

    items = list(res.async_items())
    # Auch Casora-Skripte, die es nicht mehr gibt (z. B. swipe-card-patch.js ab 0.3),
    # sonst lädt der Browser sie weiter und meldet 404.
    gone = [i for i in items if str(i.get("url", "")).startswith(SCRIPTS_URL_BASE + "/")
            and str(i.get("url", "")).partition("?")[0].rsplit("/", 1)[-1] not in SHARED_SCRIPTS]
    # Eigene Module des Nutzers unter Hemmas Adresse (/hemma_scripts/mein-modul.js) bleiben – ohne
    # Hemma auf eine Adresse umgestellt, die weiter lädt (hemma_cleanup.async_keep_own_modules).
    legacy = [] if keep_hemma else [
        i for i in items if (str(i.get("url", "")).partition("?")[0] in LEGACY_RESOURCES
        or str(i.get("url", "")).startswith(LEGACY_SCRIPT_BASES)) and not is_own_module(i.get("url"))]
    if not keep_hemma:
        try:
            await async_keep_own_modules(hass, res, [i for i in items if is_own_module(i.get("url"))])
        except Exception:  # noqa: BLE001 - nie den Start aufhalten
            _LOGGER.exception("Casora: eigene Module nicht umgestellt")
    for item in legacy + gone:
        try:
            await res.async_delete_item(item["id"])
            _LOGGER.info("Casora: alte Ressource %s entfernt", item.get("url"))
        except Exception:  # noqa: BLE001
            _LOGGER.exception("Casora: konnte %s nicht entfernen", item.get("url"))
    items = list(res.async_items())
    by_url = {str(i.get("url", "")): i for i in items}

    added: list[str] = []
    moved: list[str] = []
    for name, url in wanted.items():
        if url in by_url:
            continue
        existing = next(
            (
                i
                for i in items
                if str(i.get("url", "")).partition("?")[0].endswith("/" + name)
                and (
                    str(i.get("url", "")).startswith("/local/")
                    or str(i.get("url", "")).startswith(SCRIPTS_URL_BASE + "/")
                )
            ),
            None,
        )
        try:
            if existing is not None:
                await res.async_update_item(existing["id"], {"url": url})
                moved.append(name)
            else:
                await res.async_create_item({"res_type": "module", "url": url})
                added.append(name)
        except Exception:  # noqa: BLE001
            _LOGGER.exception("Casora: could not register %s", url)

    # Fetch the core scripts early on dashboard pages (preload.py), with the URLs the resources now have.
    try:
        # Module resources only: a classic one is a different fetch, a module preload would not be used.
        final = {str(i.get("url", "")) for i in res.async_items() if i.get("type", i.get("res_type")) == "module"}
    except Exception:  # noqa: BLE001 - a speed-up only
        final = set()
    await _set_preload(hass, scripts_dir, {n: u for n, u in wanted.items() if u in final})

    orphans = [
        str(i.get("url", ""))
        for i in items
        if str(i.get("url", "")).startswith("/local/hemma/scripts/")
        and not any(str(i.get("url", "")).partition("?")[0].endswith("/" + n) for n in names)
        and not is_own_module(i.get("url"))  # eigene Module bleiben bewusst dort (Hemma entfernen)
    ]
    if orphans:
        _LOGGER.warning(
            "Casora: these resources point at scripts Casora no longer ships. "
            "Remove them under Settings > Dashboards > Resources: %s",
            ", ".join(sorted(orphans)),
        )

    if added or moved:
        _LOGGER.info(
            "Casora: registered %d and repointed %d dashboard resource(s); "
            "refresh the browser once to load them (the ?v= stamp is the file's "
            "mtime, so an edited script gets a URL no cache can answer)",
            len(added),
            len(moved),
        )


async def async_migrate_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """1.0.3: ki_auto → KI-Zeitpläne je Funktion (bestehende Installationen behalten ihr Verhalten)."""
    if entry.version == 1 and entry.minor_version < 2:
        from .ki import migrate_options

        hass.config_entries.async_update_entry(entry, options=migrate_options(dict(entry.options)), minor_version=2)
        _LOGGER.info("Casora: KI-Zeitpläne aus ki_auto übernommen")
    return entry.version == 1


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Set Casora up; a step that raises rolls back what the steps before it registered.

    HA does not call async_unload_entry after a failed setup (only the entry's on_unload callbacks), so without
    the rollback listeners, timers and services of the earlier steps stayed and the next try registered them twice.
    """
    try:
        return await _async_setup_entry(hass, entry)
    except BaseException:  # also CancelledError: HA cancels a setup that hangs at shutdown
        try:
            await _async_teardown(hass, entry, remove_panel=True, failed=True)
        except Exception:  # noqa: BLE001 - the original error is the one to report
            _LOGGER.exception("Casora: rollback after a failed setup incomplete")
        raise


async def _async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Register the panel assets and the sidebar entry."""
    # Designs first: the frontend is running, and an open dashboard reconnects while Casora
    # still loads. Without the design it would draw in the wrong look that long.
    try:
        await async_setup_theme(hass)
    except Exception:  # noqa: BLE001 - must never stop loading
        _LOGGER.exception("Casora: designs not set up")
    # The cards' actions (formerly scripts in scripts.yaml).
    async_setup_actions(hass)
    # Optionen des früheren Update-Servers (Schlüssel/Adresse/Token) still entfernen – vor dem
    # Update-Listener, damit das kein Neuladen auslöst.
    if any(k in entry.options for k in LEGACY_OPTIONS):
        hass.config_entries.async_update_entry(
            entry, options={k: v for k, v in entry.options.items() if k not in LEGACY_OPTIONS})
    panel_dir = hass.config.path(f"custom_components/{DOMAIN}/panel")

    # Room photos out of www (public /local) into the private folder; once, idempotent (images.py).
    await async_migrate_rooms(hass)
    async_setup_photos_ws(hass)

    scripts_dir = hass.config.path(SCRIPTS_DIR)

    await _sync_script_resources(hass, scripts_dir, keep_hemma=await async_hemma_present(hass))

    # Studio loader: generated in memory and served by CasoraPanelView, nothing is written into the package.
    stamp = await hass.async_add_executor_job(studio_stamp, panel_dir)
    hass.data.setdefault(DOMAIN, {})[STUDIO_LOADER_KEY] = studio_loader(f"{VERSION}.{stamp}")

    if not hass.data.get(f"{DOMAIN}_views"):
        hass.http.register_view(CasoraAssetsView(hass.config.path(ASSETS_DIR)))
        # Skripte gepackt und mit Cache (scripts_view.py) statt HAs statischer Route.
        hass.http.register_view(CasoraScriptsView(scripts_dir))
        # Studio ebenso (statt statischer Route ohne gzip/Cache-Control).
        hass.http.register_view(CasoraPanelView(panel_dir))
        hass.http.register_view(CasoraImagesView())
        hass.http.register_view(CasoraPhotoView())
        hass.http.register_view(CasoraFontsView())
        hass.http.register_view(CasoraRoomIconsView())
        hass.http.register_view(CasoraTemplatesView())
        # Recipe images from Mealie through HA (issue #140, mealie_plan.py).
        hass.http.register_view(CasoraMealieImageView())
        hass.data[f"{DOMAIN}_views"] = True

    # Remove first so a version bump re-registers cleanly instead of being skipped.
    async_remove_panel(hass, PANEL_URL, warn_if_unknown=False)
    async_remove_panel(hass, LEGACY_PANEL_URL, warn_if_unknown=False)
    async_register_built_in_panel(
        hass=hass,
        component_name="custom",
        sidebar_title=PANEL_TITLE,
        sidebar_icon=PANEL_ICON,
        frontend_url_path=PANEL_URL,
        require_admin=True,
        config={
            "_panel_custom": {
                "name": "casora-panel",
                "embed_iframe": False,
                "trust_external": False,
                "module_url": f"{URL_BASE}/{STUDIO_LOADER}?v={VERSION}.{stamp}",
            }
        },
    )
    _LOGGER.debug("Registered Casora panel at /%s", PANEL_URL)

    # Casora-KI: Coaches, Kamera/Pflanzen, Update-Analyse, Rezept (ki.py, sensor.py).
    runner = KiRunner(hass, entry)
    await runner.async_setup()
    await async_setup_umstellen(hass)
    # Read-only overview for external assistants over MCP (issue #131).
    await async_setup_setup_overview(hass)
    # Proposed layout from such an assistant; the Studio applies it (issue #131, step 2).
    await async_setup_setup_plan(hass)
    # AI jobs that wait for your own assistant over MCP (ai_jobs.py, issue #131).
    async_setup_ai_jobs(hass)
    # Helpers and automatic behaviour - formerly a package copied by hand.
    await async_setup_helfer(hass)
    hass.data.setdefault(DOMAIN, {})["ki"] = runner
    # Lüften + Solar-Tipp (raumklima.py) – Sensoren entstehen, sobald Quellen gefunden sind.
    # Persönliche Einstellungen (Studio → „Persönliches“) über den WebSocket.
    async_setup_settings(hass)
    async_setup_kachelart(hass)
    async_setup_versions(hass)
    # Studio → ⋯ → Export / Import from file: a dashboard as one file (share.py).
    async_setup_share(hass)
    async_setup_frontend_version(hass)
    async_setup_dashboard_kinds(hass)
    # Studio → „Updates“: Versionen und Versionshinweise (updates.py).
    async_setup_updates(hass)
    # Studio → „Einstellungen“: die Optionen der Integration auch im Studio (options.py).
    async_setup_options(hass)
    # Studio → „Einstellungen“ → Hemma: alte Integration entfernen, Dateien übernehmen.
    async_setup_hemma_cleanup(hass)
    # Nach einem Update: unveränderte Vorlagen der Dashboards erneuern (template_refresh.py).
    async_setup_template_refresh(hass)
    # An entity ID changed in HA: the dashboards and settings follow it (entity_renames.py, #206).
    async_setup_entity_renames(hass)
    # Handy-Raumseite: Raum-Badges wie am Desktop, Variablen zur Laufzeit (phone_badges.py).
    async_setup_phone_badges(hass)
    # Recipe tile with Mealie: week plan and today's recipe through mealie's actions (mealie_plan.py, issue #140).
    async_setup_mealie_plan(hass)
    hass.data[DOMAIN]["raumklima"] = rk = async_start_raumklima(hass, entry)
    async_start_lueften_push(hass, entry, rk)
    # Pausiert seit: überlebt Neustarts, damit alte Pausen nicht wieder auftauchen (media_pause.py).
    from .media_pause import PauseTracker

    hass.data[DOMAIN]["media_pause"] = pause = PauseTracker(hass)
    await pause.async_start()
    # Zeitschalter fürs Halten-Menü: Dienste set_timer/cancel_timer, überleben Neustarts (zeitschalter.py).
    from .zeitschalter import TimerTracker

    hass.data[DOMAIN]["timers"] = timers = TimerTracker(hass)
    await timers.async_start()
    # Clean one room: which vacuum maps which HA area, which rooms it cleans now (vacuum_rooms.py).
    from .vacuum_rooms import RoomCleanTracker

    hass.data[DOMAIN]["vacuum_rooms"] = vrooms = RoomCleanTracker(hass)
    await vrooms.async_start()
    # Tanken im Auto-Popup (tanken.py): Sensoren je Auto/Kraftstoff, Abruf nur mit Einrichtung.
    from .tanken import async_setup_tanken

    await async_setup_tanken(hass)
    # Chargers near the car in the car popup (charging.py): asks only with the user's key, only on demand.
    from .charging import async_setup_charging

    await async_setup_charging(hass)
    # Bell: messages removed for all users, when a dashboard shares the list (notify_hidden.py).
    from .notify_hidden import async_setup_notify_hidden

    await async_setup_notify_hidden(hass)
    # Waste tile: "put out" confirmations shared by every device (waste_out.py, issue #211).
    from .waste_out import async_setup_waste_out

    await async_setup_waste_out(hass)
    # Live-Aktivitäten auf dem Handy (live_activity.py): Geräte wie die Kacheln finden, Store statt Optionen.
    from .live_activity import async_setup_live

    await async_setup_live(hass)
    # Assist shows the matching popup (assist_show.py): sentence triggers, LLM API "Casora", websocket for the chat.
    from .assist_show import async_setup_assist_show

    await async_setup_assist_show(hass, entry)
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    # Push bei neuen Casora-Versionen (update_push.py) – erst jetzt steht fest, ob HACS Casora verwaltet.
    hass.data[DOMAIN]["update_push"] = await async_start_update_push(hass, entry)
    # Critical push when a smoke, gas, CO or water detector or an alarm panel goes off (hazard_push.py, #377).
    hass.data[DOMAIN]["hazard_push"] = await async_start_hazard_push(hass, entry)
    entry.async_on_unload(entry.add_update_listener(_options_changed))
    hass.data[DOMAIN]["options_seen"] = dict(entry.options)

    return True


# Options read at run time (lueften_push.py, update_push.py and hazard_push.py read entry.options on every check,
# ki.ai_models the typed model names on every call): saving them needs no reload of the integration.
LIVE_OPTIONS = frozenset({"lueften_push", "lueften_personen", "update_push", "gefahr_push", "ai_task_models"})


def live_only(old: dict, new: dict) -> bool:
    """True, wenn sich nur Optionen geändert haben, die ohne Neuladen wirken."""
    keys = {k for k in set(old) | set(new) if old.get(k) != new.get(k)}
    return bool(keys) and keys <= LIVE_OPTIONS


async def _options_changed(hass: HomeAssistant, entry: ConfigEntry) -> None:
    data = hass.data.setdefault(DOMAIN, {})
    seen = data.get("options_seen")
    data["options_seen"] = dict(entry.options)
    if seen is not None and live_only(seen, dict(entry.options)):
        return
    # Beim Neuladen bleibt die Studio-Seite registriert: Wer gerade im Studio „Speichern“ drückt,
    # landete sonst auf einem anderen Dashboard (HA entfernt die Seite kurz).
    data["reloading"] = True
    try:
        await hass.config_entries.async_reload(entry.entry_id)
    finally:
        hass.data.setdefault(DOMAIN, {}).pop("reloading", None)


async def _remove_script_resources(hass: HomeAssistant) -> None:
    """Drop the Lovelace resources pointing at /casora_scripts/.

    Left behind, every page keeps requesting them, and an app that cached the
    script keeps running it after Casora is gone.
    """
    res = _lovelace_resources(hass)
    if res is None or not hasattr(res, "async_delete_item"):
        return
    try:
        if not getattr(res, "loaded", False):
            await res.async_load()
            res.loaded = True
        items = list(res.async_items())
    except Exception:  # noqa: BLE001 - removal must not fail over the resource list
        _LOGGER.exception("Casora: could not read the Lovelace resource list")
        return
    for item in items:
        url = str(item.get("url", ""))
        if not url.startswith(SCRIPTS_URL_BASE + "/"):
            continue
        try:
            await res.async_delete_item(item["id"])
        except Exception:  # noqa: BLE001
            _LOGGER.exception("Casora: could not remove %s", url)


async def async_remove_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Integration removed: drop the former theme copy in the theme folder and the script resources."""
    await hass.async_add_executor_job(remove_old_theme_file, hass.config.config_dir)
    await _remove_script_resources(hass)
    # Open AI jobs for your own assistant end with "Casora wurde entfernt" (ai_jobs.py).
    async_remove_ai_jobs(hass)


async def _async_teardown(hass: HomeAssistant, entry: ConfigEntry, *, remove_panel: bool, failed: bool = False) -> bool:
    """Undo async_setup_entry: on unload, and after a setup that raised part way (then only what got that far).

    Every step looks up what it stops in hass.data or removes by name, so a step that never ran is skipped.
    """
    if remove_panel:
        async_remove_panel(hass, PANEL_URL, warn_if_unknown=False)
    async_unload_helfer(hass)
    async_unload_theme(hass)
    async_unload_preload(hass)
    async_unload_entity_renames(hass)
    # Otherwise they stay callable until the restart, even after removing Casora.
    for name in ("einrichten", "umstellen", "setup_overview", "setup_plan", *ACTION_SERVICES):
        hass.services.async_remove(DOMAIN, name)
    # Any unload may be a reload and keeps the open jobs for your own assistant (async_remove_entry fails them).
    async_unload_ai_jobs(hass)
    runner = hass.data.get(DOMAIN, {}).pop("ki", None)
    if runner:
        await runner.async_unload()
    rk = hass.data.get(DOMAIN, {}).pop("raumklima", None)
    if rk:
        rk.stop()
    pause = hass.data.get(DOMAIN, {}).pop("media_pause", None)
    if pause:
        pause.stop()
    timers = hass.data.get(DOMAIN, {}).pop("timers", None)
    if timers:
        timers.stop()
    vrooms = hass.data.get(DOMAIN, {}).pop("vacuum_rooms", None)
    if vrooms:
        vrooms.stop()
    upush = hass.data.get(DOMAIN, {}).pop("update_push", None)
    if upush:
        upush.stop()
    hpush = hass.data.get(DOMAIN, {}).pop("hazard_push", None)
    if hpush:
        hpush.stop()
    tk = hass.data.get(DOMAIN, {}).pop("tanken", None)
    if tk:
        tk.stop()
    hass.data.get(DOMAIN, {}).pop("charging", None)
    hass.data.get(DOMAIN, {}).pop("notify_hidden", None)
    hass.data.get(DOMAIN, {}).pop("waste_out", None)
    from .assist_show import async_unload_assist_show

    async_unload_assist_show(hass)
    live = hass.data.get(DOMAIN, {}).pop("live", None)
    if live:
        live.stop()
    if not failed:
        return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    # Failed setup: only the platforms that got set up (unloading one that never loaded logs an error in HA).
    loaded = {p.domain for p in async_get_platforms(hass, DOMAIN) if p.config_entry is entry}
    return await hass.config_entries.async_unload_platforms(entry, [p for p in PLATFORMS if p in loaded])


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Remove the sidebar entry and stop everything setup started."""
    return await _async_teardown(hass, entry, remove_panel=not hass.data.get(DOMAIN, {}).get("reloading"))
