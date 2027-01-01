import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  createContract,
  createInvoice,
  getInvoice,
  listInvoices,
  getTrackedInvoiceIds,
  listContracts,
  markInvoicePaid,
  trackInvoiceId,
  type InvoiceItemInput,
} from "@/api/circulation";

export function useContracts() {
  return useQuery({
    queryKey: ["admin", "contracts"],
    queryFn: listContracts,
  });
}

export function useCreateContract() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      userId,
      paymentType,
      rateAmount,
    }: {
      userId: number;
      paymentType: string;
      rateAmount: number;
    }) => createContract(userId, paymentType, rateAmount),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "contracts"] });
    },
  });
}

export function useCreateInvoice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      userId,
      periodStart,
      periodEnd,
      items,
    }: {
      userId: number;
      periodStart: string;
      periodEnd: string;
      items: InvoiceItemInput[];
    }) => createInvoice(userId, periodStart, periodEnd, items),
    onSuccess: (invoice) => {
      trackInvoiceId(invoice.id);
      queryClient.invalidateQueries({ queryKey: ["admin", "invoices"] });
    },
  });
}

export function useInvoice(invoiceId: number) {
  return useQuery({
    queryKey: ["admin", "invoice", invoiceId],
    queryFn: () => getInvoice(invoiceId),
    enabled: !!invoiceId,
  });
}

/** সব ট্র্যাক করা invoice ID-র জন্য একসাথে query চালায় -- "তালিকা"-র সাদৃশ্য তৈরি করতে। */
export function useTrackedInvoices() {
  const ids = getTrackedInvoiceIds();
  const results = useQueries({
    queries: ids.map((id) => ({
      queryKey: ["admin", "invoice", id],
      queryFn: () => getInvoice(id),
    })),
  });
  return {
    invoices: results.map((r) => r.data).filter((d) => d !== undefined),
    isLoading: results.some((r) => r.isLoading),
  };
}

export function useMarkInvoicePaid(invoiceId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => markInvoicePaid(invoiceId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "invoice", invoiceId] });
      queryClient.invalidateQueries({ queryKey: ["admin", "invoices"] });
    },
  });
}
export function useInvoices() {
  return useQuery({ queryKey: ["admin", "invoices"], queryFn: () => listInvoices() });
}
