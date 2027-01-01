import { Link, useParams } from "react-router-dom";

import StatusBadge from "@/components/admin/StatusBadge";
import "@/components/admin/dataPages.css";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useConfirm, useToast } from "@/components/common/UiFeedback";
import { useInvoice, useMarkInvoicePaid } from "@/hooks/admin/useCirculationAdmin";
import { formatDate, formatPrice } from "@/lib/utils";

export default function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const invoiceId = Number(id);

  const { data: invoice, isLoading, isError } = useInvoice(invoiceId);
  const markPaidMutation = useMarkInvoicePaid(invoiceId);
  const confirm = useConfirm();
  const toast = useToast();

  async function handlePaid() {
    const ok = await confirm({ title: "পরিশোধিত হিসেবে চিহ্নিত করবেন?", message: "এই ইনভয়েসের টাকা পাওয়া গেছে বলে ধরা হবে।", confirmLabel: "হ্যাঁ, পরিশোধিত" });
    if (ok) markPaidMutation.mutate(undefined, { onSuccess: () => toast.success("ইনভয়েস পরিশোধিত") });
  }

  if (isLoading) return <Loading />;
  if (isError || !invoice) return <ErrorMessage message="ইনভয়েস পাওয়া যায়নি।" />;

  return (
    <div className="admin-index-page">
      <div className="data-head no-print">
        <div>
          <h2>ইনভয়েস</h2>
          <p>
            <Link to="/admin/circulation/invoices">← সব ইনভয়েস</Link>
          </p>
        </div>
        <div className="head-actions">
          <button type="button" className="btn-secondary" onClick={() => window.print()}>
            প্রিন্ট
          </button>
          {invoice.status !== "paid" && (
            <button type="button" className="btn-primary" onClick={handlePaid} disabled={markPaidMutation.isPending}>
              {markPaidMutation.isPending ? "প্রসেসিং..." : "✓ পরিশোধিত চিহ্নিত করুন"}
            </button>
          )}
        </div>
      </div>

      <article className="invoice-paper">
        <header>
          <div>
            <small>ইনভয়েস নম্বর</small>
            <h3>{invoice.invoice_number}</h3>
          </div>
          <StatusBadge status={invoice.status} />
        </header>
        <p className="invoice-period">
          মেয়াদ: {formatDate(invoice.period_start)} — {formatDate(invoice.period_end)}
        </p>

        <table className="admin-table dt invoice-table">
          <thead>
            <tr>
              <th>বিবরণ</th>
              <th>সংখ্যা</th>
              <th>একক</th>
              <th>রেট</th>
              <th>মোট</th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((item) => (
              <tr key={item.id}>
                <td>{item.description}</td>
                <td className="cell-num">{item.quantity}</td>
                <td>{item.unit}</td>
                <td className="cell-num">{formatPrice(item.rate)}</td>
                <td className="cell-num">{formatPrice(item.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="invoice-total">
          <span>সর্বমোট</span>
          <b>{formatPrice(invoice.total_amount)}</b>
        </div>
      </article>
    </div>
  );
}
