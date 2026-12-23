import { useState } from "react";

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useCreateRole, useRolesAdmin } from "@/hooks/admin/useRolesAdmin";

export default function RolesIndexPage() {
  const { data: roles, isLoading, isError } = useRolesAdmin();
  const createMutation = useCreateRole();
  const [name, setName] = useState("");

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(name, { onSuccess: () => setName("") });
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div className="admin-index-page">
      <h2>রোল ম্যানেজমেন্ট</h2>

      <form onSubmit={handleCreate} className="inline-create-form">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="যেমন: section_editor"
          required
        />
        <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
          {createMutation.isPending ? "তৈরি হচ্ছে..." : "+ রোল তৈরি করো"}
        </button>
      </form>

      {createMutation.isError && <p className="form-error">তৈরি করা যায়নি — এই নামে রোল আগে থেকেই আছে।</p>}

      <table className="admin-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>নাম</th>
            <th>পারমিশন</th>
          </tr>
        </thead>
        <tbody>
          {roles?.map((role) => (
            <tr key={role.id}>
              <td>{role.id}</td>
              <td>{role.name}</td>
              <td>{role.permissions.length > 0 ? role.permissions.map((p) => p.name).join(", ") : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {roles?.length === 0 && <p>এখনো কোনো রোল তৈরি করা হয়নি।</p>}

      <p className="admin-hint">
        নোট: রোল-পারমিশন সংযুক্ত করার (role-permission assignment) UI backend-এ এখনো নেই —
        এই মুহূর্তে শুধু রোল তৈরি করা যাচ্ছে, পারমিশন সংযুক্ত করতে Swagger UI বা সরাসরি DB
        ব্যবহার করতে হবে।
      </p>
    </div>
  );
}