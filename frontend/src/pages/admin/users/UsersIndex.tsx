import { useState } from "react";
import { Link } from "react-router-dom";

import DataToolbar from "@/components/admin/DataToolbar";
import RowActions from "@/components/admin/RowActions";
import "@/components/admin/dataPages.css";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import StatusBadge from "@/components/admin/StatusBadge";
import { useConfirm, useToast } from "@/components/common/UiFeedback";
import { useActivateUser, useAllUsers, useDeactivateUser, useSuspendUser } from "@/hooks/admin/useUsersAdmin";
import { formatDate } from "@/lib/utils";

const CHIPS = [
  { key: "all", label: "সব" },
  { key: "journalist", label: "সাংবাদিক" },
  { key: "staff", label: "রোল আছে" },
  { key: "reader", label: "রোল নেই" },
];

export default function UsersIndexPage() {
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [chip, setChip] = useState("all");
  const limit = 20;
  const { data: users, isLoading, isError, refetch } = useAllUsers(page * limit, limit);
  const suspend = useSuspendUser();
  const activate = useActivateUser();
  const deactivate = useDeactivateUser();
  const confirm = useConfirm();
  const toast = useToast();
  const fail = (e: unknown) => {
    const d = (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
    toast.error(typeof d === "string" ? d : "কাজটি সম্পন্ন হয়নি");
  };

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage onRetry={() => refetch()} />;

  const q = search.trim().toLowerCase();
  const list = (users ?? []).filter((u) => {
    if (q && !`${u.first_name} ${u.last_name} ${u.email ?? ""}`.toLowerCase().includes(q)) return false;
    if (chip === "journalist") return u.is_journalist;
    if (chip === "staff") return u.roles.length > 0;
    if (chip === "reader") return u.roles.length === 0;
    return true;
  });

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>ইউজার</h2>
          <p>পাঠক, সাংবাদিক ও স্টাফ — রোল ও অ্যাক্সেস এখান থেকে ঠিক করুন</p>
        </div>
      </div>

      <DataToolbar search={search} onSearch={setSearch} placeholder="নাম বা ইমেইল খুঁজুন (এই পাতায়)" chips={CHIPS} activeChip={chip} onChip={setChip} />

      {list.length === 0 ? (
        <EmptyState title="কোনো ইউজার পাওয়া যায়নি" hint="অন্য ফিল্টার বা শব্দ দিয়ে চেষ্টা করুন।" />
      ) : (
        <div className="data-box">
          <table className="admin-table dt">
            <thead>
              <tr>
                <th>ইউজার</th>
                <th>রোল</th>
                <th>অবস্থা</th>
                <th>যোগ দিয়েছেন</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {list.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div className="user-cell">
                      <span className="avatar-sm">{(u.first_name || "?").slice(0, 1)}</span>
                      <div className="cell-stack">
                        <b>
                          {u.first_name} {u.last_name}
                        </b>
                        <small>{u.email ?? "—"}</small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="chip-wrap">
                      {u.is_journalist && <span className="feat-chip is-hot">সাংবাদিক</span>}
                      {u.roles.map((r) => (
                        <span key={r.id} className="feat-chip">
                          {r.name}
                        </span>
                      ))}
                      {!u.is_journalist && u.roles.length === 0 && <span className="muted-text">রোল নেই</span>}
                    </div>
                  </td>
                  <td>
                    <StatusBadge status={u.is_active === false ? "inactive" : "active"} label={u.is_active === false ? "সাসপেন্ড" : "সক্রিয়"} tone={u.is_active === false ? "bad" : "ok"} />
                  </td>
                  <td>{formatDate(u.created_at)}</td>
                  <td>
                    <RowActions
                      editTo={`/admin/users/${u.id}`}
                      menu={[
                        u.is_active === false
                          ? { label: "আবার সক্রিয় করুন", onClick: () => activate.mutate(u.id, { onSuccess: () => toast.success("অ্যাকাউন্ট সক্রিয় হয়েছে"), onError: fail }) }
                          : {
                              label: "সাসপেন্ড করুন",
                              onClick: async () => {
                                if (await confirm({ title: "ইউজারকে সাসপেন্ড করবেন?", message: `${u.first_name} ${u.last_name} আর লগইন করতে পারবেন না।`, confirmLabel: "সাসপেন্ড" }))
                                  suspend.mutate({ userId: u.id }, { onSuccess: () => toast.success("সাসপেন্ড করা হয়েছে"), onError: fail });
                              },
                            },
                        {
                          label: "অ্যাকাউন্ট নিষ্ক্রিয় (মুছুন)",
                          danger: true,
                          onClick: async () => {
                            if (await confirm({ title: "অ্যাকাউন্ট নিষ্ক্রিয় করবেন?", message: "লেখা ও লেনদেনের ইতিহাস থাকবে, কিন্তু ইউজার আর ঢুকতে পারবেন না।", confirmLabel: "নিষ্ক্রিয় করুন" }))
                              deactivate.mutate(u.id, { onSuccess: () => toast.success("নিষ্ক্রিয় করা হয়েছে"), onError: fail });
                          },
                        },
                      ]}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="data-pager">
            <span>পাতা {(page + 1).toLocaleString("bn-BD")}</span>
            <span className="pager-btns">
              <button type="button" className="icon-btn sm" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))} aria-label="আগের পাতা">
                ‹
              </button>
              <button type="button" className="icon-btn sm" disabled={(users?.length ?? 0) < limit} onClick={() => setPage((p) => p + 1)} aria-label="পরের পাতা">
                ›
              </button>
            </span>
          </div>
        </div>
      )}
      <p className="field-hint" style={{ marginTop: 10 }}>
        <Link to="/admin/roles">রোলের তালিকা দেখুন →</Link>
      </p>
    </div>
  );
}
