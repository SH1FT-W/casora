"""The test player's song length and seek (dev/casora_mock/medien.py, used by entity.py) without a running HA.

  uv run --python 3.14 --with homeassistant python dev/unit/mock_media_test.py

@ha-venv: the gate runs this with the Python of tools/ha-venv.sh.

1. A song started on the library player has its length (media_duration), position 0 and a time stamp; the library
   player supports the seek bit.
2. A seek sets the position and its time stamp; a position before the start counts as 0.
3. A station (radio, media type "channel") has no length and no position: the attributes of the last song are dropped.
4. Pause keeps the position reached; play runs on from it with a new time stamp.
"""

from __future__ import annotations

import os
import sys
import unittest
from datetime import datetime, timedelta, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "dev"))

from casora_mock import medien  # noqa: E402

SEEK = 2
NOW = datetime(2026, 12, 25, 12, 0, tzinfo=timezone.utc)


class MediaSeekTest(unittest.TestCase):
    def test_song_has_length_and_position_zero(self):
        attrs = medien.song_attrs(NOW)
        self.assertEqual(attrs["media_duration"], medien.LIBRARY_SONG_LENGTH)
        self.assertEqual(attrs["media_position"], 0)
        self.assertEqual(datetime.fromisoformat(attrs["media_position_updated_at"]), NOW)

    def test_only_the_speaker_with_a_song_position_advertises_seek(self):
        players = {e["entity_id"]: e["attributes"]["supported_features"]
                   for e in medien.extra(NOW)["entities"] if e["entity_id"].startswith("media_player.")}
        self.assertTrue(players[f"media_player.{medien.LIBRARY}"] & SEEK)
        self.assertFalse(players[f"media_player.{medien.SEARCH}"] & SEEK)

    def test_seek_sets_position_and_its_stamp(self):
        later = NOW + timedelta(seconds=5)
        attrs = medien.seek_attrs(107.4, later)
        self.assertEqual(attrs["media_position"], 107.4)
        self.assertEqual(datetime.fromisoformat(attrs["media_position_updated_at"]), later)

    def test_seek_before_the_start_is_zero(self):
        self.assertEqual(medien.seek_attrs(-5, NOW)["media_position"], 0)


class StationAndPauseTest(unittest.TestCase):
    def test_station_has_no_length_and_drops_the_song_attributes(self):
        attrs, drop = medien.start_attrs("channel", NOW)
        self.assertEqual(attrs, {})
        self.assertIn("media_duration", drop)
        self.assertIn("media_position", drop)

    def test_song_keeps_its_length(self):
        attrs, drop = medien.start_attrs("track", NOW)
        self.assertEqual(attrs["media_duration"], medien.LIBRARY_SONG_LENGTH)
        self.assertEqual(drop, ())

    def test_pause_keeps_the_position_reached(self):
        song = {"media_position": 0, "media_position_updated_at": NOW.isoformat()}
        attrs = medien.pause_attrs(song, "playing", NOW + timedelta(seconds=37))
        self.assertEqual(attrs["media_position"], 37)
        self.assertEqual(datetime.fromisoformat(attrs["media_position_updated_at"]), NOW + timedelta(seconds=37))

    def test_pause_while_paused_keeps_the_position(self):
        paused = {"media_position": 12, "media_position_updated_at": NOW.isoformat()}
        self.assertEqual(medien.pause_attrs(paused, "paused", NOW + timedelta(seconds=50))["media_position"], 12)

    def test_pause_without_position_sets_nothing(self):
        self.assertEqual(medien.pause_attrs({}, "playing", NOW), {})

    def test_play_after_pause_stamps_now_and_keeps_the_position(self):
        paused = {"media_position": 37}
        attrs = medien.resume_attrs(paused, NOW + timedelta(seconds=90))
        self.assertEqual(datetime.fromisoformat(attrs["media_position_updated_at"]), NOW + timedelta(seconds=90))
        self.assertNotIn("media_position", attrs)


if __name__ == "__main__":
    unittest.main()
