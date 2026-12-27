"""Whole-service search of the test house (dev/casora_mock/medien.py search and SEARCH, entity.py async_search_media).

  uv run --python 3.14 --with homeassistant python dev/unit/mock_media_search_test.py

@ha-venv: the gate runs this with the Python of tools/ha-venv.sh.
"""
import sys
import unittest
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from homeassistant.components.media_player import BrowseMedia, MediaPlayerEntityFeature  # noqa: E402

from dev.casora_mock import medien  # noqa: E402


class MediaSearchTest(unittest.TestCase):
    def test_results_have_the_classes_music_assistant_sends(self):
        hits = medien.search("ruhig")
        self.assertEqual([h["media_class"] for h in hits],
                         ["album", "track", "artist", "playlist", "podcast", "music", "directory"])
        self.assertEqual({h["media_content_type"] for h in hits}, {"music"})

    def test_every_word_must_match_and_no_match_is_empty(self):
        self.assertEqual([h["title"] for h in medien.search("RUHIG  abende")], ["Ruhige Abende"])
        self.assertEqual(medien.search("xyz"), [])

    def test_results_are_browse_items(self):
        for hit in medien.search("ruhig"):
            BrowseMedia(**hit)

    def test_album_result_opens_in_the_library(self):
        album = next(h for h in medien.search("ruhig") if h["media_class"] == "album")
        self.assertIsNotNone(medien.library(album["media_content_id"]))

    def test_only_the_office_speaker_searches(self):
        now = datetime.now(timezone.utc)
        players = {e["entity_id"]: e["attributes"]["supported_features"]
                   for e in medien.extra(now)["entities"] if e["entity_id"].startswith("media_player.")}
        search_bit = MediaPlayerEntityFeature.SEARCH_MEDIA.value
        self.assertEqual(
            sorted(eid for eid, f in players.items() if f & search_bit),
            [f"media_player.{medien.SEARCH}"])
        bad = players[f"media_player.{medien.LIBRARY}"]
        self.assertFalse(bad & search_bit, "the bathroom speaker keeps its search field as a list filter")
        self.assertTrue(players[f"media_player.{medien.SEARCH}"] & medien.LIBRARY_FEATURES == medien.LIBRARY_FEATURES)


if __name__ == "__main__":
    unittest.main()
