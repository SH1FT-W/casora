"""Recipe idea: the reason („warum“) holds only why the dish fits, never the AI's search talk (owner 11.12.2026).

  uv run --python 3.14 --with homeassistant python dev/unit/rezept_grund_test.py

The phone showed „…mit dem Thermomix gering; ein geprüfter Cookidoo-Link konnte nicht gefunden werden.“ under the
idea. Checks: the prompt (ki/rezept.yaml) asks for the reason without search or link, and the sensor (sensor.py
_on_rezept) drops a clause about the link or the search that slips through anyway.
"""

from __future__ import annotations

import os
import sys
from types import SimpleNamespace

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, ROOT)

from custom_components.casora import sensor  # noqa: E402

FAILS: list[str] = []


def check(cond, msg):
    if not cond:
        FAILS.append(msg)
        print("FEHLER:", msg)


def warum(reason):
    s = sensor.KiSensor("rezept")
    s._on_rezept(SimpleNamespace(data={"status": "done", "result": {"name": "Gulasch", "minutes": 90, "reason": reason}}))
    return s._attrs.get("warum")


SHOT = ("Ein herzhaftes Schmorgericht passt zu den kalten, winterlichen 4 °C, und die Arbeitszeit ist mit dem Thermomix "
        "gering; ein geprüfter Cookidoo-Link konnte nicht gefunden werden.")
got = warum(SHOT)
check(got == "Ein herzhaftes Schmorgericht passt zu den kalten, winterlichen 4 °C, und die Arbeitszeit ist mit dem "
      "Thermomix gering.", f"screenshot case: {got!r}")
got = warum("Kürbis hat jetzt Saison. Einen Link auf cookidoo.de habe ich per Websuche nicht gefunden.")
check(got == "Kürbis hat jetzt Saison.", f"second sentence about the search: {got!r}")
got = warum("Pumpkin is in season; no verified link was found.")
check(got == "Pumpkin is in season.", f"English: {got!r}")
# Nothing to drop: the text stays exactly as it was.
for keep in ("Kürbis hat jetzt Saison und wärmt an kalten Tagen.", "Linsen sind günstig, sättigen und passen zum Regen.", ""):
    check(warum(keep) == keep, f"unchanged: {keep!r} -> {warum(keep)!r}")
# Only search talk: better empty than the process.
check(warum("Kein geprüfter Cookidoo-Link gefunden.") == "", "only search talk: empty")

# The prompt asks for the reason of the dish only.
with open(os.path.join(ROOT, "custom_components/casora/ki/rezept.yaml"), encoding="utf-8") as f:
    prompt = f.read()
line = " ".join(prompt[prompt.find("- reason:"):prompt.find("- ingredients:")].split())
check("Link" in line and "Suche" in line, f"prompt line for reason does not rule out search/link talk: {line!r}")

if FAILS:
    sys.exit(1)
print("ok rezept_grund")
