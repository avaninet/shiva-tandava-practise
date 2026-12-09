"""Regression checks for syllable strips across the full hymn."""
import json
import re
import unittest
from unittest.mock import Mock

import build


class RhythmTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.verses = json.loads((build.ROOT / "verses.json").read_text(encoding="utf-8"))

    def line(self, key):
        n = int(key[:-1])
        p = self.verses[n - 1]["padas"][build.LETTERS.index(key[-1])]
        text = p["iast"]
        return text, build.scan(text, n, key[-1])

    def test_all_strips(self):
        expected = {f"{n}{l}" for n in range(1, 18) for l in "abcd"}
        self.assertEqual(set(build.UNITS), expected)
        for n in range(1, 18):
            for letter in "abcd":
                key = f"{n}{letter}"
                with self.subTest(key=key):
                    text, readings = self.line(key)
                    html = build.rhythm_line(text, n, letter)
                    self.assertIn(f"Rhythm · {key}</summary>", html)
                    groups = html.split('class="unit-group">')[1:]
                    self.assertEqual([g.count('class="unit ') for g in groups],
                                     [3, 3, 3, 3, 2] if n == 17 else [2] * 8)
                    labels = re.findall(r'class="unit (heavy|light)"', html)
                    self.assertEqual("".join("G" if x == "heavy" else "L" for x in labels),
                                     "GGLGLLLGLLGLGG" if n == 17 else "LG" * 8)
                    self.assertEqual(html.count("data-why="), len(readings))
                    roman = re.findall(r'<span lang="sa-Latn">([^<]+)</span>', html)
                    deva = re.findall(r'<span lang="sa">([^<]+)</span>', html)
                    self.assertEqual(roman, build.UNITS[key])
                    self.assertEqual(deva, list(map(build.devanagari, roman)))
                    self.assertEqual("".join(roman), text.replace(" ", ""))
                    self.assertEqual("".join(deva), build.devanagari(text).replace(" ", ""))

    def test_explanations(self):
        examples = [
            ("1a", 1, "L", "short"), ("1a", 2, "G", "long"),
            ("1a", 6, "G", "j + j"), ("1d", 8, "G", "anusvāra"),
            ("1d", 12, "G", "visarga"), ("1d", 16, "G", "closes"),
            ("2a", 6, "G", "m + bh + r"), ("2d", 12, "G", "k + ṣ"),
            ("2d", 16, "G", "last syllable"), ("9a", 16, "G", "ā is long"),
            ("9c", 2, "G", "c + ch"), ("12a", 12, "G", "au is long"),
            ("12d", 6, "G", "across the word boundary (n + m)"),
            ("13d", 8, "G", "across the word boundary (n + k)"),
            ("16b", 2, "G", "across the word boundary (n + s + m)"),
            ("16b", 4, "G", "across the word boundary (n + b + r)"),
            ("11c", 2, "G", "d + dh"), ("11c", 6, "G", "d + dh + v"),
            ("11c", 16, "G", "last syllable"),
            ("17b", 11, "G", "across the word boundary (p + r)"),
            ("17c", 2, "G", "s + th"), ("17d", 4, "G", "ai is long"),
        ]
        for key, pos, kind, why in examples:
            with self.subTest(key=key, pos=pos):
                reading = self.line(key)[1][pos - 1]
                self.assertEqual(reading.kind, kind)
                self.assertIn(why, reading.reason)

    def test_short_vowels_at_pada_boundaries(self):
        clusters = {"3a": ("3b", "s + ph"), "3c": ("3d", "k + v"),
                    "5a": ("5b", "p + r"), "7c": ("7d", "p + r"),
                    "11c": ("11d", "dh + v")}
        isolated = {"2b", "2d", "3d", "4d", "7d"}
        endings = {key: self.line(key)[1][-1] for key in build.UNITS}
        self.assertEqual({k for k, w in endings.items() if "last syllable" in w.reason},
                         isolated | clusters.keys())
        for key in isolated | clusters.keys():
            with self.subTest(key=key):
                reading = endings[key]
                self.assertEqual(reading.kind, "G")
                self.assertEqual(reading.cluster, key in clusters)
                if key in clusters:
                    following, sounds = clusters[key]
                    self.assertIn(f"next pāda ({following})", reading.reason)
                    self.assertIn(f"({sounds})", reading.reason)
                    self.assertIn("alone", reading.reason)
                else:
                    self.assertNotIn("next pāda", reading.reason)

    def test_reject_split_conjunct_or_changed_text(self):
        text, _ = self.line("1a")
        for incorrect in (["laj", "ja"], ["la", "ja"], ["lajja"]):
            parts = list(build.UNITS["1a"])
            parts[5:7] = incorrect
            with self.assertRaisesRegex(ValueError, "boundaries at 1a"):
                build.validate_units(text, "1a", parts)

    def test_keep_word_final_consonants(self):
        self.assertEqual(build.UNITS["12d"][5:7], ["yan", "ma"])
        self.assertEqual(build.UNITS["13d"][7:9], ["ran", "ka"])
        self.assertEqual(build.UNITS["16b"][1:5], ["ṭhan", "sma", "ran", "bru"])
        text, _ = self.line("12d")
        parts = build.UNITS["12d"].copy()
        parts[5:7] = ["ya", "nma"]
        with self.assertRaisesRegex(ValueError, "boundaries at 12d"):
            build.validate_units(text, "12d", parts)

    def test_missing_or_duplicate_pada(self):
        path = Mock()
        source = (build.ROOT / "syllables.txt").read_text(encoding="utf-8")
        path.read_text.return_value = re.sub(r"(?m)^6c .*", "", source)
        with self.assertRaisesRegex(ValueError, "Missing .*6c"):
            build.read_units(path)
        path.read_text.return_value = source + "\n6c sa"
        with self.assertRaisesRegex(ValueError, "Duplicate .*6c"):
            build.read_units(path)

    def test_reject_wrong_weight(self):
        text, _ = self.line("1a")
        with self.assertRaisesRegex(ValueError, "metre at 1a"):
            build.scan(text.replace("ṭā", "ṭa"), 1, "a")
