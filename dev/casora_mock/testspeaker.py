"""A made-up speaker that is in Home Assistant twice: once as a Sonos player, once as a Music Assistant player.

Both devices carry the same speaker id (a made-up RINCON_ id), as a Sonos speaker does in Music Assistant before 2.11.
Now Playing and the media badge show it once (casora-core.js _casoraOneSpeaker). Both players are idle: nothing new
may play in the test house (see medien.py). Their attributes carry a title, so the media_play service makes them play
with one (entity.py MMedia keeps the attributes). Names made up.
"""
from __future__ import annotations

from .medien import SPEAKER_FEATURES

BASE = "testbox"
RINCON = "RINCON_00000000000101400"
GROUPING = 524288  # the test speaker does not join other speakers
FEATURES = SPEAKER_FEATURES & ~GROUPING


def _ent(eid, name, dev):
    a = {"friendly_name": name, "device_class": "speaker", "supported_features": FEATURES, "volume_level": 0.2,
         "is_volume_muted": False, "group_members": [eid], "media_content_type": "music", "media_title": "Testbox Lied",
         "media_artist": "Testband", "media_duration": 214, "media_position": 0}
    return {"entity_id": eid, "state": "idle", "attributes": a, "platform": "casora_mock", "device": dev, "area": None,
            "original_name": name, "name": None, "icon": None, "device_class": "speaker", "unit": None, "hidden": False,
            "translation_key": None, "entity_category": None}


def extra(now) -> dict:
    sonos, ma = f"{BASE}_sonos", f"{BASE}_ma"
    return {
        "devices": [
            {"key": sonos, "name": "Testbox Sonos", "manufacturer": "Sonos", "model": "Testbox", "area": None,
             "identifiers": [["sonos", RINCON]]},
            {"key": ma, "name": "Testbox Music Assistant", "manufacturer": "Sonos", "model": "Testbox", "area": None,
             "identifiers": [["music_assistant", RINCON]]},
        ],
        "entities": [
            _ent(f"media_player.{BASE}_sonos", "Testbox Sonos", sonos),
            _ent(f"media_player.{BASE}_music_assistant", "Testbox Music Assistant", ma),
        ],
    }
