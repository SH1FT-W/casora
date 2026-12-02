"""dev/qa/unit-tests.sh must call mktemp with a template that GNU and BSD mktemp both accept.

`mktemp -d -t casora-unit` works on macOS only; GNU mktemp on Linux needs XXX in the template, fails, and every
test is reported as "nicht gelaufen". Static on purpose: the maintainer works on macOS, where running the script
would pass without the fix.

  python3 dev/unit/unit_tests_mktemp_test.py
"""
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
fails = []
calls = 0
for n, line in enumerate(open(os.path.join(ROOT, "dev", "qa", "unit-tests.sh"), encoding="utf-8"), 1):
    code = re.sub(r"(^|\s)#.*", "", line)
    for m in re.finditer(r"\bmktemp\b([^)`]*)", code):
        calls += 1
        # GNU mktemp needs the template to end in at least three X.
        if not re.search(r"XXX[\"']?\s*$", m.group(1)):
            fails.append(f"dev/qa/unit-tests.sh:{n}: mktemp template must end in XXX: {line.strip()}")
if not calls:
    fails.append("dev/qa/unit-tests.sh: no mktemp call found, test needs updating")
if fails:
    for f in fails:
        print("✗ " + f)
    sys.exit(1)
print("  ok     unit-tests.sh: every mktemp template ends in XXX")
print("alles ok")
