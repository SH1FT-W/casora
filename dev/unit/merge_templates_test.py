"""tools/merge-templates.py merges the code blocks of the template source line by line (#264).

Code strings keep their newlines as backslash-n, so a whole code block is one line in
button_card_templates.json and plain git conflicts when two branches touch different lines of it. Checks a small
fixture (clean merge, real conflict), the opt-in through .gitattributes, and that split/join is lossless on the real
source. Needs git on the PATH.

  python3 dev/unit/merge_templates_test.py
"""
import importlib.util
import json
import os
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
DRIVER = os.path.join(ROOT, "tools", "merge-templates.py")
SOURCE = os.path.join(ROOT, "dashboards", "casora", "button_card_templates.json")
DRIVER_CMD = "python3 tools/merge-templates.py %O %A %B"
fails = []


def source(*lines):
    code = "[[[\n" + "".join(l + "\n" for l in lines) + "]]]"
    data = {"demo_tile": {"template": ["base"], "state_display": code}, "other": {"icon": "mdi:home"}}
    return json.dumps(data, ensure_ascii=False, indent=2) + "\n"


def write(path, text):
    with open(path, "w", encoding="utf-8", newline="") as f:
        f.write(text)


def read(path):
    with open(path, encoding="utf-8", newline="") as f:
        return f.read()


def three(tmp, base, ours, theirs):
    paths = [os.path.join(tmp, n) for n in ("base", "ours", "theirs")]
    for p, t in zip(paths, (base, ours, theirs)):
        write(p, t)
    return paths


def run_driver(base, ours, theirs):
    return subprocess.run([sys.executable, DRIVER, base, ours, theirs], capture_output=True, text=True).returncode


def plain(base, ours, theirs):
    return subprocess.run(["git", "merge-file", ours, base, theirs], capture_output=True, text=True).returncode


BASE = source("var a = 1;", "var b = 2;", "var c = 3;", "var d = 4;", "return a + b + c + d;")
OURS = source("var a = 1;", "var b = 20;", "var c = 3;", "var d = 4;", "return a + b + c + d;")
THEIRS = source("var a = 1;", "var b = 2;", "var c = 3;", "var d = 40;", "return a + b + c + d;")
MERGED = source("var a = 1;", "var b = 20;", "var c = 3;", "var d = 40;", "return a + b + c + d;")
CLASH = source("var a = 1;", "var b = 2;", "var c = 30;", "var d = 4;", "return a + b + c + d;")
CLASH2 = source("var a = 1;", "var b = 2;", "var c = 31;", "var d = 4;", "return a + b + c + d;")

with tempfile.TemporaryDirectory() as tmp:
    # 1. clean merge: different lines of one code block
    b, o, t = three(tmp, BASE, OURS, THEIRS)
    o_plain = os.path.join(tmp, "ours_plain")
    write(o_plain, OURS)
    if plain(b, o_plain, t) == 0:
        fails.append("fixture: plain git merge-file merges the clean case, so it proves nothing")
    rc = run_driver(b, o, t)
    if rc != 0:
        fails.append(f"clean merge: exit {rc}, expected 0")
    if read(o) != MERGED:
        fails.append("clean merge: output is not the expected file")
    try:
        json.loads(read(o))
    except ValueError as e:
        fails.append(f"clean merge: output is not valid JSON ({e})")

    # 2. real conflict: same code line on both sides
    b, o, t = three(tmp, BASE, CLASH, CLASH2)
    want_rc = plain(b, o, t)  # same paths: the markers carry the file names
    want = read(o)
    write(o, CLASH)
    rc = run_driver(b, o, t)
    if rc != 1 or want_rc != 1:
        fails.append(f"conflict: exit {rc} (plain git {want_rc}), expected 1")
    if read(o) != want:
        fails.append("conflict: output differs from plain git merge-file on the unsplit files")
    if "<<<<<<<" not in read(o):
        fails.append("conflict: no conflict markers in the output")

# 3. opt-in through git itself, with the .gitattributes line of this repo
with tempfile.TemporaryDirectory() as tmp:
    repo = os.path.join(tmp, "repo")
    os.makedirs(os.path.join(repo, "dashboards", "casora"))
    os.makedirs(os.path.join(repo, "tools"))
    shutil.copy(os.path.join(ROOT, ".gitattributes"), repo)
    shutil.copy(DRIVER, os.path.join(repo, "tools"))
    rel = os.path.join("dashboards", "casora", "button_card_templates.json")

    def git(*args, config=None, check=True):
        cmd = ["git", "-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "init.defaultBranch=main",
               "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null"]
        if config:
            cmd += ["-c", config]
        env = dict(os.environ, GIT_CONFIG_GLOBAL=os.devnull, GIT_CONFIG_SYSTEM=os.devnull)
        return subprocess.run(cmd + list(args), cwd=repo, capture_output=True, text=True, env=env, check=check)

    def commit_text(text, msg):
        write(os.path.join(repo, rel), text)
        git("add", "-A")
        git("commit", "-m", msg)

    git("init")
    commit_text(BASE, "base")
    git("checkout", "-b", "theirs")
    commit_text(THEIRS, "theirs")
    git("checkout", "main")
    commit_text(OURS, "ours")
    plain_merge = git("merge", "theirs", "-m", "merge", check=False)
    if plain_merge.returncode == 0:
        fails.append("opt-in: git merges without the config line, expected a conflict")
    git("merge", "--abort")
    driven = git("merge", "theirs", "-m", "merge", config="merge.casora-code.driver=" + DRIVER_CMD, check=False)
    if driven.returncode != 0 or read(os.path.join(repo, rel)) != MERGED:
        fails.append("opt-in: git merge with the config line is not clean: " + driven.stdout + driven.stderr)

# 4. the driver's split/join is lossless on the real source
spec = importlib.util.spec_from_file_location("merge_templates", DRIVER)
driver = importlib.util.module_from_spec(spec)
spec.loader.exec_module(driver)
with open(SOURCE, "rb") as f:
    text = f.read()
if driver.join(driver.split(text)) != text:
    fails.append("split/join changes " + os.path.relpath(SOURCE, ROOT))

if fails:
    for f in fails:
        print("✗ " + f)
    sys.exit(1)
print("  ok     template merge driver: clean merge, real conflict, opt-in, lossless split")
print("alles ok")
