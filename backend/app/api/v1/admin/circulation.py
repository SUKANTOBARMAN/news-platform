"""Module 14 — Offline Circulation & Freelancers, Role: admin"""
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.crud import apply_update, get_or_404
from app.api.deps import get_db
from app.models.circulation import FreelancerContract, FreelancerInvoice, InvoiceItem
from app.models.user import User
from app.schemas.circulation import (
    ContractCreate, ContractOut, ContractUpdate, InvoiceCreate, InvoiceOut, InvoiceUpdate,
)

router = APIRouter()


@router.post("/contracts", response_model=ContractOut, status_code=status.HTTP_201_CREATED)
def create_contract(payload: ContractCreate, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.id == payload.user_id))
    if not user:
        raise HTTPException(status_code=404, detail="ইউজার পাওয়া যায়নি")

    contract = FreelancerContract(**payload.model_dump())
    db.add(contract)
    db.commit()
    db.refresh(contract)
    return contract


@router.get("/contracts", response_model=list[ContractOut])
def list_contracts(db: Session = Depends(get_db)):
    return list(db.scalars(select(FreelancerContract).where(FreelancerContract.is_active == True)))  # noqa: E712


@router.get("/invoices", response_model=list[InvoiceOut])
def list_invoices(status_filter: str | None = None, db: Session = Depends(get_db)):
    """সব ইনভয়েস (নতুন আগে); ?status_filter=paid|unpaid|... দিয়ে ছাঁকা যায়।"""
    stmt = select(FreelancerInvoice).options(selectinload(FreelancerInvoice.items))
    if status_filter:
        stmt = stmt.where(FreelancerInvoice.status == status_filter)
    stmt = stmt.order_by(FreelancerInvoice.id.desc())
    return list(db.scalars(stmt))


@router.post("/invoices", response_model=InvoiceOut, status_code=status.HTTP_201_CREATED)
def create_invoice(payload: InvoiceCreate, db: Session = Depends(get_db)):
    """
    দেখো Query নোট, ১৪.৭ (Invoice-Items প্যাটার্ন) -- amount = quantity × rate,
    আর total_amount সব লাইন-আইটেমের যোগফল।
    """
    user = db.scalar(select(User).where(User.id == payload.user_id))
    if not user:
        raise HTTPException(status_code=404, detail="ইউজার পাওয়া যায়নি")

    invoice_number = f"INV-{payload.period_start.year}-{uuid.uuid4().hex[:8].upper()}"
    invoice = FreelancerInvoice(
        user_id=payload.user_id,
        invoice_number=invoice_number,
        period_start=payload.period_start,
        period_end=payload.period_end,
        status="draft",
    )
    db.add(invoice)
    db.flush()

    total = 0.0
    for item_payload in payload.items:
        amount = item_payload.quantity * item_payload.rate
        total += amount
        db.add(
            InvoiceItem(
                invoice_id=invoice.id,
                description=item_payload.description,
                quantity=item_payload.quantity,
                unit=item_payload.unit,
                rate=item_payload.rate,
                amount=amount,
            )
        )

    invoice.total_amount = total
    db.commit()
    db.refresh(invoice)
    return invoice


@router.post("/invoices/{invoice_id}/mark-paid", response_model=InvoiceOut)
def mark_invoice_paid(invoice_id: int, db: Session = Depends(get_db)):
    stmt = select(FreelancerInvoice).where(FreelancerInvoice.id == invoice_id).options(
        selectinload(FreelancerInvoice.items)
    )
    invoice = db.scalar(stmt)
    if not invoice:
        raise HTTPException(status_code=404, detail="ইনভয়েস পাওয়া যায়নি")

    invoice.status = "paid"
    db.commit()
    db.refresh(invoice)
    return invoice


@router.get("/invoices/{invoice_id}", response_model=InvoiceOut)
def get_invoice(invoice_id: int, db: Session = Depends(get_db)):
    stmt = select(FreelancerInvoice).where(FreelancerInvoice.id == invoice_id).options(
        selectinload(FreelancerInvoice.items)
    )
    invoice = db.scalar(stmt)
    if not invoice:
        raise HTTPException(status_code=404, detail="ইনভয়েস পাওয়া যায়নি")
    return invoice


# ── Phase 3: Update / Delete ──


def _load_invoice(db: Session, invoice_id: int) -> FreelancerInvoice:
    inv = db.scalar(
        select(FreelancerInvoice).where(FreelancerInvoice.id == invoice_id).options(selectinload(FreelancerInvoice.items))
    )
    if not inv:
        raise HTTPException(status_code=404, detail="ইনভয়েস পাওয়া যায়নি")
    return inv


@router.get("/contracts/all", response_model=list[ContractOut])
def list_all_contracts(db: Session = Depends(get_db)):
    return list(db.scalars(select(FreelancerContract).order_by(FreelancerContract.id.desc())))


@router.get("/contracts/{contract_id}", response_model=ContractOut)
def get_contract(contract_id: int, db: Session = Depends(get_db)):
    return get_or_404(db, FreelancerContract, contract_id, "চুক্তি পাওয়া যায়নি")


@router.patch("/contracts/{contract_id}", response_model=ContractOut)
def update_contract(contract_id: int, payload: ContractUpdate, db: Session = Depends(get_db)):
    c = get_or_404(db, FreelancerContract, contract_id, "চুক্তি পাওয়া যায়নি")
    apply_update(c, payload)
    db.commit()
    db.refresh(c)
    return c


@router.post("/contracts/{contract_id}/terminate", response_model=ContractOut)
def terminate_contract(contract_id: int, db: Session = Depends(get_db)):
    c = get_or_404(db, FreelancerContract, contract_id, "চুক্তি পাওয়া যায়নি")
    c.is_active = False
    db.commit()
    db.refresh(c)
    return c


@router.delete("/contracts/{contract_id}", status_code=204)
def delete_contract(contract_id: int, db: Session = Depends(get_db)):
    c = get_or_404(db, FreelancerContract, contract_id, "চুক্তি পাওয়া যায়নি")
    db.delete(c)
    db.commit()


@router.patch("/invoices/{invoice_id}", response_model=InvoiceOut)
def update_invoice(invoice_id: int, payload: InvoiceUpdate, db: Session = Depends(get_db)):
    """শুধু draft ইনভয়েস বদলানো যায়; items দিলে সব লাইন নতুন করে বসে ও মোট পুনর্গণনা হয়।"""
    inv = _load_invoice(db, invoice_id)
    if inv.status != "draft":
        raise HTTPException(status_code=409, detail="শুধু draft ইনভয়েস এডিট করা যায়")
    data = payload.model_dump(exclude_unset=True, exclude={"items"})
    for k, v in data.items():
        setattr(inv, k, v)
    if inv.period_end < inv.period_start:
        raise HTTPException(status_code=400, detail="শেষ তারিখ শুরুর আগে হতে পারে না")
    if payload.items is not None:
        for it in list(inv.items):
            db.delete(it)
        db.flush()
        total = 0.0
        for ip in payload.items:
            amount = ip.quantity * ip.rate
            total += amount
            db.add(InvoiceItem(invoice_id=inv.id, description=ip.description, quantity=ip.quantity,
                               unit=ip.unit, rate=ip.rate, amount=amount))
        inv.total_amount = total
    db.commit()
    db.expire(inv)
    return _load_invoice(db, invoice_id)


@router.post("/invoices/{invoice_id}/void", response_model=InvoiceOut)
def void_invoice(invoice_id: int, db: Session = Depends(get_db)):
    inv = _load_invoice(db, invoice_id)
    if inv.status == "paid":
        raise HTTPException(status_code=409, detail="পরিশোধিত ইনভয়েস বাতিল করা যায় না")
    inv.status = "void"
    db.commit()
    db.refresh(inv)
    return inv


@router.delete("/invoices/{invoice_id}", status_code=204)
def delete_invoice(invoice_id: int, db: Session = Depends(get_db)):
    inv = _load_invoice(db, invoice_id)
    if inv.status not in ("draft", "void"):
        raise HTTPException(status_code=409, detail="শুধু draft/বাতিল ইনভয়েস মোছা যায়")
    db.delete(inv)
    db.commit()
