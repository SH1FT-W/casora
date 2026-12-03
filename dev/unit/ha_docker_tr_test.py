"""tools/ha-docker.sh must write every tr character set so that GNU and BSD tr read it the same way.

`tr -c 'a-zA-Z0-9_.-\n' '-'` works on macOS, where the `-` after `.` is a plain character. GNU tr on Linux reads
`.-\n` as a range from `.` to newline, stops with "reverse collating sequence order", and the container name is
empty. A `-` that is not first or last in a set must sit between two letters or two digits (a-z, A-Z, 0-9). Static
on purpose: the maintainer works on macOS, where running the script would pass without the fix.

  python3 dev/unit/ha_docker_tr_test.py
"""
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
SCRIPT = os.path.join("tools", "ha-docker.sh")
fails = []
sets = 0


def tokens(text):
    """The characters of a tr set; a backslash escape counts as one character."""
    return re.findall(r"\\[0-7]{1,3}|\\.|.", text)


def portable(toks):
    for i, tok in enumerate(toks):
        if tok != "-" or i in (0, len(toks) - 1):
            continue
        a, b = toks[i - 1], toks[i + 1]
        same_kind = (a.isascii() and b.isascii() and len(a) == len(b) == 1
                     and (a.isalpha() and b.isalpha() and a.isupper() == b.isupper()
                          or a.isdigit() and b.isdigit()))
        if not same_kind or a > b:
            return False
    return True


for n, line in enumerate(open(os.path.join(ROOT, SCRIPT), encoding="utf-8"), 1):
    code = re.sub(r"(^|\s)#.*", "", line)
    for m in re.finditer(r"\btr\b((?:\s+(?:-\w+|'[^']*'|\"[^\"]*\"))*)", code):
        for quoted in re.findall(r"'([^']*)'|\"([^\"]*)\"", m.group(1)):
            sets += 1
            text = quoted[0] or quoted[1]
            if not portable(tokens(text)):
                fails.append(f"{SCRIPT}:{n}: tr set {text!r} has a - between characters that are not a letter or "
                             f"digit range; put the - last: {line.strip()}")
if not sets:
    fails.append(f"{SCRIPT}: no tr set found, test needs updating")
if fails:
    for f in fails:
        print("✗ " + f)
    sys.exit(1)
print("  ok     ha-docker.sh: every tr set keeps its - first, last or inside a letter/digit range")
print("alles ok")
