import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useDeletionRequests, useProcessDeletionRequest } from "@/hooks/admin/useGdprAdmin";
import { formatDateTime } from "@/lib/utils";

export default function DeletionRequestsIndexPage() {
  const { data: requests, isLoading, isError } = useDeletionRequests();
  const processMutation = useProcessDeletionRequest();

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div className="admin-index-page">
      <h2>GDPR ডিলিশন রিকোয়েস্ট</h2>

      <table className="admin-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>কারণ</th>
            <th>স্ট্যাটাস</th>
            <th>তৈরি হয়েছে</th>
            <th>অ্যাকশন</th>
          </tr>
        </thead>
        <tbody>
          {requests?.map((req) => (
            <tr key={req.id}>
              <td>{req.id}</td>
              <td>{req.reason ?? "—"}</td>
              <td>
                <span className={`badge-status status-${req.status === "completed" ? "resolved" : "open"}`}>
                  {req.status}
                </span>
              </td>
              <td>{formatDateTime(req.created_at)}</td>
              <td>
                {req.status === "pending" && (
                  <button
                    className="link-button"
                    onClick={() => processMutation.mutate(req.id)}
                    disabled={processMutation.isPending}
                  >
                    প্রসেস করো
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {requests?.length === 0 && <p>এখনো কোনো ডিলিশন রিকোয়েস্ট নেই।</p>}
    </div>
  );
}