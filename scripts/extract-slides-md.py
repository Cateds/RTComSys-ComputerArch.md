#!/usr/bin/env python3
"""Extract the course slide PDFs into LLM-friendly Markdown.

Usage:
    uv run --with pymupdf,pymupdf4llm python scripts/extract-slides-md.py

The script reads the English decks from `resources/slides/` and the Chinese
mono decks from `resources/slides-zh/mono/`, and writes paired files to
`resources/md/`.
"""
from __future__ import annotations

import contextlib
import io
import re
from pathlib import Path

import pymupdf
import pymupdf4llm

ROOT = Path(__file__).resolve().parents[1]
EN_DIR = ROOT / "resources" / "slides"
ZH_DIR = ROOT / "resources" / "slides-zh" / "mono"
OUT_DIR = ROOT / "resources" / "md"

CJK = r"\u4e00-\u9fff"
BULLET_RE = re.compile(r"^\s*([•●▪◦‣➢–—])\s*(.*)$")
FOOTER_RE = re.compile(
    r"^(?:"
    r"Page\s+\d+\s+of\s+\d+"
    r"|Continued overleaf"
    r"|End of question paper"
    r"|RTCSA Tutorials\s+\d{4}-\d{5}\s+\d+"
    r"|UESTC4019\s*[-–]\s*RTCSA\s*\d*"
    r"|Glasgow College, UESTC\s*\d*"
    r"|电子科技大学4019.*(?:RTCSA|实时|[-–‑])?"
    r"|电子科技大学\s*[-–]?\s*RTCSA\s*\d*"
    r"|格拉斯哥学院[，,]?\s*电子科技大学\s*\d*"
    r"|统安全认证"
    r"|作系统"
    r")$"
)

# lecture code -> (English slug, English title, Chinese title)
LECTURES = {
    "L00": ("Course-Handbook", "Course Handbook", "课程手册"),
    "L01": ("Real-Time-Systems", "Real-Time Systems", "实时系统"),
    "L02": ("Number-System", "Number System", "数制"),
    "L03": ("Performance", "Performance", "性能"),
    "L04": ("Overview-of-an-OS", "Overview of an OS", "操作系统概述"),
    "L05": ("Computer-Components", "Computer Components", "计算机组件"),
    "L06": ("Computer-Interconnection", "Computer Interconnection", "计算机互连"),
    "L07": ("Communication", "Communication", "通信"),
    "L08": ("Memory-Technologies", "Memory Technologies", "存储技术"),
    "L09": ("Cache-Memory", "Cache Memory", "缓存"),
    "L10": ("Input-Output", "Input/Output", "输入/输出"),
    "L11": (
        "Instruction-Set-Characteristics-and-Function-Part1",
        "Instruction Set Characteristics and Function (Part 1)",
        "指令集特性与功能（第 1 部分）",
    ),
    "L12": (
        "Instruction-Set-Characteristics-and-Function-Part2",
        "Instruction Set Characteristics and Function (Part 2)",
        "指令集特性与功能（第 2 部分）",
    ),
    "L13": (
        "Instruction-Set-Addressing-Modes-and-Formats",
        "Instruction Set Addressing Modes and Formats",
        "指令集寻址方式与格式",
    ),
    "L14": ("Processor-Structure-and-Function", "Processor Structure and Function", "处理器结构与功能"),
    "L15": ("Instruction-Level-Parallelism", "Instruction Level Parallelism", "指令级并行"),
    "L16": ("Parallel-Processing", "Parallel Processing", "并行处理"),
    "L17": ("Multicore-Computers", "Multicore Computers", "多核计算机"),
    "L18": ("GPU", "GPU", "GPU"),
    "L19": ("CPU-Scheduling-Part1", "CPU Scheduling (Part 1)", "CPU 调度（第 1 部分）"),
    "L20": ("CPU-Scheduling-Part2", "CPU Scheduling (Part 2)", "CPU 调度（第 2 部分）"),
}


def clean_chars(s: str) -> str:
    """Remove BabelDOC/PDF extraction artefacts without touching content."""
    s = s.replace("\x01", " ").replace("\ufffd", " ").replace("\u00a0", " ")
    s = s.replace("\u2011", "-").replace("\u2010", "-")
    # BabelDOC inline tags, including malformed ones split across lines.
    s = re.sub(r"<\s*/?\s*样式[^>]{0,80}>?", "", s, flags=re.S)
    s = re.sub(r"<(code|mark|u|sup|sub|span)\s+[^>]*>", r"<\1>", s)
    return s


def norm_spaces(s: str) -> str:
    s = re.sub(r"[ \t]+", " ", s)
    s = re.sub(rf"(?<=[{CJK}])\s+(?=[{CJK}])", "", s)
    s = re.sub(rf"\s+([，。、；：！？）】》」』])", r"\1", s)
    s = re.sub(rf"([（【《「『])\s+", r"\1", s)
    s = re.sub(r"^>\s*(?=[（(])", "", s)
    return s.strip()


def join_lines(lines: list[str]) -> str:
    out = ""
    for line in lines:
        line = line.strip()
        if not line:
            continue
        if not out:
            out = line
        elif out.endswith("-") and re.match(r"^[a-z]", line):
            out = out[:-1] + line
        elif re.search(rf"[{CJK}]$", out) or re.match(rf"^[{CJK}]", line):
            out += line
        else:
            out += " " + line
    return out


def get_lines(
    page: pymupdf.Page, bbox, exclude_rects: list[pymupdf.Rect] | None = None
) -> list[tuple[float, float, float, str]]:
    d = page.get_text("dict", clip=pymupdf.Rect(bbox), sort=True)
    res = []
    for block in d["blocks"]:
        if block["type"] != 0:
            continue
        for line in block["lines"]:
            r = pymupdf.Rect(line["bbox"])
            if exclude_rects:
                cx, cy = (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2
                if any(x.x0 <= cx <= x.x1 and x.y0 <= cy <= x.y1 for x in exclude_rects):
                    continue
            spans = sorted(line["spans"], key=lambda s: s["bbox"][0])
            txt = "".join(s["text"] for s in spans).replace("\x01", " ")
            if not txt.strip():
                continue
            res.append((line["bbox"][0], line["bbox"][1], line["bbox"][3], txt))
    return res


def box_text(page: pymupdf.Page, bbox, exclude_rects: list[pymupdf.Rect] | None = None) -> str:
    lines = [t for _, _, _, t in get_lines(page, bbox, exclude_rects)]
    return join_lines(lines)


def section_title(page: pymupdf.Page, bbox) -> str | None:
    lines = get_lines(page, bbox)
    if not lines:
        return None
    # Lines are already in reading order; keep their line breaks semantic.
    title = clean_chars(join_lines([t for _, _, _, t in lines]))
    title = re.sub(r"\s+", " ", title).strip()
    return title or None


def page_title_fallback(page: pymupdf.Page) -> tuple[str | None, list[pymupdf.Rect]]:
    """Find a title from the top of a page when no section-header element exists."""
    d = page.get_text("dict")
    h = page.rect.height
    lines = []
    for block in d["blocks"]:
        if block["type"] != 0:
            continue
        for line in block["lines"]:
            if line["bbox"][1] > h * 0.38:
                continue
            spans = sorted(line["spans"], key=lambda s: s["bbox"][0])
            txt = "".join(s["text"] for s in spans).replace("\x01", " ")
            if not txt.strip() or BULLET_RE.match(txt):
                continue
            size = max((s["size"] for s in line["spans"]), default=0)
            lines.append((line["bbox"][1], line["bbox"][0], line["bbox"][3], size, txt, pymupdf.Rect(line["bbox"])))
    if not lines:
        return None, []
    lines.sort(key=lambda x: (x[0], x[1]))
    max_size = max(x[3] for x in lines)
    if max_size < 12:
        return None, []
    chosen = [x for x in lines if x[3] >= max_size * 0.8]
    if not chosen:
        return None, []
    # Start with the topmost large line; append continuation lines for titles
    # such as "缓存元素设计 (1" + "of 3)".
    chosen.sort(key=lambda x: (x[0], x[1]))
    selected = [chosen[0]]
    for nxt in chosen[1:]:
        prev = selected[-1]
        if nxt[0] - prev[2] > 90:
            break
        selected.append(nxt)
    # If parentheses are still unbalanced, look for a nearby smaller line.
    def unbalanced(t: str) -> bool:
        return t.count("(") != t.count(")") or t.count("（") != t.count("）")

    joined = join_lines([x[4] for x in selected])
    if unbalanced(joined):
        for cand in lines:
            if cand in selected:
                continue
            if cand[0] < selected[-1][0]:
                continue
            if cand[0] - selected[-1][2] > 90:
                break
            if unbalanced(cand[4]) or cand[4].strip().startswith(("of ", "）", ")")):
                selected.append(cand)
                joined = join_lines([x[4] for x in selected])
                if not unbalanced(joined):
                    break
    title = clean_chars(join_lines([x[4] for x in selected]))
    title = re.sub(r"\s+", " ", title).strip()
    return (title or None), [x[5] for x in selected]


def parse_bullets(
    lines: list[tuple[float, float, float, str]],
    bbox_x0: float,
    base_left: float,
) -> str:
    box_indent = 1 if bbox_x0 > base_left + 25 else 0
    expanded = []
    for x0, y0, y1, txt in lines:
        parts = re.split(r"\s*[•●▪◦‣➢]\s*", txt)
        if len(parts) > 1:
            for part in parts:
                if part.strip():
                    expanded.append((x0, y0, y1, "• " + part.strip()))
        else:
            expanded.append((x0, y0, y1, txt))

    items: list[list] = []
    cur: list | None = None
    for x0, _, _, txt in expanded:
        m = BULLET_RE.match(txt)
        if m:
            rest = m.group(2).strip()
            off = x0 - bbox_x0
            level = min(2, box_indent + (1 if off > 18 else 0))
            if cur is not None:
                items.append(cur)
            cur = [level, rest]
        else:
            if cur is None:
                cur = [min(2, box_indent), txt.strip()]
            else:
                cur[1] = join_lines([cur[1], txt])
    if cur is not None:
        items.append(cur)

    out = []
    for level, txt in items:
        txt = norm_spaces(clean_chars(re.sub(r"\s+", " ", txt)))
        if txt:
            out.append("  " * level + "- " + txt)
    return "\n".join(out)


def table_md(page: pymupdf.Page, bbox) -> str | None:
    q = pymupdf.Rect(bbox)
    best = None
    best_overlap = 0.0
    for table in page.find_tables().tables:
        inter = pymupdf.Rect(table.bbox) & q
        if inter.is_empty:
            continue
        overlap = inter.get_area() / max(q.get_area(), 1)
        if overlap > best_overlap:
            best_overlap = overlap
            best = table
    if best is None or best_overlap < 0.2:
        return None
    rows = best.extract()
    if not rows:
        return None
    rows = [
        [("" if c is None else clean_chars(str(c)).replace("\n", " ").strip()) for c in row]
        for row in rows
    ]
    while rows and all(not r or not r[-1] for r in rows):
        for r in rows:
            if r:
                r.pop()
    if not rows:
        return None
    ncol = max((len(r) for r in rows), default=0)
    if ncol == 0:
        return None
    rows = [r + [""] * (ncol - len(r)) for r in rows]
    # escape pipes in cell values; markdown tables cannot contain raw pipes
    rows = [["" if not c else c.replace("|", "\\|") for c in r] for r in rows]
    out = ["| " + " | ".join(rows[0]) + " |", "| " + " | ".join(["---"] * ncol) + " |"]
    for row in rows[1:]:
        out.append("| " + " | ".join(row) + " |")
    return "\n".join(out)


def picture_ocr(chunk: dict) -> list[str]:
    texts = []
    for m in re.finditer(
        r"<!--\s*Start of picture text\s*-->(.*?)<!--\s*End of picture text\s*-->",
        chunk["text"],
        re.S,
    ):
        t = clean_chars(m.group(1)).replace("<br>", " / ")
        texts.append(re.sub(r"\s+", " ", t).strip(" /"))
    return texts


def condense_figure_text(text: str) -> str:
    text = text.replace("<br>", " / ")
    parts = re.split(r"\s*/\s*|\n+|\s{3,}", text)
    tokens = []
    for part in parts:
        part = part.strip(" \t-_|")
        if len(part) < 2 or not re.search(rf"[A-Za-z{CJK}]", part):
            continue
        if part in tokens:
            continue
        tokens.append(part)
    if len(tokens) > 40:
        tokens = tokens[:40] + ["…"]
    return " · ".join(tokens)


def figure_quality(text: str, lang: str) -> bool:
    """Reject short/noisy OCR blocks while keeping useful diagram labels."""
    t = text.strip()
    if len(t) < 8:
        return False
    alnum = len(re.findall(r"[A-Za-z0-9\u4e00-\u9fff]", t))
    if alnum / max(len(t), 1) < 0.55:
        return False
    if lang == "zh":
        return len(re.findall(r"[\u4e00-\u9fff]{2,}", t)) >= 2
    return len(re.findall(r"[A-Za-z]{4,}", t)) >= 2


def keep_footer_line(line: str, page_num: int) -> bool:
    s = line.strip()
    if not s:
        return False
    if FOOTER_RE.fullmatch(s):
        return True
    if re.fullmatch(r"\d+", s) and int(s) == page_num:
        return True
    return False


def strip_footer_lines(text: str, page_num: int) -> str:
    lines = text.splitlines()
    out = []
    for line in lines:
        if keep_footer_line(line, page_num):
            continue
        out.append(line)
    return "\n".join(out).strip()


def demote_headers(text: str, levels: int = 2) -> str:
    out = []
    for line in text.splitlines():
        m = re.match(r"^(#{1,6})\s+(.*)$", line)
        if m:
            n = min(6, len(m.group(1)) + levels)
            out.append("#" * n + " " + m.group(2).strip())
        else:
            out.append(line)
    return "\n".join(out)


def toc_title(chunk: dict) -> str | None:
    items = chunk.get("toc_items") or []
    if not items:
        return None
    raw = clean_chars(str(items[0][1])).strip()
    raw = re.sub(r"^Slide\s+\d+\s*:\s*", "", raw, flags=re.I).strip()
    if not raw or re.fullmatch(r"Slide\s+\d+", raw, flags=re.I):
        return None
    return norm_spaces(raw)


def process_page(
    page: pymupdf.Page,
    chunk: dict,
    lang: str,
    lecture_title: str,
    english_title: str | None,
) -> tuple[str, str]:
    page_num = chunk["metadata"]["page_number"]
    boxes = chunk.get("page_boxes") or []
    ocr_texts = picture_ocr(chunk)
    ocr_i = 0

    # page 1 is a cover: keep every title-ish box, and use the lecture title as heading
    if page_num == 1:
        blocks = []
        for bx in boxes:
            cls = bx["class"]
            if cls in ("page-footer", "footer", "header", "picture"):
                continue
            if cls in ("section-header", "title", "text"):
                t = box_text(page, bx["bbox"])
                t = norm_spaces(t)
                if t:
                    blocks.append(t)
        body = "\n\n".join(blocks)
        body = strip_footer_lines(body, page_num)
        return lecture_title, body

    # Pick the slide title. Chinese decks sometimes put an English title and a
    # Chinese title on the same page; prefer the section-header that actually
    # contains Chinese text.
    header_boxes = [bx for bx in boxes if bx["class"] == "section-header"]
    title_box = None
    if lang == "zh":
        for bx in header_boxes:
            t = section_title(page, bx["bbox"])
            if t and re.search(rf"[{CJK}]", t) and not BULLET_RE.match(t):
                title_box = bx
                break
    if title_box is None and header_boxes:
        title_box = header_boxes[0]

    title_rects: list[pymupdf.Rect] = []
    if lang == "zh":
        title = section_title(page, title_box["bbox"]) if title_box else None
        if not title or title.count("(") != title.count(")") or title.count("（") != title.count("）"):
            fallback, rects = page_title_fallback(page)
            if fallback:
                title = fallback
                title_rects = rects
        if not title:
            title = english_title or f"Slide {page_num}"
    else:
        title = english_title
        if not title and title_box:
            title = section_title(page, title_box["bbox"])
        if not title:
            fallback, rects = page_title_fallback(page)
            if fallback:
                title = fallback
                title_rects = rects
        if not title:
            title = f"Slide {page_num}"
    title = norm_spaces(clean_chars(title))
    title = re.sub(r"^#+\s*", "", title).strip()
    title = re.sub(r"\s+", " ", title)
    if len(title) > 140:
        title = title[:140].rstrip() + "…"

    base_left = min((bx["bbox"][0] for bx in boxes if bx["class"] not in ("page-footer", "footer")), default=0.0)

    blocks = []
    for bx in boxes:
        cls = bx["class"]
        bbox = bx["bbox"]
        if cls in ("page-footer", "footer", "header"):
            continue
        if bx is title_box:
            continue
        if cls == "picture":
            raw = box_text(page, bbox)
            ocr = ocr_texts[ocr_i] if ocr_i < len(ocr_texts) else ""
            ocr_i += 1
            raw_cond = condense_figure_text(raw)
            ocr_cond = condense_figure_text(ocr) if figure_quality(ocr, lang) else ""
            use_ocr = len(ocr_cond) > len(raw_cond) * 1.2
            fig = ocr_cond if use_ocr else raw_cond
            if not fig:
                continue
            label = "图中文字（OCR）" if lang == "zh" and use_ocr else (
                "图中文字" if lang == "zh" else ("Text in figure (OCR)" if use_ocr else "Text in figure")
            )
            blocks.append(f"> **{label}**：{fig}")
            continue
        if cls == "table":
            md = table_md(page, bbox)
            if md:
                blocks.append(md)
                continue
        if cls == "caption":
            t = norm_spaces(box_text(page, bbox))
            if t:
                blocks.append(f"*{t}*")
            continue

        # text, list-item, extra section-headers (BabelDOC sometimes marks a
        # paragraph as section-header), and anything unknown
        lines = get_lines(page, bbox, title_rects)
        if not lines:
            continue
        # Drop a repeated slide title that got merged into a body text box.
        def canon(s: str) -> str:
            return re.sub(r"[\s*_`#]+", "", clean_chars(s)).lower()

        title_keys = [canon(x) for x in (title, english_title) if x]
        title_keys = [x for x in title_keys if x and not re.fullmatch(r"slide\d+", x)]
        while lines and title_keys and any(
            canon(lines[0][3]) == k
            or (len(lines[0][3]) > 4 and canon(lines[0][3]) in k)
            or (len(k) > 4 and k in canon(lines[0][3]))
            for k in title_keys
        ):
            lines.pop(0)
        if not lines:
            continue
        if any(BULLET_RE.match(t) for _, _, _, t in lines):
            md = parse_bullets(lines, bbox[0], base_left)
            if md:
                blocks.append(md)
        else:
            para = norm_spaces(clean_chars(join_lines([t for _, _, _, t in lines])))
            if para:
                blocks.append(para)

    # de-duplicate adjacent blocks and strip stray footer/page-number lines
    out = []
    for b in blocks:
        b = strip_footer_lines(b.strip(), page_num)
        if not b:
            continue
        if out and b == out[-1]:
            continue
        if out and b in out[-1]:
            continue
        out.append(b)
    body = "\n\n".join(out)
    body = demote_headers(body, 2)
    return title, body


def yaml_quote(s: str) -> str:
    return '"' + s.replace("\\", "\\\\").replace('"', '\\"') + '"'


def extract_one(lec: str, lang: str) -> dict:
    slug, en_title, zh_title = LECTURES[lec]
    if lang == "en":
        src = next(EN_DIR.glob(f"{lec}_*.pdf"))
        out_name = f"{lec}_{slug}.md"
        title = en_title
        language = "en"
        pair = f"{lec}_{slug}.zh-cn.md"
    else:
        src = next(ZH_DIR.glob(f"{lec}_*.mono.pdf"))
        out_name = f"{lec}_{slug}.zh-cn.md"
        title = zh_title
        language = "zh-CN"
        pair = f"{lec}_{slug}.md"

    with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
        ocr_doc = pymupdf.open(src)
        chunks = pymupdf4llm.to_markdown(ocr_doc, page_chunks=True, show_progress=False)

    # pymupdf4llm writes OCR text back into the page text layer; keep a clean
    # copy so titles/body only contain the original PDF text.
    clean_doc = pymupdf.open(src)
    slides = []
    for idx, chunk in enumerate(chunks):
        page = clean_doc[idx]
        toc = toc_title(chunk)
        slide_title, body = process_page(
            page,
            chunk,
            lang,
            zh_title if lang == "zh" else en_title,
            toc,
        )
        slides.append((slide_title, body))

    lines = [
        "---",
        f"title: {yaml_quote(f'{lec} · {title}')}",
        f"source: {yaml_quote(src.relative_to(ROOT).as_posix())}",
        f"language: {language}",
        f"pages: {len(slides)}",
        f"pair: {yaml_quote(pair)}",
        "---",
        "",
        f"# {lec} · {title}",
        "",
    ]
    for i, (slide_title, body) in enumerate(slides, 1):
        heading = f"## Slide {i}"
        if slide_title and not re.fullmatch(rf"Slide\s+{i}", slide_title, re.I):
            heading += f" · {slide_title}"
            if lang == "zh":
                en = en_title if i == 1 else toc_title(chunks[i - 1])
                if en and en.lower() not in slide_title.lower() and slide_title.lower() not in en.lower():
                    heading += f" / {en}"
        lines.append(heading)
        lines.append("")
        if body:
            lines.append(body)
            lines.append("")

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out_path = OUT_DIR / out_name
    out_path.write_text("\n".join(lines).rstrip() + "\n", encoding="utf-8")
    return {"lec": lec, "lang": lang, "path": out_path, "title": title, "pages": len(slides)}


def write_readme(rows: list[dict]) -> None:
    by_lec = {}
    for row in rows:
        by_lec.setdefault(row["lec"], {})[row["lang"]] = row
    lines = [
        "# Slides Markdown / 幻灯片 Markdown",
        "",
        "`resources/` 中 L00–L20 幻灯片 PDF 的 LLM 可读文本提取。每讲两份，文件名配对：",
        "",
        "- `L01_Real-Time-Systems.md` — 英文原版（`resources/slides/`）",
        "- `L01_Real-Time-Systems.zh-cn.md` — 中文 mono 版（`resources/slides-zh/mono/`）",
        "",
        "## 目录",
        "",
        "| 讲次 | 主题 | English | 中文 |",
        "| --- | --- | --- | --- |",
    ]
    for lec in sorted(by_lec):
        en = by_lec[lec].get("en")
        zh = by_lec[lec].get("zh-CN")
        title = en["title"] if en else (zh["title"] if zh else lec)
        en_link = f"[{en['path'].name}]({en['path'].name})" if en else "—"
        zh_link = f"[{zh['path'].name}]({zh['path'].name})" if zh else "—"
        lines.append(f"| {lec} | {title} | {en_link} | {zh_link} |")
    lines += [
        "",
        "## 约定",
        "",
        "- 每一页幻灯片对应一个 `## Slide N · 标题`，方便按页引用或让模型续写。",
        "- 页脚、页码和 BabelDOC 的 `<样式>` 标签已清理；表格尽量转成 Markdown 表格。",
        "- 图片本身没有导出；图中的文字用 `> **图中文字（OCR）**` 保留，OCR 结果可能有噪声。",
        "- 中文来自仓库里现有的 mono 翻译 PDF，不是这次重新翻译的；个别译文和封面标题可能带机器翻译痕迹。",
        "- 英文与中文两份文件按页一一对应，可以直接并排打开对照。",
        "",
        "## 重新生成",
        "",
        "```bash",
        "uv run --with pymupdf,pymupdf4llm python scripts/extract-slides-md.py",
        "```",
        "",
    ]
    (OUT_DIR / "README.md").write_text("\n".join(lines), encoding="utf-8")


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    rows = []
    for lec in sorted(LECTURES):
        for lang in ("en", "zh"):
            row = extract_one(lec, lang)
            rows.append(row)
            print(f"wrote {row['path'].relative_to(ROOT)} ({row['pages']} slides)")
    write_readme(rows)
    print(f"wrote {(OUT_DIR / 'README.md').relative_to(ROOT)}")


if __name__ == "__main__":
    main()
