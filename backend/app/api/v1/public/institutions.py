"""
ক্যাম্পাস সেকশনের chained dropdown-এর জন্য দুটো endpoint:
  GET /public/institution-types/          → প্রথম ড্রপডাউন (১৪টা মূল ক্যাটাগরি)
  GET /public/institutions/?type_id=X     → দ্বিতীয় ড্রপডাউন (সেই ক্যাটাগরির প্রতিষ্ঠান)
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.models.institution import Institution, InstitutionType
from app.schemas.institution import InstitutionOut, InstitutionTypeOut

router = APIRouter()


@router.get("/institution-types/", response_model=list[InstitutionTypeOut])
def list_institution_types(db: Session = Depends(get_db)):
    stmt = select(InstitutionType).order_by(InstitutionType.sort_order, InstitutionType.name)
    return list(db.scalars(stmt))


@router.get("/institutions/", response_model=list[InstitutionOut])
def list_institutions(
    type_id: int | None = None,
    type_slug: str | None = None,
    db: Session = Depends(get_db),
):
    """
    type_id দিলে সেই ক্যাটাগরির প্রতিষ্ঠান রিটার্ন করে (দ্বিতীয় ড্রপডাউনের জন্য
    সরাসরি ব্যবহৃত)। কোনোটাই না দিলে সব সক্রিয় প্রতিষ্ঠান ফেরত দেয়।
    """
    stmt = select(Institution).where(Institution.is_active == True)  # noqa: E712
    if type_id:
        stmt = stmt.where(Institution.institution_type_id == type_id)
    if type_slug:
        institution_type = db.scalar(select(InstitutionType).where(InstitutionType.slug == type_slug))
        if not institution_type:
            raise HTTPException(status_code=404, detail="ইনস্টিটিউট টাইপ পাওয়া যায়নি")
        stmt = stmt.where(Institution.institution_type_id == institution_type.id)
    stmt = stmt.order_by(Institution.name)
    return list(db.scalars(stmt))


@router.get("/institutions/{slug}", response_model=InstitutionOut)
def get_institution(slug: str, db: Session = Depends(get_db)):
    institution = db.scalar(select(Institution).where(Institution.slug == slug))
    if not institution:
        raise HTTPException(status_code=404, detail="প্রতিষ্ঠান পাওয়া যায়নি")
    return institution