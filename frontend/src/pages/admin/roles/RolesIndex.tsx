import { useEffect, useMemo, useState } from "react";

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useCreateRole, usePermissionsAdmin, useRolesAdmin, useSetRolePermissions } from "@/hooks/admin/useRolesAdmin";

/** পারমিশন নাম "articles.publish" -> গ্রুপ "articles" */
function groupOf(name: string) {
  return name.split(".")[0];
}

export default function RolesIndexPage() {
  const { data: roles, isLoading, isError } = useRolesAdmin();
  const { data: permissions } = usePermissionsAdmin();
  const createMutation = useCreateRole();
  const saveMutation = useSetRolePermissions();

  const [name, setName] = useState("");
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [saved, setSaved] = useState(false);

  const selectedRole = roles?.find((r) => r.id === selectedRoleId) ?? null;

  // প্রথম রোল ডিফল্ট সিলেক্ট; রোল বদলালে তার পারমিশন লোড
  useEffect(() => {
    if (roles && roles.length && selectedRoleId === null) setSelectedRoleId(roles[0].id);
  }, [roles, selectedRoleId]);
  useEffect(() => {
    setChecked(new Set(selectedRole?.permissions.map((p) => p.id) ?? []));
    setSaved(false);
  }, [selectedRole]);

  const groups = useMemo(() => {
    const map = new Map<string, { id: number; name: string }[]>();
    for (const p of permissions ?? []) {
      const g = groupOf(p.name);
      map.set(g, [...(map.get(g) ?? []), p]);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [permissions]);

  function toggle(id: number) {
    setSaved(false);
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(name, { onSuccess: () => setName("") });
  }

  function handleSave() {
    if (!selectedRole) return;
    saveMutation.mutate(
      { roleId: selectedRole.id, permissionIds: Array.from(checked) },
      { onSuccess: () => setSaved(true) },
    );
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  const isSuper = selectedRole?.name === "super_admin";
  const saveError = (saveMutation.error as { response?: { data?: { detail?: string } } } | null)?.response?.data?.detail;

  return (
    <div className="roles-page">
      <h2>রোল ও পারমিশন</h2>

      <form onSubmit={handleCreate} className="inline-create-form">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="নতুন রোল, যেমন: section_editor" required />
        <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
          {createMutation.isPending ? "তৈরি হচ্ছে..." : "+ রোল তৈরি করো"}
        </button>
      </form>
      {createMutation.isError && <p className="form-error">তৈরি করা যায়নি — এই নামে রোল আগে থেকেই আছে বা অনুমতি নেই।</p>}

      <div className="roles-layout">
        {/* ডেস্কটপ/ট্যাবলেট: রোলের তালিকা */}
        <div className="roles-list card-box">
          <div className="card-box-head">রোল</div>
          {roles?.map((r) => (
            <button
              key={r.id}
              type="button"
              className={`roles-list-item ${r.id === selectedRoleId ? "is-active" : ""}`}
              onClick={() => setSelectedRoleId(r.id)}
            >
              <span>{r.name}</span>
              <small>{r.permissions.length}</small>
            </button>
          ))}
        </div>

        {/* মোবাইল: ড্রপডাউন */}
        <label className="roles-select">
          রোল বাছুন
          <select value={selectedRoleId ?? 0} onChange={(e) => setSelectedRoleId(Number(e.target.value))}>
            {roles?.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
        </label>

        <div className="roles-perms">
          {isSuper && <p className="info-banner">সুপার অ্যাডমিন সব কাজ করতে পারে — এর পারমিশন তালিকা শুধু তথ্যের জন্য।</p>}
          <div className="roles-perm-groups">
            {groups.map(([group, perms]) => (
              <div key={group} className="card-box">
                <div className="card-box-head">{group}</div>
                {perms.map((p) => (
                  <label key={p.id} className="perm-row">
                    <input type="checkbox" checked={checked.has(p.id)} onChange={() => toggle(p.id)} disabled={isSuper} />
                    <span>{p.name}</span>
                  </label>
                ))}
              </div>
            ))}
          </div>
          {saveMutation.isError && <p className="form-error">{saveError ?? "সংরক্ষণ করা যায়নি।"}</p>}
          {saved && <p className="info-banner">পরিবর্তন সংরক্ষিত হয়েছে।</p>}
          <div className="roles-savebar">
            <button type="button" className="btn-primary" onClick={handleSave} disabled={!selectedRole || isSuper || saveMutation.isPending}>
              {saveMutation.isPending ? "সংরক্ষণ হচ্ছে..." : "পরিবর্তন সংরক্ষণ"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
