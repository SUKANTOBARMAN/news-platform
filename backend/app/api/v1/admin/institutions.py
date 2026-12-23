from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from sqlalchemy import func


from app.api.deps import get_db
from app.models.institution import Institution, InstitutionType
from app.schemas.institution import (
    InstitutionCreate,
    InstitutionOut,
    InstitutionTypeCreate,
    InstitutionTypeOut,
    InstitutionUpdate,
    InstitutionTypeUpdate
)

from app.models.article import Article

router = APIRouter()


@router.post("/types", response_model=InstitutionTypeOut, status_code=201)
def create_institution_type(payload: InstitutionTypeCreate, db: Session = Depends(get_db)):
    existing = db.scalar(select(InstitutionType).where(InstitutionType.slug == payload.slug))
    if existing:
        raise HTTPException(status_code=400, detail="এই slug দিয়ে টাইপ আগে থেকেই আছে")
    institution_type = InstitutionType(**payload.model_dump())
    db.add(institution_type)
    db.commit()
    db.refresh(institution_type)
    return institution_type


@router.get("/types", response_model=list[InstitutionTypeOut])
def list_institution_types(db: Session = Depends(get_db)):
    return list(db.scalars(select(InstitutionType).order_by(InstitutionType.sort_order)))


@router.post("/", response_model=InstitutionOut, status_code=201)
def create_institution(payload: InstitutionCreate, db: Session = Depends(get_db)):
    existing = db.scalar(select(Institution).where(Institution.slug == payload.slug))
    if existing:
        raise HTTPException(status_code=400, detail="এই slug দিয়ে প্রতিষ্ঠান আগে থেকেই আছে")
    institution_type = db.scalar(
        select(InstitutionType).where(InstitutionType.id == payload.institution_type_id)
    )
    if not institution_type:
        raise HTTPException(status_code=404, detail="ইনস্টিটিউট টাইপ পাওয়া যায়নি")
    institution = Institution(**payload.model_dump())
    db.add(institution)
    db.commit()
    db.refresh(institution)
    return institution


@router.get("/", response_model=list[InstitutionOut])
def list_all_institutions(db: Session = Depends(get_db)):
    return list(db.scalars(select(Institution).order_by(Institution.name)))


@router.patch("/types/{type_id}")
def update_type(type_id: int, payload: InstitutionTypeUpdate, db: Session = Depends(get_db)):
    t = db.get(InstitutionType, type_id)
    if not t:
        raise HTTPException(404, "ধরন পাওয়া যায়নি")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(t, k, v)
    db.commit()
    db.refresh(t)
    return t


@router.delete("/types/{type_id}", status_code=204)
def delete_type(type_id: int, db: Session = Depends(get_db)):
    t = db.get(InstitutionType, type_id)
    if not t:
        raise HTTPException(404, "ধরন পাওয়া যায়নি")
    used = db.scalar(
        select(func.count()).select_from(Institution).where(Institution.institution_type_id == type_id)
    )
    if used:
        raise HTTPException(400, f"এই ধরনের অধীনে {used}টি প্রতিষ্ঠান আছে, আগে সেগুলো সরান")
    db.delete(t)
    db.commit()


@router.patch("/{institution_id}", response_model=InstitutionOut)
def update_institution(institution_id: int, payload: InstitutionUpdate, db: Session = Depends(get_db)):
    institution = db.scalar(select(Institution).where(Institution.id == institution_id))
    if not institution:
        raise HTTPException(status_code=404, detail="প্রতিষ্ঠান পাওয়া যায়নি")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(institution, field, value)
    db.commit()
    db.refresh(institution)
    return institution


@router.delete("/{institution_id}", status_code=204)
def delete_institution(institution_id: int, db: Session = Depends(get_db)):
    institution = db.scalar(select(Institution).where(Institution.id == institution_id))
    if not institution:
        raise HTTPException(status_code=404, detail="প্রতিষ্ঠান পাওয়া যায়নি")
    in_use = db.scalar(select(Article.id).where(Article.institution_id == institution_id).limit(1))
    if in_use:
        # আর্টিকেলে ব্যবহৃত থাকলে মুছে ফেলার বদলে নিষ্ক্রিয় করতে বলা হয়
        raise HTTPException(status_code=400, detail="এই প্রতিষ্ঠানে আর্টিকেল আছে — মুছো না, নিষ্ক্রিয় করো")
    db.delete(institution)
    db.commit()