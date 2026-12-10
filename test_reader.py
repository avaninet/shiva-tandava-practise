"""Regression checks for the standalone reader and its non-script fallback."""
from html.parser import HTMLParser
import unittest

import build


class Reader(HTMLParser):
    def __init__(self, page):
        super().__init__()
        self.ids = {}
        self.links = []
        self.references = set()
        self.share = []
        self.anchor = None
        self.in_summary = False
        self.interactive_lines = []
        self.feed(page)
        self.close()

    def handle_starttag(self, tag, attrs):
        attr = dict(attrs)
        if tag == "summary":
            self.in_summary = True
        if self.in_summary and "class" in attr and {"dev", "roman"} & set(attr["class"].split()):
            self.interactive_lines.append(attr)
        if "id" in attr:
            key = attr["id"]
            if key in self.ids:
                raise ValueError(f"Duplicate id {key}")
            self.ids[key] = attr
        for key in ("aria-controls", "aria-labelledby", "aria-describedby", "for"):
            self.references.update(attr.get(key, "").split())
        if tag == "a":
            self.anchor = (attr, [])
            self.links.append(self.anchor)
        if "data-share" in attr:
            self.share.append(attr["data-share"])

    def handle_endtag(self, tag):
        if tag == "summary":
            self.in_summary = False
        if tag == "a":
            self.anchor = None

    def handle_data(self, text):
        if self.anchor:
            self.anchor[1].append(text)


class ReaderTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.page = build.build()
        cls.reader = Reader(cls.page)

    def test_startup_order(self):
        markers = ["const companion =", "@font-face", "<body", "companion.startBody()",
                   "<header", "companion.startNavigation()", "<main", 'id="stanza-17"',
                   'document.body.classList.add("ready")']
        positions = [self.page.index(marker) for marker in markers]
        self.assertEqual(positions, sorted(positions))

    def test_native_targets_and_app_routes(self):
        ids = self.reader.ids
        self.assertFalse(self.reader.references - ids.keys())
        for route in ("guide", "about-content", *(f"verse-{n}" for n in range(1, 18))):
            self.assertNotIn(route, ids)
        native = [a["href"][1:] for a, _ in self.reader.links if "data-verse" in a]
        self.assertEqual(native, [f"stanza-{n}" for n in range(1, 18)])
        self.assertFalse(set(native + ["guide-start", "about-body", "full-title"]) - ids.keys())
        self.assertEqual(ids["resume"]["href"], "#stanza-1")

    def test_pada_links_and_transitions(self):
        expected = [f"{n}/{l}" for n in range(1, 18) for l in "abcd"]
        self.assertEqual(self.reader.share, expected)
        pairs = [(a["data-transition"], a["href"]) for a, _ in self.reader.links
                 if "data-transition" in a]
        self.assertEqual(pairs, [(str(n), f"#join/{n}/d") for n in range(1, 17)])

    def test_external_links(self):
        urls = []
        for attrs, label in self.reader.links:
            url = attrs.get("href", "")
            if not url.startswith(("http:", "https:")):
                self.assertNotIn("target", attrs)
                continue
            urls.append(url)
            with self.subTest(url=url):
                self.assertEqual(attrs.get("target"), "_blank")
                self.assertIn("noopener", attrs.get("rel", "").split())
                self.assertEqual("".join(label).count("(opens in a new tab)"), 1)
        self.assertEqual(urls.count(build.SOURCES["opensadhaka"][1]), 2)

    def test_selectable_lines_and_reader_controls(self):
        self.assertFalse(self.reader.interactive_lines)
        for panel in ("unpack", "rhythm-help", "more-help"):
            self.assertEqual(self.page.count(f'<button type="button" data-toggle="{panel}"'), 68)
        self.assertNotIn("reader-scope", self.reader.ids)
        self.assertNotIn('<span class="open-sign"', self.page)

    def test_practice_links_and_rating_shortcuts(self):
        targets = [f"#practise/{n}/{letter}" for n in range(1, 18) for letter in "abcd"]
        for view in ("single-practice", "full-practice"):
            self.assertEqual([attrs["href"] for attrs, _ in self.reader.links
                              if view in attrs.get("class", "").split()], targets)
        for button, key in (("mark-got", "G"), ("mark-again", "A")):
            self.assertEqual(self.reader.ids[button]["aria-keyshortcuts"], key)

    def test_component_language(self):
        for word in ("jala", "catvara", "agra", "gama", "mud"):
            self.assertGreater(self.page.count(f'<i lang="sa-Latn">{word}</i>'), 0)
        self.assertEqual(build.prose("mud"), "mud")
