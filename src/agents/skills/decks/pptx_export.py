#!/usr/bin/env python3
"""Write deck.pptx from a prepared deck read on stdin: python3 pptx_export.py <deck folder>."""
import json
import re
import sys
from pathlib import Path

from pptx import Presentation
from pptx.chart.data import CategoryChartData
from pptx.dml.color import RGBColor
from pptx.enum.chart import XL_CHART_TYPE, XL_LABEL_POSITION, XL_LEGEND_POSITION
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.opc.constants import RELATIONSHIP_TYPE as RT
from pptx.util import Inches, Pt

ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"]
CITE = re.compile(r"\[([a-z0-9_-]+)\]", re.I)
W, H = Inches(13.333), Inches(7.5)
M = Inches(0.6)
TITLE_Y, TITLE_H = Inches(0.55), Inches(1.3)
CONTENT_Y = Inches(2.1)
PICTURES = {".png", ".jpg", ".jpeg", ".gif"}


def color(value):
    return RGBColor.from_string(value.lstrip("#").upper()[:6])


def lines(text, inches, size):
    per_line = max(1, int(inches * 120 / size))
    return max(1, -(-len(CITE.sub("", text or "")) // per_line))


class Deck:
    def __init__(self, deck, base):
        self.deck, self.base = deck, base
        theme = {"paper": "#FFFFFF", "ink": "#171717", "muted": "#6B6B6B", "rule": "#E4E4E4", "accent": "#A3302A", "cover": "#171717", "onCover": "#FFFFFF", **deck.get("theme", {})}
        self.paper, self.ink, self.muted, self.faint, self.accent, self.cover, self.on_cover = (color(theme[k]) for k in ["paper", "ink", "muted", "rule", "accent", "cover", "onCover"])
        fonts = {"display": "Cambria", "text": "Calibri", **deck.get("pptxFonts", {})}
        self.head_font, self.body_font = fonts["display"], fonts["text"]
        self.order = list(deck.get("citeOrder", []))
        self.prs = Presentation()
        self.prs.slide_width, self.prs.slide_height = W, H
        part = self.prs.slide_master.part.part_related_by(RT.THEME)
        xml = part.blob.decode()
        xml = re.sub(r'(<a:majorFont>\s*<a:latin typeface=")[^"]*', rf"\g<1>{self.head_font}", xml)
        xml = re.sub(r'(<a:minorFont>\s*<a:latin typeface=")[^"]*', rf"\g<1>{self.body_font}", xml)
        part._blob = xml.encode()

    def runs(self, paragraph, text, size, head=False, bold=False, italic=False, tone=None):
        for k, part in enumerate(CITE.split(text or "")):
            if k % 2:
                if part not in self.deck.get("sources", {}):
                    continue
                if part not in self.order:
                    self.order.append(part)
                run = paragraph.add_run()
                run.text = str(self.order.index(part) + 1)
                run.font.size, run.font.color.rgb, run.font.bold = Pt(max(9, size * 0.6)), self.accent, True
                run.font._rPr.set("baseline", "30000")
            elif part:
                run = paragraph.add_run()
                run.text = part
                run.font.size, run.font.bold, run.font.italic = Pt(size), bold, italic
                run.font.color.rgb = tone or self.ink
                if head:
                    run.font.name = "+mj-lt"

    def text(self, slide, x, y, w, h, paragraphs, size, anchor=MSO_ANCHOR.TOP, space=0, name="", **style):
        shape = slide.shapes.add_textbox(x, y, w, h)
        if name:
            shape.name = name
        frame = shape.text_frame
        frame.word_wrap, frame.vertical_anchor = True, anchor
        frame.margin_left = frame.margin_right = frame.margin_top = frame.margin_bottom = 0
        for k, item in enumerate(paragraphs if isinstance(paragraphs, list) else [paragraphs]):
            paragraph = frame.paragraphs[0] if k == 0 else frame.add_paragraph()
            paragraph.alignment = PP_ALIGN.LEFT
            if space and k:
                paragraph.space_before = Pt(space)
            self.runs(paragraph, item, size, **style)
        return frame

    def slide(self, index, total, title=None, dark=False, notes=""):
        slide = self.prs.slides.add_slide(self.prs.slide_layouts[5 if title is not None else 6])
        slide.background.fill.solid()
        slide.background.fill.fore_color.rgb = self.cover if dark else self.paper
        if title is not None:
            box = slide.shapes.title
            box.left, box.top, box.width, box.height = M, TITLE_Y, W - 2 * M, TITLE_H
            frame = box.text_frame
            frame.word_wrap, frame.vertical_anchor = True, MSO_ANCHOR.TOP
            frame.margin_left = frame.margin_right = frame.margin_top = frame.margin_bottom = 0
            paragraph = frame.paragraphs[0]
            paragraph.alignment = PP_ALIGN.LEFT
            self.runs(paragraph, CITE.sub("", title).rstrip(" ."), 36, head=True)
        self.text(slide, M, H - Inches(0.5), Inches(2), Inches(0.3), f"{index + 1} / {total}", 10, tone=self.muted, name="Slide number")
        if notes.strip():
            slide.notes_slide.notes_text_frame.text = CITE.sub("", notes).strip()
        return slide

    def picture(self, slide, path, x, y, w, h, link="", cover=False):
        if not path or path.suffix.lower() not in PICTURES or not path.is_file():
            return None
        picture = slide.shapes.add_picture(str(path), x, y)
        scale = (max if cover else min)(w / picture.width, h / picture.height)
        width, height = int(picture.width * scale), int(picture.height * scale)
        if cover:
            crop_x, crop_y = (width - w) / 2 / width, (height - h) / 2 / height
            picture.crop_left = picture.crop_right = crop_x
            picture.crop_top = picture.crop_bottom = crop_y
            picture.left, picture.top, picture.width, picture.height = x, y, w, h
        else:
            picture.width, picture.height = width, height
            picture.left, picture.top = x, y
        if link:
            picture.click_action.hyperlink.address = link
        return picture

    def caption(self, slide, x, y, w, image, figure=None):
        label = f"Fig. {figure}  " if figure else ""
        frame = self.text(slide, x, y, w, Inches(0.6), label + (image.get("caption") or ""), 11, tone=self.ink)
        self.runs(frame.add_paragraph(), image.get("credit", ""), 10, tone=self.muted)

    def image_path(self, s):
        return self.base / s["image"]["src"] if s.get("image") else None

    def title(self, s, index, total):
        d = self.deck
        image = s.get("image") or d.get("image")
        slide = self.slide(index, total, dark=True)
        half = W // 2
        has_picture = image and self.picture(slide, self.base / image["src"], half, 0, W - half, H, cover=True)
        width = half - 2 * M if has_picture else W - 2 * M
        self.text(slide, M, Inches(1.2), width, Inches(3.6), d.get("title", ""), 48, anchor=MSO_ANCHOR.BOTTOM, head=True, tone=self.on_cover)
        if d.get("subtitle"):
            self.text(slide, M, Inches(5.0), width, Inches(0.9), d["subtitle"], 20, tone=self.on_cover)
        by = " · ".join(x for x in [d.get("author"), d.get("date")] if x)
        if by:
            self.text(slide, M, Inches(6.2), width, Inches(0.4), by, 12, tone=self.on_cover)

    def points(self, slide, items, x, y, w):
        if items:
            self.text(slide, x, y, w, H - y - Inches(0.9), items, 16, space=14)

    def claim(self, s, index, total, notes):
        slide = self.slide(index, total, s.get("title", ""), notes=notes)
        left_w, right_x = Inches(5.0), M + Inches(5.6)
        right_w = W - right_x - M
        figure_h = H - CONTENT_Y - Inches(1.4)
        picture = s.get("image") and self.picture(slide, self.image_path(s), right_x, CONTENT_Y, right_w, figure_h)
        if picture:
            self.caption(slide, right_x, CONTENT_Y + figure_h + Inches(0.12), right_w, s["image"], s.get("figure"))
            if s.get("stat"):
                self.card(slide, picture.left + Inches(0.25), picture.top + picture.height - Inches(1.35), Inches(2.6), Inches(1.1), s["stat"])
            self.points(slide, s.get("points", []), M, CONTENT_Y, left_w)
        elif s.get("chart"):
            self.chart(slide, s["chart"], right_x, CONTENT_Y, right_w, figure_h + Inches(0.6))
            self.points(slide, s.get("points", []), M, CONTENT_Y, left_w)
        else:
            self.points(slide, s.get("points", []), M, CONTENT_Y, Inches(8.5))

    def card(self, slide, x, y, w, h, item, fill=True):
        box = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, x, y, w, h)
        box.shadow.inherit = False
        if fill:
            box.fill.solid()
            box.fill.fore_color.rgb = self.paper
        else:
            box.fill.background()
        box.line.color.rgb, box.line.width = self.faint, Pt(0.75)
        pad = Inches(0.18)
        frame = self.text(slide, x + pad, y + pad, w - 2 * pad, h - 2 * pad, item.get("label", ""), 11, tone=self.muted)
        self.runs(frame.add_paragraph(), item.get("value", ""), 28, head=True, tone=self.accent)
        if item.get("delta"):
            self.runs(frame.add_paragraph(), item["delta"], 11, tone=self.muted)

    def agenda(self, s, index, total, notes):
        slide = self.slide(index, total, s.get("title", ""), notes=notes)
        items = s.get("items", [])
        rows = max(1, (len(items) + 1) // 2)
        gap = Inches(0.8)
        col_w = (W - 2 * M - gap) // 2
        row_h = min(Inches(1.3), (H - CONTENT_Y - Inches(0.9)) // rows)
        for k, item in enumerate(items):
            x, y = M + (k // rows) * (col_w + gap), CONTENT_Y + (k % rows) * row_h
            self.text(slide, x, y, Inches(0.8), Inches(0.5), f"{k + 1:02d}", 22, head=True, tone=self.accent)
            frame = self.text(slide, x + Inches(0.8), y, col_w - Inches(0.8), row_h, item.get("title", ""), 20, head=True)
            if item.get("text"):
                self.runs(frame.add_paragraph(), item["text"], 14, tone=self.muted)

    def dashboard(self, s, index, total, notes):
        slide = self.slide(index, total, s.get("title", ""), notes=notes)
        kpis = s.get("kpis", [])
        gap, card_w = Inches(0.2), Inches(3.4)
        height = H - CONTENT_Y - Inches(0.9)
        card_h = min(Inches(1.5), (height - gap * (len(kpis) - 1)) // max(1, len(kpis)))
        for k, kpi in enumerate(kpis):
            self.card(slide, M, CONTENT_Y + k * (card_h + gap), card_w, card_h, kpi, fill=False)
        if s.get("chart"):
            x = M + card_w + Inches(0.5)
            self.chart(slide, s["chart"], x, CONTENT_Y, W - x - M, height)

    def chart(self, slide, chart, x, y, w, h):
        data = CategoryChartData()
        data.categories = chart["categories"]
        series = chart["series"]
        for item in series:
            data.add_series(item.get("name", ""), item["values"])
        graphic = slide.shapes.add_chart(XL_CHART_TYPE.COLUMN_CLUSTERED, x, y, w, h, data).chart
        graphic.has_legend, graphic.has_title = len(series) > 1, False
        if graphic.has_legend:
            graphic.legend.position, graphic.legend.include_in_layout = XL_LEGEND_POSITION.TOP, False
            graphic.legend.font.size = Pt(12)
        graphic.font.size, graphic.font.name = Pt(12), self.body_font
        graphic.font.color.rgb = self.muted
        plot = graphic.plots[0]
        plot.gap_width, plot.has_data_labels = 70, len(series) == 1
        quiet = RGBColor(*(round(m * 0.45 + p * 0.55) for m, p in zip(self.muted, self.paper)))
        if len(series) > 1:
            for k, item in enumerate(plot.series):
                item.format.fill.solid()
                item.format.fill.fore_color.rgb = self.accent if k == 0 else quiet
            graphic.category_axis.format.line.color.rgb = self.ink
            graphic.category_axis.tick_labels.font.size = Pt(12)
            graphic.value_axis.has_major_gridlines = False
            graphic.value_axis.tick_labels.font.size = Pt(11)
            return
        labels = plot.data_labels
        labels.font.size, labels.font.bold, labels.position = Pt(14), True, XL_LABEL_POSITION.OUTSIDE_END
        labels.font.color.rgb = self.ink
        if chart.get("unit"):
            labels.number_format, labels.number_format_is_linked = f'0" {chart["unit"]}"', False
        for k, point in enumerate(plot.series[0].points):
            point.format.fill.solid()
            point.format.fill.fore_color.rgb = self.accent if k == chart.get("highlight") else quiet
        graphic.value_axis.visible = False
        graphic.value_axis.has_major_gridlines = False
        graphic.category_axis.format.line.color.rgb = self.ink
        graphic.category_axis.tick_labels.font.size = Pt(12)

    def number(self, s, index, total, notes):
        slide = self.slide(index, total, s.get("title", ""), notes=notes)
        frame = self.text(slide, M, CONTENT_Y + Inches(0.3), W - 2 * M, Inches(2.6), s.get("value", ""), 120, anchor=MSO_ANCHOR.BOTTOM, head=True, tone=self.accent)
        if s.get("unit"):
            self.runs(frame.paragraphs[0], "  " + s["unit"], 24, tone=self.ink)
        self.text(slide, M, CONTENT_Y + Inches(3.1), Inches(8), Inches(1), s.get("label", ""), 18, tone=self.muted)

    def topic(self, s, index, total, notes):
        model = s["model"]
        slide = self.slide(index, total, s.get("title", ""), notes=notes)
        shot = self.base / "topics" / f"{index + 1:02d}.png"
        path = shot if shot.is_file() else self.image_path(s)
        credit = model.get("credit", "") if shot.is_file() else s.get("image", {}).get("credit", "")
        fig_w, fig_h = Inches(6.6), H - CONTENT_Y - Inches(1.3)
        tx = M
        if self.picture(slide, path, M, CONTENT_Y, fig_w, fig_h, s.get("page", "")):
            self.text(slide, M, CONTENT_Y + fig_h + Inches(0.12), fig_w, Inches(0.5), credit, 10, tone=self.muted)
            tx = M + fig_w + Inches(0.6)
        tw = W - tx - M
        frame = self.text(slide, tx, CONTENT_Y, tw, Inches(0.6), model.get("name", ""), 24, head=True)
        if model.get("latin"):
            self.runs(frame.paragraphs[0], "  " + model["latin"], 16, head=True, italic=True, tone=self.muted)
        ty = CONTENT_Y + Inches(0.7)
        intro = " ".join(s.get("points", [])) or model.get("intro", "")
        if intro:
            self.text(slide, tx, ty, tw, Inches(1.2), intro, 14)
            ty += Inches(0.26 * lines(intro, tw / 914400, 14) + 0.25)
        for k, step in enumerate(s.get("tour", [])[:5]):
            body = step["predict"]["question"] if step.get("predict") else step.get("text", "")
            self.text(slide, tx, ty, Inches(0.5), Inches(0.4), f"{ROMAN[k]}.", 16, head=True, tone=self.accent)
            step_frame = self.text(slide, tx + Inches(0.5), ty, tw - Inches(0.5), Inches(0.8), step.get("title", ""), 14, bold=True)
            self.runs(step_frame.add_paragraph(), body, 14, italic=bool(step.get("predict")))
            ty += Inches(0.24 * (1 + lines(body, tw / 914400 - 0.5, 14)) + 0.2)
        if s.get("page"):
            link = self.text(slide, tx, H - Inches(1.0), tw, Inches(0.4), "Open the interactive 3D plate", 12, bold=True, tone=self.accent)
            link.paragraphs[0].runs[0].hyperlink.address = s["page"]

    def sources(self, s, index, total):
        slide = self.slide(index, total, "Sources")
        items = [self.deck["sources"][i] for i in self.order]
        half = (len(items) + 1) // 2
        col_w = (W - 2 * M - Inches(0.6)) // 2
        for column, chunk in enumerate([items[:half], items[half:]]):
            if not chunk:
                continue
            x, y = M + column * (col_w + Inches(0.6)), CONTENT_Y
            for k, text in enumerate(chunk):
                self.text(slide, x, y, Inches(0.4), Inches(0.3), str(k + 1 + column * half), 12, bold=True, tone=self.accent)
                self.text(slide, x + Inches(0.4), y, col_w - Inches(0.4), Inches(0.8), text, 12)
                y += Inches(0.21 * lines(text, col_w / 914400 - 0.4, 12) + 0.22)

    def write(self, path):
        slides = self.deck["slides"]
        total = len(slides)
        for index, s in enumerate(slides):
            notes = " ".join([*s.get("points", []), *[t.get("text", "") for t in s.get("tour", [])], s.get("notes", "")])
            kind = "topic" if s.get("model") else s.get("type", "claim")
            if kind == "title":
                self.title(s, index, total)
            elif kind == "number":
                self.number(s, index, total, notes)
            elif kind == "topic":
                self.topic(s, index, total, notes)
            elif kind == "agenda":
                self.agenda(s, index, total, notes)
            elif kind == "dashboard":
                self.dashboard(s, index, total, notes)
            elif kind == "sources":
                self.sources(s, index, total)
            else:
                self.claim(s, index, total, notes)
        self.prs.core_properties.title = self.deck.get("title", "")
        self.prs.save(path)


if __name__ == "__main__":
    base = Path(sys.argv[1])
    Deck(json.loads(sys.stdin.read()), base).write(base / "deck.pptx")
