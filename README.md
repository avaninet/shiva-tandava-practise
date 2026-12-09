# Shiva Tandava Stotram practice companion

[Open the practice companion](https://avaninet.github.io/shiva-tandava-practise/) · App by [Avani Meriwether](mailto:avani@avaninet.com) · Last updated Dec 9, 2026

Read and practise all 17 stanzas. For offline use, [download index.html](https://github.com/avaninet/shiva-tandava-practise/raw/refs/heads/main/index.html) and open it in a browser. The Sanskrit, explanations and practice cards are built into the page and work offline. [Listen to the full recording on Nothing but Shiva](https://www.youtube.com/watch?v=u2f3oowGvuc) to hear Anubhav Mishra and Abhishek Prajapati’s performance.

## Practise

- The header illustrates the metre of pāda 1a. This example stays the same as you practise. Pick a stanza in the index. Each pāda shows the recited Sanskrit, its pronunciation and its English translation. Open the line to follow every word or phrase in order, including the component words of the featured compound. “Show the rhythm” marks heavy syllables in the continuous Roman line.
- [Full hymn](index.html#all) pairs each of the 68 Sanskrit pādas and its transliteration with its English sense. On a narrow screen, the translation sits below its Sanskrit. As you scroll, the stanza index, Reader and Practice cards follow your place. Use Back after opening a card to return to the same passage.
- On return visits, use **Continue at stanza …** to reopen your last passage or exercise. In **Card display**, choose Devanagari, IAST or both, and show or hide the English cue. The answer still includes its English explanation. Your browser stores these choices and the last address locally when available. Direct links always take precedence.
- On phones the practice controls stay in reach as you scroll. On a keyboard, Space reveals or hides the answer and the left and right arrows change cards. When a disclosure has focus, Space operates that disclosure.
- “Next pāda” rehearses all 68 pādas in order. Use the previous pāda as your cue, recite the continuation and reveal the answer. The first card starts with an English image.
- “Finish the stanza” asks you to supply the ending of the final pāda from memory. In stanza 11, recall the entire final pāda so the prompt leaves its long compound intact. “Join stanzas” gives the last pāda of one stanza with its translation. Reveal the answer for the next stanza’s opening pāda and translation. Select a Sanskrit line on either side for its compound and rhythm.
- Read an answer in context to return to the passage. The URL identifies the stanza, exercise and pāda. For example, [the alternate ending of stanza 12](index.html#read/12/d), [the first ending card](index.html#finish/1/d) and [the transition into the closing stanza](index.html#join/16/d) open directly.
- The full reader, native word disclosures, metrical markings, alternate readings and source guide work with JavaScript disabled. The cards use JavaScript. The recording opens on its publisher’s site.

## Text and interpretation

The extended text follows [Sanskrit Wikisource revision 418608](https://sa.wikisource.org/wiki/Special:PermanentLink/418608), with comparison against the [16-stanza Wikisource text archived on 8 August 2026](https://web.archive.org/web/20260808070241/https://sa.wikisource.org/wiki/शिवताण्डवस्तोत्र) and the [1953 Bṛhatstotraratnākara transcription](https://sa.wikisource.org/wiki/Special:PermanentLink/320023). The archived page preserves the readings cited from revision 418609, including 13c. It omits the wedding stanza. Credit belongs to the Sanskrit Wikisource contributors. The practice edition normalises selected spellings, supplies metrical quarter divisions, and generates Devanagari and Roman forms from one text. The project prepared its English translations, glosses and study notes with AI assistance.

Stanzas 6, 12 and 17 use endings also attested in the Ratnākara. This name refers to the 1953 printing of the Bṛhatstotraratnākara. The corresponding notes preserve the 17-stanza Wikisource readings. The reader includes the jasmine and wedding stanzas at 14–15 and places the two concluding stanzas at 16–17. The jasmine belongs to Pārvatī in [Kiran Bhatia’s reading](https://www.vyakhya.org/sts-top/sts-vyakhya/sts-14/) and to celestial women in the [Sanskrit Documents appendix](https://sanskritdocuments.org/doc_shiva/shivTAND_meaning.html). The note on 16c credits OpenSadhaka’s *Shiva Tandava Stotram*, stanza 14, in text because the original page is offline.

The recording’s publisher supplies all 17 stanzas in its description and credits Nothing but Shiva and Aadi Shakti Entertainment for recording and publishing rights. The link is an external listening reference. Comparisons are with the published lyrics. Independent listening against all 68 pādas and review by a Sanskrit reciter remain open. [Official performance and lyrics](https://www.youtube.com/watch?v=u2f3oowGvuc) · [17-stanza comparison text](https://sanskritdocuments.org/doc_shiva/shivtAND.html) · [15-stanza performance and text](https://tattvam.media/stotrams/shiva-tandava-stotram)

## Credits and reuse

The [licence guide](LICENSE.md) includes suggested attribution and explains what you can reuse. The project grants only rights it controls. The traditional hymn, third-party material and public-domain works remain separate.

| Component | Terms |
| --- | --- |
| App code | [Zero-Clause BSD](https://opensource.org/license/0bsd) |
| Adapted Sanskrit, IAST and English study materials | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Header emblem and [social preview](social-preview.jpg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Tiro Devanagari Sanskrit fonts | [SIL Open Font License 1.1](fonts/OFL.txt) |

The recording is linked for listening on the publisher’s site. No rights to the recording or to separately published commentaries are granted here.

## Maintain the page

The build embeds five [Tiro Devanagari Sanskrit](https://github.com/TiroTypeworks/Indigo) WOFF2 files and their [SIL Open Font License](fonts/OFL.txt). The supplied edition includes regular Devanagari and both regular and italic Latin and Latin Extended subsets. To refresh them from `@fontsource/tiro-devanagari-sanskrit`, use the weight 400 files. Keep the full Devanagari block and shaping features when making `fonts/tiro-deva.woff2`.

```sh
pyftsubset tiro-devanagari-sanskrit-devanagari-400-normal.woff2 --unicodes=U+0900-097F,U+200C-200D,U+25CC,U+0020 --layout-features='*' --flavor=woff2 --output-file=fonts/tiro-deva.woff2
```

The ordinary build needs no font tools or network connection. It draws the bronze emblem inline from `tiruvasi.py`. Run `python tiruvasi.py bronze` for a standalone SVG with its own title. The social card is a separate 1800 × 945 JPEG.

In `breaks.txt`, a vertical bar marks an optional break within a joined word. The builder checks each spelling against the main text and alternate readings. It keeps Devanagari conjuncts together when mapping those breaks.

Edit `verses.json` for the recitation text, English translations, word help and sourced notes. In each pāda, `sense` translates the full line. The ordered `glosses` entries give the sung `form`, its English `gloss` and, where helpful, a `parts` breakdown. The build checks that the forms cover the Sanskrit exactly in order. Each fourth pāda includes its recall ending, which must begin at a word boundary. Use `template.html`, `companion.css` and `practice.js` for the shared layout and controls. From this directory run:

```sh
python build.py
python build.py --check
```

Python 3.10 or newer is sufficient. The build checks the stanza count, four pādas per stanza, sound inventory, word-help anchors, recall endings, source references and metrical pattern. Commit the regenerated `index.html` with its sources. GitHub Pages serves the root of `main` in [avaninet/shiva-tandava-practise](https://github.com/avaninet/shiva-tandava-practise). The Open Graph and X card tags use absolute URLs. When changing the artwork, update its dimensions in `template.html` and its description in `build.py`.

“About the hymn” introduces the traditional attribution, shorter and longer editions, and the change of metre in the closing stanza.
