---
name: switchyard-decks
description: Builds presentations in one of eight styles (science, data, finance, business, marketing, education, strategy, technology) as interactive HTML and an editable deck.pptx - one deck.html plus one page per topic with a real, detailed 3D model (a heart, a molecule, an engine, a planet) that can be rotated, taken apart, cut in section and toured part by part, with a source behind every claim. Use whenever the user asks for a presentation, deck, slides, a lecture or an explainer.
---

# Decks

You write one `deck.json`. `scripts/build.py` fetches the 3D models, checks the deck and writes `deck.html` and `topics/NN-name.html`. Every page is a single file with the model embedded, so it opens from disk. Do not write HTML, CSS or three.js yourself. That keeps a deck to a few thousand tokens.

`build.py` lives next to this file: `python3 ~/.pi/agent/skills/switchyard-decks/scripts/build.py`. It needs only Python 3.

## 1. Research the content like a scientist

- Every number, date and causal claim carries a source: `[id]` in the text, the full reference in `sources`. Prefer reviews, textbooks, guidelines and agencies (WHO, NIH, NASA, IPCC, PubMed reviews) over blogs. Write sources as `Author (year). Title. Venue. DOI or URL`.
- Give units, ranges and uncertainty ("60-100 bpm at rest in adults [aha2024]"), never a bare figure. Do not invent numbers or "illustrative" data. If no source exists, leave the number out.
- Structure: question → background → mechanism (the 3D topics) → evidence → limitations → takeaway → sources.
- Look things up with the web tools or the `switchyard-browser` tools in the user's Chrome. Never sign in, buy or post while researching.

## 2. Pick a style

1. Run `build.py styles <deck folder>`. It prints every style (`id`, `category`, `description`) and writes `styles.html`, a gallery with a live preview of each style filtered by category.
2. When the user named a style or described one ("the black and gold one", "like an engineering report"), take it. Otherwise match the topic to a category: Science `atlas`, Data `terminal`, Finance `ledger`, Business `clay`, Marketing `signal`, Education `harbor`, Strategy `moss`, Technology `night`. When two fit equally, open `styles.html` with `switchyard-browser`, show the user and ask.
3. Set `"style": "<id>"` in `deck.json` (default `atlas`). The style sets the colors, the fonts, the cover and the page chrome for the HTML and for `deck.pptx`.
4. Write a 2-line brief in `"brief"`: why this style fits and what, if anything, you changed. Change only colors in `"theme"` (`paper`, `ink`, `muted`, `line`, `rule`, `accent`, `cover`, `onCover`), for example the user's brand color as `accent`.
5. Every slide except the cover carries a picture, a chart, a big number or the 3D model.
6. Never: gradients, glass, glow, emoji, kickers over every title, lines under titles, color bars, 01/02/03 markers outside the agenda, invented stat rows, several accent colors, centered body text, a title ending in a period.

## 3. Get a real 3D model for each topic

The object is the explanation. Never draw boxes and arrows: show the real thing whose working is the idea. An abstract topic gets a real object that does the same job (a cache as a lock whose pins all have to match, a neural network as a retina, inflation as a mint), and the plate explains the idea through that object's parts.

Use the most detailed model with separate named parts, in this order:

| Topic | Source | Command |
|---|---|---|
| human anatomy (heart, brain, kidney, skull, lung, eye…) | BodyParts3D (CC BY 4.0): every valve, vessel and muscle is its own named part. The first call downloads its 62 MB archive once | `build.py fetch bp3d heart` |
| cells, viruses, animals, lab devices, anatomy BodyParts3D lacks | NIH 3D (3d.nih.gov, mostly public domain). Find the `3DPX-` id with web search: `site:3d.nih.gov virus` | `build.py fetch nih 3DPX-022787 heart` |
| proteins, DNA, molecules | RCSB PDB (CC0) | `build.py fetch pdb 1HHO hemoglobin` |
| planets, spacecraft | NASA 3D Resources on GitHub (`nasa/NASA-3D-Resources`, public domain) | `build.py fetch url https://…/model.glb rover` |
| anything else | Smithsonian 3D (CC0), Sketchfab models marked downloadable with a CC license, Khronos glTF samples | `build.py fetch url https://…glb name` |

`fetch` prints the file, its credit line and the names of its parts. Use those names in `parts`. When it warns that the model has one part, take a segmented source instead: a tour cannot highlight structures on a single mesh. For BodyParts3D models set `"palette": "anatomy"` (arteries red, veins blue, valves pale, muscle pink). Always copy the credit into the model's `credit`.

## 4. Find pictures for every slide that shows a thing

Search open sources with `build.py images <source> "<query>"`. It lists free-licensed pictures with their size and a credit line (author, license, source page):

- `wikipedia "Heart"`: the pictures in that English Wikipedia article. Start here.
- `commons "Gray heart"`: Wikimedia Commons search. Gray's Anatomy plates, old engravings and scientific diagrams fit the atlas look best.
- `nasa "mars rover"`: NASA images, public domain.
- `openverse "human heart"`: CC0, CC BY and CC BY-SA pictures from Flickr, museums and other sites.

Pick the largest picture that shows exactly what the slide says, then `build.py image <url> <name>` saves it to `images/`. Put it on a `claim` slide or a `topic` slide as `"image": {"src": "images/<name>.png", "caption": "…", "credit": "<the credit line, unchanged>"}`. Write the caption from the file's own title and description, never from a guess about what the picture shows. A topic slide's picture stands in for the 3D model in `deck.pptx`. Never use a picture without a credit line.

## 5. deck.json

```json
{
  "title": "How the heart moves blood",
  "subtitle": "Four chambers, four valves, two circuits",
  "author": "…", "date": "2026",
  "brief": "Clinical and calm. Paper white, ink, one red accent. From: …",
  "theme": {"accent": "#D7263D"},
  "sources": {"guyton2020": "Hall JE, Hall ME (2020). Guyton and Hall Textbook of Medical Physiology, 14th ed. Elsevier."},
  "slides": [
    {"type": "title"},
    {"type": "number", "title": "The heart beats about 100,000 times a day [guyton2020]", "value": "~100,000", "unit": "beats/day", "label": "At 70 bpm [guyton2020]"},
    {"type": "topic", "title": "Two pumps side by side", "points": ["The right heart pumps to the lungs [guyton2020]"],
     "model": {"src": "models/heart.glb", "name": "Human heart", "latin": "Cor", "palette": "anatomy",
               "credit": "heart (FMA7088), BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International", "view": [200, 10, 6.2],
               "parts": {"left.?ventricle": {"label": "Left ventricle", "info": "Thickest wall; pumps into the aorta [guyton2020]", "color": "#C9434F"}}},
     "tour": [{"title": "Blood returns to the right atrium", "text": "… [guyton2020]", "parts": ["right.?atrium"], "explode": 0.3}]},
    {"type": "claim", "title": "…", "points": ["…"]},
    {"type": "claim", "title": "…", "points": ["…"], "chart": {"categories": ["a", "b"], "series": [{"name": "x", "values": [1, 2]}], "unit": "ml", "highlight": 1}},
    {"type": "agenda", "title": "What we cover", "items": [{"title": "Context", "text": "Where we start"}, {"title": "Mechanism", "text": "How it works"}]},
    {"type": "dashboard", "title": "Revenue beat the plan every quarter [fy2025]", "kpis": [{"label": "Revenue [fy2025]", "value": "$12.4M", "delta": "+18% on 2024"}],
     "chart": {"categories": ["Q1", "Q2"], "series": [{"name": "Actual", "values": [2.4, 2.9]}, {"name": "Plan", "values": [2.2, 2.5]}], "unit": "M"}},
    {"type": "claim", "title": "…", "points": ["…"], "image": {"src": "images/x.png", "caption": "…", "credit": "…"}, "stat": {"label": "Market size [src]", "value": "$4.2B"}},
    {"type": "sources"}
  ]
}
```

- Slide types: `title`, `claim` (points with a picture or a chart), `number`, `agenda`, `dashboard`, `topic` (a slide with a `model`), `sources`.
- `agenda` lists 2-6 sections, numbered, in two columns; use it once, after the title, for decks of 8 slides or more.
- `dashboard` puts 1-4 key numbers (`kpis`: `label`, `value`, optional `delta`) next to a chart. Each number needs a source in its label or delta.
- A chart with two or more `series` draws grouped bars with a legend; the first series takes the accent, so put the main one first (actual before plan, this year before last).
- `stat` lays one key number (`label`, `value`, optional `delta`, with a source) as a card over the corner of a slide's picture.
- Titles are the takeaway as a sentence, under 90 characters. At most 5 points, at most 22 words each.
- `parts` keys are case-insensitive regular expressions on the part names that `fetch` printed. `recolor: true` gives untextured models a calm palette. `view` is `[azimuth°, elevation°, distance]`. `latin` is the scientific name under the plate title. Parts you list in `parts` get a leader line and a legend entry, so list the 4-8 structures the slide is about. `ghost` is a list of regular expressions for parts drawn as glass so the inside shows; the anatomy palette ghosts cavities and walls by default. `rotate` is `[x°, y°, z°]` for models that load sideways. For PDB files the parts are the chemical elements.
- A `tour` walks through the mechanism: each step names the parts to highlight and can set `explode` from 0 to 1. Write 3-7 steps.
- Let the audience predict before they see: at least one step has `"predict": {"question": "Which valve opens first?", "options": ["Mitral", "Aortic"], "answer": 0}`. Its text and highlight show only after an answer, with the right option marked.
- The plate shows the model full size: the name and lead top left, the tour one step at a time bottom left with "Next: <next step title>", a card for the clicked part with Isolate and Fly to it, and a dock with Pull apart, Section, Parts (search and list of every structure) and Quiz. Keep step titles to 1-3 words, because they appear on the Next button.
- Quiz: the reader finds named parts on the model or names the highlighted one, five questions from the legend parts. Nothing to write; set `"quiz": false` on a slide only when its parts are not worth testing.
- Points on `claim` slides appear one at a time as the presenter advances, so write them in the order you will say them.

## 6. Build and check

```bash
python3 ~/.pi/agent/skills/switchyard-decks/scripts/build.py build deck.json
```

The build also writes `deck.pptx`, the same deck as an editable PowerPoint file with native charts and the pictures; it needs python-pptx or uv. Save a screenshot of a topic page as `topics/NN.png` (NN is the slide number) before building to use it as that slide's picture in `deck.pptx`. The build prints `problems`: numbers without a source, part patterns that match nothing, missing credits, overlong text. Fix them and build again until the list is empty. Read only that output. Do not read the HTML back.

Then look at the result once: open `deck.html` and one topic page with `switchyard-browser`, take a screenshot at desktop size and one at 390 px wide, and zoom into the plate. Check that the model is visible and labelled, and that no label covers the model or another label. Report the file paths, the slide titles and the model credits.

## Saving tokens

- Never read `build.py` or `template.html`: everything they accept is described here.
- Plan the outline in your head and write `deck.json` once with the Write tool. Fix problems with small edits, not a rewrite.
- Do not print model files, the built HTML or long web pages. Search, read the paragraph you need and cite it.
