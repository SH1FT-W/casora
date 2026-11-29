"""Built JSON files carry one entry per line, so branches that change different entries merge cleanly (#263, #265).

casora-templates.json was one 2.3 MB line and every panel/i18n/<lang>.json one line too: two branches touching
different templates or texts always conflicted on that line. Checks one template (and scaffold/mobile entry) per
line, one "exact" entry or "patterns" item per line, and that the layout writer keeps the JSON equal.

  python3 dev/unit/built_json_lines_test.py
"""
import json
import os
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
sys.path.insert(0, os.path.join(ROOT, "tools"))
import json_lines  # noqa: E402

PANEL = os.path.join(ROOT, "custom_components", "casora", "panel")
fails = []


def check(rel, sections):
    path = os.path.join(PANEL, rel)
    text = open(path, encoding="utf-8").read()
    data = json.loads(text)
    want = sum(len(data[s]) for s in sections if isinstance(data.get(s), (dict, list)))
    lines = text.count("\n")
    if lines < want:
        fails.append(f"{rel}: {lines} lines for {want} entries, expected one entry per line")
    if json.loads(json_lines.dumps(data)) != data:
        fails.append(f"{rel}: json_lines.dumps changes the content")


check("casora-templates.json", ["templates", "scaffold", "mobile"])
for name in sorted(os.listdir(os.path.join(PANEL, "i18n"))):
    if name.endswith(".json"):
        check(os.path.join("i18n", name), ["exact", "patterns"])
sample = {"a": 1, "b": {"x": [1, 2], "y": "z\n"}, "c": [], "d": {}, "e": [{"k": "v"}, "w"]}
if json.loads(json_lines.dumps(sample)) != sample:
    fails.append("json_lines.dumps round trip of a sample")
if fails:
    for f in fails:
        print("✗ " + f)
    sys.exit(1)
print("  ok     built templates and Studio texts: one entry per line, same JSON")
print("alles ok")
