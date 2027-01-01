import { apiClient } from "@/api/client";
import type { FreelancerContract, FreelancerInvoice } from "@/types";

export async function createContract(
  userId: number,
  paymentType: string,
  rateAmount: number,
): Promise<FreelancerContract> {
  const { data } = await apiClient.post<FreelancerContract>("/admin/circulation/contracts", {
    user_id: userId,
    payment_type: paymentType,
    rate_amount: rateAmount,
  });
  return data;
}

export async function listContracts(): Promise<FreelancerContract[]> {
  const { data } = await apiClient.get<FreelancerContract[]>("/admin/circulation/contracts");
  return data;
}

export interface InvoiceItemInput {
  description: string;
  quantity: number;
  unit: string;
  rate: number;
}

export async function createInvoice(
  userId: number,
  periodStart: string,
  periodEnd: string,
  items: InvoiceItemInput[],
): Promise<FreelancerInvoice> {
  const { data } = await apiClient.post<FreelancerInvoice>("/admin/circulation/invoices", {
    user_id: userId,
    period_start: periodStart,
    period_end: periodEnd,
    items,
  });
  return data;
}

export async function listInvoices(statusFilter?: string): Promise<FreelancerInvoice[]> {
  const { data } = await apiClient.get<FreelancerInvoice[]>("/admin/circulation/invoices", {
    params: statusFilter ? { status_filter: statusFilter } : undefined,
  });
  return data;
}

export async function getInvoice(invoiceId: number): Promise<FreelancerInvoice> {
  const { data } = await apiClient.get<FreelancerInvoice>(`/admin/circulation/invoices/${invoiceId}`);
  return data;
}

export async function markInvoicePaid(invoiceId: number): Promise<FreelancerInvoice> {
  const { data } = await apiClient.post<FreelancerInvoice>(
    `/admin/circulation/invoices/${invoiceId}/mark-paid`,
  );
  return data;
}

// ── localStorage-ভিত্তিক সাময়িক invoice-tracking (backend-এ list endpoint নেই) ──

const TRACKED_INVOICES_KEY = "tracked_invoice_ids";

export function trackInvoiceId(invoiceId: number) {
  const existing = getTrackedInvoiceIds();
  if (!existing.includes(invoiceId)) {
    localStorage.setItem(TRACKED_INVOICES_KEY, JSON.stringify([...existing, invoiceId]));
  }
}

export function getTrackedInvoiceIds(): number[] {
  const raw = localStorage.getItem(TRACKED_INVOICES_KEY);
  return raw ? JSON.parse(raw) : [];
}