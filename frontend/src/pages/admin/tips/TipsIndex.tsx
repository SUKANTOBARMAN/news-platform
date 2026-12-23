import { useState } from "react";
import "@/pages/admin/adminExtras.css"

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useAdminTips, useUpdateTipStatus } from "@/hooks/useTips";
import { formatDateTime } from "@/lib/utils";

const STATUS_OPTIONS = ["new", "reviewing", "investigating", "closed"];

export default function TipsIndexPage() {
  const [statusFilter, setStatusFilter] = useState("");
  const { data: tips, isLoading, isError } = useAdminTips(statusFilter || undefined);
  const updateMutation = useUpdateTipStatus();

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div className="admin-index-page">
      <h2>গোপনীয় টিপ</h2>
      <p className="page-description">
        🔒 এখানে কোনো টিপদাতার পরিচয় দেখানো হয় না (কারণ সংরক্ষণই করা হয় না) —
        শুধু বার্তা ও একটা tracking code, যা দিয়ে টিপদাতা নিজে স্ট্যাটাস চেক করতে পারবে।
      </p>

      <div className="filter-tabs">
        {["", ...STATUS_OPTIONS].map((status) => (
          <button
            key={status || "all"}
            className={`filter-tab ${statusFilter === status ? "filter-tab-active" : ""}`}
            onClick={() => setStatusFilter(status)}
          >
            {status || "সব"}
          </button>
        ))}
      </div>

      <div className="tips-list">
        {tips?.map((tip) => (
          <div key={tip.id} className="tip-card">
            <div className="tip-header">
              <span className="tip-category-badge">{tip.category}</span>
              <select
                value={tip.status}
                onChange={(e) => updateMutation.mutate({ tipId: tip.id, status: e.target.value })}
                disabled={updateMutation.isPending}
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <p>{tip.message}</p>
            <span className="tip-meta">{formatDateTime(tip.created_at)}</span>
          </div>
        ))}
      </div>
      {tips?.length === 0 && <p>এই ফিল্টারে কোনো টিপ নেই।</p>}
    </div>
  );
}