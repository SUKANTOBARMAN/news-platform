import StatusBadge from "@/components/admin/StatusBadge";
import "@/components/admin/dataPages.css";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useToast } from "@/components/common/UiFeedback";
import { useAllDataExports, useGenerateDataExport } from "@/hooks/admin/useGdprAdmin";
import { formatDateTime } from "@/lib/utils";

export default function DataExportsIndexPage() {
  const { data: exports, isLoading, isError, refetch } = useAllDataExports();
  const generateMutation = useGenerateDataExport();
  const toast = useToast();

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage onRetry={() => refetch()} />;

  const list = exports ?? [];

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>
            ডেটা এক্সপোর্ট<span className="count">{list.length.toLocaleString("bn-BD")}টি</span>
          </h2>
          <p>GDPR — পাঠক নিজের তথ্যের কপি চাইলে এখান থেকে তৈরি হয়</p>
        </div>
      </div>

      {list.length === 0 ? (
        <EmptyState title="কোনো এক্সপোর্ট অনুরোধ নেই" hint="পাঠক অনুরোধ করলে এখানে আসবে।" />
      ) : (
        <div className="data-box">
          <table className="admin-table dt">
            <thead>
              <tr>
                <th>#</th>
                <th>স্ট্যাটাস</th>
                <th>তৈরি হয়েছে</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {list.map((exp) => (
                <tr key={exp.id}>
                  <td className="cell-num">{exp.id.toLocaleString("bn-BD")}</td>
                  <td>
                    <StatusBadge status={exp.status} />
                  </td>
                  <td>{formatDateTime(exp.created_at)}</td>
                  <td>
                    {exp.status === "pending" && (
                      <button
                        type="button"
                        className="btn-primary btn-sm"
                        disabled={generateMutation.isPending}
                        onClick={() => generateMutation.mutate(exp.id, { onSuccess: () => toast.success("এক্সপোর্ট তৈরি হয়েছে") })}
                      >
                        জেনারেট করুন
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
