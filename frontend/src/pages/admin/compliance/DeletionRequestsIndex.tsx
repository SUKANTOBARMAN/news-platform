import StatusBadge from "@/components/admin/StatusBadge";
import "@/components/admin/dataPages.css";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useConfirm, useToast } from "@/components/common/UiFeedback";
import { useDeletionRequests, useProcessDeletionRequest } from "@/hooks/admin/useGdprAdmin";
import { formatDateTime } from "@/lib/utils";

export default function DeletionRequestsIndexPage() {
  const { data: requests, isLoading, isError, refetch } = useDeletionRequests();
  const processMutation = useProcessDeletionRequest();
  const confirm = useConfirm();
  const toast = useToast();

  async function handleProcess(id: number) {
    const ok = await confirm({
      title: "ডিলিশন রিকোয়েস্ট প্রসেস করবেন?",
      message: "ব্যবহারকারীর ব্যক্তিগত তথ্য স্থায়ীভাবে মুছে ফেলা হবে। এটি ফেরানো যাবে না।",
      confirmLabel: "হ্যাঁ, প্রসেস করুন",
    });
    if (!ok) return;
    processMutation.mutate(id, { onSuccess: () => toast.success("রিকোয়েস্ট প্রসেস হয়েছে") });
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage onRetry={() => refetch()} />;

  const list = requests ?? [];
  const pending = list.filter((r) => r.status === "pending").length;

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>
            ডেটা মুছে ফেলার অনুরোধ<span className="count">{list.length.toLocaleString("bn-BD")}টি</span>
          </h2>
          <p>GDPR — পাঠকের অনুরোধে তার তথ্য মুছে ফেলা</p>
        </div>
      </div>

      <div className="kpi-strip">
        <div className="kpi">
          <small>অপেক্ষমাণ</small>
          <b>{pending.toLocaleString("bn-BD")}</b>
        </div>
        <div className="kpi">
          <small>সম্পন্ন</small>
          <b>{list.filter((r) => r.status === "completed").length.toLocaleString("bn-BD")}</b>
        </div>
      </div>

      {list.length === 0 ? (
        <EmptyState title="কোনো অনুরোধ নেই" hint="পাঠক অনুরোধ করলে এখানে আসবে।" />
      ) : (
        <div className="data-box">
          <table className="admin-table dt">
            <thead>
              <tr>
                <th>#</th>
                <th>কারণ</th>
                <th>স্ট্যাটাস</th>
                <th>অনুরোধের সময়</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {list.map((req) => (
                <tr key={req.id}>
                  <td className="cell-num">{req.id.toLocaleString("bn-BD")}</td>
                  <td>{req.reason ?? "—"}</td>
                  <td>
                    <StatusBadge status={req.status} />
                  </td>
                  <td>{formatDateTime(req.created_at)}</td>
                  <td>
                    {req.status === "pending" && (
                      <button type="button" className="btn-primary btn-sm" disabled={processMutation.isPending} onClick={() => handleProcess(req.id)}>
                        প্রসেস করুন
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
