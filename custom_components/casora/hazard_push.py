"""Critical push when a hazard detector goes off (smoke, gas, CO, water, alarm panel), issue #377.

Only active when recipients (notify services) are picked in the Casora options (OPT_HAZARD_PUSH,
Studio > Settings > Bell & messages); default: none.

Watched: binary_sensor with device_class smoke, gas, carbon_monoxide, moisture or tamper (tamper: no critical alert) ("on" = detected)
and every alarm_control_panel ("triggered" = alarm).

  Alarm      right away, as a critical alert (iOS: interruption-level critical with critical sound,
             Android: alarm_stream channel, priority high, ttl 0). One per episode, no repeats.
  All-clear  a normal push with the same tag (replaces the alarm on the lock screen), once the
             detector has been back to normal for FLAP (1 min). Going off again within that minute
             continues the same episode: no second alarm, no all-clear in between.

Restarts: an alarm needs a known normal state before ("off", or for a panel any state but
"triggered"). unavailable/unknown are not a state of the detector, so they neither start nor end an
episode. The last known state of every detector and the open episodes are kept in the store, so a
detector that was already on before a restart stays silent, one that was off and is on after the
restart alarms, and an episode that ended while Home Assistant was down gets its all-clear.

Past alarms (with or without recipients): the last ENDED_MAX that ended within ENDED_KEEP, for the bell of every
browser (casora/past_alarms/subscribe) - a browser alone knows only the alarms it was open for.
"""

from __future__ import annotations

import hashlib
import logging
from datetime import datetime, timedelta
from typing import Any

import voluptuous as vol

from homeassistant.auth.permissions.const import POLICY_READ
from homeassistant.components import websocket_api
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import EVENT_STATE_CHANGED, STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import Event, HomeAssistant, State, callback
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_connect, async_dispatcher_send
from homeassistant.helpers.event import async_call_later
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)

OPT_HAZARD_PUSH = "gefahr_push"
STORE_KEY = f"{DOMAIN}.hazard_push"
FLAP = timedelta(minutes=1)
ENDED_MAX = 20
ENDED_KEEP = timedelta(days=30)
SIGNAL_ENDED = "casora_past_alarms_changed"
CLASSES = {"smoke": "smoke", "gas": "gas", "carbon_monoxide": "co", "moisture": "water",
           "tamper": "tamper"}
KINDS = (*CLASSES.values(), "alarm")
NOT_A_STATE = (STATE_UNAVAILABLE, STATE_UNKNOWN, None)

# kind: (alarm title, all-clear title); "span": all-clear message with detector name and times.
TEXT = {
    "de": {"smoke": ("Rauch erkannt: {n}", "Rauch vorbei: {n}"),
           "gas": ("Gas erkannt: {n}", "Gas vorbei: {n}"),
           "co": ("Kohlenmonoxid erkannt: {n}", "Kohlenmonoxid vorbei: {n}"),
           "water": ("Wasser erkannt: {n}", "Wieder trocken: {n}"),
           "tamper": ("Manipulation erkannt: {n}", "Manipulation vorbei: {n}"),
           "alarm": ("Alarm ausgelöst: {n}", "Alarm vorbei: {n}"),
           "span": "{d}, {a} bis {b}"},
    "en": {"smoke": ("Smoke detected: {n}", "Smoke cleared: {n}"),
           "gas": ("Gas detected: {n}", "Gas cleared: {n}"),
           "co": ("Carbon monoxide detected: {n}", "Carbon monoxide cleared: {n}"),
           "water": ("Water detected: {n}", "Dry again: {n}"),
           "tamper": ("Tampering detected: {n}", "Tampering over: {n}"),
           "alarm": ("Alarm triggered: {n}", "Alarm over: {n}"),
           "span": "{d}, {a} to {b}"},
    "es": {"smoke": ("Humo detectado: {n}", "Fin del humo: {n}"),
           "gas": ("Gas detectado: {n}", "Fin del gas: {n}"),
           "co": ("Monóxido de carbono detectado: {n}", "Fin del monóxido de carbono: {n}"),
           "water": ("Agua detectada: {n}", "Seco de nuevo: {n}"),
           "tamper": ("Manipulación detectada: {n}", "Fin de la manipulación: {n}"),
           "alarm": ("Alarma activada: {n}", "Fin de la alarma: {n}"),
           "span": "{d}, de {a} a {b}"},
    "fr": {"smoke": ("Fumée détectée : {n}", "Fin de la fumée : {n}"),
           "gas": ("Gaz détecté : {n}", "Fin du gaz : {n}"),
           "co": ("Monoxyde de carbone détecté : {n}", "Fin du monoxyde de carbone : {n}"),
           "water": ("Eau détectée : {n}", "De nouveau sec : {n}"),
           "tamper": ("Sabotage détecté : {n}", "Fin du sabotage : {n}"),
           "alarm": ("Alarme déclenchée : {n}", "Fin de l'alarme : {n}"),
           "span": "{d}, de {a} à {b}"},
    "it": {"smoke": ("Fumo rilevato: {n}", "Fumo cessato: {n}"),
           "gas": ("Gas rilevato: {n}", "Gas cessato: {n}"),
           "co": ("Monossido di carbonio rilevato: {n}", "Monossido di carbonio cessato: {n}"),
           "water": ("Acqua rilevata: {n}", "Di nuovo asciutto: {n}"),
           "tamper": ("Manomissione rilevata: {n}", "Manomissione cessata: {n}"),
           "alarm": ("Allarme scattato: {n}", "Allarme cessato: {n}"),
           "span": "{d}, dalle {a} alle {b}"},
    "nl": {"smoke": ("Rook gedetecteerd: {n}", "Rook voorbij: {n}"),
           "gas": ("Gas gedetecteerd: {n}", "Gas voorbij: {n}"),
           "co": ("Koolmonoxide gedetecteerd: {n}", "Koolmonoxide voorbij: {n}"),
           "water": ("Water gedetecteerd: {n}", "Weer droog: {n}"),
           "tamper": ("Sabotage gedetecteerd: {n}", "Sabotage voorbij: {n}"),
           "alarm": ("Alarm afgegaan: {n}", "Alarm voorbij: {n}"),
           "span": "{d}, {a} tot {b}"},
    "pl": {"smoke": ("Wykryto dym: {n}", "Koniec dymu: {n}"),
           "gas": ("Wykryto gaz: {n}", "Koniec gazu: {n}"),
           "co": ("Wykryto tlenek węgla: {n}", "Koniec tlenku węgla: {n}"),
           "water": ("Wykryto wodę: {n}", "Znów sucho: {n}"),
           "tamper": ("Wykryto sabotaż: {n}", "Koniec sabotażu: {n}"),
           "alarm": ("Alarm włączony: {n}", "Koniec alarmu: {n}"),
           "span": "{d}, od {a} do {b}"},
    "pt": {"smoke": ("Fumo detetado: {n}", "Fim do fumo: {n}"),
           "gas": ("Gás detetado: {n}", "Fim do gás: {n}"),
           "co": ("Monóxido de carbono detetado: {n}", "Fim do monóxido de carbono: {n}"),
           "water": ("Água detetada: {n}", "Seco outra vez: {n}"),
           "tamper": ("Adulteração detetada: {n}", "Fim da adulteração: {n}"),
           "alarm": ("Alarme disparado: {n}", "Fim do alarme: {n}"),
           "span": "{d}, das {a} às {b}"},
    "nb": {"smoke": ("Røyk oppdaget: {n}", "Røyk over: {n}"),
           "gas": ("Gass oppdaget: {n}", "Gass over: {n}"),
           "co": ("Karbonmonoksid oppdaget: {n}", "Karbonmonoksid over: {n}"),
           "water": ("Vann oppdaget: {n}", "Tørt igjen: {n}"),
           "tamper": ("Sabotasje oppdaget: {n}", "Sabotasje over: {n}"),
           "alarm": ("Alarm utløst: {n}", "Alarm over: {n}"),
           "span": "{d}, {a} til {b}"},
    "sk": {"smoke": ("Zistený dym: {n}", "Dym už nie je: {n}"),
           "gas": ("Zistený plyn: {n}", "Plyn už nie je: {n}"),
           "co": ("Zistený oxid uhoľnatý: {n}", "Oxid uhoľnatý už nie je: {n}"),
           "water": ("Zistená voda: {n}", "Znova sucho: {n}"),
           "tamper": ("Zistená manipulácia: {n}", "Manipulácia skončila: {n}"),
           "alarm": ("Spustil sa alarm: {n}", "Alarm skončil: {n}"),
           "span": "{d}, od {a} do {b}"},
}


def hazard_kind(state: State | None) -> str | None:
    """smoke/gas/co/water/alarm for a watched entity, else None."""
    if state is None:
        return None
    domain = state.entity_id.split(".", 1)[0]
    if domain == "alarm_control_panel":
        return "alarm"
    if domain == "binary_sensor":
        return CLASSES.get(state.attributes.get("device_class"))
    return None


def is_active(state: State) -> bool:
    if state.entity_id.startswith("alarm_control_panel."):
        return state.state == "triggered"
    return state.state == "on"


def _tag(entity_id: str) -> str:
    # apns-collapse-id allows 64 bytes at most; entity ids can be longer.
    return "casora-gefahr-" + hashlib.sha1(entity_id.encode()).hexdigest()[:12]


class HazardPush:
    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        self.hass, self.entry = hass, entry
        self.store: Store = Store(hass, 1, STORE_KEY)
        # Last known real state per detector: True = active, False = normal.
        self.known: dict[str, bool] = {}
        # Open episodes: entity_id -> {"start": iso, "end": iso | None, "kind": str}.
        self.episodes: dict[str, dict[str, Any]] = {}
        # Alarms that are over, newest first: {"entity": id, "kind": str, "start": iso, "end": iso}.
        self.ended: list[dict[str, Any]] = []
        self._clear_timers: dict[str, Any] = {}
        self._unsubs: list = []
        self.loaded = False

    @property
    def targets(self) -> list[str]:
        return [t.removeprefix("notify.") for t in self.entry.options.get(OPT_HAZARD_PUSH) or []]

    async def async_start(self) -> None:
        raw = await self.store.async_load() or {}
        self.known = {str(k): bool(v) for k, v in (raw.get("known") or {}).items()}
        self.episodes = {str(k): dict(v) for k, v in (raw.get("episodes") or {}).items() if isinstance(v, dict)}
        self.ended = [dict(x) for x in raw.get("ended") or [] if isinstance(x, dict) and x.get("entity") and x.get("end")]
        self.loaded = True

        @callback
        def _filter(event_data: dict) -> bool:
            eid = str(event_data.get("entity_id") or "")
            return eid.startswith(("binary_sensor.", "alarm_control_panel."))

        @callback
        def _changed(event: Event) -> None:
            new = event.data.get("new_state")
            if new is not None:
                self.observe(new)

        self._unsubs.append(self.hass.bus.async_listen(EVENT_STATE_CHANGED, _changed, event_filter=_filter))

        # Once started: compare every detector with the state before the restart.
        @callback
        def _started(_hass: HomeAssistant) -> None:
            for st in [*self.hass.states.async_all("binary_sensor"), *self.hass.states.async_all("alarm_control_panel")]:
                self.observe(st)

        self._unsubs.append(async_at_started(self.hass, _started))

    @callback
    def stop(self) -> None:
        while self._unsubs:
            unsub = self._unsubs.pop()
            try:
                unsub()
            except Exception:  # noqa: BLE001 - already unsubscribed
                pass
        for cancel in self._clear_timers.values():
            cancel()
        self._clear_timers.clear()

    def _save(self) -> None:
        self.store.async_delay_save(lambda: {"known": dict(self.known), "episodes": dict(self.episodes),
                                             "ended": list(self.ended)}, 1)

    @callback
    def observe(self, state: State) -> None:
        """Feed one state; starts or ends episodes."""
        kind = hazard_kind(state)
        if kind is None or not self.loaded or state.state in NOT_A_STATE:
            return
        eid = state.entity_id
        active = is_active(state)
        before = self.known.get(eid)
        if before is not active:
            self.known[eid] = active
            self._save()
        now = dt_util.utcnow()
        ep = self.episodes.get(eid)
        if active:
            if ep is not None:
                # Back on within FLAP after going off: the same episode continues.
                if ep.get("end"):
                    ep["end"] = None
                    self._cancel_clear(eid)
                    self._save()
                return
            if before is not False:
                return  # unknown before (first sight, e.g. new install) or already on: no alarm
            self.episodes[eid] = {"start": state.last_changed.isoformat(), "end": None, "kind": kind}
            self._save()
            self._send_alarm(state, kind)
            return
        if ep is None:
            return
        if not ep.get("end"):
            # The state's own time (an alarm that ended while Home Assistant was down: its first state after the start).
            ep["end"] = state.last_changed.isoformat()
            self._save()
        end = dt_util.parse_datetime(ep["end"]) or now
        self._schedule_clear(eid, max(0.0, (end + FLAP - now).total_seconds()))

    def _cancel_clear(self, eid: str) -> None:
        cancel = self._clear_timers.pop(eid, None)
        if cancel:
            cancel()

    def _schedule_clear(self, eid: str, delay: float) -> None:
        self._cancel_clear(eid)

        @callback
        def _due(_now: datetime) -> None:
            self._clear_timers.pop(eid, None)
            ep = self.episodes.get(eid)
            if not ep or not ep.get("end"):
                return
            self.episodes.pop(eid, None)
            self._remember(eid, ep)
            self._save()
            self._send_clear(eid, ep)

        self._clear_timers[eid] = async_call_later(self.hass, delay, _due)

    @callback
    def _remember(self, eid: str, ep: dict[str, Any]) -> None:
        self.ended.insert(0, {"entity": eid, "kind": ep.get("kind"), "start": ep.get("start"), "end": ep.get("end")})
        self.ended = self.past()
        async_dispatcher_send(self.hass, SIGNAL_ENDED)

    def past(self) -> list[dict[str, Any]]:
        """The alarms that are over, newest first, without the ones older than ENDED_KEEP."""
        since = dt_util.utcnow() - ENDED_KEEP

        def fresh(x: dict[str, Any]) -> bool:
            end = dt_util.parse_datetime(str(x.get("end") or ""))
            return end is not None and end > since

        return [x for x in self.ended if fresh(x)][:ENDED_MAX]

    # ── Texts ──────────────────────────────────────────────────────────────
    def _lang(self) -> dict:
        code = str(self.hass.config.language or "")[:2]
        return TEXT.get(code, TEXT["en"])

    def _place(self, eid: str, state: State | None) -> str:
        """Area of the entity (or its device), else the device name, else the entity's name."""
        ent = er.async_get(self.hass).async_get(eid)
        dev = dr.async_get(self.hass).async_get(ent.device_id) if ent and ent.device_id else None
        area_id = (ent.area_id if ent else None) or (dev.area_id if dev else None)
        area = ar.async_get(self.hass).async_get_area(area_id) if area_id else None
        if area:
            return area.name
        if dev and (dev.name_by_user or dev.name):
            return dev.name_by_user or dev.name
        return self._name(eid, state)

    def _name(self, eid: str, state: State | None) -> str:
        return (state.attributes.get("friendly_name") if state else None) or eid

    def _url(self) -> str:
        # Tap target: Casora's phone dashboard as found by the Live Activities (live_activity.py), else home.
        live = self.hass.data.get(DOMAIN, {}).get("live")
        return getattr(live, "url", None) or "/"

    def _data(self, eid: str) -> dict[str, Any]:
        tag, url = _tag(eid), self._url()
        return {"tag": tag, "group": "casora-gefahr", "url": url, "clickAction": url,
                "apns_headers": {"apns-collapse-id": tag}}

    @callback
    def _send_alarm(self, state: State, kind: str) -> None:
        if not self.targets:
            return
        t = self._lang()
        title = t[kind][0].format(n=self._place(state.entity_id, state))
        data = self._data(state.entity_id)
        if kind == "tamper":
            # Somebody at the doorbell or a sensor (#369): soon, but not through silent mode at full volume.
            data.update({"push": {"interruption-level": "time-sensitive"}, "ttl": 0, "priority": "high"})
        else:
            data.update({"push": {"interruption-level": "critical",
                                  "sound": {"name": "default", "critical": 1, "volume": 1.0}},
                         "ttl": 0, "priority": "high", "channel": "alarm_stream"})
        self.hass.async_create_task(self._send(title, self._name(state.entity_id, state), data), eager_start=False)

    @callback
    def _send_clear(self, eid: str, ep: dict[str, Any]) -> None:
        if not self.targets:
            return
        state = self.hass.states.get(eid)
        t = self._lang()
        kind = ep.get("kind") if ep.get("kind") in KINDS else "alarm"

        def hhmm(iso: str | None) -> str:
            when = dt_util.parse_datetime(iso or "") or dt_util.utcnow()
            return dt_util.as_local(when).strftime("%H:%M")

        title = t[kind][1].format(n=self._place(eid, state))
        msg = t["span"].format(d=self._name(eid, state), a=hhmm(ep.get("start")), b=hhmm(ep.get("end")))
        self.hass.async_create_task(self._send(title, msg, self._data(eid)), eager_start=False)

    async def _send(self, title: str, msg: str, data: dict[str, Any]) -> None:
        for target in self.targets:
            try:
                await self.hass.services.async_call(
                    "notify", target, {"title": title, "message": msg, "data": data}, blocking=True)
            except Exception as err:  # noqa: BLE001 - one broken recipient must not stop the others
                _LOGGER.warning("Hazard push to notify.%s failed: %s", target, err)


@websocket_api.websocket_command({vol.Required("type"): "casora/past_alarms/subscribe"})
@callback
def ws_past_alarms(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Alarms that are over, now and after every change; only of entities the user may read."""

    @callback
    def send() -> None:
        push = hass.data.get(DOMAIN, {}).get("hazard_push")
        may = connection.user.permissions.check_entity
        rows = [x for x in (push.past() if push else []) if may(x["entity"], POLICY_READ)]
        connection.send_message(websocket_api.event_message(msg["id"], {"alarms": rows}))

    connection.subscriptions[msg["id"]] = async_dispatcher_connect(hass, SIGNAL_ENDED, send)
    connection.send_result(msg["id"])
    send()


async def async_start(hass: HomeAssistant, entry: ConfigEntry) -> HazardPush:
    push = HazardPush(hass, entry)
    await push.async_start()
    dom = hass.data.setdefault(DOMAIN, {})
    if not dom.get("past_alarms_ws"):
        websocket_api.async_register_command(hass, ws_past_alarms)
        dom["past_alarms_ws"] = True
    return push
