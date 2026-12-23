import { useParams } from "react-router-dom";


import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useInvoice, useMarkInvoicePaid } from "@/hooks/admin/useCirculationAdmin";
import { formatDate, formatPrice } from "@/lib/utils";

export default function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const invoiceId = Number(id);

  const { data: invoice, isLoading, isError } = useInvoice(invoiceId);
  const markPaidMutation = useMarkInvoicePaid(invoiceId);

  if (isLoading) return <Loading />;
  if (isError || !invoice) return <ErrorMessage message="ইনভয়েস পাওয়া যায়নি।" />;

  return (
    <div className="invoice-detail">
      <div className="invoice-detail-header">
        <div>
          <h2>{invoice.invoice_number}</h2>
          <span className={`badge-status status-${invoice.status === "paid" ? "resolved" : "open"}`}>
            {invoice.status}
          </span>
        </div>
        {invoice.status !== "paid" && (
          <button
            className="btn-primary"
            onClick={() => markPaidMutation.mutate()}
            disabled={markPaidMutation.isPending}
          >
            {markPaidMutation.isPending ? "প্রসেসিং..." : "✓ পেইড হিসেবে চিহ্নিত করো"}
          </button>
        )}
      </div>

      <p>
        মেয়াদ: {formatDate(invoice.period_start)} — {formatDate(invoice.period_end)}
      </p>

      <table className="admin-table">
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
              <td>{item.quantity}</td>
              <td>{item.unit}</td>
              <td>{formatPrice(item.rate)}</td>
              <td>{formatPrice(item.amount)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={4} className="invoice-total-label">
              সর্বমোট
            </td>
            <td className="invoice-total-value">{formatPrice(invoice.total_amount)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}