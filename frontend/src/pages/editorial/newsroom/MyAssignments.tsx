import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useCompleteAssignment, useMyAssignments } from "@/hooks/useNewsroom";
import { formatDateTime } from "@/lib/utils";
import "@/pages/editorial/newsroom.css"

export default function MyAssignmentsPage() {
  const { data: assignments, isLoading, isError } = useMyAssignments();
  const completeMutation = useCompleteAssignment();

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage message="অ্যাসাইনমেন্ট দেখতে লগইন করতে হবে।" />;

  return (
    <div>
      <h2>আমার অ্যাসাইনমেন্ট</h2>
      <div className="assignments-list">
        {assignments?.map((assignment) => (
          <div key={assignment.id} className="assignment-card">
            <div className="assignment-header">
              <span className={`badge-priority priority-${assignment.priority}`}>
                {assignment.priority}
              </span>
              <span className={`badge-status status-${assignment.status === "completed" ? "resolved" : "in_progress"}`}>
                {assignment.status}
              </span>
            </div>
            <p>{assignment.story_brief}</p>
            <p className="assignment-deadline">⏰ ডেডলাইন: {formatDateTime(assignment.deadline)}</p>

            {assignment.status !== "completed" && (
              <button
                className="btn-primary"
                onClick={() => completeMutation.mutate(assignment.id)}
                disabled={completeMutation.isPending}
              >
                {completeMutation.isPending ? "সাবমিট হচ্ছে..." : "✓ সম্পন্ন হিসেবে চিহ্নিত করো"}
              </button>
            )}
            {assignment.completed_at && (
              <p className="assignment-completed">
                সম্পন্ন হয়েছে: {formatDateTime(assignment.completed_at)}
              </p>
            )}
          </div>
        ))}
        {assignments?.length === 0 && <p>এখনো কোনো অ্যাসাইনমেন্ট নেই।</p>}
      </div>
    </div>
  );
}