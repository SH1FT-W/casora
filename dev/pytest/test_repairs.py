"""HA's repair issues in the dashboard's Updates popup (#379): casora/updates/repairs and open_repairs.

A user relied on Casora's Updates popup and did not see HA's repair "Update Home Assistant Core to address orjson
vulnerabilities" (homeassistant_alerts, severity warning). Real issue registry, Casora's websocket command.
"""

from __future__ import annotations

from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import issue_registry as ir
from homeassistant.setup import async_setup_component

from ha_common import MockConfigEntry


def _alert(hass, issue_id="orjson.markdown_homeassistant", severity=ir.IssueSeverity.WARNING, domain="homeassistant_alerts"):
    ir.async_create_issue(hass, domain, issue_id, is_fixable=False, issue_domain="homeassistant", severity=severity,
                          translation_key="alert", translation_placeholders={"title": "Update Core", "description": "x"})


async def test_open_repairs_order_and_filters(hass: HomeAssistant) -> None:
    from custom_components.casora.updates import open_repairs  # noqa: PLC0415

    assert open_repairs(hass) == []
    _alert(hass)
    _alert(hass, "db", ir.IssueSeverity.CRITICAL, domain="recorder")
    _alert(hass, "cfg", ir.IssueSeverity.ERROR, domain="demo")
    _alert(hass, "ignored")
    ir.async_ignore_issue(hass, "homeassistant_alerts", "ignored", True)
    got = open_repairs(hass)
    assert [(r["domain"], r["issue_id"], r["severity"]) for r in got] == [
        ("recorder", "db", "critical"), ("demo", "cfg", "error"),
        ("homeassistant_alerts", "orjson.markdown_homeassistant", "warning")]
    a = got[2]
    assert a["translation_key"] == "alert" and a["issue_domain"] == "homeassistant"
    assert a["translation_placeholders"] == {"title": "Update Core", "description": "x"}
    assert a["created"]


async def test_store_restart_issue_left_out_when_its_update_entity_exists(hass: HomeAssistant) -> None:
    """The popup shows that one as "Restart required" on the update's row already."""
    from custom_components.casora.updates import open_repairs  # noqa: PLC0415

    ir.async_create_issue(hass, "marketplace", "restart_required_111_tags/v1.0.0", is_fixable=True,
                          severity=ir.IssueSeverity.WARNING, translation_key="restart_required")
    assert [r["issue_id"] for r in open_repairs(hass)] == ["restart_required_111_tags/v1.0.0"]
    entry = MockConfigEntry(domain="store_marketplace", title="m", data={})
    entry.add_to_hass(hass)
    er.async_get(hass).async_get_or_create("update", "marketplace", "111", config_entry=entry)
    assert open_repairs(hass) == []


async def test_repairs_subscription(hass: HomeAssistant, hass_ws_client) -> None:
    from custom_components.casora import updates  # noqa: PLC0415

    assert await async_setup_component(hass, "websocket_api", {})
    updates.async_setup_updates(hass)
    client = await hass_ws_client(hass)
    await client.send_json({"id": 5, "type": "casora/updates/repairs"})
    assert (await client.receive_json())["success"]
    assert (await client.receive_json())["event"] == {"issues": []}
    _alert(hass)
    await hass.async_block_till_done()
    ev = (await client.receive_json())["event"]
    assert [r["issue_id"] for r in ev["issues"]] == ["orjson.markdown_homeassistant"]
    ir.async_delete_issue(hass, "homeassistant_alerts", "orjson.markdown_homeassistant")
    await hass.async_block_till_done()
    assert (await client.receive_json())["event"] == {"issues": []}


async def test_repairs_subscription_admins_only(hass: HomeAssistant, hass_ws_client, hass_read_only_access_token) -> None:
    """Like HA's repairs/list_issues: a non-admin gets an error (the dashboard does not ask then)."""
    from custom_components.casora import updates  # noqa: PLC0415

    assert await async_setup_component(hass, "websocket_api", {})
    updates.async_setup_updates(hass)
    client = await hass_ws_client(hass, hass_read_only_access_token)
    await client.send_json({"id": 6, "type": "casora/updates/repairs"})
    msg = await client.receive_json()
    assert not msg["success"] and msg["error"]["code"] == "unauthorized"
