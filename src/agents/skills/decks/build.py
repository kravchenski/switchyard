#!/usr/bin/env python3
"""Science deck kit: fetch 3D models, list their parts, check a deck.json and build the HTML pages."""
import base64
import html as markup
import json
import os
import re
import shutil
import struct
import subprocess
import sys
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
TEMPLATE = HERE / "template.html"
STYLES = json.loads((HERE / "styles.json").read_text(encoding="utf-8"))
DEFAULT_STYLE = "atlas"
AGENT = "switchyard-decks/1.0"
MAX_MODEL_BYTES = 60 * 1024 * 1024
CITE = re.compile(r"\[([a-z0-9_-]+)\]", re.I)
NUMBER = re.compile(r"\d[\d,.]*\s?(%|°|mm|cm|ml|mg|kg|bpm|mmhg|l/min|ms|s|years?|k?m|x)?", re.I)


def get(url, limit=MAX_MODEL_BYTES):
    request = urllib.request.Request(url, headers={"User-Agent": AGENT})
    with urllib.request.urlopen(request, timeout=60) as response:
        data = response.read(limit + 1)
    if len(data) > limit:
        raise SystemExit(f"{url} is larger than {limit // (1024 * 1024)} MB")
    return data


def glb_names(path):
    data = Path(path).read_bytes()
    if data[:4] != b"glTF":
        return []
    length = struct.unpack("<I", data[12:16])[0]
    doc = json.loads(data[20:20 + length])
    meshes = doc.get("meshes", [])
    names = []
    for node in doc.get("nodes", []):
        if "mesh" in node:
            names.append(node.get("name") or meshes[node["mesh"]].get("name") or f"mesh {node['mesh']}")
    return names


def pdb_names(path):
    return sorted({line[76:78].strip() or line[12:14].strip() for line in Path(path).read_text(encoding="utf-8", errors="ignore").splitlines() if line.startswith(("ATOM", "HETATM"))})


def part_names(path):
    return pdb_names(path) if str(path).lower().endswith(".pdb") else glb_names(path)


BP3D = "https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/"
BP3D_ZIP = "partof_BP3D_4.0_obj_99.zip"
BP3D_CREDIT = "BodyParts3D, \u00a9 The Database Center for Life Science licensed under CC Attribution 4.0 International"


def bp3d_cache():
    cache = Path(os.environ.get("XDG_CACHE_HOME") or Path.home() / ".cache") / "switchyard-decks" / "bp3d"
    cache.mkdir(parents=True, exist_ok=True)
    for name, limit in [("partof_element_parts.txt", 5_000_000), ("partof_inclusion_relation_list.txt", 5_000_000), (BP3D_ZIP, 200_000_000)]:
        if not (cache / name).is_file():
            print(f"Downloading {name} from BodyParts3D once", file=sys.stderr)
            (cache / name).write_bytes(get(BP3D + name, limit))
    return cache


def read_obj(text):
    positions, faces = [], []
    for line in text.splitlines():
        if line.startswith("v "):
            x, y, z = map(float, line.split()[1:4])
            positions.append((x, y, z))
        elif line.startswith("f "):
            ids = [int(part.split("/")[0]) for part in line.split()[1:]]
            ids = [i - 1 if i > 0 else len(positions) + i for i in ids]
            faces.extend((ids[0], ids[k], ids[k + 1]) for k in range(1, len(ids) - 1))
    normals = [[0.0, 0.0, 0.0] for _ in positions]
    for a, b, c in faces:
        pa, pb, pc = positions[a], positions[b], positions[c]
        u = (pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2])
        v = (pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2])
        n = (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])
        for i in (a, b, c):
            normals[i][0] += n[0]; normals[i][1] += n[1]; normals[i][2] += n[2]
    for n in normals:
        length = (n[0] ** 2 + n[1] ** 2 + n[2] ** 2) ** 0.5 or 1.0
        n[0] /= length; n[1] /= length; n[2] /= length
    return positions, normals, faces


def write_glb(path, parts):
    blob = bytearray()
    views, accessors, meshes, nodes = [], [], [], []

    def add(data, target, component, kind, count, bounds=None):
        while len(blob) % 4:
            blob.append(0)
        views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": len(data), "target": target})
        blob.extend(data)
        accessor = {"bufferView": len(views) - 1, "componentType": component, "count": count, "type": kind}
        if bounds:
            accessor["min"], accessor["max"] = bounds
        accessors.append(accessor)
        return len(accessors) - 1

    for name, (positions, normals, faces) in parts:
        if not faces:
            continue
        bounds = ([min(p[i] for p in positions) for i in range(3)], [max(p[i] for p in positions) for i in range(3)])
        pos = add(struct.pack(f"<{len(positions) * 3}f", *[c for p in positions for c in p]), 34962, 5126, "VEC3", len(positions), bounds)
        nor = add(struct.pack(f"<{len(normals) * 3}f", *[c for n in normals for c in n]), 34962, 5126, "VEC3", len(normals))
        idx = add(struct.pack(f"<{len(faces) * 3}I", *[i for f in faces for i in f]), 34963, 5125, "SCALAR", len(faces) * 3)
        meshes.append({"name": name, "primitives": [{"attributes": {"POSITION": pos, "NORMAL": nor}, "indices": idx, "material": 0}]})
        nodes.append({"name": name, "mesh": len(meshes) - 1})
    nodes.append({"name": "root", "children": list(range(len(nodes))), "rotation": [-0.7071068, 0, 0, 0.7071068]})
    doc = {
        "asset": {"version": "2.0", "generator": AGENT, "copyright": BP3D_CREDIT},
        "scene": 0, "scenes": [{"nodes": [len(nodes) - 1]}], "nodes": nodes, "meshes": meshes,
        "materials": [{"pbrMetallicRoughness": {"baseColorFactor": [0.82, 0.78, 0.76, 1], "metallicFactor": 0, "roughnessFactor": 0.6}, "doubleSided": True}],
        "accessors": accessors, "bufferViews": views, "buffers": [{"byteLength": len(blob)}],
    }
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    while len(blob) % 4:
        blob.append(0)
    out = struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(text) + 8 + len(blob)) + struct.pack("<I", len(text)) + b"JSON" + text + struct.pack("<I", len(blob)) + b"BIN\0" + bytes(blob)
    Path(path).write_bytes(out)


def bp3d(organ, target):
    import zipfile
    cache = bp3d_cache()
    rows = [line.split("\t") for line in (cache / "partof_element_parts.txt").read_text(encoding="utf-8").splitlines()[1:] if line.count("\t") >= 2]
    concepts = {}
    for concept, name, element in rows:
        concepts.setdefault((concept, name), []).append(element)
    wanted = organ.lower()
    match = [k for k in concepts if k[0].lower() == wanted or k[1].lower() == wanted] or sorted((k for k in concepts if wanted in k[1].lower()), key=lambda k: -len(concepts[k]))[:1]
    if not match:
        raise SystemExit(f"BodyParts3D has no structure named {organ!r}")
    concept = match[0]
    elements = sorted(set(concepts[concept]))
    archive = zipfile.ZipFile(cache / BP3D_ZIP)
    files = {Path(n).stem: n for n in archive.namelist() if n.endswith(".obj")}
    parts = []
    for element in elements:
        if element not in files:
            continue
        text = archive.read(files[element]).decode(errors="ignore")
        label = re.search(r"English name\s*:\s*(.+)", text)
        parts.append(((label.group(1).strip() if label else element).lower(), read_obj(text)))
    write_glb(target, parts)
    return f"{concept[1]} ({concept[0]}), {BP3D_CREDIT}"


def fetch(source, ident, name=None):
    models = Path("models")
    models.mkdir(exist_ok=True)
    if source == "nih":
        entry = ident if ident.upper().startswith("3DPX-") else f"3DPX-{int(ident):06d}"
        meta = json.loads(get(f"https://3d.nih.gov/api/entries/{entry}", 5_000_000))
        published = [s for s in meta["submissions"] if s.get("submissionStatus") == "Published"] or meta["submissions"]
        submission = published[-1]
        files = submission.get("inputFiles", []) + [f for run in submission.get("workflowRuns", []) for f in run.get("outputFiles", [])]
        glb = next((f for f in files if str(f.get("fileFormat", "")).upper() == "GLB" or f["name"].lower().endswith(".glb")), None)
        if not glb:
            raise SystemExit(f"{entry} has no GLB file; files: {[f['name'] for f in files]}")
        target = models / f"{name or entry.lower()}.glb"
        target.write_bytes(get(f"https://3d.nih.gov/api/files/{glb['fileId']}"))
        info = submission.get("metadata", {})
        credit = f"{info.get('title', entry)}, NIH 3D {entry}, {info.get('license', 'see license on 3d.nih.gov')}"
    elif source == "bp3d":
        target = models / f"{name or slug(ident)}.glb"
        credit = bp3d(ident, target)
    elif source == "pdb":
        code = re.sub(r"[^0-9A-Za-z]", "", ident).upper()
        target = models / f"{name or code.lower()}.pdb"
        target.write_bytes(get(f"https://files.rcsb.org/download/{code}.pdb"))
        credit = f"PDB {code}, RCSB Protein Data Bank (rcsb.org), CC0"
    elif source == "url":
        if not ident.startswith("https://"):
            raise SystemExit("Only https URLs")
        suffix = ".pdb" if ident.lower().split("?")[0].endswith(".pdb") else ".glb"
        target = models / f"{name or 'model'}{suffix}"
        target.write_bytes(get(ident))
        credit = f"{ident} (check the license)"
    else:
        raise SystemExit("Sources: bp3d <organ>, nih <3DPX-id>, pdb <code>, url <https-url>")
    names = part_names(target)
    hint = "one part only: the tour cannot highlight structures; prefer a segmented model (bp3d for human anatomy)" if len(set(names)) < 2 and source != "pdb" else ""
    print(json.dumps({"src": str(target), "credit": credit, "bytes": target.stat().st_size, "parts": len(set(names)), "names": sorted(set(names))[:120], **({"warning": hint} if hint else {})}, ensure_ascii=False))


def plain_text(html):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html or "")).strip()


def wiki_files(api, params):
    query = urllib.parse.urlencode({"action": "query", "format": "json", "prop": "imageinfo", "iiprop": "url|size|extmetadata|mime", "iiurlwidth": 1600, **params})
    pages = json.loads(get(f"{api}?{query}", 5_000_000)).get("query", {}).get("pages", {})
    found = []
    for item in pages.values():
        info = (item.get("imageinfo") or [{}])[0]
        meta = info.get("extmetadata", {})
        license_name = meta.get("LicenseShortName", {}).get("value", "")
        junk = re.search(r"logo|icon|symbol|flag of|padlock|question book|edit-clear|wiki", item["title"], re.I)
        if junk or (info.get("width") or 0) < 400 or not info.get("url") or not re.match(r"image/(png|jpeg|gif|svg|webp)", info.get("mime", "")) or "fair use" in license_name.lower() or not license_name:
            continue
        found.append({"title": item["title"].removeprefix("File:"), "url": info.get("thumburl") or info["url"], "size": f"{info.get('width')}x{info.get('height')}",
                      "credit": f"{plain_text(meta.get('Artist', {}).get('value')) or 'Unknown author'}, {license_name}, via Wikimedia Commons ({info.get('descriptionurl', '')})"})
    return found


def search_images(source, query):
    if source == "wikipedia":
        return wiki_files("https://en.wikipedia.org/w/api.php", {"generator": "images", "titles": query, "gimlimit": 40})
    if source == "commons":
        return wiki_files("https://commons.wikimedia.org/w/api.php", {"generator": "search", "gsrnamespace": 6, "gsrsearch": query, "gsrlimit": 12})
    if source == "nasa":
        items = json.loads(get("https://images-api.nasa.gov/search?" + urllib.parse.urlencode({"q": query, "media_type": "image"}), 10_000_000))["collection"]["items"][:12]
        return [{"title": i["data"][0]["title"], "url": i["links"][0]["href"].replace("~thumb.", "~large."), "size": "large",
                 "credit": f"{i['data'][0].get('secondary_creator') or i['data'][0].get('center') or 'NASA'}, NASA, public domain (images.nasa.gov/details/{i['data'][0]['nasa_id']})"}
                for i in items if i.get("links")]
    if source == "openverse":
        items = json.loads(get("https://api.openverse.org/v1/images/?" + urllib.parse.urlencode({"q": query, "page_size": 12, "license": "cc0,pdm,by,by-sa"}), 5_000_000))["results"]
        return [{"title": i.get("title") or "", "url": i["url"], "size": f"{i.get('width')}x{i.get('height')}",
                 "credit": f"{i.get('creator') or 'Unknown author'}, {i['license'].upper()} {i.get('license_version') or ''}, via {i.get('source')} ({i.get('foreign_landing_url')})"} for i in items]
    raise SystemExit("Image sources: wikipedia <article title>, commons <words>, nasa <words>, openverse <words>")


def save_image(url, name):
    if not url.startswith("https://"):
        raise SystemExit("Only https URLs")
    data = get(url, 20_000_000)
    kind = next((ext for magic, ext in [(b"\x89PNG", ".png"), (b"\xff\xd8", ".jpg"), (b"GIF8", ".gif"), (b"RIFF", ".webp"), (b"<?xml", ".svg"), (b"<svg", ".svg")] if data.startswith(magic)), None)
    if not kind:
        raise SystemExit("Not an image")
    folder = Path("images")
    folder.mkdir(exist_ok=True)
    target = folder / f"{slug(name)}{kind}"
    target.write_bytes(data)
    print(json.dumps({"src": str(target), "kb": len(data) // 1024}))


def cite_ids(value):
    if isinstance(value, str):
        return CITE.findall(value)
    if isinstance(value, dict):
        return [i for v in value.values() for i in cite_ids(v)]
    if isinstance(value, list):
        return [i for v in value for i in cite_ids(v)]
    return []


def sourced(where, value, *context):
    if NUMBER.search(CITE.sub("", value or "")) and not any(CITE.search(text or "") for text in (value, *context)):
        return [f"{where}: number without a source: {value[:60]}"]
    return []


def layout_problems(slide, where):
    problems = []
    kind = slide.get("type", "claim")
    if kind == "agenda" and not 2 <= len(slide.get("items", [])) <= 6:
        problems.append(f"{where}: agenda has {len(slide.get('items', []))} items; keep 2-6")
    if kind == "dashboard":
        kpis = slide.get("kpis", [])
        if not 1 <= len(kpis) <= 4:
            problems.append(f"{where}: dashboard has {len(kpis)} numbers; keep 1-4")
        if not slide.get("chart"):
            problems.append(f"{where}: dashboard needs a chart next to its numbers")
        for kpi in kpis:
            problems += sourced(where, kpi.get("value", ""), kpi.get("label"), kpi.get("delta"))
    stat = slide.get("stat")
    if stat:
        problems += sourced(where, stat.get("value", ""), stat.get("label"))
    return problems


def check(deck, base):
    problems = []
    if deck.get("style", DEFAULT_STYLE) not in STYLES:
        problems.append(f'unknown style "{deck["style"]}"; pick one of: {", ".join(STYLES)}')
    sources = deck.get("sources", {})
    for number, slide in enumerate(deck.get("slides", []), 1):
        where = f"slide {number}"
        title = slide.get("title", "")
        if len(title) > 90:
            problems.append(f"{where}: title is {len(title)} characters; keep it under 90 and make it the takeaway")
        points = slide.get("points", [])
        if len(points) > 5:
            problems.append(f"{where}: {len(points)} points; keep at most 5")
        for point in points:
            if len(point.split()) > 22:
                problems.append(f"{where}: point longer than 22 words: {point[:50]}…")
        for text in [title, *points, slide.get("label", "")]:
            if NUMBER.search(CITE.sub("", text)) and not CITE.search(text) and slide.get("type") != "title" and not slide.get("cite"):
                problems.append(f"{where}: number without a source: {text[:60]}")
        if slide.get("type", "claim") == "claim" and not slide.get("model") and not slide.get("image") and not slide.get("chart"):
            problems.append(f"{where}: text only; add a picture (build.py images) or a chart")
        problems += layout_problems(slide, where)
        image = slide.get("image")
        if image:
            if not (base / image.get("src", "")).is_file():
                problems.append(f"{where}: image file not found: {image.get('src')}")
            if not image.get("credit"):
                problems.append(f"{where}: image has no credit (author, license, source)")
        model = slide.get("model")
        if model:
            path = base / model.get("src", "")
            if not path.is_file():
                problems.append(f"{where}: model file not found: {model.get('src')}")
            else:
                names = part_names(path)
                for pattern in model.get("parts", {}):
                    if not any(re.search(pattern, n, re.I) for n in names):
                        problems.append(f"{where}: part pattern {pattern!r} matches no mesh; names: {', '.join(names[:25])}")
            if not model.get("credit"):
                problems.append(f"{where}: model has no credit (source and license)")
            for step, item in enumerate(slide.get("tour", []), 1):
                if not item.get("parts"):
                    problems.append(f"{where}: tour step {step} highlights no parts")
                guess = item.get("predict")
                if guess and not (guess.get("question") and 2 <= len(guess.get("options", [])) <= 4 and 0 <= guess.get("answer", -1) < len(guess.get("options", []))):
                    problems.append(f"{where}: tour step {step} predict needs a question, 2-4 options and the index of the right one")
            if slide.get("tour") and not any(item.get("predict") for item in slide["tour"]):
                problems.append(f"{where}: no tour step asks the audience to predict first")
    for ident in sorted(set(cite_ids(deck.get("slides", [])))):
        if ident not in sources:
            problems.append(f"unknown source [{ident}]")
    for ident in sources:
        if ident not in cite_ids(deck.get("slides", [])):
            problems.append(f"source {ident} is never cited")
    if not any(s.get("type") == "sources" for s in deck.get("slides", [])):
        problems.append("no sources slide")
    return problems


def styled(deck):
    style = STYLES.get(deck.get("style", DEFAULT_STYLE), STYLES[DEFAULT_STYLE])
    theme = {**style["colors"], "display": style["display"], "text": style["text"], **deck.get("theme", {})}
    return {**deck, "theme": theme, "look": style["look"], "fonts": style["fonts"], "pptxFonts": style["pptx"]}


SAMPLE = {
    "title": "How the year went",
    "subtitle": "A sample deck that shows the style",
    "author": "Sample author", "date": "2026",
    "sources": {"sample": "Sample figures, not real data."},
    "slides": [
        {"type": "title"},
        {"type": "dashboard", "title": "Revenue beat the plan every quarter", "kpis": [{"label": "Revenue [sample]", "value": "115M", "delta": "+21% on last year"}, {"label": "Margin [sample]", "value": "24%", "delta": "Plan 22%"}],
         "chart": {"categories": ["Q1", "Q2", "Q3", "Q4"], "series": [{"name": "Actual", "values": [21, 26, 30, 38]}, {"name": "Plan", "values": [20, 23, 27, 31]}], "unit": "M"}},
        {"type": "number", "title": "Most customers came back", "value": "82", "unit": "%", "label": "Customers who renewed [sample]"},
        {"type": "sources"},
    ],
}


def gallery(folder):
    cards = []
    for ident, style in STYLES.items():
        frames = "".join(f'''<div class="frame"><iframe srcdoc="{markup.escape(page(styled({**SAMPLE, "style": ident, "citeOrder": ["sample"], "start": start}), "deck", folder, []), quote=True)}" loading="lazy" title="{markup.escape(style["name"])}"></iframe></div>''' for start in (0, 1))
        cards.append(f'''<article data-category="{markup.escape(style["category"])}"><div class="frames">{frames}</div><h2>{markup.escape(style["name"])} <span>{markup.escape(style["category"])}</span></h2><p>{markup.escape(style["description"])}</p><code>"style": "{ident}"</code></article>''')
    categories = "".join(f'<button data-category="{markup.escape(c)}">{markup.escape(c)}</button>' for c in dict.fromkeys(s["category"] for s in STYLES.values()))
    (Path(folder) / "styles.html").write_text(f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Deck styles</title>
<style>
body{{margin:0;padding:40px 48px;font:15px/1.5 system-ui,sans-serif;background:#F4F4F2;color:#1A1A1A}}
h1{{font-size:28px;margin:0 0 20px}}
nav{{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:28px}}
nav button{{font:inherit;padding:6px 14px;border:1px solid #C8C8C4;border-radius:6px;background:#FFF;cursor:pointer}}
nav button.on{{background:#1A1A1A;color:#FFF;border-color:#1A1A1A}}
main{{display:grid;grid-template-columns:repeat(auto-fill,minmax(560px,1fr));gap:36px}}
.frames{{display:grid;grid-template-columns:1fr 1fr;gap:8px}}
article[hidden]{{display:none}}
.frame{{aspect-ratio:16/9;overflow:hidden;border:1px solid #D6D6D2;border-radius:6px;background:#FFF;position:relative}}
.frame iframe{{position:absolute;top:0;left:0;width:1280px;height:720px;border:0;transform-origin:0 0}}
h2{{font-size:17px;margin:14px 0 4px}} h2 span{{font-weight:400;color:#6B6B66;font-size:13px;margin-left:8px}}
p{{margin:0 0 8px;color:#45453F}} code{{font-size:13px;color:#6B6B66}}
</style></head><body>
<h1>Deck styles</h1>
<nav><button class="on" data-category="">All</button>{categories}</nav>
<main>{"".join(cards)}</main>
<script>
const fit = () => document.querySelectorAll('.frame').forEach(f => f.firstElementChild.style.transform = `scale(${{f.clientWidth / 1280}})`);
addEventListener('resize', fit); fit();
document.querySelector('nav').addEventListener('click', e => {{
  const b = e.target.closest('button'); if (!b) return;
  document.querySelectorAll('nav button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('article').forEach(a => a.hidden = Boolean(b.dataset.category) && a.dataset.category !== b.dataset.category);
  fit();
}});
</script></body></html>
''', encoding="utf-8")


def page(deck, mode, base, models):
    assets = {}
    for src in models:
        path = base / src
        if path.is_file():
            assets[src] = base64.b64encode(path.read_bytes()).decode()
    data = json.dumps(deck, ensure_ascii=False).replace("<", "\\u003c")
    html = TEMPLATE.read_text(encoding="utf-8")
    html = html.replace("__TITLE__", re.sub(r"[<>&]", "", deck.get("title", "Deck")))
    html = html.replace("__MODE__", mode)
    html = html.replace("__FONTS__", markup.escape(deck.get("fonts", STYLES[DEFAULT_STYLE]["fonts"]), quote=True))
    html = html.replace("__ASSETS__", json.dumps(assets))
    return html.replace("__DECK__", data)


def export_pptx(deck, base):
    script = HERE / "pptx_export.py"
    if subprocess.run([sys.executable, "-c", "import pptx"], capture_output=True).returncode == 0:
        command = [sys.executable, str(script), str(base)]
    elif shutil.which("uv"):
        command = ["uv", "run", "--quiet", "--with", "python-pptx", "python3", str(script), str(base)]
    else:
        return "deck.pptx was not written: install python-pptx or uv"
    run = subprocess.run(command, input=json.dumps(deck), capture_output=True, text=True, timeout=600)
    if run.returncode:
        return "deck.pptx failed: " + (run.stderr.strip().splitlines() or ["unknown error"])[-1]
    return None


def slug(text):
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:40] or "topic"


def build(spec):
    spec = Path(spec)
    base = spec.parent
    deck = json.loads(spec.read_text(encoding="utf-8"))
    problems = check(deck, base)
    deck = styled(deck)
    order = []
    for ident in cite_ids(deck.get("slides", [])):
        if ident in deck.get("sources", {}) and ident not in order:
            order.append(ident)
    deck["citeOrder"] = order
    figures = 0
    for slide in deck.get("slides", []):
        if slide.get("image") and not slide.get("model"):
            figures += 1
            slide["figure"] = figures
    topics = base / "topics"
    written = []
    sources_slide = {"type": "sources"}
    for index, slide in enumerate(deck["slides"]):
        if not slide.get("model"):
            continue
        name = f"{index + 1:02d}-{slug(slide.get('slug') or slide.get('title', 'topic'))}.html"
        slide["page"] = f"topics/{name}"
        topic = {**deck, "slides": [slide, sources_slide]}
        own = [i for i in order if i in cite_ids(slide)]
        topic["citeOrder"] = own
        topic["sources"] = {i: deck["sources"][i] for i in own}
        topics.mkdir(exist_ok=True)
        (topics / name).write_text(page(topic, "topic", base, [slide["model"]["src"]]), encoding="utf-8")
        written.append(f"topics/{name}")
    models = sorted({s["model"]["src"] for s in deck["slides"] if s.get("model")} | {s["image"]["src"] for s in deck["slides"] if s.get("image")} | ({deck["image"]["src"]} if deck.get("image") else set()))
    (base / "deck.html").write_text(page(deck, "deck", base, models), encoding="utf-8")
    written.insert(0, "deck.html")
    if deck.get("pptx", True):
        failure = export_pptx(deck, base)
        if failure:
            problems.append(failure)
        else:
            written.append("deck.pptx")
    size = sum((base / w).stat().st_size for w in written)
    print(json.dumps({"written": written, "kb": size // 1024, "problems": problems}, ensure_ascii=False, indent=1))
    return 1 if problems else 0


def main(args):
    if len(args) >= 3 and args[0] == "fetch":
        fetch(args[1], args[2], args[3] if len(args) > 3 else None)
        return 0
    if len(args) == 3 and args[0] == "images":
        print(json.dumps(search_images(args[1], args[2]), ensure_ascii=False, indent=1))
        return 0
    if len(args) == 3 and args[0] == "image":
        save_image(args[1], args[2])
        return 0
    if len(args) == 2 and args[0] == "parts":
        print("\n".join(part_names(args[1])))
        return 0
    if len(args) in (1, 2) and args[0] == "styles":
        print(json.dumps([{"id": k, "name": v["name"], "category": v["category"], "description": v["description"]} for k, v in STYLES.items()], ensure_ascii=False, indent=1))
        if len(args) == 2:
            gallery(args[1])
        return 0
    if len(args) == 2 and args[0] == "build":
        return build(args[1])
    print(__doc__ + "\n\n  build.py fetch nih|pdb|url <id> [name]\n  build.py parts <model>\n  build.py images wikipedia|commons|nasa|openverse <query>\n  build.py image <https-url> <name>\n  build.py styles [folder]\n  build.py build deck.json")
    return 2


if __name__ == "__main__":
    os.umask(0o022)
    sys.stdout.reconfigure(encoding="utf-8", newline="\n")
    sys.stderr.reconfigure(encoding="utf-8")
    sys.exit(main(sys.argv[1:]))
