"""Test repairs: HA repair issues on demand (#379), for the Updates popup's "Repairs" group.

Services (test only):
  casora_mock.repair_create  domain, issue_id, severity (critical|error|warning), translation_key,
                             translation_placeholders, issue_domain, learn_more_url, is_fixable, is_persistent
  casora_mock.repair_delete  domain, issue_id
  casora_mock.repair_ignore  domain, issue_id, ignore (bool) – like "Ignore" in HA's repairs dashboard

The issue is filed under the given domain (e.g. homeassistant_alerts with translation_key "alert", the way HA's
alerts file the orjson notice of #379), so its title comes from that integration's translations as in HA.
"""
from __future__ import annotations

import voluptuous as vol

from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.helpers import issue_registry as ir

DOMAIN = "casora_mock"
SEVERITY = {"critical": ir.IssueSeverity.CRITICAL, "error": ir.IssueSeverity.ERROR, "warning": ir.IssueSeverity.WARNING}


def setup(hass: HomeAssistant) -> None:
    async def create(call: ServiceCall) -> None:
        d = call.data
        ir.async_create_issue(
            hass, d["domain"], d["issue_id"],
            is_fixable=d.get("is_fixable", False),
            is_persistent=d.get("is_persistent", False),
            issue_domain=d.get("issue_domain"),
            learn_more_url=d.get("learn_more_url"),
            severity=SEVERITY[d.get("severity", "warning")],
            translation_key=d.get("translation_key") or d["issue_id"],
            translation_placeholders=d.get("translation_placeholders") or None,
        )

    async def delete(call: ServiceCall) -> None:
        ir.async_delete_issue(hass, call.data["domain"], call.data["issue_id"])

    async def ignore(call: ServiceCall) -> None:
        ir.async_ignore_issue(hass, call.data["domain"], call.data["issue_id"], call.data.get("ignore", True))

    key = {vol.Required("domain"): str, vol.Required("issue_id"): str}
    hass.services.async_register(DOMAIN, "repair_create", create, vol.Schema({
        **key,
        vol.Optional("severity", default="warning"): vol.In(list(SEVERITY)),
        vol.Optional("translation_key"): str,
        vol.Optional("translation_placeholders"): {str: str},
        vol.Optional("issue_domain"): str,
        vol.Optional("learn_more_url"): str,
        vol.Optional("is_fixable", default=False): bool,
        vol.Optional("is_persistent", default=False): bool,
    }))
    hass.services.async_register(DOMAIN, "repair_delete", delete, vol.Schema(key))
    hass.services.async_register(DOMAIN, "repair_ignore", ignore, vol.Schema({**key, vol.Optional("ignore", default=True): bool}))
