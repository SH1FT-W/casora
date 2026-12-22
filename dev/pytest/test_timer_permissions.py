"""casora.set_timer / cancel_timer and the recipe's shopping list respect the entity permissions of the calling user.

  uv run --python 3.14 --with pytest-homeassistant-custom-component --with 'habluetooth==7.1.2' \
    pytest dev/pytest/test_timer_permissions.py -q

The timer switches later without a user, so Home Assistant cannot check it then: Casora checks when it is set.
"""

from __future__ import annotations

from types import SimpleNamespace
from unittest.mock import patch

import pytest

from homeassistant.core import Context, HomeAssistant, ServiceCall
from homeassistant.exceptions import Unauthorized

LAMP = "light.living_room"


async def _user(hass: HomeAssistant, control: bool):
    await hass.auth.async_create_user("Owner")  # the first user becomes the owner and may do everything
    group = "system-users" if control else "system-read-only"
    return await hass.auth.async_create_user("Test " + group, group_ids=[group])


async def _tracker(hass: HomeAssistant):
    from custom_components.casora.zeitschalter import TimerTracker  # noqa: PLC0415

    hass.states.async_set(LAMP, "on")
    tracker = TimerTracker(hass)
    await tracker.async_start()
    return tracker


async def _call(hass: HomeAssistant, service: str, context: Context, **data) -> None:
    await hass.services.async_call("casora", service, {"entity_id": LAMP, **data}, blocking=True, context=context)


async def test_read_only_user_cannot_set_or_cancel(hass: HomeAssistant) -> None:
    tracker = await _tracker(hass)
    context = Context(user_id=(await _user(hass, control=False)).id)
    try:
        with pytest.raises(Unauthorized):
            await _call(hass, "set_timer", context, minutes=5)
        assert tracker.timers == {}
        await _call(hass, "set_timer", Context(), minutes=5)
        before = dict(tracker.timers)
        with pytest.raises(Unauthorized):
            await _call(hass, "cancel_timer", context)
        assert tracker.timers == before != {}
    finally:
        tracker.stop()


@pytest.mark.parametrize("with_user", [True, False])
async def test_normal_user_and_automation_can(hass: HomeAssistant, with_user: bool) -> None:
    tracker = await _tracker(hass)
    context = Context(user_id=(await _user(hass, control=True)).id) if with_user else Context()
    try:
        await _call(hass, "set_timer", context, minutes=5)
        assert LAMP in tracker.timers
        await _call(hass, "cancel_timer", context)
        assert tracker.timers == {}
    finally:
        tracker.stop()


async def test_shopping_list_keeps_the_caller(hass: HomeAssistant) -> None:
    from custom_components.casora import ki  # noqa: PLC0415

    hass.states.async_set("sensor.recipe", "ok", {"zutaten": ["Milk"]})
    seen: list[Context] = []

    async def add_item(call: ServiceCall) -> None:
        seen.append(call.context)
        raise Unauthorized(context=call.context)

    hass.services.async_register("todo", "add_item", add_item)
    context = Context(user_id=(await _user(hass, control=False)).id)
    runner = SimpleNamespace(hass=hass, entry=None)
    with patch.object(ki, "_sensor_of", return_value="sensor.recipe"), \
            patch.object(ki, "recipe_list", return_value="todo.list"), pytest.raises(Unauthorized):
        await ki.KiRunner._recipe_list(runner, SimpleNamespace(context=context, data={}))
    assert [c.user_id for c in seen] == [context.user_id]
