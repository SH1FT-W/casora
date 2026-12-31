"""Release notes for Home Assistant's own updates (Core, Supervisor, OS): update_notes.ha_repo/tidy_ha/split_mine/ha_notes.

  uv run --python 3.14 --with homeassistant python dev/unit/ha_update_notes_test.py

@ha-venv: needs the real homeassistant package (update_notes imports update's DATA_COMPONENT).

HA's hassio update entities have no release notes feature and no summary, their release_url is the blog: the updates
popup said "No release notes" (owner report 20.12.2026, Core 2026.12.2 → 2026.12.3). Casora reads their GitHub
releases instead. A local aiohttp server plays GitHub's API with the shape of a real patch release body (a change list
with author, PR and docs references, then a block of link definitions).
"""

from __future__ import annotations

import asyncio
import os
import sys
from types import SimpleNamespace

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, ROOT)

import aiohttp  # noqa: E402
from aiohttp import web  # noqa: E402

from custom_components.casora import update_notes, update_source  # noqa: E402

fails: list[str] = []


def check(name, cond, info=""):
    print(("ok   " if cond else "FAIL ") + name + ("" if cond else f"  {info}"))
    if not cond:
        fails.append(name)


BODY = """- Bump aioswitcher to 6.8.1 ([@thecode] - [#197797]) ([switcher_kis docs]) (dependency)
- Fix Emby entity name fallback ([@mezz64] - [#197002]) ([emby docs])
- Treat an unspecified ESPHome RF frequency range as any frequency ([@kbx81] - [#197459]) ([esphome docs])
- Pass the deep standby option to the Enigma2 device ([@varunbhandarii] - [#197416]) ([enigma2 docs])

[#197002]: https://github.com/home-assistant/core/pull/197002
[@mezz64]: https://github.com/mezz64
[emby docs]: https://www.home-assistant.io/integrations/emby/
"""
GH = [
    {"tag_name": "2027.1.0b0", "body": "- BETA", "draft": False, "prerelease": True},
    {"tag_name": "2026.12.3", "body": BODY, "draft": False},
    {"tag_name": "2026.12.2", "body": "- INSTALLED ([@x] - [#1]) ([emby docs])", "draft": False},
]
HITS = {"gh": 0}


def core(title="Home Assistant Core", frm="2026.12.2", to="2026.12.3"):
    return SimpleNamespace(entity_id="update.home_assistant_core_update", state="on", attributes={
        "title": title, "installed_version": frm, "latest_version": to, "supported_features": 1 + 2 + 4 + 8,
        "release_url": "https://www.home-assistant.io/latest-release-notes/", "release_summary": None})


async def main():
    async def gh(request):
        HITS["gh"] += 1
        return web.json_response(GH)

    app = web.Application()
    app.router.add_get("/repos/home-assistant/core/releases", gh)
    runner = web.AppRunner(app)
    await runner.setup()
    site = web.TCPSite(runner, "127.0.0.1", 0)
    await site.start()
    port = site._server.sockets[0].getsockname()[1]
    session = aiohttp.ClientSession()
    update_source.async_get_clientsession = lambda hass: session
    update_notes.async_get_clientsession = lambda hass: session
    update_source.GITHUB_REPOS = f"http://127.0.0.1:{port}/repos/"
    ent = core()
    states = SimpleNamespace(get=lambda eid: ent if eid == ent.entity_id else None)
    hass = SimpleNamespace(states=states, data={}, config=SimpleNamespace(language="en", components={"emby", "esphome.sensor", "update"}))
    try:
        # Pure pieces.
        check("ha_repo: Core, Supervisor, OS", [update_notes.ha_repo({"title": t}) for t in
              ("Home Assistant Core", "Home Assistant Supervisor", "Home Assistant Operating System", "FLODE", None)]
              == ["home-assistant/core", "home-assistant/supervisor", "home-assistant/operating-system", None, None])
        t = update_notes.tidy_ha(BODY)
        check("tidy: change lines stay", "- Fix Emby entity name fallback\n" in t + "\n" and "- Bump aioswitcher to 6.8.1" in t, t)
        check("tidy: no authors, PRs, docs, dependency mark, link list", not any(x in t for x in ("@", "#197", "docs]", "(dependency)", "https://")), t)
        mine, other = update_notes.split_mine(BODY, {"emby", "esphome"})
        check("split: your integrations first", mine.splitlines() == ["- Fix Emby entity name fallback",
              "- Treat an unspecified ESPHome RF frequency range as any frequency"], mine)
        check("split: the rest", "Bump aioswitcher" in other and "Enigma2" in other and "Emby" not in other, other)

        # The Operating System's and Supervisor's lists (GitHub sends CRLF): "* Text (#1, #2) [@bot[bot]](url), @name".
        t = update_notes.tidy_ha("* Linux: Update kernel (#5108, #5120) [@renovate[bot]](https://github.com/apps/renovate), @a-b\r\n"
                                 "* Update Dropbear (#5300) @sairon\r\n* Keep (2711) for user@host")
        check("tidy: OS list without PR numbers and authors",
              t.splitlines() == ["* Linux: Update kernel", "* Update Dropbear", "* Keep (2711) for user@host"], t)

        # The popup's request (casora/updates/notes → ha_notes).
        r = await update_notes.ha_notes(hass, ent.entity_id)
        check("ha_notes: the new release, your integrations first", "Emby" in r["mine"] and "ESPHome" in r["mine"], repr(r))
        check("ha_notes: installed release and beta left out", "INSTALLED" not in r["mine"] + r["other"] and "BETA" not in r["mine"] + r["other"], repr(r))
        check("ha_notes: version heading in the rest", "## 2026.12.3" in r["other"], r["other"])
        n = HITS["gh"]
        await update_notes.ha_notes(hass, ent.entity_id)
        check("ha_notes: cached per version pair", HITS["gh"] == n)
        check("ha_notes: other updates get nothing",
              await update_notes.ha_notes(hass, "update.flode") == {"mine": "", "other": ""})
        ent.attributes["title"] = "FLODE"
        hass.data.clear()
        check("ha_notes: not one of HA's own titles → nothing", await update_notes.ha_notes(hass, ent.entity_id) == {"mine": "", "other": ""})
        ent.attributes["title"] = "Home Assistant Core"

        # The AI update check (collect) gets the same notes, tidied.
        hass.data.clear()
        from homeassistant.components.update import DATA_COMPONENT
        hass.data[DATA_COMPONENT] = SimpleNamespace(get_entity=lambda eid: None)
        c = await update_notes.collect(hass, ent.entity_id)
        check("AI check: GitHub notes of Core, tidied", "Fix Emby entity name fallback" in c["text"] and "@mezz64" not in c["text"]
              and "home-assistant/core" in c["source"], repr(c)[:400])

        # Newer HA: the Operating System has the release notes feature, but its text is only a reboot notice.
        async def notice():
            return "<ha-alert alert-type='info'>A reboot is required.</ha-alert>\n"
        hass.data.clear()
        hass.data[DATA_COMPONENT] = SimpleNamespace(get_entity=lambda eid: SimpleNamespace(
            available=True, supported_features=27, async_release_notes=notice))
        c = await update_notes.collect(hass, ent.entity_id)
        check("AI check: a notice of HA's own update does not replace the changes", "Fix Emby entity name fallback" in c["text"]
              and c["text"].startswith("A reboot is required.") and "home-assistant/core" in c["source"], repr(c)[:400])
        ent.attributes["title"] = "FLODE"
        hass.data.pop("casora", None)
        c = await update_notes.collect(hass, ent.entity_id)
        check("AI check: other updates keep the entity's own notes", c["source"] == "release notes of the update entity", repr(c)[:400])
        ent.attributes["title"] = "Home Assistant Core"
    finally:
        await session.close()
        await runner.cleanup()


asyncio.run(main())
print(f"\n{len(fails)} Fehler" if fails else "alles ok")
sys.exit(1 if fails else 0)
