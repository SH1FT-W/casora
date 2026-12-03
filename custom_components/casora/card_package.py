"""Karten-Updates: Paketformat und Überlagerung – reines Python ohne HA.

Ein Karten-Update bringt Fehlerbehebungen für BESTEHENDE Kartenvorlagen
(button_card_templates, casora_*) ohne komplettes Casora-Release. Es kommt als
JSON-Anhang eines früheren „karten-…“-Releases. Das Holen (card_updates.py) und Bauen
(tools/build-card-update.py) ist seit 1.5 entfernt; eine vorhandene Überlagerung wirkt weiter.

Paket (format 1):
  {"format": 1, "id": "karten-2026-09-30-1", "published": "<ISO>",
   "min_casora": "0.4.0", "notes_md": "…",
   "items": [{"kind": "template", "name": "casora_waschmaschine", "notes": "…",
              "base": "<hash der ausgelieferten Fassung, gegen die gebaut wurde>",
              "hash": "<hash von body>", "body": {…}}],
   "sha256": "<sha256 über canonical(items)>"}

Nur kind „template“. Skript-Module (scripts/local/*.js) werden absichtlich NICHT
getauscht: Sie hängen voneinander und von casora-core ab, ihr ?v= entsteht erst
beim Laden der Integration und ein neuer Stand im Integrationsordner würde beim
nächsten Update stillschweigend überschrieben – solche Fehler brauchen ein Release.

Überlagerungsregel (effective_templates): ein angenommener Eintrag gilt nur,
solange die ausgelieferte Vorlage noch genau die Fassung ist, gegen die das Paket
gebaut wurde (template_hash(ausgeliefert) == base). Bringt ein komplettes
Casora-Update die Vorlage in neuer Fassung (mit dem Fix oder schon weiter), passt
base nicht mehr – dann gilt die ausgelieferte, der Eintrag ist erledigt.
Kein Versionsvergleich nötig, kein Zurückfallen.
"""

from __future__ import annotations

import hashlib
import json
import os
from typing import Any

FORMAT = 1
OVERLAY_DIR = "casora_updates"
OVERLAY_FILE = "templates.json"


def canonical(obj: Any) -> bytes:
    return json.dumps(obj, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def template_hash(t: Any) -> str:
    """Prüfsumme einer Vorlage (sha256, 16 Zeichen) – Grundlage der Überlagerungsregel."""
    return hashlib.sha256(canonical(t)).hexdigest()[:16]


def effective_templates(shipped: dict, overlay: dict | None) -> tuple[dict, list[str]]:
    """Ausgelieferte Vorlagen + gültige Einträge der Überlagerung → (Vorlagen, überlagerte Namen)."""
    entries = (overlay or {}).get("templates") or {}
    if not entries:
        return shipped, []
    out = dict(shipped)
    active: list[str] = []
    for name, e in entries.items():
        cur = shipped.get(name)
        if cur is None or not isinstance(e, dict) or not isinstance(e.get("body"), dict):
            continue
        if template_hash(cur) == e.get("base"):
            out[name] = e["body"]
            active.append(name)
    return out, active


# ─── Dateien (blockierend, im Executor aufrufen) ─────────────────────────────

def overlay_path(config_dir: str) -> str:
    return os.path.join(config_dir, OVERLAY_DIR, OVERLAY_FILE)


def read_overlay(config_dir: str) -> dict:
    try:
        with open(overlay_path(config_dir), encoding="utf-8") as fh:
            data = json.load(fh)
    except (OSError, ValueError):
        return {"format": FORMAT, "templates": {}}
    if not isinstance(data, dict) or not isinstance(data.get("templates"), dict):
        return {"format": FORMAT, "templates": {}}
    return data


def effective_bundle(bundle: dict, config_dir: str) -> tuple[dict, list[str]]:
    """Ganzes Bundle ({templates, scaffold, mobile …}) mit Überlagerung."""
    overlay = read_overlay(config_dir)
    if not overlay["templates"] or not isinstance(bundle.get("templates"), dict):
        return bundle, []
    templates, active = effective_templates(bundle["templates"], overlay)
    return ({**bundle, "templates": templates} if active else bundle), active
