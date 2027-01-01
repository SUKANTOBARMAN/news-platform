"""আর্টিকেল → Word (.docx)। সম্পাদনা-প্রস্তাব: 'বাদ' অংশ বাদ, 'যোগ' অংশ রাখা (চূড়ান্ত রূপ)। ফ্যাক্ট-চেক/মন্তব্য চিহ্ন যায় না।"""
import io
import os
from datetime import datetime

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor

FONT = "Nirmala UI"  # Windows/Word-এ বাংলা শেপিং সহ; না থাকলে Word বিকল্প নেয়
_ALIGN = {"left": WD_ALIGN_PARAGRAPH.LEFT, "center": WD_ALIGN_PARAGRAPH.CENTER, "right": WD_ALIGN_PARAGRAPH.RIGHT, "justify": WD_ALIGN_PARAGRAPH.JUSTIFY}


def _font(run, size=None, bold=None, italic=None):
    run.font.name = FONT
    rpr = run._element.get_or_add_rPr()
    rf = rpr.find(qn("w:rFonts"))
    if rf is None:
        rf = rpr.makeelement(qn("w:rFonts"), {})
        rpr.append(rf)
    for k in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rf.set(qn(k), FONT)
    if size:
        run.font.size = Pt(size)
    if bold is not None:
        run.bold = bold
    if italic is not None:
        run.italic = italic


def _runs(par, node, size=11):
    for c in node.get("content") or []:
        t = c.get("type")
        if t == "text":
            marks = {m.get("type") for m in c.get("marks") or []}
            if "suggestionDelete" in marks:
                continue
            r = par.add_run(c.get("text", ""))
            _font(r, size, bold="bold" in marks or None, italic="italic" in marks or None)
            if "underline" in marks:
                r.underline = True
            if "strike" in marks:
                r.font.strike = True
            if "superscript" in marks:
                r.font.superscript = True
            if "subscript" in marks:
                r.font.subscript = True
            for m in c.get("marks") or []:
                if m.get("type") == "link":
                    r.font.color.rgb = RGBColor(0x1D, 0x3F, 0xA8)
                    r.underline = True
        elif t == "hardBreak":
            par.add_run().add_break()
        else:
            _runs(par, c, size)


def _plain(node) -> str:
    if node.get("type") == "text":
        if any(m.get("type") == "suggestionDelete" for m in node.get("marks") or []):
            return ""
        return node.get("text", "")
    return "".join(_plain(c) for c in node.get("content") or [])


def _image(doc, src, upload_dir):
    if not src or not src.startswith("/uploads/"):
        return False
    path = os.path.join(upload_dir, src[len("/uploads/"):])
    if not os.path.isfile(path):
        return False
    try:
        doc.add_picture(path, width=Inches(5.5))
        doc.paragraphs[-1].alignment = WD_ALIGN_PARAGRAPH.CENTER
        return True
    except Exception:
        return False


def _caption(doc, text):
    if text:
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        _font(p.add_run(text), 9, italic=True)


def _block(doc, n, upload_dir, depth=0, list_kind=None):
    t = n.get("type")
    a = n.get("attrs") or {}
    if t == "paragraph":
        p = doc.add_paragraph()
        if a.get("textAlign") in _ALIGN:
            p.alignment = _ALIGN[a["textAlign"]]
        if list_kind:
            p.style = "List Bullet" if list_kind == "bullet" else "List Number"
        _runs(p, n)
    elif t == "heading":
        p = doc.add_paragraph()
        _font(p.add_run(_plain(n)), {1: 20, 2: 17, 3: 14}.get(a.get("level", 2), 12), bold=True)
    elif t in ("bulletList", "orderedList"):
        kind = "bullet" if t == "bulletList" else "ordered"
        for li in n.get("content") or []:
            for ch in li.get("content") or []:
                _block(doc, ch, upload_dir, depth + 1, kind)
    elif t == "blockquote":
        for ch in n.get("content") or []:
            p = doc.add_paragraph()
            p.paragraph_format.left_indent = Inches(0.4)
            _runs(p, ch)
    elif t == "pullQuote":
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        _font(p.add_run("❝ " + _plain(n) + " ❞"), 14, bold=True, italic=True)
    elif t == "callout":
        p = doc.add_paragraph()
        _font(p.add_run("ℹ " + _plain(n)), 11, bold=True)
    elif t == "articleImage":
        _image(doc, a.get("src", ""), upload_dir) or _caption(doc, "[ছবি: " + (a.get("alt") or a.get("src") or "") + "]")
        cap = " ".join(x for x in (a.get("caption"), f"ছবি: {a['credit']}" if a.get("credit") else "") if x)
        _caption(doc, cap)
    elif t == "imageGallery":
        for im in a.get("images") or []:
            _image(doc, im.get("url") or im.get("src", ""), upload_dir)
            _caption(doc, im.get("caption") or "")
    elif t == "beforeAfter":
        for lab, key in ((a.get("beforeLabel") or "আগে", "before"), (a.get("afterLabel") or "পরে", "after")):
            _caption(doc, lab)
            _image(doc, a.get(key, ""), upload_dir)
        _caption(doc, a.get("caption") or "")
    elif t == "relatedCard":
        p = doc.add_paragraph()
        _font(p.add_run("এটাও পড়ুন: " + (a.get("headline") or "")), 10, italic=True)
    elif t == "youtube":
        _caption(doc, "[ভিডিও] " + str(a.get("src") or ""))
    elif t in ("socialEmbed", "audioEmbed"):
        _caption(doc, "[এম্বেড] " + str(a.get("url") or ""))
    elif t == "citation":
        _caption(doc, "† " + str(a.get("text") or "") + (f" ({a['url']})" if a.get("url") else ""))
    elif t == "table":
        rows = n.get("content") or []
        ncols = max((len(r.get("content") or []) for r in rows), default=0)
        if rows and ncols:
            tbl = doc.add_table(rows=len(rows), cols=ncols)
            tbl.style = "Table Grid"
            for i, r in enumerate(rows):
                for j, cell in enumerate(r.get("content") or []):
                    if j < ncols:
                        c = tbl.cell(i, j)
                        c.text = ""
                        _font(c.paragraphs[0].add_run(_plain(cell)), 10, bold=cell.get("type") == "tableHeader" or None)
    elif t == "codeBlock":
        p = doc.add_paragraph()
        r = p.add_run(_plain(n))
        r.font.name = "Consolas"
    elif t == "horizontalRule":
        doc.add_paragraph("―" * 20).alignment = WD_ALIGN_PARAGRAPH.CENTER
    else:
        for ch in n.get("content") or []:
            _block(doc, ch, upload_dir, depth, list_kind)


def build_docx(article, byline: str, upload_dir: str = "uploads") -> bytes:
    doc = Document()
    if article.kicker:
        p = doc.add_paragraph()
        _font(p.add_run(article.kicker), 11, bold=True)
    p = doc.add_paragraph()
    _font(p.add_run(article.headline or ""), 24, bold=True)
    if article.sub_headline:
        _font(doc.add_paragraph().add_run(article.sub_headline), 14, italic=True)
    meta = " · ".join(x for x in (byline, article.location or "", (article.published_at or datetime.utcnow()).strftime("%d/%m/%Y")) if x)
    _font(doc.add_paragraph().add_run(meta), 9)
    for ch in (article.rich_content or {}).get("content") or []:
        _block(doc, ch, upload_dir)
    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()
