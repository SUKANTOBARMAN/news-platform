"""পাঠকের ব্রাউজার থেকে A/B শিরোনামের দেখা/ক্লিক গণনা (লগইন লাগে না)।"""
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.core.ratelimit import rate_limit
from app.services import headline_test as ht

router = APIRouter()


class Ev(BaseModel):
    experiment_id: int
    variant: str = Field(min_length=1, max_length=2)
    type: str = Field(pattern="^(view|click)$")


class EvBatch(BaseModel):
    events: list[Ev] = Field(max_length=60)


@router.post("/events", status_code=202, dependencies=[Depends(rate_limit("hl_events", 120, 600))])
def events(payload: EvBatch, db: Session = Depends(get_db)):
    n = sum(1 for e in payload.events if ht.record(db, e.experiment_id, e.variant, e.type))
    db.commit()
    return {"counted": n}
