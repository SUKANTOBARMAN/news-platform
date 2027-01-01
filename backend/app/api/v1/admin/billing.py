"""
Module 8 — Monetization, Paywall & B2B (অ্যাডমিন অংশ)
Role: admin (প্ল্যান, পেওয়াল রুল, ইনস্টিটিউশনাল অ্যাকাউন্ট তৈরি/এডিট করা)
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.api.crud import apply_update, block_if_used, count_refs, ensure_unique, get_or_404
from app.api.deps import get_db
from app.models.user import User
from app.models.billing import (
    InAppPurchase,
    Subscription,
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
    InstitutionUpdateIn,
    PaywallRuleUpdate,
    PlanCreate,
    PlanOut,
    PlanUpdate,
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


def _seats_used(db: Session, inst: InstitutionalAccount) -> int:
    """প্রতিষ্ঠানের ডোমেইনের ইমেইলওয়ালা সক্রিয় ইউজার সংখ্যা।"""
    total = 0
    for d in inst.domains:
        total += db.scalar(
            select(func.count(User.id)).where(
                User.is_active.is_(True),
                func.lower(User.email).like("%@" + d.domain_name.lower()),
            )
        ) or 0
    return total


def _out(db: Session, inst: InstitutionalAccount) -> InstitutionOut:
    out = InstitutionOut.model_validate(inst)
    out.seats_used = _seats_used(db, inst)
    return out


@router.get("/institutions", response_model=list[InstitutionOut])
def list_institutions(db: Session = Depends(get_db)):
    stmt = select(InstitutionalAccount).options(selectinload(InstitutionalAccount.domains))
    return [_out(db, i) for i in db.scalars(stmt)]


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
    return _out(db, institution)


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


# ── Phase 3: Plans / Rules / Institutions — Update & Delete ──


@router.get("/plans/{plan_id}", response_model=PlanOut)
def get_plan(plan_id: int, db: Session = Depends(get_db)):
    return get_or_404(db, Plan, plan_id, "প্ল্যান পাওয়া যায়নি")


@router.patch("/plans/{plan_id}", response_model=PlanOut)
def update_plan(plan_id: int, payload: PlanUpdate, db: Session = Depends(get_db)):
    plan = get_or_404(db, Plan, plan_id, "প্ল্যান পাওয়া যায়নি")
    if payload.slug is not None:
        ensure_unique(db, Plan, "slug", payload.slug, plan.id, "এই slug দিয়ে প্ল্যান আগে থেকেই আছে")
    apply_update(plan, payload)
    db.commit()
    db.refresh(plan)
    return plan


@router.patch("/plans/{plan_id}/reactivate", response_model=PlanOut)
def reactivate_plan(plan_id: int, db: Session = Depends(get_db)):
    plan = get_or_404(db, Plan, plan_id, "প্ল্যান পাওয়া যায়নি")
    plan.is_active = True
    db.commit()
    db.refresh(plan)
    return plan


@router.delete("/plans/{plan_id}", status_code=204)
def delete_plan(plan_id: int, db: Session = Depends(get_db)):
    """সাবস্ক্রিপশন/ইনস্টিটিউশন/ইন-অ্যাপ কেনায় ব্যবহৃত প্ল্যান মোছা যায় না — নিষ্ক্রিয় করুন।"""
    plan = get_or_404(db, Plan, plan_id, "প্ল্যান পাওয়া যায়নি")
    used = (
        count_refs(db, Subscription, "plan_id", plan.id)
        + count_refs(db, InstitutionalAccount, "plan_id", plan.id)
        + count_refs(db, InAppPurchase, "plan_id", plan.id)
    )
    block_if_used(used, "এই প্ল্যান ব্যবহৃত হয়েছে, মোছা যাবে না — নিষ্ক্রিয় করুন")
    db.delete(plan)
    db.commit()


@router.get("/paywall-rules/{rule_id}", response_model=PaywallRuleOut)
def get_paywall_rule(rule_id: int, db: Session = Depends(get_db)):
    return get_or_404(db, PaywallRule, rule_id, "রুল পাওয়া যায়নি")


@router.patch("/paywall-rules/{rule_id}", response_model=PaywallRuleOut)
def update_paywall_rule(rule_id: int, payload: PaywallRuleUpdate, db: Session = Depends(get_db)):
    rule = get_or_404(db, PaywallRule, rule_id, "রুল পাওয়া যায়নি")
    apply_update(rule, payload)
    db.commit()
    db.refresh(rule)
    return rule


@router.delete("/paywall-rules/{rule_id}", status_code=204)
def delete_paywall_rule(rule_id: int, db: Session = Depends(get_db)):
    rule = get_or_404(db, PaywallRule, rule_id, "রুল পাওয়া যায়নি")
    db.delete(rule)
    db.commit()


@router.patch("/institutions/{institution_id}", response_model=InstitutionOut)
def update_institution(institution_id: int, payload: InstitutionUpdateIn, db: Session = Depends(get_db)):
    inst = get_or_404(db, InstitutionalAccount, institution_id, "প্রতিষ্ঠান পাওয়া যায়নি")
    if payload.plan_id is not None:
        get_or_404(db, Plan, payload.plan_id, "প্ল্যান পাওয়া যায়নি")
    apply_update(inst, payload)
    db.commit()
    db.refresh(inst)
    return _out(db, inst)


@router.delete("/institutions/{institution_id}/domains/{domain_id}", status_code=204)
def remove_domain(institution_id: int, domain_id: int, db: Session = Depends(get_db)):
    dom = db.get(InstitutionalDomain, domain_id)
    if not dom or dom.institution_id != institution_id:
        raise HTTPException(status_code=404, detail="ডোমেইন পাওয়া যায়নি")
    db.delete(dom)
    db.commit()
