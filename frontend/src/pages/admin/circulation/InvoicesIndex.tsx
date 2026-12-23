import { Link } from "react-router-dom";
import "@/pages/admin/adminExtras.css"

import { useTrackedInvoices } from "@/hooks/admin/useCirculationAdmin";
import { formatDate, formatPrice } from "@/lib/utils";

export default function InvoicesIndexPage() {
  const { invoices, isLoading } = useTrackedInvoices();

  return (
    <div className="admin-index-page">
      <div className="admin-index-header">
        <h2>ইনভয়েস (সাম্প্রতিক তৈরি করা)</h2>
        <Link to="/admin/circulation/invoices/new" className="btn-primary">
          + নতুন ইনভয়েস
        </Link>
      </div>

      <p className="admin-hint">
        নোট: backend-এ এখনো "সব ইনভয়েস লিস্ট করো" endpoint নেই — এই পেজটা শুধু তোমার এই
        ব্রাউজারে তৈরি করা ইনভয়েসগুলো দেখাচ্ছে (localStorage-ভিত্তিক)। সম্পূর্ণ ইতিহাস দেখতে
        backend-এ `GET /admin/circulation/invoices` যোগ করা দরকার হবে।
      </p>

      {isLoading && <p>লোড হচ্ছে...</p>}

      <table className="admin-table">
        <thead>
          <tr>
            <th>ইনভয়েস নাম্বার</th>
            <th>মেয়াদ</th>
            <th>মোট</th>
            <th>স্ট্যাটাস</th>
            <th>অ্যাকশন</th>
          </tr>
        </thead>
        <tbody>
          {invoices.map((invoice) => (
            <tr key={invoice.id}>
              <td>
                <code>{invoice.invoice_number}</code>
              </td>
              <td>
                {formatDate(invoice.period_start)} — {formatDate(invoice.period_end)}
              </td>
              <td>{formatPrice(invoice.total_amount)}</td>
              <td>
                <span className={`badge-status status-${invoice.status === "paid" ? "resolved" : "open"}`}>
                  {invoice.status}
                </span>
              </td>
              <td>
                <Link to={`/admin/circulation/invoices/${invoice.id}`}>দেখো</Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {invoices.length === 0 && !isLoading && <p>এখনো এই ব্রাউজারে কোনো ইনভয়েস তৈরি করোনি।</p>}
    </div>
  );
}