import { useState } from "react";
import { Link } from "react-router-dom";
import "@/pages/editorial/newsroom.css"

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useCurrentUser } from "@/hooks/useAuth";
import { useConfirm, useToast } from "@/components/common/UiFeedback";
import { useWorkspaceActions } from "@/hooks/useWorkspace";
import { useCreateAssignment, usePitches, useReviewPitch } from "@/hooks/useNewsroom";
import { formatDateTime } from "@/lib/utils";
import { useAllUsers } from "@/hooks/admin/useUsersAdmin";

const STATUS_FILTERS = ["", "pending", "approved", "rejected", "assigned"];

export default function PitchesIndexPage() {
  const [statusFilter, setStatusFilter] = useState("");
  const { data: pitches, isLoading, isError } = usePitches(statusFilter || undefined);
  const { data: currentUser } = useCurrentUser();
  const toast = useToast();
  const confirm = useConfirm();
  const actions = useWorkspaceActions();
  const [editId, setEditId] = useState<number | null>(null);
  const [eHead, setEHead] = useState("");
  const [eText, setEText] = useState("");
  const isDesk = !!currentUser?.roles?.some((r: { name: string }) => ["super_admin", "editor_in_chief", "section_editor", "copy_editor"].includes(r.name));
  const reviewMutation = useReviewPitch();
  const assignMutation = useCreateAssignment();
    const { data: allUsers } = useAllUsers();
  //const { data: desks } = useDesks();

  const [assigningPitchId, setAssigningPitchId] = useState<number | null>(null);
  const [assigneeId, setAssigneeId] = useState("");
  const [deadline, setDeadline] = useState("");
  const [brief, setBrief] = useState("");

  function handleReview(pitchId: number, status: "approved" | "rejected") {
    const feedback = window.prompt(
      status === "approved" ? "অনুমোদনের কোনো নোট (ঐচ্ছিক):" : "প্রত্যাখ্যানের কারণ:",
    );
    reviewMutation.mutate({ pitchId, status, feedback: feedback || undefined });
  }

  function handleAssign(pitch: { id: number; desk_id: number }) {
    if (!assigneeId || !deadline || !brief) return;
    assignMutation.mutate(
      {
        desk_id: pitch.desk_id,
        assigned_to: Number(assigneeId),
        story_brief: brief,
        deadline,
        pitch_id: pitch.id,
      },
      {
        onSuccess: () => {
          setAssigningPitchId(null);
          setAssigneeId("");
          setDeadline("");
          setBrief("");
        },
      },
    );
  }

  async function onDelete(id: number) {
    if (!(await confirm({ title: "পিচ মুছবেন?", message: "এটি আর ফেরানো যাবে না।", confirmLabel: "মুছুন" }))) return;
    actions.deletePitch.mutate(id, { onSuccess: () => toast.success("মুছে ফেলা হয়েছে"), onError: () => toast.error("মোছা যায়নি") });
  }
  function onSaveEdit(id: number) {
    actions.updatePitch.mutate({ id, payload: { headline_draft: eHead, pitch_text: eText } }, { onSuccess: () => { toast.success("হালনাগাদ হয়েছে"); setEditId(null); }, onError: () => toast.error("সংরক্ষণ করা যায়নি") });
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div className="admin-index-page">
      <div className="admin-index-header">
        <h2>স্টোরি পিচ</h2>
        <Link to="/editorial/newsroom/pitches/new" className="btn-primary">
          + নতুন পিচ দাও
        </Link>
      </div>

      <div className="filter-tabs">
        {STATUS_FILTERS.map((status) => (
          <button
            key={status || "all"}
            className={`filter-tab ${statusFilter === status ? "filter-tab-active" : ""}`}
            onClick={() => setStatusFilter(status)}
          >
            {status || "সব"}
          </button>
        ))}
      </div>

      <div className="pitches-list">
        {pitches?.map((pitch) => (
          <div key={pitch.id} className="pitch-card">
            <div className="pitch-header">
              <h3>{pitch.headline_draft}</h3>
              <span className={`badge-status status-${pitch.status === "pending" ? "open" : pitch.status === "approved" ? "resolved" : pitch.status === "rejected" ? "closed" : "in_progress"}`}>
                {pitch.status}
              </span>
            </div>
            {editId === pitch.id ? (
              <div className="assign-form">
                <input value={eHead} onChange={(e) => setEHead(e.target.value)} aria-label="শিরোনাম" />
                <textarea rows={4} value={eText} onChange={(e) => setEText(e.target.value)} aria-label="পিচ" />
                <button className="btn-primary" onClick={() => onSaveEdit(pitch.id)} disabled={actions.updatePitch.isPending}>সংরক্ষণ</button>
                <button className="btn-secondary" onClick={() => setEditId(null)}>বাতিল</button>
              </div>
            ) : (
              <p>{pitch.pitch_text}</p>
            )}
            {pitch.feedback && <p className="pitch-feedback">💬 {pitch.feedback}</p>}
            <span className="pitch-meta">{formatDateTime(pitch.created_at)}</span>

            {pitch.pitched_by === currentUser?.id && editId !== pitch.id && ["pending", "withdrawn", "rejected"].includes(pitch.status) && (
              <div className="pitch-actions">
                {pitch.status === "pending" && (
                  <>
                    <button className="btn-secondary" onClick={() => { setEditId(pitch.id); setEHead(pitch.headline_draft); setEText(pitch.pitch_text); }}>সম্পাদনা</button>
                    <button className="btn-secondary" onClick={() => actions.withdrawPitch.mutate(pitch.id, { onSuccess: () => toast.success("প্রত্যাহার করা হয়েছে") })}>প্রত্যাহার</button>
                  </>
                )}
                <button className="btn-secondary" onClick={() => onDelete(pitch.id)}>মুছুন</button>
              </div>
            )}

            {pitch.status === "pending" && isDesk && (
              <div className="pitch-actions">
                <button
                  className="btn-primary"
                  onClick={() => handleReview(pitch.id, "approved")}
                  disabled={reviewMutation.isPending}
                >
                  অনুমোদন করো
                </button>
                <button
                  className="btn-danger"
                  onClick={() => handleReview(pitch.id, "rejected")}
                  disabled={reviewMutation.isPending}
                >
                  প্রত্যাখ্যান করো
                </button>
              </div>
            )}

            {pitch.status === "approved" && isDesk && (
              <div className="pitch-actions">
                {assigningPitchId === pitch.id ? (
                  <div className="assign-form">
                    <select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
                      <option value="">-- যাকে অ্যাসাইন করবে --</option>
                      {allUsers?.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.first_name} {u.last_name} ({u.email})
                        </option>
                      ))}
                    </select>
                    <input
                      type="datetime-local"
                      value={deadline}
                      onChange={(e) => setDeadline(e.target.value)}
                    />
                    <textarea
                      placeholder="স্টোরি ব্রিফ"
                      value={brief}
                      onChange={(e) => setBrief(e.target.value)}
                      rows={2}
                    />
                    <button
                      className="btn-primary"
                      onClick={() => handleAssign(pitch)}
                      disabled={assignMutation.isPending}
                    >
                      {assignMutation.isPending ? "অ্যাসাইন হচ্ছে..." : "অ্যাসাইন করো"}
                    </button>
                  </div>
                ) : (
                  <button className="btn-secondary" onClick={() => setAssigningPitchId(pitch.id)}>
                    অ্যাসাইনমেন্ট দাও
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
        {pitches?.length === 0 && <p>এই ফিল্টারে কোনো পিচ নেই।</p>}
      </div>
    </div>
  );
}