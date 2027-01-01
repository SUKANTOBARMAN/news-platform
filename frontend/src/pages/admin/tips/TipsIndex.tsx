import { useState } from "react";

import StatusBadge from "@/components/admin/StatusBadge";
import "@/components/admin/dataPages.css";
import DataToolbar from "@/components/admin/DataToolbar";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useToast } from "@/components/common/UiFeedback";
import { useAdminTips, useUpdateTipStatus } from "@/hooks/useTips";
import { formatDateTime } from "@/lib/utils";

const STATUS_OPTIONS = ["new", "reviewing", "investigating", "closed"];
const CHIPS = [{ key: "", label: "সব" }, ...STATUS_OPTIONS.map((s) => ({ key: s, label: { new: "নতুন", reviewing: "যাচাই চলছে", investigating: "তদন্ত চলছে", closed: "বন্ধ" }[s] as string }))];

export default function TipsIndexPage() {
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const { data: tips, isLoading, isError, refetch } = useAdminTips(statusFilter || undefined);
  const updateMutation = useUpdateTipStatus();
  const toast = useToast();

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage onRetry={() => refetch()} />;

  const q = search.trim().toLowerCase();
  const list = (tips ?? []).filter((t) => !q || t.message.toLowerCase().includes(q));

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>
            গোপনীয় টিপ<span className="count">{(tips?.length ?? 0).toLocaleString("bn-BD")}টি</span>
          </h2>
          <p>টিপদাতার পরিচয় সংরক্ষণ করা হয় না — শুধু বার্তা ও ট্র্যাকিং কোড থাকে</p>
        </div>
      </div>

      <div className="privacy-note">🔒 এখানে কোনো টিপদাতার নাম, ইমেইল বা আইপি দেখানো হয় না।</div>

      <DataToolbar search={search} onSearch={setSearch} placeholder="বার্তায় খুঁজুন" chips={CHIPS} activeChip={statusFilter} onChip={setStatusFilter} />

      {list.length === 0 ? (
        <EmptyState title="কোনো টিপ নেই" hint="এই ফিল্টারে কিছু পাওয়া যায়নি।" />
      ) : (
        <div className="tip-grid">
          {list.map((tip) => (
            <article key={tip.id} className="tip-card2">
              <header>
                <span className="code-pill">{tip.category}</span>
                <StatusBadge status={tip.status} />
              </header>
              <p>{tip.message}</p>
              <footer>
                <span>{formatDateTime(tip.created_at)}</span>
                <select
                  value={tip.status}
                  aria-label="স্ট্যাটাস বদলান"
                  disabled={updateMutation.isPending}
                  onChange={(e) =>
                    updateMutation.mutate({ tipId: tip.id, status: e.target.value }, { onSuccess: () => toast.success("স্ট্যাটাস বদলানো হয়েছে") })
                  }
                >
                  {CHIPS.slice(1).map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </footer>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
