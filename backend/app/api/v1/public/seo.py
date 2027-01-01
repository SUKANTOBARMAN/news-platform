"""
SEO ও সিন্ডিকেশন (Role: public) — sitemap, Google News sitemap, RSS, robots.txt,
আর্টিকেলের মেটা (Open Graph/Twitter/JSON-LD) এবং সোশ্যাল-ক্রলারের জন্য শেয়ার-পেজ।

রুট দুই জায়গায় মাউন্ট হয়: /api/v1/public/seo/... এবং রুটে (/sitemap.xml, /rss.xml, /robots.txt, /share/{slug})
— যাতে রিভার্স-প্রক্সি (Caddy/Nginx/Vite) ওয়েবসাইটের ডোমেইন থেকেই এগুলো সার্ভ করতে পারে।
"""
import json
from datetime import datetime, timedelta, timezone
from email.utils import format_datetime
from xml.sax.saxutils import escape

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import HTMLResponse, JSONResponse, PlainTextResponse, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.core.config import settings
from app.models.article import Article, ArticleAuthor, SlugRedirect
from app.models.compliance import SeoMetadata
from app.models.settings import Page
from app.models.taxonomy import Category
from app.models.user import User
from app.services.article_media import attach_featured_images

router = APIRouter()

SITEMAP_PAGE = 5000
CACHE = {"Cache-Control": "public, max-age=300, s-maxage=600"}
XML = "application/xml; charset=utf-8"


def _site() -> str:
    return settings.SITE_URL.rstrip("/")


def _abs(path: str) -> str:
    if path.startswith("http"):
        return path
    return f"{_site()}{path if path.startswith('/') else '/' + path}"


def _iso(dt: datetime | None) -> str:
    dt = dt or datetime.now(timezone.utc).replace(tzinfo=None)
    return dt.replace(microsecond=0).isoformat() + "+00:00"


def _rfc822(dt: datetime | None) -> str:
    dt = (dt or datetime.now(timezone.utc).replace(tzinfo=None)).replace(tzinfo=timezone.utc)
    return format_datetime(dt)


def _published():
    return select(Article).where(Article.status == "published")


# ───────── robots.txt ─────────


@router.get("/robots.txt", response_class=PlainTextResponse)
def robots_txt():
    body = (
        "User-agent: *\n"
        "Allow: /\n"
        "Disallow: /admin\n"
        "Disallow: /editorial\n"
        "Disallow: /api/\n"
        "Disallow: /login\n"
        "Disallow: /profile\n"
        "Disallow: /search\n"
        f"\nSitemap: {_abs('/sitemap.xml')}\n"
        f"Sitemap: {_abs('/news-sitemap.xml')}\n"
    )
    return PlainTextResponse(body, headers=CACHE)


# ───────── sitemap ─────────


@router.get("/sitemap.xml")
def sitemap_index(db: Session = Depends(get_db)):
    total = db.scalar(select(func.count(Article.id)).where(Article.status == "published")) or 0
    pages = max(1, -(-total // SITEMAP_PAGE))
    items = [f"<sitemap><loc>{escape(_abs('/sitemap-static.xml'))}</loc></sitemap>"]
    items += [f"<sitemap><loc>{escape(_abs(f'/sitemap-articles-{n}.xml'))}</loc></sitemap>" for n in range(1, pages + 1)]
    xml = '<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + "".join(items) + "</sitemapindex>"
    return Response(xml, media_type=XML, headers=CACHE)


@router.get("/sitemap-static.xml")
def sitemap_static(db: Session = Depends(get_db)):
    urls = [(_abs("/"), None, "1.0", "hourly")]
    for c in db.scalars(select(Category).order_by(Category.id)):
        urls.append((_abs(f"/category/{c.slug}"), None, "0.6", "hourly"))
    for p in db.scalars(select(Page).where(Page.is_active == True)):  # noqa: E712
        urls.append((_abs(f"/pages/{p.slug}"), None, "0.3", "monthly"))
    body = "".join(
        f"<url><loc>{escape(u)}</loc>" + (f"<lastmod>{_iso(m)}</lastmod>" if m else "") + f"<changefreq>{cf}</changefreq><priority>{pr}</priority></url>"
        for u, m, pr, cf in urls
    )
    xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + body + "</urlset>"
    return Response(xml, media_type=XML, headers=CACHE)


@router.get("/sitemap-articles-{page}.xml")
def sitemap_articles(page: int, db: Session = Depends(get_db)):
    if page < 1:
        raise HTTPException(status_code=404)
    rows = db.scalars(
        _published().order_by(Article.published_at.desc(), Article.id.desc()).offset((page - 1) * SITEMAP_PAGE).limit(SITEMAP_PAGE)
    ).all()
    if not rows and page > 1:
        raise HTTPException(status_code=404)
    body = "".join(
        f"<url><loc>{escape(_abs(f'/articles/{a.slug}'))}</loc><lastmod>{_iso(a.updated_at or a.published_at)}</lastmod></url>" for a in rows
    )
    xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + body + "</urlset>"
    return Response(xml, media_type=XML, headers=CACHE)


@router.get("/news-sitemap.xml")
def news_sitemap(db: Session = Depends(get_db)):
    """Google News — শুধু গত ৪৮ ঘণ্টার প্রকাশিত লেখা (সর্বোচ্চ ১০০০)।"""
    since = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(hours=48)
    rows = db.scalars(_published().where(Article.published_at >= since).order_by(Article.published_at.desc()).limit(1000)).all()
    name = escape(settings.SITE_NAME)
    body = "".join(
        "<url>"
        f"<loc>{escape(_abs(f'/articles/{a.slug}'))}</loc>"
        "<news:news>"
        f"<news:publication><news:name>{name}</news:name><news:language>{escape(a.locale or 'bn')}</news:language></news:publication>"
        f"<news:publication_date>{_iso(a.published_at)}</news:publication_date>"
        f"<news:title>{escape(a.headline)}</news:title>"
        "</news:news></url>"
        for a in rows
    )
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">'
        + body + "</urlset>"
    )
    return Response(xml, media_type=XML, headers=CACHE)


# ───────── RSS ─────────


def _rss(title: str, link: str, desc: str, articles: list[Article]) -> Response:
    items = "".join(
        "<item>"
        f"<title>{escape(a.headline)}</title>"
        f"<link>{escape(_abs(f'/articles/{a.slug}'))}</link>"
        f"<guid isPermaLink=\"true\">{escape(_abs(f'/articles/{a.slug}'))}</guid>"
        f"<pubDate>{_rfc822(a.published_at)}</pubDate>"
        f"<description>{escape(a.excerpt or a.sub_headline or '')}</description>"
        + (f'<enclosure url="{escape(_abs(a.featured_image_url))}" type="image/jpeg" length="0"/>' if getattr(a, "featured_image_url", None) else "")
        + "</item>"
        for a in articles
    )
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel>'
        f"<title>{escape(title)}</title><link>{escape(link)}</link><description>{escape(desc)}</description>"
        f"<language>bn</language><lastBuildDate>{_rfc822(None)}</lastBuildDate>{items}</channel></rss>"
    )
    return Response(xml, media_type="application/rss+xml; charset=utf-8", headers=CACHE)


@router.get("/rss.xml")
def rss_all(db: Session = Depends(get_db)):
    arts = list(db.scalars(_published().order_by(Article.published_at.desc()).limit(50)))
    attach_featured_images(db, arts)
    return _rss(settings.SITE_NAME, _abs("/"), f"{settings.SITE_NAME} — সর্বশেষ খবর", arts)


@router.get("/rss/{category_slug}.xml")
def rss_category(category_slug: str, db: Session = Depends(get_db)):
    cat = db.scalar(select(Category).where(Category.slug == category_slug))
    if not cat:
        raise HTTPException(status_code=404, detail="ক্যাটাগরি পাওয়া যায়নি")
    arts = list(db.scalars(_published().where(Article.primary_category_id == cat.id).order_by(Article.published_at.desc()).limit(50)))
    attach_featured_images(db, arts)
    return _rss(f"{settings.SITE_NAME} — {cat.name}", _abs(f"/category/{cat.slug}"), cat.name, arts)


# ───────── আর্টিকেল মেটা ───────── 


def build_article_meta(db: Session, article: Article) -> dict:
    attach_featured_images(db, [article], detail=True)
    seo = db.scalar(select(SeoMetadata).where(SeoMetadata.seoable_type == "Article", SeoMetadata.seoable_id == article.id))
    title = (seo.meta_title if seo and seo.meta_title else None) or article.seo_title or article.headline
    desc = (seo.meta_description if seo and seo.meta_description else None) or article.seo_description or article.excerpt or article.sub_headline or ""
    canonical = (seo.canonical_url if seo and seo.canonical_url else None) or _abs(f"/articles/{article.slug}")
    image = _abs(article.featured_image_url) if getattr(article, "featured_image_url", None) else None
    author_names = [
        f"{u.first_name} {u.last_name}".strip()
        for u in db.scalars(select(User).join(ArticleAuthor, ArticleAuthor.user_id == User.id).where(ArticleAuthor.article_id == article.id))
    ]
    author = article.custom_byline or (", ".join(author_names) if author_names else settings.SITE_NAME)
    json_ld = {
        "@context": "https://schema.org",
        "@type": "NewsArticle",
        "mainEntityOfPage": {"@type": "WebPage", "@id": canonical},
        "headline": article.headline[:110],
        "description": desc,
        "datePublished": _iso(article.published_at),
        "dateModified": _iso(article.updated_at or article.published_at),
        "author": [{"@type": "Person", "name": n} for n in (author_names or [author])],
        "publisher": {"@type": "Organization", "name": settings.SITE_NAME, "url": _site()},
        "inLanguage": article.locale or "bn",
        "isAccessibleForFree": not (article.is_paywalled or article.is_premium),
    }
    if image:
        json_ld["image"] = [image]
    return {
        "title": title,
        "description": desc,
        "canonical": canonical,
        "robots": "index, follow",
        "author": author,
        "published_time": _iso(article.published_at),
        "modified_time": _iso(article.updated_at or article.published_at),
        "locale": article.locale or "bn",
        "og": {
            "og:type": "article",
            "og:title": title,
            "og:description": desc,
            "og:url": canonical,
            "og:site_name": settings.SITE_NAME,
            "og:locale": "bn_BD",
            **({"og:image": image} if image else {}),
            "article:published_time": _iso(article.published_at),
        },
        "twitter": {
            "twitter:card": "summary_large_image" if image else "summary",
            "twitter:title": title,
            "twitter:description": desc,
            **({"twitter:image": image} if image else {}),
        },
        "json_ld": json_ld,
    }


def _published_by_slug(db: Session, slug: str) -> Article:
    art = db.scalar(select(Article).where(Article.slug == slug, Article.status == "published"))
    if not art:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")
    return art


@router.get("/seo/articles/{slug}")
def article_meta(slug: str, db: Session = Depends(get_db)):
    return JSONResponse(build_article_meta(db, _published_by_slug(db, slug)), headers=CACHE)


@router.get("/seo/redirect/{slug}")
def slug_redirect(slug: str, db: Session = Depends(get_db)):
    """পুরনো slug-এ এলে নতুন slug জানায় — ফ্রন্টএন্ড এটা দিয়ে 301-এর মতো কাজ করে।"""
    row = db.scalar(select(SlugRedirect).where(SlugRedirect.old_slug == slug))
    art = db.get(Article, row.article_id) if row else None
    if not art or art.status != "published":
        raise HTTPException(status_code=404, detail="রিডাইরেক্ট নেই")
    return {"slug": art.slug}


@router.get("/share/{slug}", response_class=HTMLResponse)
def share_page(slug: str, db: Session = Depends(get_db)):
    """ফেসবুক/টুইটার/হোয়াটসঅ্যাপ ক্রলার JS চালায় না — তাই এই সরল HTML-এ OG ট্যাগ থাকে; মানুষ হলে আসল পেজে চলে যায়।"""
    art = db.scalar(select(Article).where(Article.slug == slug, Article.status == "published"))
    if not art:
        row = db.scalar(select(SlugRedirect).where(SlugRedirect.old_slug == slug))
        art = db.get(Article, row.article_id) if row else None
        if not art or art.status != "published":
            raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")
    m = build_article_meta(db, art)
    tags = "".join(f'<meta property="{escape(k)}" content="{escape(str(v), {chr(34): "&quot;"})}">' for k, v in m["og"].items())
    tags += "".join(f'<meta name="{escape(k)}" content="{escape(str(v), {chr(34): "&quot;"})}">' for k, v in m["twitter"].items())
    ld = json.dumps(m["json_ld"], ensure_ascii=False).replace("</", "<\\/")
    html = (
        f'<!doctype html><html lang="bn"><head><meta charset="utf-8"><title>{escape(m["title"])}</title>'
        f'<meta name="description" content="{escape(m["description"], {chr(34): "&quot;"})}">'
        f'<link rel="canonical" href="{escape(m["canonical"])}">{tags}'
        f'<script type="application/ld+json">{ld}</script>'
        f'<meta http-equiv="refresh" content="0; url={escape(m["canonical"])}"></head>'
        f'<body><a href="{escape(m["canonical"])}">{escape(m["title"])}</a></body></html>'
    )
    return HTMLResponse(html, headers=CACHE)
