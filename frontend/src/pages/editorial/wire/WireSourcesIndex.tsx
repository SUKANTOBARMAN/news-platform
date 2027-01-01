import { useState } from "react";
import { Link } from "react-router-dom";

import AdminDrawer from "@/components/admin/AdminDrawer";
import EditDrawer, { type EditField } from "@/components/admin/EditDrawer";
import RowActions from "@/components/admin/RowActions";
import { integrityManage } from "@/api/manage";
import { useManageAction, useRefreshAfter } from "@/hooks/admin/useManage";
import StatusBadge from "@/components/admin/StatusBadge";
import "@/components/admin/dataPages.css";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useToast } from "@/components/common/UiFeedback";
import { useCreateWireSource, useWireSources } from "@/hooks/useWireSyndication";

const SOURCE_TYPES = [
  { value: "ap", label: "AP" },
  { value: "reuters", label: "Reuters" },
  { value: "bss", label: "BSS" },
  { value: "custom", label: "কাস্টম" },
];

const FIELDS: EditField[] = [
  { key: "name", label: "নাম", required: true },
  { key: "source_type", label: "ধরন", type: "select", options: SOURCE_TYPES },
  { key: "api_endpoint", label: "API এন্ডপয়েন্ট", hint: "ঐচ্ছিক" },
  { key: "is_active", label: "সক্রিয়", type: "checkbox" },
];

export default function WireSourcesIndexPage() {
  const run = useManageAction();
  const refresh = useRefreshAfter();
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const { data: sources, isLoading, isError, refetch } = useWireSources();
  const createMutation = useCreateWireSource();
  const toast = useToast();

  const [drawer, setDrawer] = useState(false);
  const [name, setName] = useState("");
  const [sourceType, setSourceType] = useState("bss");

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(
      { name, sourceType },
      {
        onSuccess: () => {
          setName("");
          setDrawer(false);
          toast.success("সোর্স যোগ হয়েছে");
        },
      },
    );
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage onRetry={() => refetch()} />;

  const list = sources ?? [];

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>
            ওয়্যার সোর্স<span className="count">{list.length.toLocaleString("bn-BD")}টি</span>
          </h2>
          <p>বাইরের সংবাদ সংস্থা — এখান থেকে আসা খবর ইনজেশন কিউতে জমা হয়</p>
        </div>
        <div className="head-actions">
          <Link to="/editorial/wire/ingestions" className="btn-secondary">
            ইনজেশন কিউ
          </Link>
          <button type="button" className="btn-primary" onClick={() => setDrawer(true)}>
            + সোর্স যোগ
          </button>
        </div>
      </div>

      {list.length === 0 ? (
        <EmptyState title="কোনো ওয়্যার সোর্স নেই" hint="প্রথম সোর্স যোগ করুন।" />
      ) : (
        <div className="acct-grid">
          {list.map((s) => (
            <article key={s.id} className="acct-card">
              <header>
                <span className="acct-mark">{s.name.slice(0, 1)}</span>
                <div className="cell-stack">
                  <b>{s.name}</b>
                  <small>{SOURCE_TYPES.find((t) => t.value === s.source_type)?.label ?? s.source_type}</small>
                </div>
                <StatusBadge status={s.is_active ? "active" : "inactive"} />
                <RowActions
                  onEdit={() => setEditing(s as unknown as Record<string, unknown>)}
                  menu={[
                    {
                      label: s.is_active ? "নিষ্ক্রিয় করুন" : "সক্রিয় করুন",
                      onClick: () => run({ action: () => integrityManage.updateWireSource(s.id, { is_active: !s.is_active }), success: s.is_active ? "নিষ্ক্রিয় হয়েছে" : "সক্রিয় হয়েছে" }),
                    },
                    {
                      label: "মুছুন",
                      danger: true,
                      onClick: () => run({ title: "সোর্স মুছবেন?", message: `"${s.name}" মুছে যাবে। ইনজেশন থাকলে মোছা না-ও যেতে পারে — তখন নিষ্ক্রিয় করুন।`, confirmLabel: "মুছুন", action: () => integrityManage.deleteWireSource(s.id), success: "সোর্স মোছা হয়েছে" }),
                    },
                  ]}
                />
              </header>
            </article>
          ))}
        </div>
      )}

      <EditDrawer
        open={editing !== null}
        title="ওয়্যার সোর্স সম্পাদনা"
        fields={FIELDS}
        initial={editing}
        onSave={(v) => refresh(integrityManage.updateWireSource(Number(editing?.id), v))}
        onClose={() => setEditing(null)}
      />
      <AdminDrawer open={drawer} title="নতুন ওয়্যার সোর্স" onClose={() => setDrawer(false)}>
        <form onSubmit={handleCreate} className="admin-form">
          <label>
            নাম
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="যেমন: BSS" required />
          </label>
          <label>
            ধরন
            <select value={sourceType} onChange={(e) => setSourceType(e.target.value)}>
              {SOURCE_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <div className="drawer-actions">
            <button type="button" className="btn-secondary" onClick={() => setDrawer(false)}>
              বাতিল
            </button>
            <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
              {createMutation.isPending ? "যোগ হচ্ছে..." : "সোর্স যোগ করুন"}
            </button>
          </div>
        </form>
      </AdminDrawer>
    </div>
  );
}
