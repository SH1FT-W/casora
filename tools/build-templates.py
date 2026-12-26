#!/usr/bin/env python3
"""Legt Casoras eigene Kartenvorlagen über das Vorlagen-Paket des Panels.

    python3 tools/build-templates.py

Quelle: dashboards/casora/button_card_templates.json – Casoras Karten (Drucker,
Aquarium, Auto, Wäsche …) und die angepassten, deutschen Fassungen der
Casora-Vorlagen. Gleichnamige Vorlagen im Paket werden ersetzt, neue ergänzt.
Mehrfach ausführen ist unschädlich. Ohne diesen Schritt bekämen neue und
importierte Dashboards nur die englischen Original-Vorlagen – Casora-Kacheln
wären dort kaputt.
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "dashboards/casora/button_card_templates.json")
OUT = os.path.join(ROOT, "custom_components/casora/panel/casora-templates.json")

overlay = json.load(open(SRC, encoding="utf-8"))

import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from template_checks import fixed_ids  # noqa: E402
import json_lines  # noqa: E402
from phone_room_badges import derive as derive_phone_room, write_source  # noqa: E402

# Raumseite am Handy = Raum-Kopf am Desktop: casora_mobile_sensor_chips folgt casora_room
# (tools/phone_room_badges.py) – auch in der Quelle, damit beide nie auseinanderlaufen.
if derive_phone_room(overlay):
    write_source(overlay, SRC)
    print("casora_mobile_sensor_chips aus casora_room nachgezogen")

bundle = json.load(open(OUT, encoding="utf-8"))
personal = fixed_ids(overlay) + fixed_ids({k: v for k, v in bundle["templates"].items() if k not in overlay})
if personal:
    raise SystemExit("Feste Entitäten in Vorlagen (auf null/[] setzen oder über den Finder lösen):\n  "
                     + "\n  ".join(personal))
tpl = bundle["templates"]
# Aus Casora entfernt (Plex 27.09.2026, Altlasten 01.10.2026) – auch aus dem Paket nehmen.
REMOVED = ("casora_badge_plex", "casora_plex_recently_added", "casora_popup_plex", "casora_popup_recently_added",
           # Altlasten (01.10.2026): Kontakt (alt) → casora_popup_contacts; Aquarien-Übersicht und
           # Aquarium-Licht → casora_popup_aquarium_tank (die Kacheln casora_aquarium/_light leiten um);
           # Saugroboter/Geschirrspüler (alt, ohne Kachel) → _casoraVac in casora_vacuum, casora_popup_dishwasher.
           "casora_popup_contact", "casora_popup_aquarium", "casora_popup_aquarium_light",
           "casora_popup_vacuum", "casora_popup_geschirrspueler",
           # Phone hub popup (26.10.63): its content moved into the group badges' tap action in the same
           # release, so no released template or card ever named it.
           "casora_popup_phone_hub",
           # Now-playing chip (one Player popup, in casora_media): nothing opens it.
           "casora_now_playing_chip")
for name in REMOVED:
    tpl.pop(name, None)
# Leistung 1.3: das Bündel steckt in jeder Dashboard-Konfiguration (wird bei jedem Laden übertragen
# und geparst). Darum ausgeliefert ohne Kommentarzeilen/Einrückung in den JS-Ausdrücken (Quelle bleibt
# lesbar) und ohne doppelte icon_tap_action (tools/js_schlank.py, dev/unit/vorlagen_schlank_test.py).
from js_schlank import schlank_vorlage  # noqa: E402


def _ohne_icon_doppel(alle: dict) -> dict:
    """icon_tap_action weglassen, wenn sie dasselbe Popup öffnet wie tap_action: ohne eigene
    Symbol-Aktion löst ein Tipp aufs Symbol die tap_action der Kachel aus (button-card). „Dasselbe“ =
    gleich bis auf popup_styles (die Symbol-Kopien hingen dort hinterher). Nicht, wenn eine erbende
    Vorlage tap_action ändert, ohne icon_tap_action zu setzen – deren Symbol bliebe sonst nicht gleich."""
    def ohne_stil(a):
        if not isinstance(a, dict):
            return a
        a = dict(a)
        if isinstance(a.get("casora_popup"), dict):
            a["casora_popup"] = {k: v for k, v in a["casora_popup"].items() if k != "popup_styles"}
        return a
    eltern = {k: ([v.get("template")] if isinstance(v.get("template"), str) else list(v.get("template") or []))
              for k, v in alle.items() if isinstance(v, dict)}
    def vorfahren(k, seen=()):
        out = []
        for p in eltern.get(k, []):
            if p in alle and p not in seen:
                out += [p] + vorfahren(p, seen + (p,))
        return out
    weg = []
    for k, v in alle.items():
        if not isinstance(v, dict) or "icon_tap_action" not in v or "tap_action" not in v:
            continue
        if ohne_stil(v["icon_tap_action"]) != ohne_stil(v["tap_action"]):
            continue
        if any(k in vorfahren(c) and "tap_action" in alle[c] and "icon_tap_action" not in alle[c]
               for c in alle if isinstance(alle[c], dict)):
            continue
        weg.append(k)
    out = dict(alle)
    for k in weg:
        out[k] = {kk: vv for kk, vv in alle[k].items() if kk != "icon_tap_action"}
    return out


added = [k for k in overlay if k not in tpl]
changed = [k for k in overlay if k in tpl and tpl[k] != overlay[k]]
tpl.update(schlank_vorlage(_ohne_icon_doppel(overlay)))
tmp = OUT + ".tmp"
with open(tmp, "w", encoding="utf-8") as fh:
    fh.write(json_lines.dumps(bundle))  # one template per line (#263)
os.replace(tmp, OUT)
print(f"{len(tpl)} Vorlagen: {len(added)} neu, {len(changed)} ersetzt")


# Namensliste für die Umstellung Hemma → Casora (Import, Dienst casora.umstellen,.
# Übergangsschicht): welche Entitäten Casora gehören und deshalb mit umbenannt
# werden. Alles andere mit „hemma“ im Namen (eigene Pakete) bleibt unangetastet.
import re as _re
pkg = open(os.path.join(ROOT, "custom_components/casora/helfer.yaml"), encoding="utf-8").read()
eigene = sorted(set(_re.findall(r"^  (casora_\w+):", pkg, _re.M)))
ki = open(os.path.join(ROOT, "custom_components/casora/ki.py"), encoding="utf-8").read()
eigene += sorted(set(_re.findall(r'"object": "(casora_\w+)"', ki)))
ziel = os.path.join(ROOT, "custom_components/casora/panel/umbenennung.json")
with open(ziel, "w", encoding="utf-8") as fh:
    json.dump({"eigene": eigene, "praefixe": ["casora_motion_"]}, fh, ensure_ascii=False, indent=1)
print(f"umbenennung.json: {len(eigene)} eigene Entitäten")
