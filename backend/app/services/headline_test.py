"""লাইভ A/B শিরোনাম: পরীক্ষা শুরু/শেষ, গণনা, ফলাফল-বিশ্লেষণ।

ক্যাশ-বান্ধব নকশা: পাবলিক রেসপন্স সবার জন্য এক — তাতে সব বিকল্প থাকে, ব্রাউজার নিজে একটি বেছে মনে রাখে।
গণনা: "দেখা" (শিরোনাম পর্দায় এলে) ও "ক্লিক" (শিরোনামে চাপলে)। ক্লিক কখনো দেখার বেশি গোনা হয় না।
"""
import math
import re
from datetime import datetime

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core import cache
from app.models.article import Article
from app.models.headline_test import HeadlineExperiment, HeadlineExperimentStat

KEYS = "ABCD"
MAX_VARIANTS = 4


def active_payloads(db: Session, article_ids: list[int]) -> dict[int, dict]:
    if not article_ids:
        return {}
    rows = db.scalars(select(HeadlineExperiment).where(
        HeadlineExperiment.article_id.in_(article_ids), HeadlineExperiment.status == "running"))
    return {e.article_id: {"id": e.id, "variants": e.variants} for e in rows}


def attach(db: Session, articles: list[Article]) -> None:
    m = active_payloads(db, [a.id for a in articles])
    for a in articles:
        a.headline_test = m.get(a.id)


def get_running(db: Session, article_id: int) -> HeadlineExperiment | None:
    return db.scalar(select(HeadlineExperiment).where(
        HeadlineExperiment.article_id == article_id, HeadlineExperiment.status == "running"))


def get_latest(db: Session, article_id: int) -> HeadlineExperiment | None:
    return db.scalar(select(HeadlineExperiment).where(HeadlineExperiment.article_id == article_id)
                     .order_by(HeadlineExperiment.id.desc()).limit(1))


def start(db: Session, article: Article, texts: list[str], user_id: int | None, min_impressions: int = 500) -> HeadlineExperiment:
    clean: list[str] = []
    for t in texts:
        t = re.sub(r"\s+", " ", t or "").strip()[:300]
        if t and t != article.headline and t not in clean:
            clean.append(t)
    clean = clean[: MAX_VARIANTS - 1]
    if not clean:
        raise ValueError("কমপক্ষে একটি বিকল্প শিরোনাম লাগবে")
    exp = HeadlineExperiment(
        article_id=article.id, started_by=user_id, min_impressions=min_impressions,
        variants=[{"key": KEYS[i], "text": t} for i, t in enumerate([article.headline] + clean)],
    )
    db.add(exp)
    db.flush()
    for v in exp.variants:
        db.add(HeadlineExperimentStat(experiment_id=exp.id, variant_key=v["key"]))
    db.commit()
    cache.bump_epoch()
    return exp


def stop(db: Session, exp: HeadlineExperiment, winner_key: str | None, apply: bool) -> Article | None:
    """পরীক্ষা শেষ। apply=true হলে বিজয়ী শিরোনাম মূল শিরোনাম হয় (পুরনোটি বিকল্প-তালিকায় যায়)।"""
    art = db.get(Article, exp.article_id)
    if winner_key and winner_key not in {v["key"] for v in exp.variants}:
        raise ValueError("বিকল্পটি এই পরীক্ষার নয়")
    exp.status, exp.ended_at, exp.winner_key = "finished", datetime.utcnow(), winner_key
    if apply and winner_key and art:
        new = next(v["text"] for v in exp.variants if v["key"] == winner_key)
        if new != art.headline:
            old = art.headline
            art.headline_variants = [old] + [x for x in (art.headline_variants or []) if x not in (old, new)][:7]
            art.headline = new
    db.commit()
    cache.bump_epoch()
    return art


def record(db: Session, exp_id: int, key: str, kind: str) -> bool:
    """একটি দেখা/ক্লিক গোনে। অবৈধ বা শেষ-হওয়া পরীক্ষায় false।"""
    S = HeadlineExperimentStat
    ok = db.scalar(select(HeadlineExperiment.id).where(HeadlineExperiment.id == exp_id, HeadlineExperiment.status == "running"))
    if not ok:
        return False
    if kind == "view":
        stmt = update(S).where(S.experiment_id == exp_id, S.variant_key == key).values(impressions=S.impressions + 1)
    else:  # ক্লিক ≤ দেখা
        stmt = update(S).where(S.experiment_id == exp_id, S.variant_key == key, S.clicks < S.impressions).values(clicks=S.clicks + 1)
    return db.execute(stmt).rowcount > 0


def _p_value(c1: int, n1: int, c2: int, n2: int) -> float:
    if n1 == 0 or n2 == 0:
        return 1.0
    p = (c1 + c2) / (n1 + n2)
    se = math.sqrt(p * (1 - p) * (1 / n1 + 1 / n2))
    if se == 0:
        return 1.0
    z = abs(c1 / n1 - c2 / n2) / se
    return math.erfc(z / math.sqrt(2))  # দ্বিমুখী


def analyze(db: Session, exp: HeadlineExperiment) -> dict:
    stats = {s.variant_key: s for s in db.scalars(select(HeadlineExperimentStat).where(HeadlineExperimentStat.experiment_id == exp.id))}
    rows = []
    for v in exp.variants:
        s = stats.get(v["key"])
        imp, clk = (s.impressions, s.clicks) if s else (0, 0)
        rows.append({"key": v["key"], "text": v["text"], "impressions": imp, "clicks": clk,
                     "ctr": round(clk / imp * 100, 2) if imp else 0.0})
    enough = all(r["impressions"] >= exp.min_impressions for r in rows)
    ranked = sorted(rows, key=lambda r: r["ctr"], reverse=True)
    leader, second = ranked[0], ranked[1]
    p = _p_value(leader["clicks"], leader["impressions"], second["clicks"], second["impressions"])
    return {
        "id": exp.id, "status": exp.status, "min_impressions": exp.min_impressions,
        "started_at": exp.started_at.isoformat() + "Z", "ended_at": exp.ended_at.isoformat() + "Z" if exp.ended_at else None,
        "winner_key": exp.winner_key, "variants": rows, "enough_data": enough,
        "leader_key": leader["key"] if leader["impressions"] else None,
        "confidence": round((1 - p) * 100, 1), "significant": bool(enough and p < 0.05),
    }
