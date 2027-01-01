import { useState } from "react";
import "@/pages/public/misc.css"
import ErrorMessage from "@/components/common/ErrorMessage";
import {
  useMyDataExports,
  useMyDeletionRequest,
  useRequestDataExport,
  useRequestDeletion,
} from "@/hooks/useGdpr";
import { formatDateTime } from "@/lib/utils";

export default function PrivacySettingsPage() {
  const { data: deletionRequest, isError: noDeletionRequest } = useMyDeletionRequest();
  const { data: exports } = useMyDataExports();
  const requestDeletionMutation = useRequestDeletion();
  const requestExportMutation = useRequestDataExport();

  const [reason, setReason] = useState("");
  const [showDeletionForm, setShowDeletionForm] = useState(false);

  function handleRequestDeletion(e: React.FormEvent) {
    e.preventDefault();
    requestDeletionMutation.mutate(reason || undefined, {
      onSuccess: () => setShowDeletionForm(false),
    });
  }

  return (
    <div className="privacy-settings">
      <h2>গোপনীয়তা ও ডেটা</h2>

      <section className="privacy-section">
        <h3>তোমার ডেটা এক্সপোর্ট করো</h3>
        <p>GDPR-এর "right to portability" অনুযায়ী তোমার সব ডেটার একটা কপি নাও।</p>
        <button
          className="btn-primary"
          onClick={() => requestExportMutation.mutate()}
          disabled={requestExportMutation.isPending}
        >
          {requestExportMutation.isPending ? "অনুরোধ পাঠানো হচ্ছে..." : "এক্সপোর্ট রিকোয়েস্ট করো"}
        </button>

        {exports && exports.length > 0 && (
          <div className="exports-list">
            {exports.map((exp) => (
              <div key={exp.id} className="export-item">
                <span className={`badge-status status-${exp.status === "ready" ? "resolved" : "open"}`}>
                  {exp.status}
                </span>
                <span>{formatDateTime(exp.created_at)}</span>
                {exp.status === "ready" && exp.file_path && (
                  <a href={`/${exp.file_path}`} target="_blank" rel="noreferrer">
                    ডাউনলোড করো
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="privacy-section privacy-danger-zone">
        <h3>অ্যাকাউন্ট ডিলিট করো</h3>
        <p>GDPR-এর "right to erasure" অনুযায়ী তোমার অ্যাকাউন্ট ও সব ডেটা মুছে ফেলার অনুরোধ করো।</p>

        {!noDeletionRequest && deletionRequest && (
          <div className="deletion-status">
            বর্তমান স্ট্যাটাস:{" "}
            <span className={`badge-status status-${deletionRequest.status === "completed" ? "resolved" : "open"}`}>
              {deletionRequest.status}
            </span>
          </div>
        )}

        {(noDeletionRequest || !deletionRequest || deletionRequest.status === "rejected") && (
          <>
            {!showDeletionForm ? (
              <button className="btn-danger" onClick={() => setShowDeletionForm(true)}>
                ডিলিশন রিকোয়েস্ট করো
              </button>
            ) : (
              <form onSubmit={handleRequestDeletion} className="deletion-form">
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="কারণ (ঐচ্ছিক)"
                  rows={2}
                />
                <div className="deletion-form-actions">
                  <button
                    type="submit"
                    className="btn-danger"
                    disabled={requestDeletionMutation.isPending}
                  >
                    {requestDeletionMutation.isPending ? "পাঠানো হচ্ছে..." : "নিশ্চিত করো — ডিলিট করো"}
                  </button>
                  <button type="button" className="btn-secondary" onClick={() => setShowDeletionForm(false)}>
                    বাতিল করো
                  </button>
                </div>
              </form>
            )}
          </>
        )}

        {requestDeletionMutation.isError && (
          <ErrorMessage message="রিকোয়েস্ট পাঠানো যায়নি — হয়তো একটা ইতিমধ্যে প্রসেসিং-এ আছে।" />
        )}
      </section>
    </div>
  );
}