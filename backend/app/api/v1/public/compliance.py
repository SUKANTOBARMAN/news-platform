"""
Module 16 — Compliance (অ্যানোনিমাস টিপ সাবমিশন)
Role: public (কোনো লগইন লাগে না -- এটাই anonymity-র মূল বৈশিষ্ট্য)
"""
import secrets

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.models.compliance import SecureTip
from app.schemas.compliance import TipStatusCheckOut, TipSubmitIn, TipSubmitOut

router = APIRouter()


@router.post("/tips", response_model=TipSubmitOut, status_code=201)
def submit_tip(payload: TipSubmitIn, db: Session = Depends(get_db)):
    """
    কোনো user_id সংরক্ষণ করা হয় না -- এমনকি লগইন করা ইউজার এই এন্ডপয়েন্ট কল
    করলেও তার পরিচয় track করা হবে না, শুধু একটা random tracking code জেনারেট
    হয় যা টিপকারীকেই মনে রাখতে হবে।
    """
    tracking_code = secrets.token_urlsafe(24)

    tip = SecureTip(
        anonymous_tracking_code=tracking_code,
        message=payload.message,
        category=payload.category,
    )
    db.add(tip)
    db.commit()
    return TipSubmitOut(anonymous_tracking_code=tracking_code)


@router.get("/tips/{tracking_code}/status", response_model=TipStatusCheckOut)
def check_tip_status(tracking_code: str, db: Session = Depends(get_db)):
    """টিপকারী নিজের tracking code দিয়ে (এখনো লগইন ছাড়াই) স্ট্যাটাস চেক করতে পারে।"""
    tip = db.scalar(select(SecureTip).where(SecureTip.anonymous_tracking_code == tracking_code))
    if not tip:
        raise HTTPException(status_code=404, detail="এই কোড দিয়ে কোনো টিপ পাওয়া যায়নি")
    return TipStatusCheckOut(status=tip.status, category=tip.category)