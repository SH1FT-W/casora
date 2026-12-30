#!/usr/bin/env python3
"""Prüft, ob das Qualitäts-Gate (dev/qa/gate.sh) für den aktuellen Commit grün ist.

Gebraucht von tools/release.sh:
  - Arbeitsstand sauber (keine geänderten Dateien unter Versionskontrolle),
  - .qa/gate-<HEAD>.json vorhanden, alle Schritte ok,
  - vollständiger Lauf: nicht --quick, nicht --only/--no-switch, nicht auf geändertem Stand,
  - Umfang: ein volles Gate gilt immer. Releases mit Kalender-Version YY.M.N brauchen ohne --patch
    das volle Gate (große Umbauten). Ein Patch-Gate (nur die betroffenen Tests, dev/qa/gate.sh
    --patch) zählt dort mit --patch (tools/release.sh --patch), für ein altes Release X.Y.Z nur mit Z>0 – und immer nur,
    wenn sein Bezug ein grünes Gate eines Vorfahren von HEAD ist, dessen Kette in einem vollen Gate endet (seit
    30.12.2026 auch für stabile Releases). Ist das volle Gate älter als FULL_MAX_DAYS, erinnert der Text daran. Ein nachgeholtes Gate (--nachholen) hat
    den Umfang seines Vorlaufs.

    python3 tools/qa_gate.py                     # Rückgabe 0 = grün, sonst 1 mit Begründung
    python3 tools/qa_gate.py --version 26.10.31  # für dieses Release (Kalender-Version: volles Gate)
    python3 tools/qa_gate.py --version 26.10.32 --patch  # Fix-Release unter der Woche: Patch-Gate zugelassen
"""
from __future__ import annotations

import datetime
import json
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _git(*args: str) -> str:
    return subprocess.run(["git", "-C", ROOT, *args], check=True, capture_output=True, text=True).stdout.strip()


def _load(path: str) -> dict | None:
    try:
        return json.load(open(path, encoding="utf-8"))
    except (OSError, ValueError):
        return None


def _is_ancestor(commit: str) -> bool:
    return subprocess.run(["git", "-C", ROOT, "merge-base", "--is-ancestor", commit, "HEAD"],
                          capture_output=True).returncode == 0


def gate_files() -> list[str]:
    """Gate-Ergebnisse aller Arbeitskopien (Haupt-Checkout und Worktrees) – ein Patch-Gate in einem neuen
    Worktree darf sich auf das volle Gate des letzten Releases aus einem anderen Worktree beziehen."""
    roots = [ROOT]
    try:
        out = _git("worktree", "list", "--porcelain")
        roots += [l[9:] for l in out.splitlines() if l.startswith("worktree ")]
    except subprocess.CalledProcessError:
        pass
    files = []
    for r in dict.fromkeys(os.path.realpath(x) for x in roots):
        d = os.path.join(r, ".qa")
        if os.path.isdir(d):
            files += [os.path.join(d, f) for f in os.listdir(d) if f.startswith("gate-") and f.endswith(".json")]
    return files


def full_green(doc: dict | None) -> bool:
    return bool(doc and doc.get("ok") and doc.get("umfang", "voll") == "voll"
                and not (doc.get("quick") or doc.get("partial") or doc.get("dirty")))


def last_full_green() -> str:
    """Commit des jüngsten grünen vollen Gates, das Vorfahre von HEAD ist (oder "")."""
    best = None
    for f in gate_files():
        d = _load(f)
        if not full_green(d) or not _is_ancestor(d.get("commit", "")):
            continue
        if best is None or d.get("timestamp", "") > best[0]:
            best = (d.get("timestamp", ""), d["commit"])
    return best[1] if best else ""


def _gate_of(commit: str) -> dict | None:
    for f in gate_files() if commit else []:
        if os.path.basename(f) == f"gate-{commit}.json":
            return _load(f)
    return None


def rooted_green(commit: str, depth: int = 0) -> bool:
    """A full green gate, or a green patch gate whose chain of bases ends in one (betas build on each other)."""
    doc = _gate_of(commit)
    if full_green(doc):
        return True
    if depth > 500 or not doc or not doc.get("ok") or doc.get("umfang") != "patch" or doc.get("quick") or doc.get("partial") or doc.get("dirty"):
        return False
    return rooted_green(doc.get("basis") or "", depth + 1)


def full_root(commit: str) -> dict | None:
    """The full gate at the start of a chain of patch gates."""
    doc = _gate_of(commit)
    for _ in range(500):
        if doc is None or full_green(doc):
            return doc
        doc = _gate_of(doc.get("basis") or "")
    return None


# A patch gate sees only what a change is known to touch: after this many days a full gate is due (a reminder, no stop).
FULL_MAX_DAYS = 14


def full_reminder(commit: str) -> str:
    """Text when the full gate a chain rests on is older than FULL_MAX_DAYS, else ""."""
    try:
        at = datetime.datetime.fromisoformat((full_root(commit) or {})["timestamp"])
    except (KeyError, ValueError):
        return ""
    days = (datetime.datetime.now(at.tzinfo) - at).days
    return f"\n! Letztes volles Gate vor {days} Tagen: bald tagsüber dev/qa/gate-kopie.sh --voll" if days > FULL_MAX_DAYS else ""


def last_rooted_green() -> str:
    """Commit of the newest gate an ancestor of HEAD has that counts for a beta's chain (or "")."""
    best = None
    for f in gate_files():
        d = _load(f)
        if not d or not d.get("commit") or not rooted_green(d["commit"]) or not _is_ancestor(d["commit"]):
            continue
        if best is None or d.get("timestamp", "") > best[0]:
            best = (d.get("timestamp", ""), d["commit"])
    return best[1] if best else ""


def is_calendar_version(version: str) -> bool:
    """Kalender-Version YY.M.N (26.10.31) statt alter X.Y.Z (1.6.0) – alte Hauptversionen waren < 24."""
    parts = version.split(".")
    if len(parts) != 3 or not all(p.isdigit() for p in parts):
        return False
    yy, m, n = (int(p) for p in parts)
    return yy >= 24 and 1 <= m <= 12 and n >= 1


def gate_status(require_clean: bool = True, version: str | None = None, patch_ok: bool = False, beta: bool = False) -> tuple[bool, str]:
    """(ok, Text) – Text nennt bei ok die Gate-Datei, sonst den Grund."""
    head = _git("rev-parse", "HEAD")
    if require_clean:
        dirty = subprocess.run(["git", "-C", ROOT, "status", "--porcelain", "--untracked-files=no"],
                               check=True, capture_output=True, text=True).stdout.rstrip()
        if dirty:
            return False, ("Arbeitsstand nicht sauber – erst committen:\n  "
                           + "\n  ".join(dirty.splitlines()[:10]))
    path = os.path.join(ROOT, ".qa", f"gate-{head}.json")
    rel = os.path.relpath(path, ROOT)
    if not os.path.exists(path):
        return False, f"Kein Gate-Ergebnis für {head[:12]} ({rel}) – dev/qa/gate.sh ausführen"
    try:
        doc = json.load(open(path, encoding="utf-8"))
    except (OSError, ValueError) as e:
        return False, f"{rel} unlesbar: {e}"
    if doc.get("commit") != head:
        return False, f"{rel} gehört zu {str(doc.get('commit'))[:12]}, nicht zu {head[:12]}"
    bad = [s["id"] for s in doc.get("steps", []) if not s.get("ok")]
    if bad or not doc.get("ok"):
        return False, f"Gate für {head[:12]} ist ROT: " + (", ".join(bad) or "keine Schritte")
    if doc.get("quick") or doc.get("partial"):
        return False, (f"Gate für {head[:12]} war nur ein Teillauf ("
                       + ", ".join(k for k in ("quick", "partial") if doc.get(k))
                       + ") – vollständig ausführen: dev/qa/gate.sh")
    if doc.get("dirty"):
        return False, f"Gate für {head[:12]} lief auf einem geänderten Arbeitsstand – nach dem Commit neu ausführen"
    umfang = doc.get("umfang", "voll")
    extra = reminder = ""
    if doc.get("nachgeholt"):
        n = doc["nachgeholt"]
        extra += f", nachgeholt auf {str(n.get('von'))[:12]} ({len(n.get('neu_gelaufen', []))} neu, {n.get('uebernommen')} übernommen)"
    if doc.get("wackler"):
        extra += f", {len(doc['wackler'])} Wackler"
    if umfang == "patch":
        if version is not None:
            parts = version.split(".")
            if is_calendar_version(version):
                if not patch_ok:
                    return False, (f"Gate für {head[:12]} ist ein Patch-Gate – ein Release {version} (Kalender-Version) "
                                   "braucht das volle Gate: dev/qa/gate.sh --voll (Fix-Release unter der Woche: "
                                   "tools/release.sh --patch)")
                extra += ", Fix-Release (--patch)"
            elif len(parts) != 3 or parts[2] == "0":
                return False, (f"Gate für {head[:12]} ist ein Patch-Gate – ein Release {version} (X.Y.0) braucht das "
                               "volle Gate: dev/qa/gate.sh --voll")
        basis = doc.get("basis") or ""
        if not rooted_green(basis):
            return False, f"Patch-Gate für {head[:12]}: Bezug {basis[:12] or '?'} ist nicht grün oder beruht auf keinem vollen Gate – dev/qa/gate.sh --voll"
        if not _is_ancestor(basis):
            return False, f"Patch-Gate für {head[:12]}: Bezug {basis[:12]} ist kein Vorfahre von HEAD"
        extra += f", Patch-Gate auf Gate {basis[:12]}"
        reminder = full_reminder(basis)
    elif umfang != "voll":
        return False, f"Gate für {head[:12]} hat unbekannten Umfang „{umfang}“"
    return True, f"Gate grün: {rel} ({doc.get('timestamp')}, {len(doc.get('steps', []))} Schritte{extra})" + reminder


if __name__ == "__main__":
    if "--letztes-volles" in sys.argv[1:]:   # für dev/qa/gate.sh --patch
        print(last_full_green())
        sys.exit(0)
    if "--letztes-gruenes" in sys.argv[1:]:   # für dev/qa/gate.sh --patch --kette
        print(last_rooted_green())
        sys.exit(0)
    ver = sys.argv[sys.argv.index("--version") + 1] if "--version" in sys.argv[1:-1] else None
    ok, msg = gate_status(version=ver, patch_ok="--patch" in sys.argv[1:], beta="--beta" in sys.argv[1:])
    print(msg)
    sys.exit(0 if ok else 1)
