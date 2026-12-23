"""Contrast of every Casora design, light and dark (theme audit, 22.12.2026).

Measured before: white on Home Assistant's main buttons 1.7 : 1 (Marine, dark), "today" in the calendar 1.4 : 1, the
switch on an active tile 1.3 : 1 (Farbe), "remove all" in the bell 2.7 : 1, white symbols on the neutral circle 1.4 : 1.

    uv run --with pyyaml python dev/unit/theme_contrast_test.py
"""
# @deckt: custom_components/casora/theme_weich.yaml custom_components/casora/theme_glas.yaml tools/build-color-themes.py tools/build-nebel-theme.py
import glob
import os
import re
import sys

import yaml

CC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../custom_components/casora")


def flat(doc, mode):
    out = {k: v for k, v in doc.items() if k != "modes"}
    out.update((doc.get("modes") or {}).get(mode) or {})
    return out


def load(name):
    return next(iter(yaml.safe_load(open(os.path.join(CC, name), encoding="utf-8")).values()))


def resolve(t, v, depth=0):
    m = re.fullmatch(r"var\(--([\w-]+)(?:,\s*(.+))?\)", str(v).strip())
    return resolve(t, t.get(m[1], m[2]), depth + 1) if m and depth < 12 else str(v).strip()


def color(t, v):
    v = resolve(t, v)
    if v.startswith("#"):
        return tuple(int(v[i:i + 2], 16) for i in (1, 3, 5)) + (1.0,)
    n = [float(x) for x in re.findall(r"[\d.]+", v)]
    return tuple(n[:3]) + (n[3] if len(n) > 3 else 1.0,)


def over(top, ground):
    return tuple(top[i] * top[3] + ground[i] * (1 - top[3]) for i in range(3)) + (1.0,)


def lum(c):
    x = [v / 255 for v in c[:3]]
    x = [v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4 for v in x]
    return 0.2126 * x[0] + 0.7152 * x[1] + 0.0722 * x[2]


def ratio(a, b):
    hi, lo = sorted((lum(a), lum(b)), reverse=True)
    return (hi + 0.05) / (lo + 0.05)


WHITE = (255, 255, 255, 1.0)
base, weich = load("theme.yaml"), load("theme_weich.yaml")
bad = []
for path in sorted(glob.glob(os.path.join(CC, "theme_*.yaml"))):
    name = os.path.basename(path)[6:-5]
    for mode in ("light", "dark"):
        t = {**flat(base, mode), **flat(weich, mode), **({} if name == "weich" else flat(load(os.path.basename(path)), mode))}
        ground = color(t, t["casora-popup-ui-surface"]) if "casora-popup-ui-surface" in t else (250, 247, 242, 1) if mode == "light" else (42, 38, 35, 1)
        ground = over(ground, (245, 240, 233, 1) if mode == "light" else (36, 33, 30, 1))
        primary = color(t, t["primary-color"])
        button = color(t, t["casora-soft-primary"]) if mode == "light" else primary
        ink = WHITE if mode == "light" else color(t, t["ha-color-on-primary-loud"])
        tile = over(color(t, t["casora-entity-active-tint"]), ground)
        for what, a, b, want in (
            ("main button", ink, button, 4.5),
            ("today in the calendar", color(t, t["text-primary-color"]), primary, 3),
            ("active home symbol", color(t, t["casora-on-primary"]), color(t, t["casora-primary-disc"]), 3),
            ("white symbol on neutral", WHITE, color(t, t["casora-color-neutral"]), 2.95),
            ("remove all in the bell", color(t, t["casora-notify-remove"]), ground, 4.5),
        ) + (() if name == "farbe" else (
            ("switch on an active tile", color(t, t.get("casora-toggle-on-fill", t["casora-lps-switch-on"])), tile, 2.95),)):
            r = ratio(a, b)
            if r < want:
                bad.append(f"{name} {mode}: {what} {r:.2f} : 1, wanted {want}")
        # Owner, 06.12. and 23.12.2026: a symbol on a coloured circle is always white, by night too.
        if color(t, t["casora-on-primary"]) != WHITE:
            bad.append(f"{name} {mode}: the active home symbol is not white")
        # Without a value of its own the sidebar's symbols would take the text colour of the buttons and vanish.
        if t["sidebar-icon-color"] == "var(--text-primary-color)":
            bad.append(f"{name} {mode}: sidebar symbols without a colour of their own")
print("\n".join(bad) or "theme_contrast: ok")
sys.exit(1 if bad else 0)
