"""Build the offline reader with Python 3. All practice text comes from verses.json."""
import argparse
import base64
import html
import json
import re
import string
import unicodedata
from pathlib import Path
from typing import NamedTuple

import tiruvasi

ROOT = Path(__file__).resolve().parent
SITE = "https://avaninet.github.io/shiva-tandava-practise/"
REPO = "https://github.com/avaninet/shiva-tandava-practise"
SHARE_TITLE = "Shiva Tandava Stotram · A recitation companion"
DESCRIPTION = ("Read all 17 stanzas in Devanagari and IAST with line-by-line English. "
               "Explore the rhythm, practise from memory and review the cards you marked Again.")
SHARE_ALT = ("Shiva Tandava Stotram — A recitation companion. A bronze ring of flames "
             "on a plinth, around a hand drum and a young crescent moon.")
LETTERS = "abcd"
RECORDING = "https://www.youtube.com/watch?v=u2f3oowGvuc"
SOURCES = {
    "base": ("17-stanza Wikisource text", "https://sa.wikisource.org/wiki/Special:PermanentLink/418608"),
    "parallel": ("16-stanza Wikisource text · archived 8 August 2026",
                 "https://web.archive.org/web/20260808070241/https://sa.wikisource.org/wiki/शिवताण्डवस्तोत्र"),
    "ratna": ("Bṛhatstotraratnākara · 1953 text", "https://sa.wikisource.org/wiki/Special:PermanentLink/320023"),
    "recording": ("Published lyrics on YouTube", RECORDING),
    "extended": ("Sanskrit Documents · extended text and metre", "https://sanskritdocuments.org/doc_shiva/shivtAND.html"),
    "mohan": ("Sanskrit Documents · word meanings and appendix", "https://sanskritdocuments.org/doc_shiva/shivTAND_meaning.html"),
    "opensadhaka": ("OpenSadhaka · Shiva Tandava Stotram, stanza 14 of the shorter edition",
                    "https://www.opensadhaka.com/stotras/shiva-tandava-stotram/verse-14"),
    "bhatia9": ("Kiran Bhatia · stanza 9", "https://www.vyakhya.org/sts-top/sts-vyakhya/sts-9/"),
    "markandeya": ("The Met · Mārkaṇḍeya", "https://www.metmuseum.org/art/collection/search/78266"),
    "daksha": ("The Met · Satī and Dakṣa", "https://www.metmuseum.org/art/collection/search/55034"),
    "andhaka": ("The Seven Mother Goddesses · Andhaka", "https://artsandculture.google.com/asset/the-seven-mother-goddesses-saptamatrika/OQH5DG9lnWkEEw"),
    "bhatia12": ("Kiran Bhatia · stanza 12", "https://www.vyakhya.org/sts-top/sts-vyakhya/sts-12/"),
    "bhatia14": ("Kiran Bhatia · stanza 14", "https://www.vyakhya.org/sts-top/sts-vyakhya/sts-14/"),
    "bhatia15": ("Kiran Bhatia · stanza 15", "https://www.vyakhya.org/sts-top/sts-vyakhya/sts-15/"),
    "scriptle": ("Scriptle · 15-stanza edition", "https://www.scriptle.org/t/shiva-tandava-stotram"),
    "shaivam": ("Shaivam · parallel readings", "https://shaivam.org/scripture/English-Script/1747/shiva-tandava-stotram/"),
    "tattvam": ("TATTVAM · 15-stanza interpretation", "https://tattvam.media/stotrams/shiva-tandava-stotram"),
    "sounds": ("Learn Sanskrit Online · sound system", "https://www.learnsanskrit.org/guide/sounds/the-sound-system/"),
    "nasals": ("Learn Sanskrit Online · anusvāra and visarga", "https://www.learnsanskrit.org/guide/core/anusvara-and-visarga/"),
    "sandhi": ("Learn Sanskrit Online · vowel sandhi", "https://www.learnsanskrit.org/references/sandhi/vowel/"),
    "syllables": ("Learn Sanskrit Online · syllables", "https://www.learnsanskrit.org/guide/core/syllables/"),
    "prosody": ("V. S. Apte · Sanskrit prosody", "https://www.sanskrit-lexicon.uni-koeln.de/scans/csldev/csldoc/build/dictionaries/prefaces/ap90app1.html"),
}
LICENSE = "https://creativecommons.org/licenses/by-sa/4.0/"
VOWELS = dict(zip("a ā i ī u ū ṛ ṝ ḷ e ai o au".split(), "अआइईउऊऋॠऌएऐओऔ"))
SIGNS = dict(zip(VOWELS, ["", *"ािीुूृॄॢेैोौ"]))
CONSONANTS = dict(zip(
    "k kh g gh ṅ c ch j jh ñ ṭ ṭh ḍ ḍh ṇ t th d dh n p ph b bh m y r l v ś ṣ s h".split(),
    "कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसह"))
OTHER = {"ṃ": "ं", "ḥ": "ः", "’": "ऽ", " ": " "}
TOKENS = re.compile("kh|gh|ch|jh|ṭh|ḍh|th|dh|ph|bh|ai|au|.")
esc = html.escape
BREAKS = {line.replace("|", ""): line for line in
          (ROOT / "breaks.txt").read_text(encoding="utf-8").splitlines() if line}

# Sanskrit terms in the commentary that have no distinguishing IAST marks.
SANSKRIT = set("""
adabhra adbhutam agarva aham akharva ambara anala andha andhaka antaka aravinda astu
asura avagraha avalambi avalambya ayam baddha bandhu bandhura bhaje bhaktim bhava
bhraman bhramat bhujam bruvan cakora candra cch ch chid cidambare citra dh dhagad
dhagaddhagad dhara dhur dhurandhara dhvanan dhvani digambare diganta drava durdhara
durmati eka eti etu eva evam gaja gajendra galat gale gatim gh gurau guru hara hare
havya hi imam indra iti jagad jagat jana jayatu jvalad jvalat kadamba kandhara krama
kuca lekha locana locano lola ma mada madhu mahendra makha mama manas mantra mantram
mauktika maula megha mukha na namat nibaddha nigumpha nilimpa nirbhara niruddha nityam
padam para patraka pra prabaddha prabandha prakalpana pralipta praphulla prati pravartayan
pravartita pura rasa ratha ratna ruci sadaiva sahasra samaya sambhrama sampade santati
siddhi siddhis sindhura smara sphurad sphurat sraj stha sthala su tad talpa tamas tanotu
tasya tri tripura tu tvac uccaran uktam uttama vaktra valambi vat vibhrama vicitra vilola
vilolalolalocano vimukta vimuktalolalocano vinirgamat vinirgamatkramasphurat vinodam
vrata yama yukta
""".split())
WORD = re.compile(r"[^\W\d_]+")


def prose(text, *, components=False):
    """Label Sanskrit for speech engines while retaining the author's plain text."""
    def mark(match):
        word = match.group()
        if (word.lower() in SANSKRIT or not word.isascii()
                or (components and word in {"jala", "catvara", "agra", "gama", "mud"})):
            return f'<i lang="sa-Latn">{word}</i>'
        return word

    return WORD.sub(mark, esc(text))


def styles():
    fonts = ROOT / "fonts"
    css = (ROOT / "companion.css").read_text(encoding="utf-8")
    for subset in ("deva", "latin", "latin-ext", "latin-italic", "latin-ext-italic"):
        filename = f"fonts/tiro-{subset}.woff2"
        data = (ROOT / filename).read_bytes()
        if css.count(filename) != 1 or not data.startswith(b"wOF2"):
            raise ValueError(f"Check font file and @font-face for {filename}")
        data = base64.b64encode(data).decode("ascii")
        css = css.replace(filename, "data:font/woff2;base64," + data)
    return "/*\n" + (fonts / "OFL.txt").read_text(encoding="utf-8") + "\n*/\n" + css


def devanagari(text):
    result = []
    pending = False
    for token in TOKENS.findall(unicodedata.normalize("NFC", text)):
        if token in VOWELS:
            result.append(SIGNS[token] if pending else VOWELS[token])
            pending = False
            continue
        if pending:
            result.append("्")
        pending = token in CONSONANTS
        result.append(CONSONANTS[token] if pending else OTHER[token])
    if pending:
        result.append("्")
    return "".join(result)


def link(key):
    name, url = SOURCES[key]
    return f'<a href="{esc(url)}">{esc(name)}</a>'


def external_links(page):
    """Apply the same new-tab notification to template and generated links."""
    def mark(match):
        attrs, body = match.groups()
        return (f'<a{attrs} target="_blank" rel="noopener">{body}'
                '<span class="sr-only"> (opens in a new tab)</span></a>')

    return re.sub(r'<a( [^>]*?href="https?://[^"]+"[^>]*)>(.*?)</a>', mark, page, flags=re.S)


def break_points(text):
    points = []
    for word in re.finditer(r"\S+", text):
        offset = word.start()
        for part in BREAKS.get(word.group(), word.group()).split("|")[:-1]:
            offset += len(part)
            points.append(offset)
    return points


def wrapped(text, points):
    return "<wbr>".join(esc(text[a:b]) for a, b in zip([0, *points], [*points, len(text)]))


def reading(text, points):
    # A word-final consonant can share an akṣara with the next word. Keep the
    # entire conjunct and vowel sign together when mapping a Roman break.
    dev = devanagari(text)
    dev_points = []
    for offset in points:
        while offset and text[offset - 1] not in "aāiīuūṛṝḷeoṃḥ":
            offset -= 1
        prefix = devanagari(text[:offset])
        if not prefix or not dev.startswith(prefix):
            raise ValueError(f"Unsafe Devanagari break in {text}")
        dev_points.append(len(prefix))
    return (f'<span class="dev" lang="sa">{wrapped(dev, dev_points)}</span>'
            f'<span class="roman" lang="sa-Latn">{wrapped(text, points)}</span>')


def read_units(path):
    units = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line or line.startswith("#"):
            continue
        key, *parts = line.split()
        if key in units or not re.fullmatch(r"(?:[1-9]|1[0-7])[a-d]", key):
            raise ValueError(f"Duplicate or invalid pāda in syllables.txt: {key}")
        units[key] = parts
    expected = {f"{n}{letter}" for n in range(1, 18) for letter in LETTERS}
    missing = expected - units.keys()
    if missing:
        raise ValueError(f"Missing pādas in syllables.txt: {', '.join(sorted(missing))}")
    return units


UNITS = read_units(ROOT / "syllables.txt")
LEGEND = '<span class="weight-key"><span>Light</span><span class="heavy">Heavy</span></span>'


class Weight(NamedTuple):
    kind: str
    reason: str
    cluster: bool = False


def following_cluster(number, letter):
    """Read the validated onset of the following pāda, treating aspirates as single sounds."""
    index = LETTERS.index(letter) + 1
    key = f"{number + index // 4}{LETTERS[index % 4]}"
    if key not in UNITS:
        return None
    sounds = TOKENS.findall(UNITS[key][0])
    onset = sounds[:next((i for i, t in enumerate(sounds) if t in VOWELS), 0)]
    return (key, onset) if len(onset) >= 2 else None


def weight(vowel, between, last, following=None):
    """Classify the nucleus from the continuous line, independent of display groups."""
    tail = [t for t in between if t not in (" ", "’")]
    if vowel not in ("a", "i", "u", "ṛ", "ḷ"):
        return Weight("G", f"The vowel {vowel} is long.")
    if tail and tail[0] in ("ṃ", "ḥ"):
        name = "anusvāra" if tail[0] == "ṃ" else "visarga"
        return Weight("G", f"The short vowel {vowel} is followed by {name} ({tail[0]}).")
    if last:
        if tail:
            return Weight("G", f"The consonant {tail[-1]} closes the syllable.")
        if following:
            key, sounds = following
            return Weight("G", f"The vowel {vowel} stays short. In continuous recitation, the next pāda "
                          f"({key}) begins with {len(sounds)} consonant sounds ({' + '.join(sounds)}). "
                          "When practising this pāda alone, count its last syllable as heavy.", cluster=True)
        return Weight("G", "The vowel stays short. Count the last syllable of this pāda as heavy.")
    if len(tail) >= 2:
        across = " across the word boundary" if " " in between else ""
        return Weight("G", f"The short vowel {vowel} comes before {len(tail)} consonant sounds"
                      f"{across} ({' + '.join(tail)}).", cluster=True)
    return Weight("L", f"The vowel {vowel} is short and no consonant cluster follows it.")


def scan(text, number, letter):
    tokens = TOKENS.findall(text)
    nuclei = [i for i, token in enumerate(tokens) if token in VOWELS]
    following = following_cluster(number, letter)
    readings = [weight(tokens[i], tokens[i + 1:j], j == len(tokens), following)
                for i, j in zip(nuclei, nuclei[1:] + [len(tokens)])]
    pattern = "GGLGLLLGLLGLGG" if number == 17 else "LG" * 8
    actual = "".join(reading.kind for reading in readings)
    if actual != pattern:
        raise ValueError(f"Check the metre at {number}{letter}: {actual}")
    return readings


def validate_units(text, key, parts):
    """Preserve each printed word and never split a conjunct inside it."""
    offset = 0
    for part in parts:
        end = offset + len(part)
        at_word_end = end == len(text) or text[end:end + 1] == " "
        if (not text.startswith(part, offset)
                or part.startswith(("ṃ", "ḥ", "’"))
                or sum(t in VOWELS for t in TOKENS.findall(part)) != 1
                or (not at_word_end and devanagari(part).endswith("्"))):
            raise ValueError(f"Check the syllable boundaries at {key}: {part}")
        offset = end + 1 if end < len(text) and at_word_end else end
    tokens = [t for t in TOKENS.findall(text) if t != " "]
    if (offset != len(text)
            or [t for part in parts for t in TOKENS.findall(part)] != tokens
            or "".join(map(devanagari, parts)) != devanagari(text).replace(" ", "")):
        raise ValueError(f"Check the syllable boundaries at {key}")


def rhythm_line(text, number, letter):
    key = f"{number}{letter}"
    parts = UNITS[key]
    validate_units(text, key, parts)
    readings = scan(text, number, letter)
    closing = number == 17
    cells = []
    for i, (part, reading) in enumerate(zip(parts, readings, strict=True), 1):
        label = "Heavy" if reading.kind == "G" else "Light"
        cluster = " data-cluster" if reading.cluster else ""
        cells.append(
            f'<button type="button" disabled class="unit {label.lower()}" data-why="{esc(reading.reason)}"{cluster}>'
            f'<span class="sr-only">{i} · {label} · </span>'
            f'<span lang="sa">{devanagari(part)}</span><span lang="sa-Latn">{esc(part)}</span></button>')
    step = 3 if closing else 2
    groups = "".join('<span class="unit-group">' + "".join(cells[i:i+step]) + '</span>'
                     for i in range(0, len(cells), step))
    metre = "Vasantatilakā" if closing else "Pañcacāmara"
    layout = "closing" if closing else "pairs"
    return (f'<details class="rhythm-help"><summary>Rhythm · {key}</summary>'
            f'<div class="scan"><div class="scan-head"><span><i lang="sa-Latn">{metre}</i>'
            f' · {len(parts)} syllables</span>{LEGEND}</div>'
            f'<div class="unit-grid {layout}" role="group" aria-label="Pāda {key}, syllable weights">'
            f'{groups}</div><p class="reason"><span class="select-tip js-only">Select a syllable. </span>'
            '<span class="explanation" aria-live="polite" aria-atomic="true">'
            'A short vowel before two or more consonant sounds counts as heavy.</span></p></div></details>')


def example_pairs(parts):
    """Use the same editorial syllables for the introduction and guide."""
    return "\n        ".join(
        f'<li lang="sa-Latn"><span>{esc(light)}</span><span class="heavy">{esc(heavy)}</span></li>'
        for light, heavy in zip(parts[::2], parts[1::2], strict=True))


def notes_for(notes, letter):
    chunks = []
    for note in notes:
        if note["pada"] == letter:
            recording = note.get("kind") == "recording"
            classes = "note recording-note" if recording else "note"
            title = "Recording lyrics differ" if recording else note["title"]
            refs = " · ".join(link(key) for key in note["sources"])
            alternate = "".join(
                f'<div class="alternative">{reading(s, break_points(s))}</div>'
                for s in note.get("alternate", []))
            chunks.append(f'<details class="{classes}"><summary>{esc(title)}</summary>'
                          f'<p>{prose(note["body"])}</p>{alternate}<p class="refs">{refs}</p></details>')
    return "".join(chunks)


def gloss_list(p, address, points):
    """Every gloss labels the next sung form, including sandhi across word boundaries."""
    remaining = p["iast"]
    entries = []
    for item in p["glosses"]:
        form = item["form"]
        if not form.strip() or not item["gloss"].strip() or not remaining.startswith(form):
            raise ValueError(f"Check the word help for {form!r} at {address}")
        start = len(p["iast"]) - len(remaining)
        breaks = [i - start for i in points if start < i < start + len(form)]
        remaining = remaining[len(form):].lstrip(" ")
        parts = f'<p class="components">{prose(item["parts"], components=True)}</p>' if "parts" in item else ""
        entries.append(f'<div><dt lang="sa-Latn">{wrapped(form, breaks)}</dt>'
                       f'<dd>{parts}<p>{prose(item["gloss"])}</p></dd></div>')
    if remaining or not entries or not p["sense"].strip():
        raise ValueError(f"Incomplete translation or word help at {address}")
    return '<dl class="gloss-list">' + "".join(entries) + '</dl>'


def row(number, letter, p, notes):
    text = p["iast"]
    points = break_points(text)
    glosses = gloss_list(p, f"{number}{letter}", points)
    rhythm = rhythm_line(text, number, letter)
    note_html = notes_for(notes, letter)
    more_class = "more-help" if note_html else "more-help without-notes"
    return f'''<div class="line" id="line-{number}-{letter}" data-letter="{letter}">
      <div class="line-original">
        <span class="letter"><span class="sr-only">Pāda </span>{letter}</span>
        <div class="reading">{reading(text, points)}<span class="sense">{prose(p["sense"])}</span></div>
      </div><p class="parallel-sense">{prose(p["sense"])}</p>
      <div class="line-tools js-only" role="group" aria-label="Pāda {number}{letter}">
        <button type="button" data-toggle="unpack" aria-expanded="false">Words</button>
        <button type="button" data-toggle="rhythm-help" aria-expanded="false">Rhythm</button>
        <a class="single-practice" href="#practise/{number}/{letter}" aria-label="Practise pāda {number}{letter}">Practise</a>
        <button type="button" data-toggle="more-help" aria-label="More for pāda {number}{letter}" aria-expanded="false">More</button>
      </div>
      <details class="unpack"><summary>Words · {number}{letter}</summary><div class="words">{glosses}</div></details>
      {rhythm}<details class="{more_class}"><summary>Notes · {number}{letter}</summary>
        <div class="pada-actions js-only"><a class="full-practice" href="#practise/{number}/{letter}">Practise this pāda →</a>
          <button type="button" data-share="{number}/{letter}" aria-haspopup="dialog">Share a link</button></div>
        {note_html}</details></div>'''


def stanza(number, v):
    rows = "".join(row(number, l, p, v["notes"]) for l, p in zip(LETTERS, v["padas"], strict=True))
    join = (f'<a class="action" href="#join/{number}/d">Join stanzas {number}–{number + 1} →</a>'
            if number < 17 else '<a class="action" href="#join/16/d">Revisit the 16–17 transition →</a>')
    change = ('<p class="change">The metre changes here. Each pāda of <i lang="sa-Latn">Vasantatilakā</i> '
              'has fourteen syllables and starts with two heavy ones.</p>' if number == 17 else "")
    return f'''<article id="stanza-{number}" class="stanza" data-number="{number}">
        <p class="rubric">Stanza {number} <span>of 17</span></p>
        <h2 tabindex="-1">{esc(v["title"])}</h2>
        {change}<div class="padas">{rows}</div>
        <div class="interpretation"><h3>Meaning</h3><p>{prose(v["meaning"])}</p></div>
        <div class="actions js-only"><a class="primary" href="#stanza/{number}">Recall the whole stanza →</a>{join}</div>
      </article>'''


def build():
    verses = json.loads((ROOT / "verses.json").read_text(encoding="utf-8"))
    if len(verses) != 17:
        raise ValueError("The extended edition has 17 stanzas")
    words = {w for v in verses for p in v["padas"] for w in p["iast"].split()}
    words.update(w for v in verses for note in v["notes"] for alt in note.get("alternate", []) for w in alt.split())
    if BREAKS.keys() - words:
        raise ValueError(f"Unmatched words in breaks.txt: {BREAKS.keys() - words}")
    nav = "".join(f'<li><a href="#stanza-{i}" data-verse="{i}"><span>{i:02d}</span>{esc(v["title"])}</a></li>'
                  for i, v in enumerate(verses, 1))
    transitions = "".join(
        f'<li><a href="#join/{i}/d" data-transition="{i}">{i} → {i + 1}</a></li>'
        for i in range(1, len(verses)))
    icon = tiruvasi.svg("mono", ident="icon", size=64, decorative=True).replace("currentColor", "#ffce7b")
    icon = icon.replace(">", '><rect width="240" height="236" rx="44" fill="#1b2420"/>', 1)
    fields = dict(styles=styles(), beats=example_pairs(UNITS["1a"]),
                  guide_beats=example_pairs(UNITS["2d"][-8:]), legend=LEGEND,
                  icon=base64.b64encode(icon.encode()).decode("ascii"),
                  emblem=tiruvasi.svg("bronze", ident="emb", size=240, decorative=True),
                  site=SITE, repo=REPO, share_title=esc(SHARE_TITLE),
                  description=esc(DESCRIPTION), share_alt=esc(SHARE_ALT),
                  startup=(ROOT / "startup.js").read_text(encoding="utf-8"),
                  transitions=transitions,
                  script=(ROOT / "practice.js").read_text(encoding="utf-8"),
                  stanzas="".join(stanza(i, v) for i, v in enumerate(verses, 1)),
                  contents=nav, recording=RECORDING, license=LICENSE,
                  sources="".join(f"<li>{link(key)}</li>" for key in SOURCES))
    template = string.Template((ROOT / "template.html").read_text(encoding="utf-8"))
    return external_links(template.substitute(fields))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="check the generated page against its sources")
    args = parser.parse_args()
    output = ROOT / "index.html"
    page = build()
    if args.check:
        if not output.exists() or output.read_text(encoding="utf-8") != page:
            raise SystemExit("Regenerate index.html with python build.py")
        print("Verified 17 stanzas, 68 rhythm strips and the generated page.")
    else:
        output.write_text(page, encoding="utf-8", newline="\n")
