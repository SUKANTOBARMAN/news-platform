import { useState } from "react";
import { Link } from "react-router-dom";

import DataToolbar from "@/components/admin/DataToolbar";
import Pager, { usePaged } from "@/components/admin/Pager";
import RowActions from "@/components/admin/RowActions";
import StatusBadge from "@/components/admin/StatusBadge";
import "@/components/admin/dataPages.css";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useInvoices } from "@/hooks/admin/useCirculationAdmin";
import { formatDate, formatPrice } from "@/lib/utils";

const CHIPS = [
  { key: "all", label: "সব" },
  { key: "unpaid", label: "বাকি" },
  { key: "paid", label: "পরিশোধিত" },
];

export default function InvoicesIndexPage() {
  const { data: invoices, isLoading, isError, refetch } = useInvoices();
  const [chip, setChip] = useState("all");
  const [search, setSearch] = useState("");

  const all = invoices ?? [];
  const q = search.trim().toLowerCase();
  const filtered = all.filter((i) => (chip === "all" || (chip === "paid" ? i.status === "paid" : i.status !== "paid")) && (!q || i.invoice_number.toLowerCase().includes(q)));
  const { slice, pagerProps } = usePaged(filtered, 10);

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage onRetry={() => refetch()} />;

  const due = all.filter((i) => i.status !== "paid").reduce((s, i) => s + i.total_amount, 0);
  const paid = all.filter((i) => i.status === "paid").reduce((s, i) => s + i.total_amount, 0);

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>
            ইনভয়েস<span className="count">{all.length.toLocaleString("bn-BD")}টি</span>
          </h2>
          <p>ফ্রিল্যান্সার পেমেন্টের হিসাব</p>
        </div>
        <Link to="/admin/circulation/invoices/new" className="btn-primary">
          + নতুন ইনভয়েস
        </Link>
      </div>

      <div className="kpi-strip">
        <div className="kpi">
          <small>মোট বাকি</small>
          <b>{formatPrice(due)}</b>
        </div>
        <div className="kpi">
          <small>মোট পরিশোধ</small>
          <b>{formatPrice(paid)}</b>
        </div>
      </div>

      <DataToolbar search={search} onSearch={setSearch} placeholder="ইনভয়েস নম্বর খুঁজুন" chips={CHIPS} activeChip={chip} onChip={setChip} />

      {filtered.length === 0 ? (
        <EmptyState title="কোনো ইনভয়েস নেই" hint="নতুন ইনভয়েস তৈরি করলে এখানে দেখা যাবে।" actionTo="/admin/circulation/invoices/new" actionLabel="ইনভয়েস তৈরি করুন" />
      ) : (
        <div className="data-box">
          <table className="admin-table dt">
            <thead>
              <tr>
                <th>নম্বর</th>
                <th>মেয়াদ</th>
                <th>মোট</th>
                <th>অবস্থা</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {slice.map((inv) => (
                <tr key={inv.id}>
                  <td>
                    <Link to={`/admin/circulation/invoices/${inv.id}`}>
                      <span className="code-pill">{inv.invoice_number}</span>
                    </Link>
                  </td>
                  <td>
                    {formatDate(inv.period_start)} — {formatDate(inv.period_end)}
                  </td>
                  <td className="cell-num">{formatPrice(inv.total_amount)}</td>
                  <td>
                    <StatusBadge status={inv.status} />
                  </td>
                  <td>
                    <RowActions editTo={`/admin/circulation/invoices/${inv.id}`} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pager {...pagerProps} />
        </div>
      )}
    </div>
  );
}
