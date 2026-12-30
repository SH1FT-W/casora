"""Release-Gate bei Kalender-Versionen (tools/qa_gate.py).

    python3 dev/unit/qa_gate_patch_test.py

Geprüft: Ein Patch-Gate reicht für ein Release YY.M.N nur mit --patch (Fix-Release unter der Woche),
nie von selbst; ein volles Gate reicht immer; ein Patch-Gate ohne grünes volles Bezugs-Gate nie.
"""

from __future__ import annotations

import datetime
import json
import os
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import qa_gate as q  # noqa: E402

HEAD, BASIS = "a" * 40, "b" * 40
tmp = tempfile.mkdtemp()
os.makedirs(os.path.join(tmp, ".qa"))
q.ROOT = tmp
q._git = lambda *a: HEAD
q._is_ancestor = lambda c: True
steps = [{"id": "x", "ok": True}]


def write(commit: str, umfang: str) -> str:
    path = os.path.join(tmp, ".qa", f"gate-{commit}.json")
    doc = {"commit": commit, "ok": True, "steps": steps, "umfang": umfang}
    if umfang == "patch":
        doc["basis"] = BASIS
    json.dump(doc, open(path, "w", encoding="utf-8"))
    return path


fails = 0


def check(name: str, got: bool, want: bool) -> None:
    global fails
    if got != want:
        fails += 1
        print(f"FEHLER {name}: {got} statt {want}")
    else:
        print(f"ok {name}")


q.gate_files = lambda: [write(BASIS, "voll"), os.path.join(tmp, ".qa", f"gate-{HEAD}.json")]
write(HEAD, "patch")
check("Patch-Gate, Kalender-Version ohne --patch", q.gate_status(False, "26.10.34")[0], False)
check("Patch-Gate, Kalender-Version mit --patch", q.gate_status(False, "26.10.34", patch_ok=True)[0], True)
check("Patch-Gate, alte X.Y.0 auch mit --patch", q.gate_status(False, "1.7.0", patch_ok=True)[0], False)
write(HEAD, "voll")
check("Volles Gate, Kalender-Version", q.gate_status(False, "26.10.34")[0], True)
q.gate_files = lambda: [os.path.join(tmp, ".qa", f"gate-{HEAD}.json")]
write(HEAD, "patch")
check("Patch-Gate ohne volles Bezugs-Gate, mit --patch", q.gate_status(False, "26.10.34", patch_ok=True)[0], False)

# Betas build on each other: a patch gate on a patch gate counts for a beta, as long as the chain ends in a full gate.
MID = "c" * 40
def chain(top_basis, root_full=True):
    docs = {BASIS: {"commit": BASIS, "ok": True, "steps": steps, "umfang": "voll" if root_full else "patch", "basis": ""},
            MID: {"commit": MID, "ok": True, "steps": steps, "umfang": "patch", "basis": BASIS},
            HEAD: {"commit": HEAD, "ok": True, "steps": steps, "umfang": "patch", "basis": top_basis}}
    files = []
    for c, d in docs.items():
        path = os.path.join(tmp, ".qa", f"gate-{c}.json")
        json.dump(d, open(path, "w", encoding="utf-8"))
        files.append(path)
    q.gate_files = lambda: files
chain(MID)
check("Kette: Beta auf Beta auf vollem Gate", q.gate_status(False, "26.10.34", patch_ok=True, beta=True)[0], True)
check("Kette: stabiles Release auf grünem Patch-Gate, das in einem vollen endet", q.gate_status(False, "26.10.34", patch_ok=True)[0], True)
check("Kette: ohne --patch zählt sie nicht", q.gate_status(False, "26.10.34")[0], False)
chain(MID, root_full=False)
check("Kette ohne volles Gate am Anfang", q.gate_status(False, "26.10.34", patch_ok=True, beta=True)[0], False)
check("Kette ohne volles Gate am Anfang, stabil", q.gate_status(False, "26.10.34", patch_ok=True)[0], False)


def edit(commit: str, **change: object) -> None:
    path = os.path.join(tmp, ".qa", f"gate-{commit}.json")
    doc = json.load(open(path, encoding="utf-8"))
    json.dump({**doc, **change}, open(path, "w", encoding="utf-8"))


chain(MID)
edit(MID, ok=False)
check("Kette: ein rotes Glied trägt kein stabiles Release", q.gate_status(False, "26.10.34", patch_ok=True)[0], False)

# The full gate at the start of the chain: a reminder once it is older than FULL_MAX_DAYS, never a stop.
for days, due in ((q.FULL_MAX_DAYS - 1, False), (q.FULL_MAX_DAYS + 2, True)):
    chain(MID)
    at = datetime.datetime.now().astimezone() - datetime.timedelta(days=days)
    edit(BASIS, timestamp=at.isoformat(timespec="seconds"))
    ok, text = q.gate_status(False, "26.10.34", patch_ok=True)
    check(f"Volles Gate vor {days} Tagen: weiter grün", ok, True)
    check(f"Volles Gate vor {days} Tagen: Erinnerung", "Letztes volles Gate" in text, due)
sys.exit(1 if fails else 0)
