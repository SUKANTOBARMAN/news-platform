import { useState } from "react";

import AdminDrawer from "@/components/admin/AdminDrawer";
import DataToolbar from "@/components/admin/DataToolbar";
import Pager from "@/components/admin/Pager";
import RowActions from "@/components/admin/RowActions";
import StatusBadge from "@/components/admin/StatusBadge";
import "@/components/admin/dataPages.css";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useConfirm, useToast } from "@/components/common/UiFeedback";
import { useDesks } from "@/hooks/useNewsroom";
import { useAssignmentBoard, useWorkspaceActions } from "@/hooks/useWorkspace";
import { formatDateTime } from "@/lib/utils";
import type { AssignmentListItem } from "@/types";

const CHIPS = [
  { key: "active", label: "চলমান" },
  { key: "overdue", label: "বিলম্বিত" },
  { key: "completed", label: "সম্পন্ন" },
  { key: "cancelled", label: "বাতিল" },
  { key: "", label: "সব" },
];
const SIZE = 15;

function toLocalInput(iso: string) {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export default function AssignmentBoardPage() {
  const toast = useToast();
  const confirm = useConfirm();
  const actions = useWorkspaceActions();
  const { data: desks } = useDesks();
  const [chip, setChip] = useState("active");
  const [deskId, setDeskId] = useState<number | undefined>();
  const [page, setPage] = useState(1);
  const [edit, setEdit] = useState<AssignmentListItem | null>(null);
  const [reassign, setReassign] = useState<AssignmentListItem | null>(null);
  const [brief, setBrief] = useState("");
  const [deadline, setDeadline] = useState("");
  const [priority, setPriority] = useState("normal");
  const [toUser, setToUser] = useState("");
  const [note, setNote] = useState("");

  const { data, isLoading, isError, refetch } = useAssignmentBoard({
    status_filter: chip && chip !== "overdue" ? chip : undefined,
    overdue: chip === "overdue" || undefined,
    desk_id: deskId, skip: (page - 1) * SIZE, limit: SIZE,
  });
  const bn = (n: number) => n.toLocaleString("bn-BD");

  function openEdit(a: AssignmentListItem) {
    setEdit(a); setBrief(a.story_brief); setDeadline(toLocalInput(a.deadline)); setPriority(a.priority);
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!edit) return;
    actions.updateAssignment.mutate(
      { id: edit.id, payload: { story_brief: brief, priority, deadline: new Date(deadline).toISOString().slice(0, 19) } },
      { onSuccess: () => { toast.success("অ্যাসাইনমেন্ট হালনাগাদ হয়েছে"); setEdit(null); }, onError: () => toast.error("সংরক্ষণ করা যায়নি") },
    );
  }

  function doReassign(e: React.FormEvent) {
    e.preventDefault();
    if (!reassign) return;
    actions.reassign.mutate(
      { id: reassign.id, to: Number(toUser), note: note || undefined },
      { onSuccess: () => { toast.success("নতুন জনকে দেওয়া হয়েছে"); setReassign(null); setToUser(""); setNote(""); }, onError: () => toast.error("ইউজার আইডি ঠিক নয়") },
    );
  }

  async function doCancel(a: AssignmentListItem) {
    if (!(await confirm({ title: "অ্যাসাইনমেন্ট বাতিল?", message: "এটি আর চলমান থাকবে না।", confirmLabel: "বাতিল করুন" }))) return;
    actions.cancelAssignment.mutate(a.id, { onSuccess: () => toast.success("বাতিল হয়েছে"), onError: () => toast.error("বাতিল করা যায়নি") });
  }

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>অ্যাসাইনমেন্ট বোর্ড<span className="count">{bn(data?.total ?? 0)}টি</span></h2>
          <p>কে কী কাজ করছে, কোনটার ডেডলাইন পার হয়েছে — এক নজরে</p>
        </div>
      </div>

      <DataToolbar search="" onSearch={() => {}} placeholder="" chips={CHIPS} activeChip={chip} onChip={(k) => { setChip(k); setPage(1); }} />
      <label className="sort-line">
        ডেস্ক:{" "}
        <select value={deskId ?? ""} onChange={(e) => { setDeskId(e.target.value ? Number(e.target.value) : undefined); setPage(1); }}>
          <option value="">সব ডেস্ক</option>
          {(desks ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </label>

      {isLoading ? <Loading /> : isError ? <ErrorMessage onRetry={() => refetch()} /> : (data?.items.length ?? 0) === 0 ? (
        <EmptyState title="কোনো অ্যাসাইনমেন্ট নেই" hint="স্টোরি পিচ অনুমোদনের পর সেখান থেকে অ্যাসাইন করুন।" />
      ) : (
        <div className="data-box">
          <table className="admin-table dt">
            <thead><tr><th>ব্রিফ</th><th>দায়িত্বে</th><th>ডেস্ক</th><th>ডেডলাইন</th><th>অবস্থা</th><th style={{ width: 80 }} /></tr></thead>
            <tbody>
              {data!.items.map((a) => (
                <tr key={a.id}>
                  <td><div className="cell-stack"><b>{a.story_brief.slice(0, 70)}{a.story_brief.length > 70 ? "…" : ""}</b><small><StatusBadge status={a.priority} /></small></div></td>
                  <td>{a.assignee_name ?? `#${a.assigned_to}`}</td>
                  <td>{a.desk_name ?? "—"}</td>
                  <td style={a.is_overdue ? { color: "#a4161a", fontWeight: 700 } : undefined}>{formatDateTime(a.deadline)}{a.is_overdue ? " · বিলম্বিত" : ""}</td>
                  <td><StatusBadge status={a.status} /></td>
                  <td>
                    {a.status === "active" && (
                      <RowActions onEdit={() => openEdit(a)} menu={[
                        { label: "অন্যজনকে দিন", onClick: () => setReassign(a) },
                        { label: "বাতিল করুন", danger: true, onClick: () => doCancel(a) },
                      ]} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pager page={page} pages={Math.max(1, Math.ceil((data?.total ?? 0) / SIZE))} total={data?.total ?? 0} size={SIZE} onPage={setPage} />
        </div>
      )}

      <AdminDrawer open={!!edit} title="অ্যাসাইনমেন্ট সম্পাদনা" onClose={() => setEdit(null)}>
        <form className="admin-form" onSubmit={save}>
          <label>ব্রিফ<textarea rows={5} value={brief} onChange={(e) => setBrief(e.target.value)} required /></label>
          <label>ডেডলাইন<input type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} required /></label>
          <label>অগ্রাধিকার
            <select value={priority} onChange={(e) => setPriority(e.target.value)}>
              <option value="low">কম</option><option value="normal">সাধারণ</option><option value="high">জরুরি</option><option value="urgent">অতি জরুরি</option>
            </select>
          </label>
          <div className="drawer-actions">
            <button type="button" className="btn-secondary" onClick={() => setEdit(null)}>বাতিল</button>
            <button type="submit" className="btn-primary" disabled={actions.updateAssignment.isPending}>সংরক্ষণ</button>
          </div>
        </form>
      </AdminDrawer>

      <AdminDrawer open={!!reassign} title="অন্যজনকে দিন" onClose={() => setReassign(null)}>
        <form className="admin-form" onSubmit={doReassign}>
          <label>নতুন দায়িত্বপ্রাপ্তের ইউজার আইডি<input type="number" min={1} value={toUser} onChange={(e) => setToUser(e.target.value)} required /></label>
          <label>নোট (ঐচ্ছিক)<textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <div className="drawer-actions">
            <button type="button" className="btn-secondary" onClick={() => setReassign(null)}>বাতিল</button>
            <button type="submit" className="btn-primary" disabled={actions.reassign.isPending}>হস্তান্তর</button>
          </div>
        </form>
      </AdminDrawer>
    </div>
  );
}
