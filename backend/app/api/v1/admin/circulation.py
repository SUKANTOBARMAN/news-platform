"""Module 14 — Offline Circulation & Freelancers, Role: admin"""
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_db
from app.models.circulation import FreelancerContract, FreelancerInvoice, InvoiceItem
from app.models.user import User
from app.schemas.circulation import ContractCreate, ContractOut, InvoiceCreate, InvoiceOut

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