#!/usr/bin/env python3
"""Write deck.pptx in the atlas style from a prepared deck read on stdin: python3 pptx_export.py <deck folder>."""
import json
import re
import sys
from pathlib import Path

from pptx import Presentation
from pptx.chart.data import CategoryChartData
from pptx.dml.color import RGBColor
from pptx.enum.chart import XL_CHART_TYPE
from pptx.enum.shapes import MSO_CONNECTOR
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Inches, Pt

DISPLAY, TEXT = "Georgia", "Arial"
ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"]
CITE = re.compile(r"\[([a-z0-9_-]+)\]", re.I)
W, H = Inches(13.333), Inches(7.5)
LEFT, TOP = Inches(0.6), Inches(0.95)


def color(value):
    return RGBColor.from_string(value.lstrip("#").upper()[:6])


class Plate:
    def __init__(self, deck, base):
        self.deck, self.base = deck, base
        theme = {"paper": "#F4F0E8", "ink": "#1C1B18", "muted": "#77726A", "rule": "#CFC8BB", "accent": "#A3302A", **deck.get("theme", {})}
        self.paper, self.ink, self.muted, self.faint, self.accent = (color(theme[k]) for k in ["paper", "ink", "muted", "rule", "accent"])
        self.order = list(deck.get("citeOrder", []))
        self.prs = Presentation()
        self.prs.slide_width, self.prs.slide_height = W, H

    def runs(self, paragraph, text, size, font=TEXT, bold=False, italic=False, tone=None, caps=False, spacing=0):
        parts = CITE.split(text or "")
        for k, part in enumerate(parts):
            if k % 2:
                if part not in self.deck.get("sources", {}):
                    continue
                if part not in self.order:
                    self.order.append(part)
                run = paragraph.add_run()
                run.text = str(self.order.index(part) + 1)
                run.font.size, run.font.name, run.font.color.rgb = Pt(max(8, size * 0.55)), TEXT, self.accent
                run.font._rPr.set("baseline", "30000")
                continue
            if not part:
                continue
            run = paragraph.add_run()
            run.text = part.upper() if caps else part
            run.font.size, run.font.name, run.font.bold, run.font.italic = Pt(size), font, bold, italic
            run.font.color.rgb = tone or self.ink
            if spacing:
                run.font._rPr.set("spc", str(spacing))

    def box(self, slide, x, y, w, h, text, size, anchor=MSO_ANCHOR.TOP, align=PP_ALIGN.LEFT, **style):
        frame = slide.shapes.add_textbox(x, y, w, h).text_frame
        frame.word_wrap, frame.vertical_anchor = True, anchor
        frame.margin_left = frame.margin_right = frame.margin_top = frame.margin_bottom = 0
        for k, line in enumerate(text if isinstance(text, list) else [text]):
            paragraph = frame.paragraphs[0] if k == 0 else frame.add_paragraph()
            paragraph.alignment = align
            self.runs(paragraph, line, size, **style)
        return frame

    def rule(self, slide, x, y, w, weight=0.75, tone=None):
        line = slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, x, y, x + w, y)
        line.line.color.rgb, line.line.width = tone or self.ink, Pt(weight)

    def new(self, index, total, notes=""):
        slide = self.prs.slides.add_slide(self.prs.slide_layouts[6])
        slide.background.fill.solid()
        slide.background.fill.fore_color.rgb = self.paper
        third = (W - 2 * LEFT) // 3
        head = dict(size=8, bold=True, caps=True, spacing=200)
        self.box(slide, LEFT, Inches(0.4), third, Inches(0.3), f"/ {self.deck.get('kicker', 'Science')}", **head)
        self.box(slide, LEFT + third, Inches(0.4), third, Inches(0.3), f"/ {self.deck.get('title', '')}", **head)
        self.box(slide, LEFT + 2 * third, Inches(0.4), third, Inches(0.3), f"/ {index + 1:02d}–{total:02d}", align=PP_ALIGN.RIGHT, **head)
        if notes:
            slide.notes_slide.notes_text_frame.text = CITE.sub("", notes)
        return slide

    def title(self, slide, s):
        d = self.deck
        self.box(slide, LEFT, Inches(2.2), Inches(10), Inches(3), d.get("title", ""), 60, anchor=MSO_ANCHOR.BOTTOM, font=DISPLAY, caps=True)
        if d.get("subtitle"):
            self.box(slide, LEFT, Inches(5.3), Inches(10), Inches(0.6), d["subtitle"], 22, font=DISPLAY, italic=True)
        self.rule(slide, LEFT, Inches(6.05), Inches(5), 2.5)
        self.box(slide, LEFT, Inches(6.2), Inches(8), Inches(0.3), " · ".join(x for x in [d.get("author"), d.get("date")] if x), 8, bold=True, caps=True, spacing=200, tone=self.muted)

    def heading(self, slide, text, y=TOP + Inches(0.3)):
        self.box(slide, LEFT, y, Inches(5), Inches(3), text, 32, font=DISPLAY)

    def paragraphs(self, slide, points, x, y, w):
        self.rule(slide, x, y, w)
        for point in points:
            self.box(slide, x, y + Inches(0.12), w, Inches(0.8), point, 15)
            lines = max(1, len(CITE.sub("", point)) // 70 + 1)
            y += Inches(0.32 * lines + 0.3)
            self.rule(slide, x, y, w, tone=self.faint)
        return y

    def claim(self, slide, s):
        self.heading(slide, s.get("title", ""))
        x, w = LEFT + Inches(5.7), Inches(6.4)
        y = TOP + Inches(0.3)
        image = s.get("image")
        if image and self.figure(slide, self.base / image["src"], x, y, w, Inches(5.1)):
            caption = f"Fig. {s.get('figure', '')} {image.get('caption', '')}".replace("Fig.  ", "")
            self.box(slide, x, y + Inches(5.2), w, Inches(0.5), [caption, image.get("credit", "")], 9, font=DISPLAY, italic=True, tone=self.muted)
            self.paragraphs(slide, s.get("points", []), LEFT, TOP + Inches(2.4), Inches(5))
            return
        if s.get("chart"):
            chart = s["chart"]
            data = CategoryChartData()
            data.categories = chart["categories"]
            data.add_series(chart["series"][0].get("name", ""), chart["series"][0]["values"])
            graphic = slide.shapes.add_chart(XL_CHART_TYPE.COLUMN_CLUSTERED, x, y, w, Inches(3.6), data).chart
            graphic.has_legend = False
            plot = graphic.plots[0]
            plot.gap_width, plot.has_data_labels = 60, True
            plot.data_labels.font.size, plot.data_labels.font.name = Pt(10), TEXT
            for k, point in enumerate(plot.series[0].points):
                point.format.fill.solid()
                point.format.fill.fore_color.rgb = self.accent if k == chart.get("highlight") else self.ink
            graphic.value_axis.visible = False
            graphic.value_axis.has_major_gridlines = False
            graphic.category_axis.tick_labels.font.size = Pt(9)
            graphic.category_axis.tick_labels.font.name = TEXT
            y += Inches(3.8)
        self.paragraphs(slide, s.get("points", []), x, y, w)

    def number(self, slide, s):
        self.heading(slide, s.get("title", ""), TOP + Inches(1.6))
        frame = self.box(slide, LEFT + Inches(5.7), TOP + Inches(1.0), Inches(6.4), Inches(2.6), s.get("value", ""), 150, anchor=MSO_ANCHOR.BOTTOM, font=DISPLAY)
        if s.get("unit"):
            self.runs(frame.paragraphs[0], " " + s["unit"], 34, font=DISPLAY, italic=True)
        self.box(slide, LEFT + Inches(5.7), TOP + Inches(3.8), Inches(6.4), Inches(1), s.get("label", ""), 20, font=DISPLAY, italic=True)

    def topic(self, slide, s, index):
        model = s["model"]
        x, y, w, h = LEFT, TOP + Inches(0.25), Inches(7.1), Inches(5.6)
        shot = self.base / "topics" / f"{index + 1:02d}.png"
        picture = shot if shot.is_file() else self.base / s["image"]["src"] if s.get("image") else None
        credit = model.get("credit", "") if shot.is_file() else s.get("image", {}).get("credit", "")
        tx, tw = LEFT + Inches(7.6), Inches(4.5)
        if picture and self.figure(slide, picture, x, y + Inches(0.15), w, h - Inches(0.3), s.get("page", "")):
            self.box(slide, x, y + h + Inches(0.08), w, Inches(0.3), credit, 8, tone=self.muted)
        else:
            tx, tw = LEFT + Inches(4.2), Inches(7.9)
        self.box(slide, tx, y, tw, Inches(1), model.get("name", s.get("title", "")), 34, anchor=MSO_ANCHOR.BOTTOM, font=DISPLAY, caps=True)
        ty = y + Inches(1.05)
        if model.get("latin"):
            self.box(slide, tx, ty, tw, Inches(0.4), model["latin"], 16, font=DISPLAY, italic=True)
            ty += Inches(0.45)
        self.rule(slide, tx, ty, tw, 2.5)
        self.box(slide, tx, ty + Inches(0.12), tw, Inches(0.5), s.get("title", ""), 14, bold=True)
        ty += Inches(0.6)
        text = " ".join(s.get("points", [])) or model.get("intro", "")
        if text:
            self.box(slide, tx, ty, tw, Inches(1), text, 13)
            ty += Inches(0.22 * (len(text) // int(tw / Inches(1) * 11) + 1) + 0.25)
        for k, step in enumerate(s.get("tour", [])[:5]):
            self.rule(slide, tx, ty, tw, tone=self.faint if k else self.ink)
            self.box(slide, tx, ty + Inches(0.08), Inches(0.45), Inches(0.3), f"{ROMAN[k]}.", 14, font=DISPLAY, tone=self.accent)
            frame = self.box(slide, tx + Inches(0.45), ty + Inches(0.08), tw - Inches(0.45), Inches(0.7), step.get("title", ""), 12, bold=True)
            body = step["predict"]["question"] if step.get("predict") else step.get("text", "")
            self.runs(frame.add_paragraph(), body, 12, italic=bool(step.get("predict")))
            ty += Inches(0.72)

    def figure(self, slide, path, x, y, w, h, link=""):
        if path.suffix.lower() not in {".png", ".jpg", ".jpeg", ".gif"} or not path.is_file():
            return False
        picture = slide.shapes.add_picture(str(path), x, y)
        scale = min(w / picture.width, h / picture.height)
        picture.width, picture.height = int(picture.width * scale), int(picture.height * scale)
        picture.left, picture.top = x + (w - picture.width) // 2, y + (h - picture.height) // 2
        if link:
            picture.click_action.hyperlink.address = link
        return True

    def sources(self, slide, s):
        self.heading(slide, "Sources")
        items = [self.deck["sources"][i] for i in self.order]
        half = (len(items) + 1) // 2
        for column, chunk in enumerate([items[:half], items[half:]]):
            if not chunk:
                continue
            x, y = LEFT + column * Inches(6.2), TOP + Inches(1.2)
            self.rule(slide, x, y, Inches(5.8))
            for k, text in enumerate(chunk):
                n = k + 1 + column * half
                self.box(slide, x, y + Inches(0.08), Inches(0.35), Inches(0.3), str(n), 9, bold=True, tone=self.accent)
                self.box(slide, x + Inches(0.35), y + Inches(0.08), Inches(5.45), Inches(0.6), text, 10)
                y += Inches(0.2 * (len(text) // 85 + 1) + 0.25)
                self.rule(slide, x, y, Inches(5.8), tone=self.faint)

    def write(self, path):
        slides = self.deck["slides"]
        for index, s in enumerate(slides):
            notes = " ".join([*s.get("points", []), *[t.get("text", "") for t in s.get("tour", [])], s.get("notes", "")])
            slide = self.new(index, len(slides), notes.strip())
            kind = "topic" if s.get("model") else s.get("type", "claim")
            if kind == "title":
                self.title(slide, s)
            elif kind == "number":
                self.number(slide, s)
            elif kind == "topic":
                self.topic(slide, s, index)
            elif kind == "sources":
                self.sources(slide, s)
            else:
                self.claim(slide, s)
        self.prs.save(path)


if __name__ == "__main__":
    base = Path(sys.argv[1])
    Plate(json.loads(sys.stdin.read()), base).write(base / "deck.pptx")
