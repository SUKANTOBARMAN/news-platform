import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useAllDataExports, useGenerateDataExport } from "@/hooks/admin/useGdprAdmin";
import { formatDateTime } from "@/lib/utils";

export default function DataExportsIndexPage() {
  const { data: exports, isLoading, isError } = useAllDataExports();
  const generateMutation = useGenerateDataExport();

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div className="admin-index-page">
      <h2>GDPR ডেটা এক্সপোর্ট</h2>

      <table className="admin-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>স্ট্যাটাস</th>
            <th>তৈরি হয়েছে</th>
            <th>অ্যাকশন</th>
          </tr>
        </thead>
        <tbody>
          {exports?.map((exp) => (
            <tr key={exp.id}>
              <td>{exp.id}</td>
              <td>
                <span className={`badge-status status-${exp.status === "ready" ? "resolved" : "open"}`}>
                  {exp.status}
                </span>
              </td>
              <td>{formatDateTime(exp.created_at)}</td>
              <td>
                {exp.status === "pending" && (
                  <button
                    className="link-button"
                    onClick={() => generateMutation.mutate(exp.id)}
                    disabled={generateMutation.isPending}
                  >
                    জেনারেট করো
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {exports?.length === 0 && <p>এখনো কোনো এক্সপোর্ট রিকোয়েস্ট নেই।</p>}
    </div>
  );
}