"""Build the offline reader with Python 3. All practice text comes from verses.json."""
import argparse
import base64
import html
import json
import re
import string
import unicodedata
from pathlib import Path

import tiruvasi

ROOT = Path(__file__).resolve().parent
SITE = "https://avaninet.github.io/shiva-tandava-practise/"
REPO = "https://github.com/avaninet/shiva-tandava-practise"
SHARE_TITLE = "Shiva Tandava Stotram · A recitation companion"
DESCRIPTION = ("Read all 17 stanzas in Devanagari and IAST with line-by-line English. "
               "Unpack Sanskrit compounds, follow the rhythm and practise from memory.")
SHARE_ALT = ("Shiva Tandava Stotram — A recitation companion. A bronze ring of flames "
             "on a plinth, around a hand drum and a young crescent moon.")
LETTERS = "abcd"
# A fixed example in the header avoids giving away the current practice card.
EXAMPLE_PAIRS = (("ja", "ṭā"), ("ṭa", "vī"), ("ga", "laj"), ("ja", "la"),
                 ("pra", "vā"), ("ha", "pā"), ("vi", "ta"), ("stha", "le"))
RECORDING = "https://www.youtube.com/watch?v=u2f3oowGvuc"
SOURCES = {
    "base": ("17-stanza Wikisource text", "https://sa.wikisource.org/wiki/Special:PermanentLink/418608"),
    "parallel": ("16-stanza Wikisource text · archived 8 August 2026",
                 "https://web.archive.org/web/20260808070241/https://sa.wikisource.org/wiki/शिवताण्डवस्तोत्र"),
    "ratna": ("Bṛhatstotraratnākara · 1953 text", "https://sa.wikisource.org/wiki/Special:PermanentLink/320023"),
    "recording": ("Published lyrics on YouTube", RECORDING),
    "extended": ("Sanskrit Documents · extended text and metre", "https://sanskritdocuments.org/doc_shiva/shivtAND.html"),
    "mohan": ("Sanskrit Documents · word meanings and appendix", "https://sanskritdocuments.org/doc_shiva/shivTAND_meaning.html"),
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


def prose(text):
    """Label Sanskrit for speech engines while retaining the author's plain text."""
    def mark(match):
        word = match.group()
        if word.lower() in SANSKRIT or not word.isascii():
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
    attrs = ' target="_blank" rel="noopener"' if key == "recording" else ""
    return f'<a href="{esc(url)}"{attrs}>{esc(name)}</a>'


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


def reading(text, points, *, term=False):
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
    roman = "roman term" if term else "roman"
    return (f'<span class="dev" lang="sa">{wrapped(dev, dev_points)}</span>'
            f'<span class="{roman}" lang="sa-Latn">{wrapped(text, points)}</span>')


def rhythm_line(text, number, letter, points):
    """Mark vowel nuclei without inserting artificial breaks in the chanted words."""
    tokens = TOKENS.findall(text)
    nuclei = [i for i, token in enumerate(tokens) if token in VOWELS]
    weights = []
    for start, end in zip(nuclei, nuclei[1:] + [len(tokens)]):
        tail = [t for t in tokens[start + 1:end] if t not in (" ", "’")]
        heavy = (tokens[start] not in ("a", "i", "u", "ṛ", "ḷ") or len(tail) >= 2
                 or any(t in ("ṃ", "ḥ") for t in tail) or start == nuclei[-1])
        weights.append("G" if heavy else "L")
        if heavy:
            tokens[start] = f"<b>{tokens[start]}</b>"
    pattern = "GGLGLLLGLLGLGG" if number == 17 else "LG" * 8
    if "".join(weights) != pattern:
        raise ValueError(f"Check the metre at {number}{letter}: {''.join(weights)}")
    result = []
    offset = 0
    for raw, marked in zip(TOKENS.findall(text), tokens):
        if offset in points:
            result.append("<wbr>")
        result.append(marked)
        offset += len(raw)
    return "".join(result)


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
        parts = f'<p class="components">{prose(item["parts"])}</p>' if "parts" in item else ""
        entries.append(f'<div><dt lang="sa-Latn">{wrapped(form, breaks)}</dt>'
                       f'<dd>{parts}<p>{prose(item["gloss"])}</p></dd></div>')
    if remaining or not entries or not p["sense"].strip():
        raise ValueError(f"Incomplete translation or word help at {address}")
    return '<dl class="gloss-list">' + "".join(entries) + '</dl>'


def row(number, letter, p, notes):
    text = p["iast"]
    points = break_points(text)
    glosses = gloss_list(p, f"{number}{letter}", points)
    marked = rhythm_line(text, number, letter, points)
    ending_data = ""
    if letter == "d":
        ending = p["ending"]
        if not ending or not (text == ending or text.endswith(" " + ending)):
            raise ValueError(f"Stanza ending must start at a word boundary at {number}{letter}")
        cue = text[:-len(ending)].rstrip()
        ending_data = (f' data-cue="{esc(cue)}" data-cue-dev="{esc(devanagari(cue))}"'
                       f' data-ending="{esc(ending)}" data-ending-dev="{esc(devanagari(ending))}"')
    return f'''<div class="line" id="line-{number}-{letter}" data-letter="{letter}"{ending_data}>
      <div class="line-original"><details class="unpack"><summary>
        <span class="letter"><span class="sr-only">Word help for pāda </span>{letter}</span><span class="reading">
          {reading(text, points, term=True)}
          <span class="sense">{prose(p["sense"])}</span>
        </span><span class="open-sign" aria-hidden="true"></span></summary>
        <div class="words">{glosses}
          <details class="rhythm-help"><summary>Show the rhythm</summary>
          <p class="metrical" lang="sa-Latn">{marked}</p>
          <p>Bold gold vowels mark heavy syllables. A syllable with <span lang="sa-Latn">ṃ</span> or <span lang="sa-Latn">ḥ</span> is heavy. The last syllable of each pāda counts as heavy here, even with a short vowel.
          {'This closing stanza uses the fourteen-syllable Vasantatilakā pattern.' if number == 17 else 'Feel the eight light–heavy pairs.'}</p></details>
          <a class="js-only" href="#practise/{number}/{letter}">Practise this pāda →</a></div></details>
      </div><p class="parallel-sense">{prose(p["sense"])}</p>{notes_for(notes, letter)}</div>'''


def stanza(number, v):
    rows = "".join(row(number, l, p, v["notes"]) for l, p in zip(LETTERS, v["padas"], strict=True))
    join = (f'<a class="action" href="#join/{number}/d">Join stanzas {number}–{number + 1} →</a>'
            if number < 17 else '<a class="action" href="#join/16/d">Revisit the 16–17 transition →</a>')
    return f'''<article id="verse-{number}" class="stanza" data-number="{number}">
        <p class="rubric">Stanza {number} <span>of 17</span></p>
        <h2 tabindex="-1">{esc(v["title"])}</h2>
        <div class="padas">{rows}</div>
        <div class="interpretation"><h3>Meaning</h3><p>{prose(v["meaning"])}</p></div>
        <div class="actions js-only"><a class="primary" href="#finish/{number}/d">Finish the stanza →</a>{join}</div>
      </article>'''


def build():
    verses = json.loads((ROOT / "verses.json").read_text(encoding="utf-8"))
    if len(verses) != 17:
        raise ValueError("The extended edition has 17 stanzas")
    example = "".join(light + heavy for light, heavy in EXAMPLE_PAIRS)
    if len(EXAMPLE_PAIRS) != 8 or example != verses[0]["padas"][0]["iast"].replace(" ", ""):
        raise ValueError("The eight pairs in the header must match pāda 1a")
    beats = "\n        ".join(
        f'<li lang="sa-Latn"><span>{esc(light)}</span><span class="heavy">{esc(heavy)}</span></li>'
        for light, heavy in EXAMPLE_PAIRS)
    words = {w for v in verses for p in v["padas"] for w in p["iast"].split()}
    words.update(w for v in verses for note in v["notes"] for alt in note.get("alternate", []) for w in alt.split())
    if BREAKS.keys() - words:
        raise ValueError(f"Unmatched words in breaks.txt: {BREAKS.keys() - words}")
    nav = "".join(f'<li><a href="#verse-{i}" data-verse="{i}"><span>{i:02d}</span>{esc(v["title"])}</a></li>'
                  for i, v in enumerate(verses, 1))
    fields = dict(styles=styles(), beats=beats,
                  emblem=tiruvasi.svg("bronze", ident="emb", size=240, decorative=True),
                  site=SITE, repo=REPO, share_title=esc(SHARE_TITLE),
                  description=esc(DESCRIPTION), share_alt=esc(SHARE_ALT),
                  script=(ROOT / "practice.js").read_text(encoding="utf-8"),
                  stanzas="".join(stanza(i, v) for i, v in enumerate(verses, 1)),
                  contents=nav, recording=RECORDING, license=LICENSE,
                  sources="".join(f"<li>{link(key)}</li>" for key in SOURCES))
    template = string.Template((ROOT / "template.html").read_text(encoding="utf-8"))
    return template.substitute(fields)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="check the generated page against its sources")
    args = parser.parse_args()
    output = ROOT / "index.html"
    page = build()
    if args.check:
        if not output.exists() or output.read_text(encoding="utf-8") != page:
            raise SystemExit("Regenerate index.html with python build.py")
        print("Verified 17 stanzas, 68 padas and the generated page.")
    else:
        output.write_text(page, encoding="utf-8", newline="\n")
