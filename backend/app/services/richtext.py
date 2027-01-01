"""সংবাদের rich_content (Tiptap JSON) — যাচাই/পরিষ্কার, শব্দ গণনা ও প্রকাশ-পূর্ব চেকলিস্ট।

কেন সার্ভারে যাচাই: ক্লায়েন্টের পাঠানো JSON সরাসরি পাঠকের ব্রাউজারে রেন্ডার হয়। তাই অজানা নোড/মার্ক,
`javascript:` ধরনের লিংক, অনুমোদনহীন এম্বেড হোস্ট ও অতি-বড় কনটেন্ট এখানেই আটকানো হয় (HTTP 422)।
অজানা অ্যাট্রিবিউট শুধু ফেলে দেওয়া হয় (নিরীহ); কিন্তু অজানা নোড/মার্ক বা বিপজ্জনক URL হলে সম্পূর্ণ প্রত্যাখ্যান —
চুপচাপ কনটেন্ট হারানোর চেয়ে লেখককে জানানো ভালো।
"""
import math
import re
from urllib.parse import urlparse

MAX_BYTES = 2_000_000
MAX_NODES = 20_000
MAX_DEPTH = 24
WORDS_PER_MINUTE = 200

# নোড → অনুমোদিত অ্যাট্রিবিউট
NODE_ATTRS: dict[str, set[str]] = {
    "doc": set(),
    "paragraph": {"textAlign", "dropCap"},
    "text": set(),
    "heading": {"level", "textAlign"},
    "bulletList": set(),
    "orderedList": {"start", "type"},
    "listItem": set(),
    "blockquote": set(),
    "horizontalRule": set(),
    "hardBreak": set(),
    "codeBlock": {"language"},
    "table": set(),
    "tableRow": set(),
    "tableHeader": {"colspan", "rowspan", "colwidth"},
    "tableCell": {"colspan", "rowspan", "colwidth"},
    "youtube": {"src", "start", "width", "height"},
    "articleImage": {"src", "alt", "caption", "credit", "align", "width"},
    "imageGallery": {"images"},
    "pullQuote": {"attribution"},
    "audioEmbed": {"url", "title"},
    "socialEmbed": {"url", "platform", "embedId", "title", "author", "thumbnail", "status", "caption"},
    "citation": {"text", "url"},
    "callout": {"tone"},
    # "এটাও পড়ুন" ইনলাইন কার্ড — অন্য আর্টিকেলের রেফারেন্স
    "relatedCard": {"articleId", "slug", "headline", "image"},
    # আগে-পরে: দুটি ছবি পাশাপাশি/ওপর-নিচ
    "beforeAfter": {"before", "after", "beforeLabel", "afterLabel", "alt", "caption"},
}
MARK_ATTRS: dict[str, set[str]] = {
    "bold": set(), "italic": set(), "strike": set(), "underline": set(), "code": set(),
    "subscript": set(), "superscript": set(),
    "link": {"href", "target", "rel", "class"},
    "highlight": {"color"},
    "textStyle": {"color"},
    "editorialComment": {"commentKey"},
    # ট্র্যাক-চেঞ্জেস: সাজেশন মোডে যোগ/মোছার প্রস্তাব
    "suggestionAdd": {"authorId", "authorName", "at"},
    "suggestionDelete": {"authorId", "authorName", "at"},
    # ফ্যাক্ট-চেক চিহ্ন: দাবির পাশে "যাচাই করুন" — শুধু সম্পাদকীয় কাজে, পাঠকের কাছে যায় না
    "factCheck": {"key", "status", "note", "by", "at"},
}
SUGGESTION_MARKS = ("suggestionAdd", "suggestionDelete")
FACTCHECK_STATUSES = ("pending", "verified", "disputed")

_COLOR = re.compile(r"^(#[0-9a-fA-F]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)|[a-zA-Z]{3,20}|var\(--[a-zA-Z0-9-]+\))$")
_ALIGN = {"left", "center", "right", "justify"}
_YT_HOSTS = {"youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "www.youtube-nocookie.com", "youtube-nocookie.com"}
_SOCIAL_HOSTS = (
    "twitter.com", "x.com", "instagram.com", "facebook.com", "fb.watch", "fb.com",
    "tiktok.com", "youtube.com", "youtu.be", "t.me", "threads.net",
    "vimeo.com", "open.spotify.com", "soundcloud.com",
)
_PLATFORMS = {"twitter", "instagram", "facebook", "tiktok", "youtube", "telegram", "threads", "vimeo", "spotify", "soundcloud"}
_TONES = {"info", "warning", "note", "success"}


class ContentError(ValueError):
    """কনটেন্ট অগ্রহণযোগ্য — বার্তা সরাসরি ব্যবহারকারীকে দেখানো যায়।"""


def _host_ok(host: str, allowed: tuple[str, ...] | set[str]) -> bool:
    host = (host or "").lower()
    return any(host == h or host.endswith("." + h) for h in allowed)


def _safe_url(value, *, allow_relative=True, schemes=("http", "https"), hosts=None, label="URL") -> str:
    if value in (None, ""):
        return ""
    if not isinstance(value, str) or len(value) > 2048 or re.search(r"[\x00-\x1f\s]", value.strip()):
        raise ContentError(f"{label} সঠিক নয়")
    v = value.strip()
    p = urlparse(v)
    if not p.scheme:
        if allow_relative and (v.startswith("/") or v.startswith("#")) and not v.startswith("//"):
            return v
        raise ContentError(f"{label} সঠিক নয়: {v[:60]}")
    if p.scheme.lower() not in schemes:
        raise ContentError(f"{label}-এ অনুমোদিত নয় এমন প্রোটোকল: {p.scheme}:")
    if not p.netloc:
        raise ContentError(f"{label} সঠিক নয়")
    if hosts is not None and not _host_ok(p.hostname or "", hosts):
        raise ContentError(f"{label}-এর ওয়েবসাইট অনুমোদিত তালিকায় নেই: {p.hostname}")
    return v


def _clean_attrs(kind: str, name: str, attrs: dict | None) -> dict:
    allowed = (NODE_ATTRS if kind == "node" else MARK_ATTRS)[name]
    out = {k: v for k, v in (attrs or {}).items() if k in allowed}
    if "textAlign" in out and out["textAlign"] not in _ALIGN:
        out.pop("textAlign")
    if name == "heading":
        lvl = out.get("level", 2)
        if not isinstance(lvl, int) or not 1 <= lvl <= 6:
            raise ContentError("হেডিং লেভেল ১–৬ হতে হবে")
    if "color" in out:
        c = out["color"]
        if c is not None and not (isinstance(c, str) and _COLOR.match(c.strip())):
            raise ContentError("রং সঠিক নয়")
    if name in SUGGESTION_MARKS:
        aid = out.get("authorId")
        if isinstance(aid, bool) or not isinstance(aid, int):
            out.pop("authorId", None)
        for k in ("authorName", "at"):
            v = out.get(k)
            if not isinstance(v, str):
                out.pop(k, None)
            else:
                out[k] = v[:80]
    if name == "link":
        href = _safe_url(out.get("href"), schemes=("http", "https", "mailto", "tel"), label="লিংকের URL")
        out["href"] = href
        out["rel"] = "noopener noreferrer nofollow" if href.startswith(("http://", "https://")) and out.get("rel") and "nofollow" in str(out["rel"]) else "noopener noreferrer"
        if out.get("target") not in (None, "_blank", "_self"):
            out["target"] = "_blank"
        out.pop("class", None)
    elif name == "youtube":
        out["src"] = _safe_url(out.get("src"), allow_relative=False, hosts=_YT_HOSTS, label="YouTube URL")
    elif name == "articleImage":
        out["src"] = _safe_url(out.get("src"), label="ছবির URL")
        for k in ("alt", "caption", "credit"):
            if k in out and not isinstance(out[k], str):
                out[k] = ""
        if out.get("align") not in (None, "left", "center", "right", "wide", "full"):
            out.pop("align")
        if "width" in out:
            w = out["width"]
            if isinstance(w, bool) or not isinstance(w, (int, float)):
                out.pop("width")
            else:
                out["width"] = int(min(100, max(20, w)))
    elif name == "audioEmbed":
        out["url"] = _safe_url(out.get("url"), label="অডিও URL")
    elif name == "socialEmbed":
        out["url"] = _safe_url(out.get("url"), allow_relative=False, hosts=_SOCIAL_HOSTS, label="সোশ্যাল পোস্টের URL")
        # প্ল্যাটফর্ম ও আইডি ক্লায়েন্টের কথায় নয় — URL থেকে সার্ভার নিজে নির্ণয় করে
        from app.services.oembed import parse_url as _parse_embed
        pe = _parse_embed(out["url"])
        if pe:
            out["url"], out["platform"], out["embedId"] = pe.url, pe.provider, pe.embed_id
        else:
            out["embedId"] = ""
            if out.get("platform") not in _PLATFORMS:
                out["platform"] = "twitter"
        for k, lim in (("title", 300), ("author", 120), ("caption", 500)):
            v = out.get(k)
            out[k] = v[:lim] if isinstance(v, str) else ""
        out["thumbnail"] = _safe_url(out.get("thumbnail"), allow_relative=False, schemes=("https",), label="এমবেডের থাম্বনেইল URL") if out.get("thumbnail") else ""
        if out.get("status") not in ("ok", "broken", "unchecked", "unknown"):
            out["status"] = "unchecked"
    elif name == "citation":
        if out.get("url"):
            out["url"] = _safe_url(out["url"], label="সূত্রের URL")
    elif name == "imageGallery":
        imgs = out.get("images") or []
        if not isinstance(imgs, list) or len(imgs) > 100:
            raise ContentError("গ্যালারিতে সর্বোচ্চ ১০০টি ছবি")
        clean = []
        for im in imgs:
            if not isinstance(im, dict):
                continue
            clean.append({
                # ফ্রন্টএন্ড `url` কী ব্যবহার করে; পুরনো `src` গ্রহণ করে `url`-এ আনা হয় (আগে URL চুপচাপ মুছে যেত)
                "url": _safe_url(im.get("url") or im.get("src"), label="গ্যালারির ছবির URL"),
                "alt": str(im.get("alt") or "")[:500],
                "caption": str(im.get("caption") or "")[:1000],
                "credit": str(im.get("credit") or "")[:255],
            })
        out["images"] = clean
    elif name == "callout":
        if out.get("tone") not in _TONES:
            out["tone"] = "info"
    elif name == "relatedCard":
        aid = out.get("articleId")
        if isinstance(aid, bool) or not isinstance(aid, int) or aid < 1:
            raise ContentError("\"এটাও পড়ুন\" কার্ডে আর্টিকেল সঠিক নয়")
        out["slug"] = str(out.get("slug") or "")[:255]
        out["headline"] = str(out.get("headline") or "")[:300]
        out["image"] = _safe_url(out.get("image"), label="কার্ডের ছবির URL")
    elif name == "beforeAfter":
        for k in ("before", "after"):
            out[k] = _safe_url(out.get(k), label="আগে-পরে ছবির URL")
        for k, lim in (("beforeLabel", 40), ("afterLabel", 40), ("alt", 300), ("caption", 500)):
            v = out.get(k)
            out[k] = v[:lim] if isinstance(v, str) else ""
    elif name == "factCheck":
        if out.get("status") not in FACTCHECK_STATUSES:
            out["status"] = "pending"
        for k in ("key", "note", "by", "at"):
            v = out.get(k)
            out[k] = v[:500 if k == "note" else 80] if isinstance(v, str) else ""
    return out


def sanitize(doc, *, _depth=0, _counter=None):
    """যাচাই করে পরিষ্কার কপি ফেরত দেয়; আপত্তিকর হলে ContentError।"""
    top = _counter is None
    if top:
        if not isinstance(doc, dict) or doc.get("type") != "doc":
            raise ContentError("কনটেন্টের গঠন সঠিক নয় (type: doc দরকার)")
        import json
        if len(json.dumps(doc, ensure_ascii=False)) > MAX_BYTES:
            raise ContentError("লেখা অতিরিক্ত বড় (সর্বোচ্চ ~২ MB)")
        _counter = [0]
    _counter[0] += 1
    if _counter[0] > MAX_NODES:
        raise ContentError("লেখায় অতিরিক্ত বেশি উপাদান")
    if _depth > MAX_DEPTH:
        raise ContentError("লেখার গঠন অতিরিক্ত গভীর")
    if not isinstance(doc, dict):
        raise ContentError("কনটেন্টের গঠন সঠিক নয়")
    t = doc.get("type")
    if t not in NODE_ATTRS:
        raise ContentError(f"অনুমোদিত নয় এমন উপাদান: {str(t)[:40]}")
    out: dict = {"type": t}
    attrs = _clean_attrs("node", t, doc.get("attrs"))
    if attrs or t in ("heading",):
        out["attrs"] = attrs
    if t == "text":
        text = doc.get("text", "")
        if not isinstance(text, str):
            raise ContentError("টেক্সট সঠিক নয়")
        out["text"] = text
        marks = []
        for m in doc.get("marks") or []:
            mt = m.get("type") if isinstance(m, dict) else None
            if mt not in MARK_ATTRS:
                raise ContentError(f"অনুমোদিত নয় এমন ফরম্যাটিং: {str(mt)[:40]}")
            cm = {"type": mt}
            ma = _clean_attrs("mark", mt, m.get("attrs"))
            if ma:
                cm["attrs"] = ma
            marks.append(cm)
        if marks:
            out["marks"] = marks
    children = doc.get("content")
    if children is not None:
        if not isinstance(children, list):
            raise ContentError("কনটেন্টের গঠন সঠিক নয়")
        out["content"] = [sanitize(c, _depth=_depth + 1, _counter=_counter) for c in children]
    return out


# ── টেক্সট, গণনা ──

def _walk(node):
    yield node
    for c in node.get("content") or []:
        yield from _walk(c)


def extract_text(doc: dict | None) -> str:
    if not doc:
        return ""
    parts: list[str] = []

    def rec(n):
        if n.get("type") == "text":
            if any(m.get("type") == "suggestionDelete" for m in n.get("marks") or []):
                return  # মোছার প্রস্তাব দেওয়া অংশ চূড়ান্ত লেখায় থাকবে না
            parts.append(n.get("text", ""))
        elif n.get("type") in ("paragraph", "heading", "listItem", "blockquote", "pullQuote", "tableCell", "tableHeader", "callout", "codeBlock"):
            for c in n.get("content") or []:
                rec(c)
            parts.append("\n")
            return
        for c in n.get("content") or []:
            if n.get("type") != "text":
                rec(c)

    rec(doc)
    return "".join(parts)


_WORD = re.compile(r"[\w\u0980-\u09FF]+", re.UNICODE)


def count_words(text: str) -> int:
    return len(_WORD.findall(text or ""))


def stats(doc: dict | None) -> tuple[int, int]:
    """(শব্দ, পড়ার সময় মিনিট) — খালি লেখায় (০, ০)।"""
    words = count_words(extract_text(doc))
    if words == 0:
        return 0, 0
    return words, max(1, math.ceil(words / WORDS_PER_MINUTE))


# ── প্রকাশ-পূর্ব চেকলিস্ট ──

def count_suggestions(doc: dict | None) -> int:
    """অমীমাংসিত যোগ/মোছার প্রস্তাবের সংখ্যা (টেক্সট-নোড ধরে)"""
    total = 0

    def rec(n):
        nonlocal total
        if not isinstance(n, dict):
            return
        if n.get("type") == "text" and any(m.get("type") in SUGGESTION_MARKS for m in n.get("marks") or []):
            total += 1
        for c in n.get("content") or []:
            rec(c)

    rec(doc)
    return total


def count_factchecks(doc: dict | None) -> dict[str, int]:
    """ফ্যাক্ট-চেক চিহ্ন গণনা (একই key-র একাধিক টেক্সট-নোড একবার গোনা হয়)।"""
    seen: dict[str, str] = {}
    n_anon = 0

    def rec(n):
        nonlocal n_anon
        if not isinstance(n, dict):
            return
        for m in n.get("marks") or []:
            if m.get("type") == "factCheck":
                a = m.get("attrs") or {}
                k = a.get("key") or f"anon{n_anon}"
                if not a.get("key"):
                    n_anon += 1
                seen[k] = a.get("status", "pending")
        for c in n.get("content") or []:
            rec(c)

    rec(doc)
    out = {"pending": 0, "verified": 0, "disputed": 0}
    for st in seen.values():
        out[st if st in out else "pending"] += 1
    return out


def strip_internal(doc):
    """পাঠকের জন্য: সম্পাদকীয় অভ্যন্তরীণ মার্ক (ফ্যাক্ট-চেক নোট) সরিয়ে কপি ফেরত দেয়।"""
    if not isinstance(doc, dict):
        return doc
    out = dict(doc)
    if "marks" in out:
        marks = [m for m in out["marks"] if m.get("type") != "factCheck"]
        if marks:
            out["marks"] = marks
        else:
            out.pop("marks")
    if "content" in out:
        out["content"] = [strip_internal(c) for c in out["content"]]
    return out


def checklist(doc: dict | None, *, headline: str, has_featured_image: bool, has_category: bool,
              seo_description: str | None, excerpt: str | None) -> list[dict]:
    items: list[dict] = []

    def add(code, level, msg, count=None):
        items.append({"code": code, "level": level, "message": msg, "count": count})

    pending = count_suggestions(doc)
    if pending:
        add("suggestions_pending", "error", f"{pending}টি অমীমাংসিত সম্পাদনা-প্রস্তাব আছে — গ্রহণ বা বাতিল করুন", pending)
    fc = count_factchecks(doc)
    if fc["disputed"]:
        add("factcheck_disputed", "error", f"{fc['disputed']}টি দাবি 'বিতর্কিত' চিহ্নিত — সংশোধন করে 'যাচাইকৃত' করুন বা চিহ্ন সরান", fc["disputed"])
    if fc["pending"]:
        add("factcheck_pending", "error", f"{fc['pending']}টি দাবি যাচাই বাকি", fc["pending"])
    if not headline or not headline.strip():
        add("headline_empty", "error", "শিরোনাম নেই")
    elif len(headline) > 110:
        add("headline_long", "warn", f"শিরোনাম বেশ লম্বা ({len(headline)} অক্ষর) — ১১০-এর মধ্যে রাখা ভালো")
    if not has_category:
        add("category_missing", "error", "বিভাগ বাছা হয়নি")

    text = extract_text(doc)
    words = count_words(text)
    if words == 0:
        add("body_empty", "error", "লেখার মূল অংশ খালি")
    elif words < 120:
        add("body_short", "warn", f"লেখা খুব ছোট ({words} শব্দ)")

    broken_embeds = 0
    no_alt = no_credit = bad_links = empty_headings = body_h1 = long_paras = empty_paras = insecure = 0
    ext_links = 0
    if doc:
        prev_empty = False
        for n in _walk(doc):
            t = n.get("type")
            a = n.get("attrs") or {}
            if t == "articleImage":
                if not (a.get("alt") or "").strip():
                    no_alt += 1
                if not (a.get("credit") or "").strip():
                    no_credit += 1
            elif t == "imageGallery":
                for im in a.get("images") or []:
                    if not (im.get("alt") or "").strip():
                        no_alt += 1
            elif t == "socialEmbed":
                if a.get("status") == "broken":
                    broken_embeds += 1
            elif t == "beforeAfter":
                if not (a.get("alt") or "").strip():
                    no_alt += 1
                if not a.get("before") or not a.get("after"):
                    bad_links += 1
            elif t == "heading":
                if not extract_text(n).strip():
                    empty_headings += 1
                if a.get("level") == 1:
                    body_h1 += 1
            elif t == "paragraph":
                ptxt = extract_text(n).strip()
                if not ptxt and not (n.get("content")):
                    if prev_empty:
                        empty_paras += 1
                    prev_empty = True
                else:
                    prev_empty = False
                    if count_words(ptxt) > 250:
                        long_paras += 1
            for m in n.get("marks") or []:
                if m.get("type") == "link":
                    href = (m.get("attrs") or {}).get("href") or ""
                    if not href:
                        bad_links += 1
                    elif href.startswith("http://"):
                        insecure += 1
                        ext_links += 1
                    elif href.startswith("https://"):
                        ext_links += 1
    if no_alt:
        add("image_alt_missing", "warn", f"{no_alt}টি ছবিতে alt টেক্সট নেই (দৃষ্টিপ্রতিবন্ধীদের জন্য ও SEO-র জন্য দরকার)", no_alt)
    if no_credit:
        add("image_credit_missing", "info", f"{no_credit}টি ছবিতে ক্রেডিট/সূত্র নেই", no_credit)
    if not has_featured_image:
        add("featured_image_missing", "warn", "ফিচার্ড ইমেজ নেই")
    if broken_embeds:
        add("embed_broken", "error", f"{broken_embeds}টি এমবেড ভাঙা (মূল পোস্ট নেই) — সরান বা সাধারণ লিংকে বদলান", broken_embeds)
    if bad_links:
        add("link_empty", "warn", f"{bad_links}টি লিংকের ঠিকানা ফাঁকা", bad_links)
    if insecure:
        add("link_insecure", "info", f"{insecure}টি লিংক http (https নয়)", insecure)
    if empty_headings:
        add("heading_empty", "warn", f"{empty_headings}টি হেডিং খালি", empty_headings)
    if body_h1:
        add("heading_h1", "warn", "লেখার ভেতরে H1 আছে — শিরোনামই পাতার H1, ভেতরে H2/H3 ব্যবহার করুন", body_h1)
    if long_paras:
        add("paragraph_long", "info", f"{long_paras}টি অনুচ্ছেদ ২৫০ শব্দের বেশি — ভেঙে দিলে পড়া সহজ হয়", long_paras)
    if empty_paras:
        add("paragraph_empty", "info", f"{empty_paras}টি অতিরিক্ত ফাঁকা অনুচ্ছেদ", empty_paras)
    if not (seo_description or "").strip():
        add("seo_description_missing", "info", "SEO বর্ণনা নেই")
    if not (excerpt or "").strip():
        add("excerpt_missing", "info", "সারসংক্ষেপ নেই")
    return items
