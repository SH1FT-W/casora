"""Phone detection on the User-Agent header (assets.is_phone) without a running HA.

  uv run --python 3.14 --with homeassistant python dev/unit/phone_ua_test.py

The header comes from unauthenticated requests (CasoraAssetsView has requires_auth = False), so the
check must stay linear: the former regex "Android.*Mobile|Mobile.*Android" took quadratic time on
"android" repeated without "mobile" (CodeQL py/polynomial-redos). Results for real UAs stay as before.
"""

from __future__ import annotations

import os
import re
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, ROOT)

from custom_components.casora import assets as A  # noqa: E402

# Former behaviour as reference for the result table.
OLD_RE = re.compile(r"iPhone|iPod|Android.*Mobile|Mobile.*Android", re.I)
# Before the fix only PHONE_RE existed; then the test measures that one (and fails on time).
is_phone = getattr(A, "is_phone", None) or (lambda ua: bool(A.PHONE_RE.search(ua)))

fails = 0


def check(label, ok, info=None):
    global fails
    print(("  ok     " if ok else "  FEHLER ") + label + ("" if ok or info is None else f" – {info}"))
    if not ok:
        fails += 1


UAS = {
    "iPhone Safari": ("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 "
                      "(KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1", True),
    "iPod": ("Mozilla/5.0 (iPod touch; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15 "
             "(KHTML, like Gecko) Version/15.0 Mobile/15E148 Safari/604.1", True),
    "HA Companion iOS": ("Home Assistant/2026.11 (io.robbie.HomeAssistant; build:2026.1234; iOS 18.1.0) "
                         "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 "
                         "(KHTML, like Gecko) Mobile/15E148", True),
    "iPad Safari": ("Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) "
                    "Version/18.1 Mobile/15E148 Safari/604.1", False),
    "iPadOS desktop mode": ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 "
                            "(KHTML, like Gecko) Version/18.1 Safari/605.1.15", False),
    "Android phone Chrome": ("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) "
                             "Chrome/131.0.0.0 Mobile Safari/537.36", True),
    "Android phone Firefox": ("Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0", True),
    "Android tablet Chrome": ("Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) "
                              "Chrome/131.0.0.0 Safari/537.36", False),
    "Android tablet Firefox": ("Mozilla/5.0 (Android 14; Tablet; rv:133.0) Gecko/133.0 Firefox/133.0", False),
    "Windows Edge": ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) "
                     "Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0", False),
    "Linux Firefox": ("Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0", False),
    "empty": ("", False),
    "lowercase iphone": ("some-client iphone", True),
}

for label, (ua, want) in UAS.items():
    got = is_phone(ua)
    check(f"{label}: phone={want}", got == want, got)
    check(f"{label}: same as the former regex", got == bool(OLD_RE.search(ua)), got)

# 140,000 characters: the quadratic regex needs seconds here, a linear check well under a millisecond.
for label, ua in (("'android' * 20000 without 'mobile'", "android" * 20000),
                  ("'mobile' * 20000 without 'android'", "mobile" * 20000)):
    t = time.perf_counter()
    got = is_phone(ua)
    took = time.perf_counter() - t
    check(f"{label}: not a phone", got is False, got)
    check(f"{label}: under 0.2 s", took < 0.2, f"{took:.2f} s")

print("FEHLER" if fails else "ok", f"({fails} Fehler)" if fails else "")
sys.exit(1 if fails else 0)
