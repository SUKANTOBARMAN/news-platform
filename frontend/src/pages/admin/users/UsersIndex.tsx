import { useState } from "react";
import { Link } from "react-router-dom";

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useAllUsers } from "@/hooks/admin/useUsersAdmin";
import { formatDate } from "@/lib/utils";

export default function UsersIndexPage() {
  const [page, setPage] = useState(0);
  const limit = 20;
  const { data: users, isLoading, isError } = useAllUsers(page * limit, limit);

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div className="admin-index-page">
      <h2>ইউজার ম্যানেজমেন্ট</h2>

      <table className="admin-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>নাম</th>
            <th>ইমেইল</th>
            <th>রোল</th>
            <th>সাংবাদিক</th>
            <th>সদস্য হয়েছেন</th>
            <th>অ্যাকশন</th>
          </tr>
        </thead>
        <tbody>
          {users?.map((user) => (
            <tr key={user.id}>
              <td>{user.id}</td>
              <td>
                {user.first_name} {user.last_name}
              </td>
              <td>{user.email ?? "—"}</td>
              <td>
                {user.roles.length > 0 ? (
                  <div className="role-badges">
                    {user.roles.map((r) => (
                      <span key={r.id} className="role-badge">
                        {r.name}
                      </span>
                    ))}
                  </div>
                ) : (
                  "—"
                )}
              </td>
              <td>{user.is_journalist ? "✓" : "—"}</td>
              <td>{formatDate(user.created_at)}</td>
              <td>
                <Link to={`/admin/users/${user.id}`}>রোল ম্যানেজ করো</Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="pagination-controls">
        <button
          className="btn-secondary"
          onClick={() => setPage((p) => Math.max(0, p - 1))}
          disabled={page === 0}
        >
          ← আগের পেজ
        </button>
        <span>পেজ {page + 1}</span>
        <button
          className="btn-secondary"
          onClick={() => setPage((p) => p + 1)}
          disabled={(users?.length ?? 0) < limit}
        >
          পরের পেজ →
        </button>
      </div>
    </div>
  );
}