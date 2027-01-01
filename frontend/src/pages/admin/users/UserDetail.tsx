import { useState } from "react";
import { Link, useParams } from "react-router-dom";

import "@/components/admin/dataPages.css";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useConfirm, useToast } from "@/components/common/UiFeedback";
import { useRolesAdmin } from "@/hooks/admin/useRolesAdmin";
import { useAssignRole, useRemoveRole, useToggleJournalistStatus, useUserById } from "@/hooks/admin/useUsersAdmin";
import { formatDate } from "@/lib/utils";

export default function UserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const userId = Number(id);

  const { data: user, isLoading, isError } = useUserById(userId);
  const { data: allRoles } = useRolesAdmin();
  const assignMutation = useAssignRole(userId);
  const removeMutation = useRemoveRole(userId);
  const toggleJournalistMutation = useToggleJournalistStatus(userId);
  const confirm = useConfirm();
  const toast = useToast();

  const [selectedRoleId, setSelectedRoleId] = useState(0);

  function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    if (selectedRoleId) assignMutation.mutate(selectedRoleId, { onSuccess: () => { setSelectedRoleId(0); toast.success("রোল যোগ হয়েছে"); } });
  }

  async function handleRemove(roleId: number, name: string) {
    const ok = await confirm({ title: `"${name}" রোল সরাবেন?`, message: "এই রোলের সব অনুমতি ব্যবহারকারী হারাবেন।", confirmLabel: "সরিয়ে ফেলুন" });
    if (ok) removeMutation.mutate(roleId, { onSuccess: () => toast.success("রোল সরানো হয়েছে") });
  }

  if (isLoading) return <Loading />;
  if (isError || !user) return <ErrorMessage message="ইউজার পাওয়া যায়নি।" />;

  const assignedRoleIds = new Set(user.roles.map((r) => r.id));
  const availableRoles = allRoles?.filter((r) => !assignedRoleIds.has(r.id)) ?? [];
  const initial = (user.first_name || user.email || "?").slice(0, 1);

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>ইউজার ও অ্যাক্সেস</h2>
          <p>রোল, প্রোফাইল ও সাংবাদিক স্ট্যাটাস</p>
        </div>
        <Link to="/admin/users" className="btn-secondary">
          ← তালিকায় ফিরুন
        </Link>
      </div>

      <section className="profile-card">
        <span className="avatar-lg">{initial}</span>
        <div className="cell-stack">
          <b className="profile-name">
            {user.first_name} {user.last_name}
          </b>
          <small>
            {user.email ?? "—"} · {user.phone ?? "ফোন নেই"} · সদস্য হয়েছেন {formatDate(user.created_at)}
          </small>
          <span>
            <span className={`st-badge ${user.is_journalist ? "is-warn" : "is-ok"}`}>{user.is_journalist ? "সাংবাদিক (শুধু জমা)" : "স্টাফ (প্রকাশের অনুমতি)"}</span>
          </span>
        </div>
        <button
          type="button"
          className="btn-secondary"
          disabled={toggleJournalistMutation.isPending}
          onClick={() => toggleJournalistMutation.mutate(undefined, { onSuccess: () => toast.success("স্ট্যাটাস বদলানো হয়েছে") })}
        >
          {user.is_journalist ? "স্টাফ বানান" : "সাংবাদিক বানান"}
        </button>
      </section>

      <div className="detail-cols">
        <section className="data-box pad">
          <h3 className="box-title">রোল</h3>
          <div className="role-chips">
            {user.roles.length === 0 && <p className="field-hint">কোনো রোল দেওয়া নেই।</p>}
            {user.roles.map((role) => (
              <span key={role.id} className="role-chip">
                {role.name}
                <button type="button" aria-label={`${role.name} সরান`} disabled={removeMutation.isPending} onClick={() => handleRemove(role.id, role.name)}>
                  ✕
                </button>
              </span>
            ))}
          </div>
          <form onSubmit={handleAssign} className="role-add">
            <select value={selectedRoleId} onChange={(e) => setSelectedRoleId(Number(e.target.value))} aria-label="রোল বেছে নিন">
              <option value={0}>রোল বেছে নিন…</option>
              {availableRoles.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name}
                </option>
              ))}
            </select>
            <button type="submit" className="btn-primary" disabled={assignMutation.isPending || !selectedRoleId}>
              যোগ করুন
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
