"""পাবলিক লোকেশন তালিকা — 'আমার এলাকার খবর' ফিল্টারের ড্রপডাউন (বিভাগ → জেলা → উপজেলা)"""
from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.cache_http import public_json
from app.api.deps import get_db
from app.models.homepage import GeoDistrict, GeoDivision, GeoUpazila
from app.schemas.homepage import DistrictOut, GeoOut, UpazilaOut

router = APIRouter()
_TTL = 3600  # লোকেশন প্রায় বদলায় না


@router.get("/divisions", response_model=list[GeoOut])
def divisions(request: Request, db: Session = Depends(get_db)):
    return public_json(request, "geo", lambda: [GeoOut.model_validate(d) for d in db.scalars(select(GeoDivision).order_by(GeoDivision.name))], ttl=_TTL)


@router.get("/districts", response_model=list[DistrictOut])
def districts(request: Request, division_id: int | None = Query(None), db: Session = Depends(get_db)):
    def build():
        stmt = select(GeoDistrict).order_by(GeoDistrict.name)
        if division_id:
            stmt = stmt.where(GeoDistrict.division_id == division_id)
        return [DistrictOut.model_validate(d) for d in db.scalars(stmt)]
    return public_json(request, "geo", build, ttl=_TTL)


@router.get("/upazilas", response_model=list[UpazilaOut])
def upazilas(request: Request, district_id: int = Query(...), db: Session = Depends(get_db)):
    return public_json(request, "geo", lambda: [UpazilaOut.model_validate(u) for u in db.scalars(
        select(GeoUpazila).where(GeoUpazila.district_id == district_id).order_by(GeoUpazila.name))], ttl=_TTL)
