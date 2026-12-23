import { useState } from "react";
import { Link, useParams } from "react-router-dom";

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useRolesAdmin } from "@/hooks/admin/useRolesAdmin";
import { useAssignRole, useRemoveRole, useUserById } from "@/hooks/admin/useUsersAdmin";
import { formatDate } from "@/lib/utils";
import { useToggleJournalistStatus } from "@/hooks/admin/useUsersAdmin";

export default function UserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const userId = Number(id);

  const { data: user, isLoading, isError } = useUserById(userId);
  const { data: allRoles } = useRolesAdmin();
  const assignMutation = useAssignRole(userId);
  const removeMutation = useRemoveRole(userId);
  const toggleJournalistMutation = useToggleJournalistStatus(userId);

  const [selectedRoleId, setSelectedRoleId] = useState(0);

  function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    if (selectedRoleId) {
      assignMutation.mutate(selectedRoleId, { onSuccess: () => setSelectedRoleId(0) });
    }
  }

  if (isLoading) return <Loading />;
  if (isError || !user) return <ErrorMessage message="ইউজার পাওয়া যায়নি।" />;

  const assignedRoleIds = new Set(user.roles.map((r) => r.id));
  const availableRoles = allRoles?.filter((r) => !assignedRoleIds.has(r.id)) ?? [];

  return (
    <div className="admin-form-page">
      <div className="admin-form-header">
        <h2>
          {user.first_name} {user.last_name}
        </h2>
        <Link to="/admin/users">← তালিকায় ফিরে যাও</Link>
      </div>

      <div className="user-detail-card">
        <p>
          <strong>ইমেইল:</strong> {user.email ?? "—"}
        </p>
        <p>
          <strong>ফোন:</strong> {user.phone ?? "—"}
        </p>
        <p>
          <strong>সদস্য হয়েছেন:</strong> {formatDate(user.created_at)}
        </p>
        <p>
          <strong>ভূমিকা:</strong> {user.is_journalist ? "সাংবাদিক" : "এডিটোরিয়াল স্টাফ"}
          <button
            className="btn-secondary"
            style={{ marginLeft: "0.75rem" }}
            onClick={() => toggleJournalistMutation.mutate()}
            disabled={toggleJournalistMutation.isPending}
          >
            {user.is_journalist ? "→ স্টাফ বানাও (Publish access)" : "→ সাংবাদিক বানাও (শুধু submit)"}
          </button>
        </p>
      </div>

      <h3>বর্তমান রোল</h3>
      <div className="role-list">
        {user.roles.length === 0 && <p>কোনো রোল অ্যাসাইন করা নেই।</p>}
        {user.roles.map((role) => (
          <div key={role.id} className="role-item">
            <span className="role-badge">{role.name}</span>
            <button
              className="link-button admin-delete"
              onClick={() => removeMutation.mutate(role.id)}
              disabled={removeMutation.isPending}
            >
              সরিয়ে ফেলো
            </button>
          </div>
        ))}
      </div>

      <h3>রোল যোগ করো</h3>
      <form onSubmit={handleAssign} className="inline-create-form">
        <select value={selectedRoleId} onChange={(e) => setSelectedRoleId(Number(e.target.value))}>
          <option value={0}>-- রোল বেছে নাও --</option>
          {availableRoles.map((role) => (
            <option key={role.id} value={role.id}>
              {role.name}
            </option>
          ))}
        </select>
        <button type="submit" className="btn-primary" disabled={assignMutation.isPending || !selectedRoleId}>
          {assignMutation.isPending ? "যোগ হচ্ছে..." : "যোগ করো"}
        </button>
      </form>
    </div>
  );
}