"""Studio → "Updates": Casora versions and release notes – read only.

The list comes from two sources (release_notes.py): the releases of the public GitHub repo
(update_source.py, anonymous) and the bundled CHANGELOG.md / CHANGELOG.de.md – so offline the
Studio shows at least the known versions. Notes come in the UI language (German, otherwise
English). The answer is cached (CACHE_S).

Casora installs nothing itself (HACS default-store rule): updates go through HACS. Checking runs
through the update entity with HA's own service homeassistant.update_entity. If HACS manages
Casora there is no own update entity (hacs: true); entity_id is then HACS' entry for the Casora
repo (update.casora_update_entity) and hacs_url its HACS page. "HACS" is the custom integration (up to
HA 2026.10) or HA's built-in Marketplace (2026.11+, same role; store says which).

WebSocket (admins only):
  casora/updates/list ← {"force"?: bool, "language"?: str (UI language)} →
    {installed, latest, update_available, entity_id (update entity or None), via ("hacs"|"casora"|None),
     hacs_url (HACS/Marketplace page of Casora or None), store ("marketplace"|"hacs"|None), entry_id,
     own_check (does Casora check itself?), hacs, beta (pre-releases on?), last_check, last_error, pending_restart (HACS already put a
     newer version in place, HA not restarted yet), scan_hours, repo_url, notes_lang ("de"|"en"),
     groups: [{kind: "casora", title, releases: [{kind, version, date, notes_md, notes_lang, notes_html,
               summary, source: "github"|"changelog", url?, prerelease?}]}]}
  casora/updates/prompt ← {"language"?: str} → the dashboard's update prompt (scripts/local/39-update-prompt.js):
    {available, version, installed, entity_id, can_install (HACS' entry can install), hacs_url, store, release_url,
     prerelease, pending_restart, lines: [up to 3 short lines from the release notes; for older dashboard scripts],
     intro (the release's tagline sentence or ""), items: [up to 4 {title, text}, New → Changed → Fixed],
     notes_lang ("de"|"en", language of intro and items)}
    Same source as casora/updates/list (update entity, beta_updates channel); checks nothing itself.

WebSocket (every user, the update entities are visible to all):
  casora/updates/restarts (subscription) → events {entity_ids: [update entities whose install waits for a
    restart of HA]}, now and after every change. HA's Marketplace (no text in release_summary as HACS had)
    says so with a repair issue restart_required_<GitHub id>_<ref> (2026.11, 2026.12) or in its own list in
    hass.data (2027.1+); the dashboard's restart rule (scripts/casora-core.js casoraNeedsRestart) reads this list.

WebSocket (admins only, like HA's repairs):
  casora/updates/repairs (subscription) → events {issues: [open repair issues (open_repairs): domain, issue_id,
    issue_domain, severity (critical|error|warning), translation_key, translation_placeholders, learn_more_url,
    is_fixable, breaks_in_ha_version, created]}, most urgent first, now and after every change of HA's issue
    registry. The dashboard's System popup lists them under "Problems" (#379, scripts/casora-core.js casoraRepairs,
    scripts/local/57-system.js).
"""

from __future__ import annotations

import logging
import os
import re
import time
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.const import EVENT_STATE_CHANGED
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import issue_registry as ir

from .const import DOMAIN, UPDATE_REPO, VERSION
from .release_notes import (
    KIND_CASORA,
    norm_version,
    changelog_file,
    from_github,
    merge_releases,
    newer,
    notes_lang,
    parse_changelog,
    render_markdown,
    summarize,
)
from .update import (
    DATA_HACS,
    DATA_HACS_ID,
    DATA_LAST_CHECK,
    DATA_LAST_ERROR,
    SCAN_INTERVAL,
    STORE_DOMAINS,
    beta_enabled,
    casora_update_entity,
    store_of,
    store_url,
)
from .update_source import error_code, fetch_releases

_LOGGER = logging.getLogger(__name__)

CACHE_S = 15 * 60
# Copied from the repo's CHANGELOG.md / CHANGELOG.de.md at release time (tools/sync-changelog.py).
CHANGELOG = os.path.join(os.path.dirname(__file__), "CHANGELOG.md")


def changelog_path(lang: str) -> str:
    return os.path.join(os.path.dirname(__file__), changelog_file(lang))


def _entry(hass: HomeAssistant):
    entries = hass.config_entries.async_entries(DOMAIN)
    return entries[0] if entries else None


def read_changelog(lang: str) -> tuple[str, float, str]:
    """Bundled CHANGELOG in this language → (language, mtime, text).

    If the German file is missing (older install), the English one counts."""
    for code in dict.fromkeys((notes_lang(lang), "en")):
        path = changelog_path(code)
        try:
            with open(path, encoding="utf-8") as fh:
                return code, os.path.getmtime(path), fh.read()
        except OSError:
            continue
    return "en", 0.0, ""


async def _changelog(hass: HomeAssistant, lang: str) -> list[dict]:
    data = hass.data.setdefault(DOMAIN, {})
    code, mtime, text = await hass.async_add_executor_job(read_changelog, lang)
    caches = data.setdefault("changelog_cache", {})
    if not isinstance(caches, dict):  # old shape (mtime, list) from an earlier version
        caches = data["changelog_cache"] = {}
    cached = caches.get(code)
    if cached and cached[0] == mtime:
        return cached[1]
    parsed = parse_changelog(text, code)
    caches[code] = (mtime, parsed)
    return parsed


async def _remote(hass: HomeAssistant, force: bool, lang: str = "en") -> tuple[list[dict], str | None]:
    """Releases from GitHub, cached → (entries in this language, error code)."""
    data = hass.data.setdefault(DOMAIN, {})
    cache = data.get("releases_cache") or {}
    if cache and not force and time.monotonic() - cache.get("at", 0) < CACHE_S:
        return from_github(cache.get("body") or [], lang), cache.get("error")
    try:
        body = await fetch_releases(hass)
    except Exception as err:  # noqa: BLE001 – offline/GitHub limit: the Studio shows the CHANGELOG
        _LOGGER.debug("Casora: Releases nicht abrufbar: %s", err)
        code = error_code(err)
        data["releases_cache"] = {**cache, "at": time.monotonic(), "error": code}
        return from_github(cache.get("body") or [], lang), code
    data["releases_cache"] = {"at": time.monotonic(), "body": body, "error": None}
    return from_github(body, lang), None


async def async_updates_overview(hass: HomeAssistant, force: bool = False, lang: str | None = None) -> dict[str, Any]:
    """lang: UI language (panel); without it Home Assistant's."""
    entry = _entry(hass)
    lang = notes_lang(lang or hass.config.language)
    github, error = await _remote(hass, force, lang)
    releases = merge_releases(github, await _changelog(hass, lang))

    data = hass.data.get(DOMAIN, {})
    hacs = bool(data.get(DATA_HACS))
    entity_id, via = casora_update_entity(hass, entry)
    st = hass.states.get(entity_id) if entity_id else None
    ready = st is not None and st.state not in ("unavailable", "unknown")
    latest = VERSION
    ent_latest = norm_version(st.attributes.get("latest_version")) if ready else ""
    if ent_latest and newer(ent_latest, latest):
        latest = ent_latest
    # Pre-releases only with "Beta versions" (option beta_updates); the list is newest first.
    beta = beta_enabled(entry)
    top = next((r["version"] for r in releases
                if (beta or not r.get("prerelease")) and r.get("source") == "github"), None)
    if top and newer(top, latest):
        latest = top
    # HACS already put the new version in place (installed_version), Casora still runs the old one.
    pending = None
    if via == "hacs" and ready:
        hacs_inst = norm_version(st.attributes.get("installed_version"))
        if hacs_inst and newer(hacs_inst, VERSION):
            pending = hacs_inst
    if pending and newer(pending, latest):
        latest = pending
    rid = data.get(DATA_HACS_ID)

    out = []
    for r in releases:
        item = dict(r)
        item["notes_html"] = render_markdown(r.get("notes_md", ""))
        item["summary"] = summarize(r.get("notes_md", ""))
        out.append(item)

    return {
        "installed": VERSION,
        "latest": latest,
        "update_available": newer(latest, pending or VERSION),
        "entity_id": entity_id,
        "via": via if entity_id else None,
        # Casora's page in HACS or the Marketplace (their route takes the GitHub repo id).
        "hacs_url": store_url(hass, rid) if hacs else None,
        "store": (store_of(hass, rid) if rid else None) if hacs else None,
        "entry_id": entry.entry_id if entry else None,
        # Does Casora check itself (own update entity)? With HACS, HACS does.
        "own_check": not hacs,
        "hacs": hacs,
        # Option "Beta versions"; with HACS, betas are turned on in HACS.
        "beta": beta,
        "last_check": data.get(DATA_LAST_CHECK),
        "last_error": error or data.get(DATA_LAST_ERROR),
        "pending_restart": pending,
        "scan_hours": int(SCAN_INTERVAL.total_seconds() // 3600),
        "repo_url": f"https://github.com/{UPDATE_REPO}/releases",
        "notes_lang": lang,
        "groups": [{"kind": KIND_CASORA, "title": "Casora", "releases": out}],
    }


_BULLET = re.compile(r"^[-*+]\s+(.*)$")
_BOLD_HEAD = re.compile(r"^\*\*(.+?)\*\*")


def _plain(text: str) -> str:
    """Markdown inline → plain text (links keep their label, emphasis and code marks go)."""
    text = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"<[^>]+>", "", text)
    # Emphasis only in pairs (**x**, __x__, *x*, _x_ at word edges) and code marks; beta_updates stays.
    text = re.sub(r"(\*\*|__)(.+?)\1", r"\2", text)
    text = re.sub(r"(?<![\w*])[*_](\S(?:.*?\S)?)[*_](?![\w*])", r"\1", text)
    return re.sub(r"\s+", " ", text.replace("`", "")).strip()


def prompt_lines(md: str, limit: int = 3, width: int = 110) -> list[str]:
    """Up to `limit` short lines for the update prompt: the bold start of each top-level item
    ("**Faster popups**: …" → "Faster popups"), else the item itself, cut to `width`."""
    out: list[str] = []
    for raw in (md or "").splitlines():
        if raw[:1] in (" ", "\t"):
            continue  # nested item: details of the one above
        m = _BULLET.match(raw.strip())
        if not m:
            continue
        item = m.group(1).strip()
        head = _BOLD_HEAD.match(item)
        line = _plain(head.group(1)).rstrip(":.").strip() if head else _plain(item)
        if not line:
            continue
        out.append(line if len(line) <= width else line[: width - 1].rstrip() + "…")
        if len(out) >= limit:
            break
    if not out:
        first = summarize(md or "")
        if first:
            out.append(first if len(first) <= width else first[: width - 1].rstrip() + "…")
    return out


# Section headings of the release notes (CHANGELOG.md / CHANGELOG.de.md, GitHub release) → priority in the prompt.
_SECTION_RANK = {"new": 0, "neu": 0, "changed": 1, "geändert": 1, "geaendert": 1, "improved": 1, "verbessert": 1,
                 "fixed": 2, "fixes": 2, "behoben": 2}
# Sections with hints, not news ("needs a restart", test steps): never items of the prompt (u09-07).
_SECTION_SKIP = {"good to know", "gut zu wissen", "please test", "bitte testen", "notes", "hinweise", "upgrade",
                 "upgrading", "behind the scenes", "hinter den kulissen", "transition", "übergang"}
_ISSUE_REF = re.compile(r"\s*\((?:#\d+(?:\s*,\s*)?)+\)")
# Abbreviations whose dot does not end a sentence ("z. B.", "e.g.", "ca.").
_ABBREV = {"z", "b", "e.g", "i.e", "ca", "bzw", "usw", "etc", "vgl", "nr", "d.h", "u.a", "inkl", "ggf", "max", "min", "approx"}


def _cut(text: str, width: int) -> str:
    """Cut on a word boundary to at most `width` characters, with "…"."""
    if len(text) <= width:
        return text
    head = text[: width - 1]
    if " " in head:
        head = head[: head.rindex(" ")]
    return head.rstrip(" ,;:–-") + "…"


def _first_sentence(text: str) -> str:
    for m in re.finditer(r"[.!?](?=\s)", text):
        word = re.split(r"\s", text[: m.start()])[-1].lower()
        if word in _ABBREV or (len(word) == 1 and word.isalpha()):
            continue
        return text[: m.end()].strip()
    return text.strip()


def prompt_intro(md: str, width: int = 160) -> str:
    """The release's one-sentence tagline: the first plain paragraph before any heading or list."""
    para: list[str] = []
    for raw in (md or "").splitlines():
        line = raw.strip()
        if not line:
            if para:
                break
            continue
        if line.startswith(("#", "<")) or _BULLET.match(line) or re.match(r"^\d+[.)]\s", line):
            if para:
                break
            # The tagline comes first; a heading or list before it means there is none.
            return ""
        para.append(line)
    return _cut(_plain(" ".join(para)), width) if para else ""


def prompt_items(md: str, limit: int = 4, width: int = 90) -> list[dict[str, str]]:
    """Up to `limit` items for the update prompt, New before Changed before Fixed: the bold start of a
    top-level item as title (issue refs dropped) and the first sentence or clause of the rest, plain, cut."""
    found: list[tuple[int, int, dict[str, str]]] = []
    rank: int | None = 0
    for raw in (md or "").splitlines():
        h = re.match(r"^#{2,6}\s+(.*)$", raw.strip())
        if h:
            # "Good to know", "Please test" or "Hinweise" hold hints such as "needs a restart" that read like a new
            # feature in the prompt (u09-07): skipped. Other sections rank after New, Changed and Fixed.
            name = _plain(h.group(1)).strip().lower()
            rank = None if name in _SECTION_SKIP else _SECTION_RANK.get(name, 3)
            continue
        if rank is None or raw[:1] in (" ", "\t"):
            continue  # nested item: details of the one above
        m = _BULLET.match(raw.strip())
        if not m:
            continue
        item = m.group(1).strip()
        head = _BOLD_HEAD.match(item)
        if head:
            title = _plain(head.group(1))
            rest = item[head.end():]
        else:
            # A plain item: its first sentence, a long one up to its first clause, so it never stops mid-sentence.
            title = _first_sentence(_ISSUE_REF.sub("", _plain(item))).rstrip(".").strip()
            clause = re.split(r"[:;,]\s|\s[–-]\s", title, maxsplit=1)[0].strip()
            if len(title) > width and len(clause) >= 12:
                title = clause
            rest = ""
        title = _ISSUE_REF.sub("", title).strip().rstrip(":.").strip()
        rest = _ISSUE_REF.sub("", _plain(rest)).lstrip(" :–-").strip()
        # Asides in brackets are details: "Oven tile (also in the device assistant) for …" → "Oven tile for …".
        rest = re.sub(r"\s*\([^()]*\)", "", rest).strip()
        text = _first_sentence(rest)
        # A long sentence: its first clause up to ":" or ";" if that says enough on its own.
        clause = re.split(r"[:;]\s", text, maxsplit=1)[0].strip()
        if len(text) > width and len(clause) >= 12:
            text = clause
        text = _cut(text.rstrip(".").strip(), width)
        if text:
            text = text[0].upper() + text[1:]
        if not title:
            title, text = text, ""
        if not title:
            continue
        found.append((rank, len(found), {"title": _cut(title, width), "text": text}))
    found.sort(key=lambda x: (x[0], x[1]))
    return [f[2] for f in found[:limit]]


def prompt_payload(overview: dict[str, Any]) -> dict[str, Any]:
    """casora/updates/list → what the dashboard's update prompt needs (pure, tested in
    dev/unit/update_prompt_test.py). Offers nothing while a newer version waits for a restart."""
    latest = str(overview.get("latest") or "")
    rels = next((g.get("releases") or [] for g in overview.get("groups") or [] if g.get("kind") == KIND_CASORA), [])
    rel = next((r for r in rels if r.get("version") == latest), None) or {}
    pending = overview.get("pending_restart")
    entity_id = overview.get("entity_id")
    return {
        "available": bool(overview.get("update_available")) and not pending and bool(latest),
        "version": latest,
        "installed": overview.get("installed"),
        "entity_id": entity_id,
        # Casora installs nothing itself: only HACS' update entry for Casora can (studio: canInstall).
        "can_install": bool(overview.get("hacs") and overview.get("via") == "hacs" and entity_id),
        "hacs_url": overview.get("hacs_url"),
        "store": overview.get("store"),
        "release_url": rel.get("url") or overview.get("repo_url"),
        "prerelease": bool(rel.get("prerelease")),
        "pending_restart": pending,
        # Older dashboard scripts read only "lines"; newer ones show intro + items (39-update-prompt.js).
        "lines": prompt_lines(rel.get("notes_md") or ""),
        "intro": prompt_intro(rel.get("notes_md") or ""),
        "items": prompt_items(rel.get("notes_md") or ""),
        "notes_lang": rel.get("notes_lang") or overview.get("notes_lang"),
    }


@websocket_api.require_admin
@websocket_api.websocket_command({
    vol.Required("type"): "casora/updates/prompt",
    vol.Optional("language"): vol.Any(str, None),
})
@websocket_api.async_response
async def ws_prompt(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    connection.send_result(msg["id"], prompt_payload(await async_updates_overview(hass, False, msg.get("language"))))


@websocket_api.require_admin
@websocket_api.websocket_command({
    vol.Required("type"): "casora/updates/list",
    vol.Optional("force", default=False): bool,
    vol.Optional("language"): vol.Any(str, None),
})
@websocket_api.async_response
async def ws_list(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    # The panel sends its language (as for its other texts); otherwise HA's.
    connection.send_result(msg["id"], await async_updates_overview(hass, msg["force"], msg.get("language")))


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "casora/updates/notes", vol.Required("entity_id"): str})
@websocket_api.async_response
async def ws_notes(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Release notes of Home Assistant's own updates (Core, Supervisor, OS), which bring none themselves:
    {"mine": markdown of the changes to your integrations, "other": the rest} (update_notes.ha_notes)."""
    from .update_notes import ha_notes

    connection.send_result(msg["id"], await ha_notes(hass, msg["entity_id"]))


# HA's Marketplace (2026.11, 2026.12) files one repair issue per install that waits for a restart:
# restart_required_<GitHub id>_<ref> (ref e.g. "tags/v1.2.0"; "uninstall" after removing). HACS used the
# same ids under its domain, next to its text in release_summary.
RESTART_ISSUE_PREFIX = "restart_required_"
# HA 2027.1+ files no issue any more: the Marketplace keeps the GitHub ids that wait for a restart as a set in
# hass.data (homeassistant.components.marketplace.const.DATA_PENDING_RESTART), empty after a restart.
PENDING_RESTART_DATA = "marketplace_pending_restart"


@callback
def _store_update_entity(reg: er.EntityRegistry, repo_id: str) -> str | None:
    """The store's update entity of a repository (unique_id = GitHub id, update.store_of), or None."""
    for store in STORE_DOMAINS:
        eid = reg.async_get_entity_id("update", store, repo_id)
        if eid is not None:
            return eid
    return None


@callback
def _restart_entity(reg: er.EntityRegistry, domain: str, issue_id: str) -> str | None:
    """The store's update entity a restart issue stands for (unique_id = GitHub id, update.store_of), or None."""
    if domain not in STORE_DOMAINS or not issue_id.startswith(RESTART_ISSUE_PREFIX):
        return None
    rid = issue_id[len(RESTART_ISSUE_PREFIX):].split("_", 1)[0]
    return _store_update_entity(reg, rid) if rid else None


@callback
def restart_pending_entities(hass: HomeAssistant) -> list[str]:
    """Update entities whose installed version waits for a restart of HA, from HA's repair issues and, from HA 2027.1 on,
    the Marketplace's own list.

    Both name the repository by its GitHub id; the store's update entity has it as unique_id
    (update.store_of). Repositories without an update entity (removed) are left out; right after
    uninstalling the entity may still be there for a moment, it goes away with its device."""
    reg = er.async_get(hass)
    out: set[str] = set()
    for (domain, issue_id), issue in list(ir.async_get(hass).issues.items()):
        # Non-persistent issues loaded back from storage after a restart are inactive: that restart happened.
        # An ignored (dismissed) one still counts, the old code keeps running (the Marketplace counts it too).
        if not getattr(issue, "active", True):
            continue
        eid = _restart_entity(reg, domain, issue_id)
        if eid is not None:
            out.add(eid)
    for rid in hass.data.get(PENDING_RESTART_DATA) or ():
        eid = _store_update_entity(reg, str(rid))
        if eid is not None:
            out.add(eid)
    return sorted(out)


# Order of HA's repair severities (homeassistant.helpers.issue_registry.IssueSeverity), most urgent first.
REPAIR_SEVERITIES = ("critical", "error", "warning")


@callback
def open_repairs(hass: HomeAssistant) -> list[dict[str, Any]]:
    """HA's open repair issues for the dashboard's Updates popup (#379), most urgent first, newest first within.

    Left out like HA's repairs dashboard does by default: inactive issues (non-persistent ones loaded back from
    storage) and ignored ones (dismissed_version set). Also left out: a store's restart issue whose update entity
    exists, the popup shows that one as "Restart required" on the update's row already. Title and text are not
    resolved here: the frontend localizes component.<domain>.issues.<translation_key>.title like HA does."""
    reg = er.async_get(hass)
    out: list[dict[str, Any]] = []
    for (domain, issue_id), issue in list(ir.async_get(hass).issues.items()):
        if not getattr(issue, "active", True) or issue.dismissed_version is not None:
            continue
        if _restart_entity(reg, domain, issue_id) is not None:
            continue
        sev = str(issue.severity) if issue.severity else "warning"
        out.append({
            "domain": domain,
            "issue_id": issue_id,
            "issue_domain": issue.issue_domain,
            "severity": sev if sev in REPAIR_SEVERITIES else "warning",
            "translation_key": issue.translation_key,
            "translation_placeholders": issue.translation_placeholders,
            "learn_more_url": issue.learn_more_url,
            "is_fixable": issue.is_fixable,
            "breaks_in_ha_version": issue.breaks_in_ha_version,
            "created": issue.created.isoformat() if issue.created else None,
        })
    out.sort(key=lambda r: r["created"] or "", reverse=True)
    out.sort(key=lambda r: REPAIR_SEVERITIES.index(r["severity"]))
    return out


@websocket_api.websocket_command({vol.Required("type"): "casora/updates/restarts"})
@callback
def ws_restarts(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    last: list[list[str]] = []

    @callback
    def _send(_event=None) -> None:
        ids = restart_pending_entities(hass)
        if last and last[0] == ids:
            return
        last[:] = [ids]
        connection.send_message(websocket_api.event_message(msg["id"], {"entity_ids": ids}))

    @callback
    def _new_entity(event_data) -> bool:
        # A first install: the Marketplace files the restart issue before it adds the repository's update entity.
        # A renamed update entity (action update with old_entity_id) changes the id in the list too.
        return (event_data.get("action") == "create" or "old_entity_id" in event_data) and str(
            event_data.get("entity_id") or "").startswith("update.")

    @callback
    def _update_state(event_data) -> bool:
        # The Marketplace's list (HA 2027.1+) fires nothing itself. Every install ends with the update entity leaving
        # in_progress, after the list changed.
        return str(event_data.get("entity_id") or "").startswith("update.")

    unsubs = [hass.bus.async_listen(ir.EVENT_REPAIRS_ISSUE_REGISTRY_UPDATED, _send),
              hass.bus.async_listen(EVENT_STATE_CHANGED, _send, event_filter=_update_state),
              hass.bus.async_listen(er.EVENT_ENTITY_REGISTRY_UPDATED, _send, event_filter=_new_entity)]

    @callback
    def _unsub() -> None:
        for u in unsubs:
            u()

    connection.subscriptions[msg["id"]] = _unsub
    connection.send_result(msg["id"])
    _send()


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "casora/updates/repairs"})
@callback
def ws_repairs(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Open repair issues (open_repairs), now and after every change of HA's issue registry. Admins only, like HA's
    own repairs (repairs/list_issues) and the page they lead to."""
    last: list[list[dict[str, Any]]] = []

    @callback
    def _send(_event=None) -> None:
        issues = open_repairs(hass)
        if last and last[0] == issues:
            return
        last[:] = [issues]
        connection.send_message(websocket_api.event_message(msg["id"], {"issues": issues}))

    @callback
    def _update_entity(event_data) -> bool:
        # A store's restart issue drops out of the list once its update entity is there (open_repairs).
        return (event_data.get("action") == "create" or "old_entity_id" in event_data) and str(
            event_data.get("entity_id") or "").startswith("update.")

    unsubs = [hass.bus.async_listen(ir.EVENT_REPAIRS_ISSUE_REGISTRY_UPDATED, _send),
              hass.bus.async_listen(er.EVENT_ENTITY_REGISTRY_UPDATED, _send, event_filter=_update_entity)]

    @callback
    def _unsub() -> None:
        for u in unsubs:
            u()

    connection.subscriptions[msg["id"]] = _unsub
    connection.send_result(msg["id"])
    _send()


@callback
def async_setup_updates(hass: HomeAssistant) -> None:
    if hass.data.get(DOMAIN, {}).get("updates_ws"):
        return
    websocket_api.async_register_command(hass, ws_list)
    websocket_api.async_register_command(hass, ws_prompt)
    websocket_api.async_register_command(hass, ws_restarts)
    websocket_api.async_register_command(hass, ws_repairs)
    websocket_api.async_register_command(hass, ws_notes)
    hass.data.setdefault(DOMAIN, {})["updates_ws"] = True
