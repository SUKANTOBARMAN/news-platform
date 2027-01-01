"""Module 15 — Integrity (ফ্যাক্ট-চেক/সংশোধনী), Role: editorial"""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.crud import apply_update, get_or_404
from app.api.deps import get_current_user, get_db
from app.models.article import Article
from app.models.integrity import ArticleCorrection, FactCheck
from app.models.user import User
from app.schemas.integrity import CorrectionCreate, CorrectionOut, FactCheckCreate, FactCheckOut
import secrets
from app.models.integrity import (SyndicatedArticle, SyndicationPartner, WireIngestion, WireSource, SocialAccount, SocialPost )
from app.schemas.integrity import (
    SyndicatedArticleOut, SyndicationPartnerCreate, SyndicationPartnerOut, SocialAccountCreate,
    SocialAccountOut, SocialPostCreate, SocialPostOut,
    WireIngestSimulateIn, WireIngestionOut, WireMapIn, WireSourceCreate, WireSourceOut,
)
from app.services.social_post_service import simulate_post_to_social

router = APIRouter()


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


@router.post("/fact-checks", response_model=FactCheckOut, status_code=status.HTTP_201_CREATED)
def create_fact_check(
    payload: FactCheckCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    fact_check = FactCheck(**payload.model_dump(), reviewer_id=current_user.id, published_at=_utcnow())
    db.add(fact_check)
    db.commit()
    db.refresh(fact_check)
    return fact_check


@router.get("/fact-checks", response_model=list[FactCheckOut])
def list_fact_checks(db: Session = Depends(get_db)):
    return list(db.scalars(select(FactCheck).order_by(FactCheck.published_at.desc())))


@router.post("/articles/{article_id}/corrections", response_model=CorrectionOut, status_code=201)
def add_correction(
    article_id: int,
    payload: CorrectionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    দেখো Module 15 নোট: article_revisions (Module 6) ইন্টারনাল ভার্সন হিস্টোরি,
    কিন্তু article_corrections পাবলিক-ফেসিং ঘোষণা -- transparency-র জন্য
    original_text ও corrected_text দুটোই সংরক্ষণ করা হয়।
    """
    article = db.scalar(select(Article).where(Article.id == article_id))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")

    correction = ArticleCorrection(
        article_id=article_id,
        **payload.model_dump(),
        corrected_by=current_user.id,
        published_at=_utcnow(),
    )
    db.add(correction)
    article.corrected_at = _utcnow() if hasattr(article, "corrected_at") else None
    db.commit()
    db.refresh(correction)
    return correction


@router.get("/articles/{article_id}/corrections", response_model=list[CorrectionOut])
def list_corrections(article_id: int, db: Session = Depends(get_db)):
    stmt = select(ArticleCorrection).where(ArticleCorrection.article_id == article_id).order_by(
        ArticleCorrection.published_at.desc()
    )
    return list(db.scalars(stmt))

# ── Social Accounts ──


@router.post("/social-accounts", response_model=SocialAccountOut, status_code=201)
def connect_social_account(
    payload: SocialAccountCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    account = SocialAccount(**payload.model_dump(), connected_by=current_user.id)
    db.add(account)
    db.commit()
    db.refresh(account)
    return account


@router.get("/social-accounts", response_model=list[SocialAccountOut])
def list_social_accounts(db: Session = Depends(get_db)):
    return list(db.scalars(select(SocialAccount).where(SocialAccount.is_active == True)))  # noqa: E712


@router.delete("/social-accounts/{account_id}", status_code=204)
def disconnect_social_account(account_id: int, db: Session = Depends(get_db)):
    account = db.scalar(select(SocialAccount).where(SocialAccount.id == account_id))
    if not account:
        raise HTTPException(status_code=404, detail="অ্যাকাউন্ট পাওয়া যায়নি")
    account.is_active = False
    db.commit()


# ── Social Posts ──


@router.post("/articles/{article_id}/social-posts", response_model=SocialPostOut, status_code=201)
def create_social_post(
    article_id: int,
    payload: SocialPostCreate,
    db: Session = Depends(get_db),
):
    article = db.scalar(select(Article).where(Article.id == article_id))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")

    account = db.scalar(
        select(SocialAccount).where(
            SocialAccount.id == payload.social_account_id, SocialAccount.is_active == True  # noqa: E712
        )
    )
    if not account:
        raise HTTPException(status_code=404, detail="সোশ্যাল অ্যাকাউন্ট পাওয়া যায়নি বা নিষ্ক্রিয়")

    post = SocialPost(article_id=article_id, **payload.model_dump())
    db.add(post)
    db.commit()
    db.refresh(post)
    return post


@router.post("/social-posts/{post_id}/publish", response_model=SocialPostOut)
def publish_social_post(post_id: int, db: Session = Depends(get_db)):
    post = db.scalar(select(SocialPost).where(SocialPost.id == post_id))
    if not post:
        raise HTTPException(status_code=404, detail="পোস্ট পাওয়া যায়নি")
    if post.status == "posted":
        raise HTTPException(status_code=400, detail="এই পোস্ট ইতিমধ্যে প্রকাশিত")

    simulate_post_to_social(post)
    db.commit()
    db.refresh(post)
    return post


@router.get("/articles/{article_id}/social-posts", response_model=list[SocialPostOut])
def list_article_social_posts(article_id: int, db: Session = Depends(get_db)):
    stmt = select(SocialPost).where(SocialPost.article_id == article_id)
    return list(db.scalars(stmt))


# ── Wire Sources ──


@router.post("/wire-sources", response_model=WireSourceOut, status_code=201)
def create_wire_source(payload: WireSourceCreate, db: Session = Depends(get_db)):
    source = WireSource(**payload.model_dump())
    db.add(source)
    db.commit()
    db.refresh(source)
    return source


@router.get("/wire-sources", response_model=list[WireSourceOut])
def list_wire_sources(db: Session = Depends(get_db)):
    return list(db.scalars(select(WireSource).where(WireSource.is_active == True)))  # noqa: E712


# ── Wire Ingestion ──


@router.post("/wire-sources/{source_id}/ingest", response_model=WireIngestionOut, status_code=201)
def simulate_wire_ingest(source_id: int, payload: WireIngestSimulateIn, db: Session = Depends(get_db)):
    """
    সততার নোট: এটা একটা ডেভ-টেস্টিং endpoint -- বাস্তবে বাইরের ওয়্যার সার্ভিস
    থেকে একটা webhook বা periodic poller এই ডেটা পাঠাবে, ফ্রন্টএন্ড থেকে
    ম্যানুয়ালি না। composite unique constraint (wire_source_id, external_id)
    ডুপ্লিকেট ইনজেশন আটকায় (দেখো Query নোট, ২.৩)।
    """
    source = db.scalar(select(WireSource).where(WireSource.id == source_id))
    if not source:
        raise HTTPException(status_code=404, detail="ওয়্যার সোর্স পাওয়া যায়নি")

    existing = db.scalar(
        select(WireIngestion).where(
            WireIngestion.wire_source_id == source_id, WireIngestion.external_id == payload.external_id
        )
    )
    if existing:
        raise HTTPException(status_code=400, detail="এই external_id দিয়ে আগেই ইনজেস্ট করা হয়েছে")

    ingestion = WireIngestion(
        wire_source_id=source_id,
        external_id=payload.external_id,
        raw_content={"headline": payload.headline, "body": payload.body, "byline": payload.byline},
        created_at=_utcnow(),
    )
    db.add(ingestion)
    db.commit()
    db.refresh(ingestion)
    return ingestion


@router.get("/wire-ingestions", response_model=list[WireIngestionOut])
def list_wire_ingestions(status_filter: str | None = None, db: Session = Depends(get_db)):
    stmt = select(WireIngestion)
    if status_filter:
        stmt = stmt.where(WireIngestion.status == status_filter)
    stmt = stmt.order_by(WireIngestion.created_at.desc())
    return list(db.scalars(stmt))


@router.post("/wire-ingestions/{ingestion_id}/map", response_model=WireIngestionOut)
def map_wire_ingestion(ingestion_id: int, payload: WireMapIn, db: Session = Depends(get_db)):
    """ইনজেস্ট হওয়া কনটেন্ট একটা (এডিটর দ্বারা তৈরি) আর্টিকেলের সাথে লিংক করে।"""
    ingestion = db.scalar(select(WireIngestion).where(WireIngestion.id == ingestion_id))
    if not ingestion:
        raise HTTPException(status_code=404, detail="ইনজেশন পাওয়া যায়নি")
    if ingestion.status != "pending":
        raise HTTPException(status_code=400, detail="এই ইনজেশন ইতিমধ্যে প্রসেস করা হয়ে গেছে")

    article = db.scalar(select(Article).where(Article.id == payload.article_id))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")

    ingestion.status = "mapped"
    ingestion.mapped_article_id = payload.article_id
    db.commit()
    db.refresh(ingestion)
    return ingestion


@router.post("/wire-ingestions/{ingestion_id}/reject", response_model=WireIngestionOut)
def reject_wire_ingestion(ingestion_id: int, db: Session = Depends(get_db)):
    ingestion = db.scalar(select(WireIngestion).where(WireIngestion.id == ingestion_id))
    if not ingestion:
        raise HTTPException(status_code=404, detail="ইনজেশন পাওয়া যায়নি")
    ingestion.status = "rejected"
    db.commit()
    db.refresh(ingestion)
    return ingestion


# ── Syndication ──


@router.post("/syndication-partners", response_model=SyndicationPartnerOut, status_code=201)
def create_syndication_partner(payload: SyndicationPartnerCreate, db: Session = Depends(get_db)):
    partner = SyndicationPartner(**payload.model_dump(), api_key=secrets.token_hex(24))
    db.add(partner)
    db.commit()
    db.refresh(partner)
    return partner


@router.get("/syndication-partners", response_model=list[SyndicationPartnerOut])
def list_syndication_partners(db: Session = Depends(get_db)):
    return list(db.scalars(select(SyndicationPartner).where(SyndicationPartner.is_active == True)))  # noqa: E712


@router.post("/articles/{article_id}/syndicate", response_model=SyndicatedArticleOut, status_code=201)
def syndicate_article(article_id: int, partner_id: int, db: Session = Depends(get_db)):
    article = db.scalar(select(Article).where(Article.id == article_id))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")

    partner = db.scalar(
        select(SyndicationPartner).where(
            SyndicationPartner.id == partner_id, SyndicationPartner.is_active == True  # noqa: E712
        )
    )
    if not partner:
        raise HTTPException(status_code=404, detail="পার্টনার পাওয়া যায়নি বা নিষ্ক্রিয়")

    syndicated = SyndicatedArticle(article_id=article_id, partner_id=partner_id, status="scheduled")
    db.add(syndicated)
    db.commit()
    db.refresh(syndicated)
    return syndicated


@router.post("/syndicated/{syndicated_id}/sync", response_model=SyndicatedArticleOut)
def sync_syndicated_article(syndicated_id: int, db: Session = Depends(get_db)):
    """
    সততার নোট: content_delay_hours চেক করে না (production-এ embargo/delay
    window মেনে চলা উচিত) -- এটা সরাসরি sync simulate করে, ওয়ার্কফ্লো দেখানোর জন্য।
    """
    syndicated = db.scalar(select(SyndicatedArticle).where(SyndicatedArticle.id == syndicated_id))
    if not syndicated:
        raise HTTPException(status_code=404, detail="সিন্ডিকেশন রেকর্ড পাওয়া যায়নি")

    syndicated.status = "synced"
    syndicated.synced_at = _utcnow()
    db.commit()
    db.refresh(syndicated)
    return syndicated


@router.get("/articles/{article_id}/syndications", response_model=list[SyndicatedArticleOut])
def list_article_syndications(article_id: int, db: Session = Depends(get_db)):
    stmt = select(SyndicatedArticle).where(SyndicatedArticle.article_id == article_id)
    return list(db.scalars(stmt))


# ── Phase 3: Update / Delete ──
from app.schemas.integrity import (  # noqa: E402
    CorrectionUpdate, FactCheckUpdate, SocialAccountUpdate, SocialPostUpdate,
    SyndicationPartnerUpdate, WireSourceUpdate,
)


@router.get("/fact-checks/{fc_id}", response_model=FactCheckOut)
def get_fact_check(fc_id: int, db: Session = Depends(get_db)):
    return get_or_404(db, FactCheck, fc_id, "ফ্যাক্ট-চেক পাওয়া যায়নি")


@router.patch("/fact-checks/{fc_id}", response_model=FactCheckOut)
def update_fact_check(fc_id: int, payload: FactCheckUpdate, db: Session = Depends(get_db)):
    fc = get_or_404(db, FactCheck, fc_id, "ফ্যাক্ট-চেক পাওয়া যায়নি")
    if payload.article_id is not None:
        get_or_404(db, Article, payload.article_id, "আর্টিকেল পাওয়া যায়নি")
    apply_update(fc, payload)
    db.commit()
    db.refresh(fc)
    return fc


@router.delete("/fact-checks/{fc_id}", status_code=204)
def delete_fact_check(fc_id: int, db: Session = Depends(get_db)):
    fc = get_or_404(db, FactCheck, fc_id, "ফ্যাক্ট-চেক পাওয়া যায়নি")
    db.delete(fc)
    db.commit()


@router.patch("/corrections/{corr_id}", response_model=CorrectionOut)
def update_correction(corr_id: int, payload: CorrectionUpdate, db: Session = Depends(get_db)):
    c = get_or_404(db, ArticleCorrection, corr_id, "সংশোধনী পাওয়া যায়নি")
    apply_update(c, payload)
    db.commit()
    db.refresh(c)
    return c


@router.delete("/corrections/{corr_id}", status_code=204)
def delete_correction(corr_id: int, db: Session = Depends(get_db)):
    c = get_or_404(db, ArticleCorrection, corr_id, "সংশোধনী পাওয়া যায়নি")
    db.delete(c)
    db.commit()


@router.patch("/social-accounts/{account_id}", response_model=SocialAccountOut)
def update_social_account(account_id: int, payload: SocialAccountUpdate, db: Session = Depends(get_db)):
    a = get_or_404(db, SocialAccount, account_id, "অ্যাকাউন্ট পাওয়া যায়নি")
    apply_update(a, payload)
    db.commit()
    db.refresh(a)
    return a


@router.patch("/social-posts/{post_id}", response_model=SocialPostOut)
def update_social_post(post_id: int, payload: SocialPostUpdate, db: Session = Depends(get_db)):
    p = get_or_404(db, SocialPost, post_id, "পোস্ট পাওয়া যায়নি")
    if p.status == "posted":
        raise HTTPException(status_code=409, detail="প্রকাশিত পোস্ট বদলানো যায় না")
    if payload.social_account_id is not None:
        get_or_404(db, SocialAccount, payload.social_account_id, "সোশ্যাল অ্যাকাউন্ট পাওয়া যায়নি")
    apply_update(p, payload)
    db.commit()
    db.refresh(p)
    return p


@router.delete("/social-posts/{post_id}", status_code=204)
def delete_social_post(post_id: int, db: Session = Depends(get_db)):
    p = get_or_404(db, SocialPost, post_id, "পোস্ট পাওয়া যায়নি")
    if p.status == "posted":
        raise HTTPException(status_code=409, detail="প্রকাশিত পোস্ট মোছা যায় না")
    db.delete(p)
    db.commit()


@router.patch("/wire-sources/{source_id}", response_model=WireSourceOut)
def update_wire_source(source_id: int, payload: WireSourceUpdate, db: Session = Depends(get_db)):
    w = get_or_404(db, WireSource, source_id, "সোর্স পাওয়া যায়নি")
    apply_update(w, payload)
    db.commit()
    db.refresh(w)
    return w


@router.delete("/wire-sources/{source_id}", status_code=204)
def delete_wire_source(source_id: int, db: Session = Depends(get_db)):
    w = get_or_404(db, WireSource, source_id, "সোর্স পাওয়া যায়নি")
    if db.scalar(select(WireIngestion.id).where(WireIngestion.wire_source_id == w.id).limit(1)):
        w.is_active = False  # ইতিহাস আছে — নিষ্ক্রিয় করে রাখি
        db.commit()
        return
    db.delete(w)
    db.commit()


@router.patch("/syndication-partners/{partner_id}", response_model=SyndicationPartnerOut)
def update_syndication_partner(partner_id: int, payload: SyndicationPartnerUpdate, db: Session = Depends(get_db)):
    p = get_or_404(db, SyndicationPartner, partner_id, "পার্টনার পাওয়া যায়নি")
    apply_update(p, payload)
    db.commit()
    db.refresh(p)
    return p


@router.post("/syndication-partners/{partner_id}/rotate-key", response_model=SyndicationPartnerOut)
def rotate_partner_key(partner_id: int, db: Session = Depends(get_db)):
    p = get_or_404(db, SyndicationPartner, partner_id, "পার্টনার পাওয়া যায়নি")
    p.api_key = secrets.token_hex(24)
    db.commit()
    db.refresh(p)
    return p


@router.delete("/syndication-partners/{partner_id}", status_code=204)
def delete_syndication_partner(partner_id: int, db: Session = Depends(get_db)):
    p = get_or_404(db, SyndicationPartner, partner_id, "পার্টনার পাওয়া যায়নি")
    if db.scalar(select(SyndicatedArticle.id).where(SyndicatedArticle.partner_id == p.id).limit(1)):
        p.is_active = False
        db.commit()
        return
    db.delete(p)
    db.commit()
