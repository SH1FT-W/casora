"""The template source keeps indent 2 after the phone room badges are derived into it.

  python3 dev/unit/template_source_format_test.py

build-templates.py and phone_room_badges.py write dashboards/casora/button_card_templates.json back after
derive(). Both used indent=1, so the first change to a casora_room badge row rewrote every line of the file.
Checked: the shared writer produces exactly json.dumps(obj, ensure_ascii=False, indent=2) + "\n", also for a
derived badge row, and the committed source already has that format.
"""
import json
import os
import sys
import tempfile
import unittest

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
sys.path.insert(0, os.path.join(ROOT, "tools"))
import phone_room_badges  # noqa: E402


def _dump(obj):
    return json.dumps(obj, ensure_ascii=False, indent=2) + "\n"


class TemplateSourceFormatTest(unittest.TestCase):
    def setUp(self):
        with open(phone_room_badges.SRC, encoding="utf-8") as fh:
            self.text = fh.read()
        self.data = json.loads(self.text)

    def test_committed_source_has_indent_2(self):
        self.assertEqual(self.text, _dump(self.data))

    def test_derived_badge_row_is_written_with_indent_2(self):
        row = self.data["casora_room"]["custom_fields"]["badges"]["card"]["cards"]
        row.append({"type": "custom:button-card", "template": "casora_badge_example", "name": "Küche"})
        self.assertTrue(phone_room_badges.derive(self.data))
        with tempfile.TemporaryDirectory() as tmp:
            copy = os.path.join(tmp, "button_card_templates.json")
            phone_room_badges.write_source(self.data, copy)
            with open(copy, encoding="utf-8") as fh:
                written = fh.read()
        self.assertEqual(written, _dump(self.data))


if __name__ == "__main__":
    unittest.main()
