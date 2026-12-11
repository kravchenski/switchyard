---
name: switchyard-decks
description: Makes presentation decks as real .pptx files with python-pptx - a story outline first, one idea per slide, a fixed grid and type scale, real charts and pictures, then a render check of every slide before handing it over. Use whenever the user asks for a presentation, deck, slides or a pitch.
---

# Decks

Build every deck as a `.pptx` with `python-pptx` (`uv run --with python-pptx python deck.py`, or `pip install python-pptx`). Write the deck as a script, so a fix is an edit and a rerun.

## 1. Story before slides

- Ask who the audience is and what they should do after the talk, unless the request says so.
- Write the outline as one sentence per slide: the takeaway, not the topic ("Churn halved after onboarding calls", not "Churn"). Use these sentences as the slide titles.
- 8 to 12 slides for a 10-minute talk. Title, agenda only when there are more than 5 sections, closing slide with the one action.

## 2. Layout rules

- 16:9, `prs.slide_width = Inches(13.333)`, `prs.slide_height = Inches(7.5)`. Start from `prs.slide_layouts[6]` (blank) and place every box yourself.
- Grid: margins 0.6 in, 12 columns, gutter 0.25 in. Every box starts and ends on a column edge; align left edges across slides.
- Type scale, one font family: title 36 pt bold, subtitle 20 pt, body 18 pt, captions 12 pt. Never below 12 pt. At most 6 lines of body text, at most 12 words a line.
- Colors: one background, one text color, one accent for the single thing to notice. Contrast at least 4.5:1. No gradients, shadows, clip art or word art.
- One idea per slide. Numbers as a big figure (60 to 96 pt) with a one-line label, not a sentence.
- Charts: native charts (`slide.shapes.add_chart` with `CategoryChartData`), not images of charts. Remove gridlines and legends that repeat the labels; label the series directly; highlight the series that matters in the accent color, the rest grey.
- Pictures: only when they carry information (product, person, place). Fill the box with `crop` instead of stretching.
- Put what the speaker says in the notes (`slide.notes_slide.notes_text_frame.text`), not on the slide.

## 3. Check before handing it over

1. Render: `soffice --headless --convert-to pdf deck.pptx` then `pdftoppm -png -r 50 deck.pdf page`.
2. Look at every page image. Fix text that overflows or wraps into a single word, boxes that touch the margin or each other, misaligned edges, and slides with more than one focus.
3. If the `slides` skill is installed, also run its `fit.py` check.
4. Repeat until a pass finds nothing. Then report the file path and the slide titles.

## Research and pictures from the web

With the Switchyard browser tools (`switchyard-browser`), open sources in the user's Chrome to collect facts and figures, and cite them in the speaker notes. Never sign in, buy or post anything while researching.
