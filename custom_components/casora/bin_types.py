"""Own waste bin types (settings section bin_types), cleaned before they are stored.

Plain Python without HA imports: settings/set and the dashboard import (share.py) both use it.
The waste tile (scripts/local/00-finder.js, waste) checks colour and icon by the same rule again.
"""

from __future__ import annotations

import re
from typing import Any

BIN_TYPES_MAX = 50
BIN_WORDS_MAX = 20
BIN_WORD_LEN = 60
BIN_COLOR_LEN = 200
# Same rule as ownColor in 00-finder.js: hex, a colour name, or colour functions of those. No url(), no escape,
# no !important, no quotes: the colour goes into style attributes.
_COLOR_CHARS = re.compile(r"^[#a-z0-9(),.%\s/-]+$", re.I)
_COLOR_FN = re.compile(r"^(?:var|rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)$", re.I)
_FN = re.compile(r"[a-z-]+(?=\s*\()", re.I)
_ICON = re.compile(r"^[a-z0-9_-]+:[a-z0-9_-]+$", re.I)


def bin_color(value: Any) -> str | None:
    if not isinstance(value, str):
        return None
    c = value.strip()
    if not c or len(c) > BIN_COLOR_LEN or not _COLOR_CHARS.match(c):
        return None
    fns = _FN.findall(c)
    if c.count("(") != len(fns) or not all(_COLOR_FN.match(f) for f in fns):
        return None
    return c


def bin_icon(value: Any) -> str | None:
    if not isinstance(value, str):
        return None
    i = value.strip()
    return i if _ICON.match(i) else None


def bin_type_records(value: Any) -> dict[str, list] | None:
    """{"list": [{words, color?, icon?}]}: only these keys, entries without a usable word dropped, lengths capped.

    An empty list stays (all bin types deleted is a choice); a section that is no {"list": [...]} is None (not stored).
    """
    if not isinstance(value, dict) or not isinstance(value.get("list"), list):
        return None
    out: list[dict[str, Any]] = []
    for entry in value["list"]:
        if len(out) >= BIN_TYPES_MAX:
            break
        if not isinstance(entry, dict) or not isinstance(entry.get("words"), list):
            continue
        words = [w.strip() for w in entry["words"] if isinstance(w, str)]
        words = [w for w in words if w and len(w) <= BIN_WORD_LEN][:BIN_WORDS_MAX]
        if not words:
            continue
        clean: dict[str, Any] = {"words": words}
        color, icon = bin_color(entry.get("color")), bin_icon(entry.get("icon"))
        if color:
            clean["color"] = color
        if icon:
            clean["icon"] = icon
        out.append(clean)
    return {"list": out}
