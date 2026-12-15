"""tools/phrase-gaps.py reads every string literal, and reports no tool artifact as a gap (plain run: python3 dev/unit/phrase_gaps_test.py).

An empty literal ('') used to put the scan out of step, so the German text after it stayed unseen. The artifact rules
(">text<" search needles, "Bauteil" + " 5 %", "„Alex" + "“ an der Tür abspielen?", "nfkd") and the Tankstellen texts
for radius 0 must keep holding.
"""

import importlib.util
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.argv = [sys.argv[0]]  # the tool reads --lang from argv when imported
spec = importlib.util.spec_from_file_location("phrase_gaps", os.path.join(ROOT, "tools/phrase-gaps.py"))
pg = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pg)
ok = pg.translator()

CASES = [
    ("empty literal does not hide the text after it", list(pg.literals("done ? '' : '<div>Liste leer</div>'")) == ["Liste leer"]),
    ("one-character literal does not hide the text after it", list(pg.literals("x ? '„' : 'Das ist nicht gut'")) == ["Das ist nicht gut"]),
    ("search needle >text< is code", list(pg.literals("a.indexOf('>Apple Music öffnen<')")) == []),
    ("fragment before ' 5 %' is tried", any(ok(t) for t in pg.tries("Bauteil"))),
    ("fragment after '„Alex' is tried", any(ok(t) for t in pg.tries("“ an der Tür abspielen?"))),
    ("nfkd is English", not pg.german("nfkd")),
    ("3 Tankstellen is translated", ok("3 Tankstellen")),
    ("1 Tankstelle is translated", ok("1 Tankstelle")),
]
bad = [name for name, passed in CASES if not passed]
for name in bad:
    print("FAIL:", name)
print("phrase_gaps_test: %d/%d ok" % (len(CASES) - len(bad), len(CASES)))
sys.exit(1 if bad else 0)
