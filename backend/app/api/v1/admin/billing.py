"""
Module 8 — Monetization, Paywall & B2B (অ্যাডমিন অংশ)
Role: admin (প্ল্যান, পেওয়াল রুল, ইনস্টিটিউশনাল অ্যাকাউন্ট তৈরি/এডিট করা)
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_db
from app.models.billing import (
    InstitutionalAccount,
    InstitutionalDomain,
    PaywallRule,
    Plan,
)
from app.schemas.billing import (
    DomainAddIn,
    InstitutionCreate,
    InstitutionOut,
    PaywallRuleCreate,
    PaywallRuleOut,
    PlanCreate,
    PlanOut,
)

router = APIRouter()


# ── Plans ──


@router.post("/plans", response_model=PlanOut, status_code=status.HTTP_201_CREATED)
def create_plan(payload: PlanCreate, db: Session = Depends(get_db)):
    existing = db.scalar(select(Plan).where(Plan.slug == payload.slug))
    if existing:
        raise HTTPException(status_code=400, detail="এই slug দিয়ে প্ল্যান আগে থেকেই আছে")

    plan = Plan(**payload.model_dump())
    db.add(plan)
    db.commit()
    db.refresh(plan)
    return plan


@router.get("/plans", response_model=list[PlanOut])
def list_all_plans(db: Session = Depends(get_db)):
    return list(db.scalars(select(Plan)))


@router.patch("/plans/{plan_id}/deactivate", response_model=PlanOut, status_code=200)
def deactivate_plan(plan_id: int, db: Session = Depends(get_db)):
    plan = db.scalar(select(Plan).where(Plan.id == plan_id))
    if not plan:
        raise HTTPException(status_code=404, detail="প্ল্যান পাওয়া যায়নি")
    plan.is_active = False
    db.commit()
    db.refresh(plan)
    return plan


# ── Paywall Rules ──


@router.post("/paywall-rules", response_model=PaywallRuleOut, status_code=status.HTTP_201_CREATED)
def create_paywall_rule(payload: PaywallRuleCreate, db: Session = Depends(get_db)):
    rule = PaywallRule(**payload.model_dump())
    db.add(rule)
    db.commit()
    db.refresh(rule)
    return rule


@router.get("/paywall-rules", response_model=list[PaywallRuleOut])
def list_paywall_rules(db: Session = Depends(get_db)):
    stmt = select(PaywallRule).order_by(PaywallRule.priority.desc())
    return list(db.scalars(stmt))


@router.patch("/paywall-rules/{rule_id}/toggle", response_model=PaywallRuleOut)
def toggle_paywall_rule(rule_id: int, db: Session = Depends(get_db)):
    rule = db.scalar(select(PaywallRule).where(PaywallRule.id == rule_id))
    if not rule:
        raise HTTPException(status_code=404, detail="রুল পাওয়া যায়নি")
    rule.is_active = not rule.is_active
    db.commit()
    db.refresh(rule)
    return rule


# ── Institutional Accounts (B2B) ──


@router.post("/institutions", response_model=InstitutionOut, status_code=status.HTTP_201_CREATED)
def create_institution(payload: InstitutionCreate, db: Session = Depends(get_db)):
    plan = db.scalar(select(Plan).where(Plan.id == payload.plan_id))
    if not plan:
        raise HTTPException(status_code=404, detail="প্ল্যান পাওয়া যায়নি")

    institution = InstitutionalAccount(**payload.model_dump())
    db.add(institution)
    db.commit()
    db.refresh(institution)
    return institution


@router.get("/institutions", response_model=list[InstitutionOut])
def list_institutions(db: Session = Depends(get_db)):
    stmt = select(InstitutionalAccount).options(selectinload(InstitutionalAccount.domains))
    return list(db.scalars(stmt))


@router.get("/institutions/{institution_id}", response_model=InstitutionOut)
def get_institution(institution_id: int, db: Session = Depends(get_db)):
    stmt = (
        select(InstitutionalAccount)
        .where(InstitutionalAccount.id == institution_id)
        .options(selectinload(InstitutionalAccount.domains))
    )
    institution = db.scalar(stmt)
    if not institution:
        raise HTTPException(status_code=404, detail="প্রতিষ্ঠান পাওয়া যায়নি")
    return institution


@router.post("/institutions/{institution_id}/domains", response_model=InstitutionOut, status_code=201)
def add_domain(institution_id: int, payload: DomainAddIn, db: Session = Depends(get_db)):
    institution = db.scalar(
        select(InstitutionalAccount).where(InstitutionalAccount.id == institution_id)
    )
    if not institution:
        raise HTTPException(status_code=404, detail="প্রতিষ্ঠান পাওয়া যায়নি")

    existing_domain = db.scalar(
        select(InstitutionalDomain).where(InstitutionalDomain.domain_name == payload.domain_name)
    )
    if existing_domain:
        raise HTTPException(status_code=400, detail="এই ডোমেইন ইতিমধ্যে অন্য প্রতিষ্ঠানে নিবন্ধিত")

    db.add(InstitutionalDomain(institution_id=institution_id, domain_name=payload.domain_name))
    db.commit()

    stmt = (
        select(InstitutionalAccount)
        .where(InstitutionalAccount.id == institution_id)
        .options(selectinload(InstitutionalAccount.domains))
    )
    return db.scalar(stmt)