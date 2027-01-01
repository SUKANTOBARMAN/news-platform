import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import type { DeskCard } from "@/api/newsroom";
import AdminDrawer from "@/components/admin/AdminDrawer";
import "@/components/admin/dataPages.css";
import ArticleTrail, { HolderChip } from "@/components/common/ArticleTrail";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useConfirm, useToast } from "@/components/common/UiFeedback";
import { useDeskActions, useDeskActivity, useDeskDetail, useDeskPipeline, useStaff } from "@/hooks/useNewsroom";
import { useCategories } from "@/hooks/useTaxonomy";
import { useWorkspaceActions } from "@/hooks/useWorkspace";
import { formatDateTime } from "@/lib/utils";
import "@/pages/editorial/newsroom/deskBoard.css";

const bn = (n: number) => n.toLocaleString("bn-BD");
const COLS: [string, string][] = [
  ["draft", "ড্রাফট"], ["in_review", "রিভিউতে"], ["approved", "অনুমোদিত"], ["scheduled", "নির্ধারিত"], ["published_today", "আজ প্রকাশিত"],
];
const ROLES: Record<string, string> = { head: "ডেস্কপ্রধান", editor: "সম্পাদক", reporter: "রিপোর্টার", photographer: "ফটোগ্রাফার", publisher: "প্রকাশক" };
const STATUS_BN: Record<string, string> = { draft: "ড্রাফট", in_review: "রিভিউতে", fact_checking: "ফ্যাক্ট-চেক", approved: "অনুমোদিত", scheduled: "নির্ধারিত", published: "প্রকাশিত", archived: "আর্কাইভ" };

export default function DeskDetailPage() {
  const { id } = useParams();
  const deskId = Number(id);
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const [tab, setTab] = useState<"pipeline" | "members" | "activity" | "settings">("pipeline");
  const [holder, setHolder] = useState<number | undefined>();
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [handoff, setHandoff] = useState<DeskCard | null>(null);

  const { data: desk, isLoading, isError, refetch } = useDeskDetail(deskId);
  const { data: pipe } = useDeskPipeline(deskId, { holder_id: holder, overdue_only: overdueOnly || undefined });
  const { data: activity } = useDeskActivity(deskId);
  const actions = useDeskActions(deskId);
  const wsActions = useWorkspaceActions();

  if (isLoading) return <Loading />;
  if (isError || !desk) return <ErrorMessage message="ডেস্ক পাওয়া যায়নি বা দেখার অনুমতি নেই।" onRetry={() => refetch()} />;
  const head = desk.members.find((m) => m.role === "head");
  const err = (e: unknown, fallback: string) => {
    const d = (e as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
    toast.error(typeof d === "string" ? d : fallback);
  };

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <p><Link to="/editorial/newsroom/desks">← সব ডেস্ক</Link></p>
          <h2>{desk.name}</h2>
          <p>{head ? `প্রধান: ${head.name}` : "প্রধান নির্ধারিত নেই"} · {bn(desk.members.length)} জন সদস্য · বিলম্ব ধরা হয়: রিভিউতে {bn(desk.review_sla_hours)} ঘণ্টা, অনুমোদিতে {bn(desk.approve_sla_hours)} ঘণ্টা</p>
        </div>
      </div>

      <div className="desk-tabs" role="tablist">
        {([["pipeline", "পাইপলাইন"], ["members", `সদস্য (${bn(desk.members.length)})`], ["activity", "কার্যক্রম"], ["settings", "সেটিংস"]] as const).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "is-active" : ""} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>

      {tab === "pipeline" && (
        <>
          <div className="desk-filters">
            <label>কার কাছে:{" "}
              <select value={holder ?? ""} onChange={(e) => setHolder(e.target.value ? Number(e.target.value) : undefined)}>
                <option value="">সবাই</option>
                {desk.members.map((m) => <option key={m.user_id} value={m.user_id}>{m.name} ({bn(m.holding)})</option>)}
              </select>
            </label>
            <label><input type="checkbox" checked={overdueOnly} onChange={(e) => setOverdueOnly(e.target.checked)} /> শুধু বিলম্বিত</label>
          </div>
          {!pipe ? <Loading /> : (
            <div className="kanban">
              {COLS.map(([key, label]) => {
                const cards = pipe.columns[key] ?? [];
                return (
                  <section key={key} className="kcol" aria-label={label}>
                    <h4>{label} <span>{bn(pipe.totals[key] ?? 0)}</span></h4>
                    {cards.length === 0 && <p className="k-empty">কিছু নেই</p>}
                    {cards.map((a) => (
                      <article key={a.id} className={`kcard${a.overdue ? " is-late" : ""}`}>
                        <Link to={`/editorial/articles/${a.id}`}>{a.headline}</Link>
                        <HolderChip a={a} />
                        <ArticleTrail trail={a.trail} />
                        {a.returned_note !== null && <div className="k-return">↩ ফেরত এসেছে{a.returned_note ? `: ${a.returned_note}` : ""}</div>}
                        {key !== "published_today" && (
                          <div className="k-actions"><button type="button" onClick={() => setHandoff(a)}>হস্তান্তর</button></div>
                        )}
                      </article>
                    ))}
                    {(pipe.totals[key] ?? 0) > cards.length && <p className="k-more">আরও {bn((pipe.totals[key] ?? 0) - cards.length)}টি আছে</p>}
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === "members" && (
        <>
          <table className="member-table">
            <thead><tr><th>নাম</th><th>ভূমিকা</th><th>এখন হাতে</th><th /></tr></thead>
            <tbody>
              {desk.members.map((m) => (
                <tr key={m.id}>
                  <td>{m.name}<br /><small>{m.email}</small></td>
                  <td>
                    {desk.can_manage ? (
                      <select value={m.role} onChange={(e) => actions.updateMember.mutate({ id: m.id, role: e.target.value }, { onError: (x) => err(x, "ভূমিকা বদলানো যায়নি") })}>
                        {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </select>
                    ) : ROLES[m.role]}
                  </td>
                  <td>{bn(m.holding)}টি লেখা</td>
                  <td>
                    {desk.can_manage && (
                      <button type="button" className="btn-secondary" onClick={async () => {
                        if (await confirm({ title: "সদস্য সরাবেন?", message: `${m.name}-কে এই ডেস্ক থেকে সরানো হবে।`, confirmLabel: "সরান" }))
                          actions.removeMember.mutate(m.id, { onSuccess: () => toast.success("সরানো হয়েছে"), onError: (x) => err(x, "সরানো যায়নি") });
                      }}>সরান</button>
                    )}
                  </td>
                </tr>
              ))}
              {desk.members.length === 0 && <tr><td colSpan={4}>এখনো কোনো সদস্য নেই।</td></tr>}
            </tbody>
          </table>
          {desk.can_manage && <AddMember deskId={deskId} existing={desk.members.map((m) => m.user_id)} onAdd={(u, r) => actions.addMember.mutate({ user_id: u, role: r }, { onSuccess: () => toast.success("সদস্য যোগ হয়েছে"), onError: (x) => err(x, "যোগ করা যায়নি") })} />}
        </>
      )}

      {tab === "activity" && (
        <ul className="activity-list">
          {(activity ?? []).map((a) => (
            <li key={a.id}>
              <b>{a.by}</b> — <Link to={`/editorial/articles/${a.article_id}`}>{a.headline}</Link>:{" "}
              {a.from_status === a.to_status ? "হস্তান্তর" : `${STATUS_BN[a.from_status ?? ""] ?? "নতুন"} → ${STATUS_BN[a.to_status] ?? a.to_status}`}
              {a.note && <> · <i>{a.note}</i></>}
              <time>{formatDateTime(a.at)}</time>
            </li>
          ))}
          {activity?.length === 0 && <li>এখনো কোনো কার্যক্রম নেই।</li>}
        </ul>
      )}

      {tab === "settings" && (
        <SettingsTab
          desk={desk}
          canManage={desk.can_manage}
          onCategories={(ids) => actions.setCategories.mutate(ids, { onSuccess: () => toast.success("ক্যাটাগরি সংরক্ষিত"), onError: (x) => err(x, "সংরক্ষণ করা যায়নি") })}
          onSla={(p) => actions.setSla.mutate(p, { onSuccess: () => toast.success("সময়সীমা সংরক্ষিত"), onError: (x) => err(x, "সংরক্ষণ করা যায়নি") })}
          onRename={(name) => wsActions.updateDesk.mutate({ id: deskId, payload: { name } }, { onSuccess: () => { toast.success("নাম বদলানো হয়েছে"); refetch(); }, onError: (x) => err(x, "সংরক্ষণ করা যায়নি") })}
          onClose={async () => {
            if (await confirm({ title: "ডেস্ক বন্ধ করবেন?", message: "ডেস্ক নিষ্ক্রিয় হবে (চলমান অ্যাসাইনমেন্ট থাকলে করা যাবে না)।", confirmLabel: "বন্ধ করুন" }))
              wsActions.deleteDesk.mutate(deskId, { onSuccess: () => { toast.success("ডেস্ক বন্ধ হয়েছে"); navigate("/editorial/newsroom/desks"); }, onError: (x) => err(x, "বন্ধ করা যায়নি") });
          }}
        />
      )}

      <HandoffDrawer
        card={handoff}
        onClose={() => setHandoff(null)}
        onSubmit={(to, note) => handoff && actions.handoff.mutate({ articleId: handoff.id, to, note }, {
          onSuccess: () => { toast.success("হস্তান্তর হয়েছে"); setHandoff(null); },
          onError: (x) => err(x, "হস্তান্তর করা যায়নি"),
        })}
      />
    </div>
  );
}

function AddMember({ existing, onAdd }: { deskId: number; existing: number[]; onAdd: (userId: number, role: string) => void }) {
  const { data: staff } = useStaff();
  const [u, setU] = useState("");
  const [role, setRole] = useState("reporter");
  return (
    <form className="member-add" onSubmit={(e) => { e.preventDefault(); if (u) { onAdd(Number(u), role); setU(""); } }}>
      <select value={u} onChange={(e) => setU(e.target.value)} aria-label="সদস্য বাছুন">
        <option value="">— সদস্য বাছুন —</option>
        {(staff ?? []).filter((s) => !existing.includes(s.id)).map((s) => <option key={s.id} value={s.id}>{s.name} {s.email ? `(${s.email})` : ""}</option>)}
      </select>
      <select value={role} onChange={(e) => setRole(e.target.value)} aria-label="ভূমিকা">
        {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      <button type="submit" className="btn-primary" disabled={!u}>+ যোগ করুন</button>
    </form>
  );
}

function SettingsTab({ desk, canManage, onCategories, onSla, onRename, onClose }: {
  desk: { name: string; review_sla_hours: number; approve_sla_hours: number; categories: { id: number; name: string }[] };
  canManage: boolean; onCategories: (ids: number[]) => void; onSla: (p: { review_sla_hours: number; approve_sla_hours: number }) => void;
  onRename: (n: string) => void; onClose: () => void;
}) {
  const { data: cats } = useCategories();
  const [sel, setSel] = useState<number[]>(desk.categories.map((c) => c.id));
  const [rev, setRev] = useState(desk.review_sla_hours);
  const [app, setApp] = useState(desk.approve_sla_hours);
  const [name, setName] = useState(desk.name);
  return (
    <>
      <div className="settings-block">
        <h4>ক্যাটাগরি → ডেস্ক</h4>
        <p className="desk-sub">এই ক্যাটাগরির নতুন লেখা স্বয়ংক্রিয়ভাবে এই ডেস্কে আসবে (একটি ক্যাটাগরি একটিমাত্র ডেস্কের)।</p>
        <div className="cat-chips">
          {(cats ?? []).map((c) => (
            <label key={c.id} className={sel.includes(c.id) ? "on" : ""}>
              <input type="checkbox" disabled={!canManage} checked={sel.includes(c.id)} onChange={() => setSel((p) => (p.includes(c.id) ? p.filter((x) => x !== c.id) : [...p, c.id]))} />
              {c.name}
            </label>
          ))}
        </div>
        {canManage && <p><button type="button" className="btn-primary" onClick={() => onCategories(sel)}>ক্যাটাগরি সংরক্ষণ</button></p>}
      </div>
      <div className="settings-block">
        <h4>বিলম্ব ধরার সময়সীমা (ঘণ্টা)</h4>
        <div className="member-add">
          <label>রিভিউতে/ফ্যাক্ট-চেকে <input type="number" min={1} max={336} value={rev} disabled={!canManage} onChange={(e) => setRev(Number(e.target.value))} style={{ width: 80 }} /></label>
          <label>অনুমোদিত অপেক্ষায় <input type="number" min={1} max={336} value={app} disabled={!canManage} onChange={(e) => setApp(Number(e.target.value))} style={{ width: 80 }} /></label>
          {canManage && <button type="button" className="btn-primary" onClick={() => onSla({ review_sla_hours: rev, approve_sla_hours: app })}>সংরক্ষণ</button>}
        </div>
      </div>
      {canManage && (
        <div className="settings-block">
          <h4>ডেস্কের নাম ও বন্ধ করা</h4>
          <div className="member-add">
            <input value={name} onChange={(e) => setName(e.target.value)} aria-label="ডেস্কের নাম" />
            <button type="button" className="btn-secondary" onClick={() => name.trim() && onRename(name.trim())}>নাম বদলান</button>
            <button type="button" className="btn-secondary" onClick={onClose}>ডেস্ক বন্ধ করুন</button>
          </div>
        </div>
      )}
    </>
  );
}

function HandoffDrawer({ card, onClose, onSubmit }: { card: DeskCard | null; onClose: () => void; onSubmit: (to: number, note?: string) => void }) {
  const { data: staff } = useStaff();
  const [to, setTo] = useState("");
  const [note, setNote] = useState("");
  return (
    <AdminDrawer open={!!card} title="লেখা হস্তান্তর" onClose={onClose}>
      <form className="admin-form" onSubmit={(e) => { e.preventDefault(); if (to) { onSubmit(Number(to), note || undefined); setTo(""); setNote(""); } }}>
        <p><b>{card?.headline}</b></p>
        <label>কার কাছে (রিভিউ-অনুমতিপ্রাপ্ত সম্পাদক)
          <select value={to} onChange={(e) => setTo(e.target.value)} required>
            <option value="">— বাছুন —</option>
            {(staff ?? []).filter((s) => s.can_review).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label>নোট (ঐচ্ছিক)<textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="কী দেখতে হবে…" /></label>
        <div className="drawer-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>বাতিল</button>
          <button type="submit" className="btn-primary" disabled={!to}>হস্তান্তর করুন</button>
        </div>
      </form>
    </AdminDrawer>
  );
}
