"""The Studio for an AI (LLM API "Casora", also over Home Assistant's MCP server): read a dashboard's settings and
propose changes. A proposal is never saved here: the Studio takes it into its draft the next time that dashboard
opens, and the user keeps it with "Save settings" or throws it away (Studio rule: settings are drafts).

Admins only, like the Studio. The settings and their texts come from studio_schema.py (built from the panel).

  casora_studio_read     ← {"dashboard"?}            → dashboards, or one dashboard's settings with current values
  casora_studio_propose  ← {"dashboard", "changes"}  → what the Studio will show, or why a change was refused
  casora/studio/proposal ← {"url_path"} → {"proposal": {"changes": {key: value|None}, "at": float} | None}
                           (admins only; the Studio takes it: it is gone afterwards)
"""

from __future__ import annotations

import re
import time
from typing import Any

from .studio_schema import FIELDS

DATA_KEY = "casora_studio_proposals"
TTL = 24 * 3600  # an untouched proposal is dropped after a day
FIELD = {f["key"]: f for f in FIELDS}
ENTITY_ID = re.compile(r"^[a-z0-9_]+\.[a-z0-9_]+$")


class Refused(Exception):
    """A change the Studio would not accept; the message is said to the AI."""


def settings_of(cfg: Any) -> dict:
    """The dashboard's setting values: per key the first one set on a view's first card (casora-core.js pick)."""
    out: dict = {}
    for view in (cfg or {}).get("views") or []:
        cards = (view or {}).get("cards") or []
        variables = ((cards[0] if cards else None) or {}).get("variables") or {}
        if not isinstance(variables, dict):
            continue
        for key in FIELD:
            v = variables.get(key)
            if key not in out and v is not None and v != "" and v != []:
                out[key] = v
    return out


def is_casora(cfg: Any) -> bool:
    """A Casora desktop dashboard (room views), not the phone layout or another dashboard."""
    from .dashboard_kinds import dashboard_kind

    return dashboard_kind(cfg) == "wide"


def check(key: str, value: Any, states: dict) -> Any:
    """The value to store (None = back to the default), or Refused."""
    f = FIELD.get(key)
    if not f:
        raise Refused(f"{key}: not a setting the AI can change (see casora_studio_read)")
    kind = f["type"]
    if value is None or value == "" or value == []:
        return None
    if kind == "bool":
        if isinstance(value, str) and value.lower() in ("true", "false"):
            value = value.lower() == "true"
        if not isinstance(value, bool):
            raise Refused(f"{key}: true or false")
        return None if value == f.get("default", False) else value
    if kind == "select":
        allowed = [o["value"] for o in f["options"]]
        if value not in allowed:
            raise Refused(f"{key}: one of " + ", ".join(repr(a) for a in allowed))
        return value or None
    if kind == "text":
        if not isinstance(value, (str, int, float)) or isinstance(value, bool) or len(str(value)) > 200:
            raise Refused(f"{key}: a short text")
        return str(value)
    if kind == "range":
        try:
            n = float(value)
        except (TypeError, ValueError):
            raise Refused(f"{key}: a number from {f['min']} to {f['max']}") from None
        if not f["min"] <= n <= f["max"]:
            raise Refused(f"{key}: a number from {f['min']} to {f['max']}")
        n = int(n) if float(f.get("step", 1)).is_integer() else n
        return None if n == f.get("default") else n
    ids = value if kind == "entities" else [value]
    if kind == "entities" and not isinstance(value, list):
        raise Refused(f"{key}: a list of entity IDs")
    for eid in ids:
        if not isinstance(eid, str) or not ENTITY_ID.match(eid) or eid.split(".")[0] not in f["domains"]:
            raise Refused(f"{key}: an entity of " + ", ".join(f["domains"]))
        if eid not in states:
            raise Refused(f"{key}: {eid} does not exist")
    return list(ids) if kind == "entities" else value


def _proposals(hass) -> dict:
    store = hass.data.setdefault(DATA_KEY, {})
    now = time.time()
    for url in [u for u, p in store.items() if now - p["at"] > TTL]:
        store.pop(url, None)
    return store


def take(hass, url_path: str) -> dict | None:
    """The open proposal for a dashboard, handed over once (the Studio puts it into its draft)."""
    return _proposals(hass).pop(url_path, None)


async def _dashboards(hass) -> dict[str, tuple[str, dict]]:
    """url_path → (title, config) of every Casora desktop dashboard."""
    from homeassistant.components.lovelace.const import LOVELACE_DATA

    from .dashboard_kinds import UNREADABLE, async_dashboard_configs

    data = hass.data.get(LOVELACE_DATA)
    titles = {u: ((getattr(d, "config", None) or {}).get("title") or u) for u, d in ((data.dashboards if data else {}).items()) if u}
    return {u: (titles.get(u, u), c) for u, c in (await async_dashboard_configs(hass)).items()
            if c is not UNREADABLE and is_casora(c)}


def _pick(dashes: dict, wanted: str | None) -> str:
    if wanted:
        for url, (title, _cfg) in dashes.items():
            if wanted in (url, title) or wanted.lower() == str(title).lower():
                return url
        raise Refused(f"No Casora dashboard {wanted!r}. Known: " + ", ".join(f"{t} ({u})" for u, (t, _c) in dashes.items()))
    if len(dashes) == 1:
        return next(iter(dashes))
    raise Refused("Several Casora dashboards, name one: " + ", ".join(f"{t} ({u})" for u, (t, _c) in dashes.items()))


async def async_read(hass, wanted: str | None = None) -> dict:
    dashes = await _dashboards(hass)
    if not dashes:
        return {"dashboards": [], "note": "No Casora dashboard yet: the Studio creates one."}
    if not wanted and len(dashes) > 1:
        return {"dashboards": [{"url_path": u, "title": t} for u, (t, _c) in dashes.items()],
                "note": "Call again with dashboard set to one of them to see its settings."}
    url = _pick(dashes, wanted)
    title, cfg = dashes[url]
    values = settings_of(cfg)
    settings = []
    for f in FIELDS:
        row = {k: v for k, v in f.items() if k not in ("section",)}
        row["value"] = values.get(f["key"])
        settings.append(row)
    pending = _proposals(hass).get(url)
    return {"dashboard": {"url_path": url, "title": title}, "settings": settings,
            "pending_proposal": pending["changes"] if pending else None,
            "how": "value null means the default. Change settings with casora_studio_propose; the user saves them in the Studio."}


async def async_propose(hass, wanted: str | None, changes: list) -> dict:
    dashes = await _dashboards(hass)
    if not dashes:
        raise Refused("No Casora dashboard yet: the Studio creates one.")
    url = _pick(dashes, wanted)
    title, cfg = dashes[url]
    states = {s.entity_id: s for s in hass.states.async_all()}
    now = settings_of(cfg)
    out: dict = {}
    for item in changes or []:
        if not isinstance(item, dict) or "key" not in item:
            raise Refused("changes: a list of {key, value}")
        key = str(item["key"])
        out[key] = check(key, item.get("value"), states)
    out = {k: v for k, v in out.items() if v != now.get(k)}
    if not out:
        return {"dashboard": title, "changes": {}, "note": "Nothing changes: the settings already are like that."}
    store = _proposals(hass)
    merged = dict((store.get(url) or {}).get("changes") or {})
    merged.update(out)
    store[url] = {"changes": merged, "at": time.time()}
    return {"dashboard": title, "changes": {k: {"label": FIELD[k]["label"], "where": FIELD[k].get("where"), "value": v}
                                            for k, v in merged.items()},
            "next": ("Tell the user: open Casora Studio on this dashboard; the changes are filled in there. "
                     "Nothing is saved until they press Save settings.")}


async def async_is_admin(hass, user_id: str | None) -> bool:
    auth = getattr(hass, "auth", None)
    if not user_id or auth is None:
        return False
    user = await auth.async_get_user(user_id)
    return bool(user and user.is_admin)


def tools(llm, schema) -> list:
    """The two Studio tools for the LLM API "Casora" (assist_show.py)."""

    # Read only; a proposal changes nothing saved (the user decides in the Studio). Older HA has no annotations.
    notes = getattr(llm, "ToolAnnotations", None)
    read_notes = notes(read_only=True, destructive=False, idempotent=True, open_world=False) if notes else None
    propose_notes = notes(read_only=False, destructive=False, idempotent=True, open_world=False) if notes else None

    async def guard(hass, llm_context) -> None:
        ctx = llm_context.context
        if not await async_is_admin(hass, getattr(ctx, "user_id", None) if ctx else None):
            raise Refused("Only an administrator can change Casora's settings.")

    class ReadTool(llm.Tool):
        name = "casora_studio_read"
        description = (
            "Read the settings of a Casora dashboard as the Casora Studio shows them (screensaver, clock, bell, "
            "phone, tablet, hold menu, washer reminder, weather …): each with label, where it is in the Studio, "
            "help text, allowed values and current value. Without dashboard: the list of Casora dashboards.")
        parameters = schema.Schema({schema.Optional("dashboard"): str})
        if read_notes:
            annotations = read_notes

        async def async_call(self, hass, tool_input, llm_context):
            try:
                await guard(hass, llm_context)
                return await async_read(hass, (tool_input.tool_args or {}).get("dashboard"))
            except Refused as err:
                return {"error": str(err)}

    class ProposeTool(llm.Tool):
        name = "casora_studio_propose"
        description = (
            "Propose new values for settings of a Casora dashboard (keys from casora_studio_read). Nothing is saved: "
            "the Casora Studio shows the changes as a draft the next time the dashboard opens there, and the user "
            "saves or discards them. value null resets a setting to its default.")
        parameters = schema.Schema({
            schema.Optional("dashboard"): str,
            schema.Required("changes"): [{schema.Required("key"): str,
                                          schema.Required("value"): schema.Any(str, bool, int, float, [str], None)}],
        })
        if propose_notes:
            annotations = propose_notes

        async def async_call(self, hass, tool_input, llm_context):
            args = tool_input.tool_args or {}
            try:
                await guard(hass, llm_context)
                return await async_propose(hass, args.get("dashboard"), args.get("changes") or [])
            except Refused as err:
                return {"error": str(err)}

    return [ReadTool(), ProposeTool()]


def register_ws(hass) -> None:
    import voluptuous as vol

    from homeassistant.components import websocket_api
    from homeassistant.core import callback

    @websocket_api.websocket_command({vol.Required("type"): "casora/studio/proposal", vol.Required("url_path"): str})
    @websocket_api.require_admin
    @callback
    def ws_proposal(hass_, connection, msg) -> None:
        connection.send_result(msg["id"], {"proposal": take(hass_, msg["url_path"])})

    websocket_api.async_register_command(hass, ws_proposal)
