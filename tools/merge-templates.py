#!/usr/bin/env python3
"""Git merge driver: merge the code blocks of button_card_templates.json line by line (#264).

Code strings keep their newlines as backslash-n, so a whole code block is one line of the file and plain git
conflicts when two branches change different lines of it. This splits after every backslash-n, merges with
`git merge-file`, and joins again. The file format does not change. A real conflict gets the plain git markers
around the whole line.

Opt-in (.gitattributes names the driver, this line switches it on in your clone):

  git config merge.casora-code.driver "python3 tools/merge-templates.py %O %A %B"

Off again: git config --unset merge.casora-code.driver

Called by git with base, ours, theirs; the result goes into ours. Exit 0 = clean, 1 = conflict.
"""
import os
import subprocess
import sys
import tempfile


def split(text):
    return text.replace(b"\\n", b"\\n\n")


def join(text):
    return text.replace(b"\\n\n", b"\\n")


def read(path):
    with open(path, "rb") as f:
        return f.read()


def main(base, ours, theirs):
    with tempfile.TemporaryDirectory() as tmp:
        parts = []
        for name, path in (("ours", ours), ("base", base), ("theirs", theirs)):
            part = os.path.join(tmp, name)
            with open(part, "wb") as f:
                f.write(split(read(path)))
            parts.append(part)
        merged = subprocess.run(["git", "merge-file", "-p", *parts], capture_output=True)
    if merged.returncode == 0:
        with open(ours, "wb") as f:
            f.write(join(merged.stdout))
        return 0
    # Conflict: same result as git without the driver.
    subprocess.run(["git", "merge-file", ours, base, theirs])
    return 1


if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:4]))
