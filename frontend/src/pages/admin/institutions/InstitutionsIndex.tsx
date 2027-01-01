import { useState } from "react";

import AdminDrawer from "@/components/admin/AdminDrawer";
import DataToolbar from "@/components/admin/DataToolbar";
import Pager, { usePaged } from "@/components/admin/Pager";
import RowActions from "@/components/admin/RowActions";
import StatusBadge from "@/components/admin/StatusBadge";
import "@/components/admin/dataPages.css";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useConfirm, useToast } from "@/components/common/UiFeedback";
import {
  useCreateInstitution,
  useCreateType,
  useDeleteInstitution,
  useDeleteType,
  useInstitutionsAdmin,
  useTypesAdmin,
  useUpdateInstitution,
  useUpdateType,
} from "@/hooks/admin/useInstitutionsAdmin";

type Tab = "institutions" | "types";
type Drawer = null | { kind: "institution" } | { kind: "type"; id?: number; name?: string };

function errMsg(err: unknown, fallback: string) {
  const e = err as { response?: { data?: { detail?: string } } };
  return e?.response?.data?.detail ?? fallback;
}

export default function InstitutionsIndexPage() {
  const confirm = useConfirm();
  const toast = useToast();
  const { data: types, isLoading: typesLoading } = useTypesAdmin();
  const { data: institutions, isLoading, isError, refetch } = useInstitutionsAdmin();
  const createType = useCreateType();
  const updateType = useUpdateType();
  const deleteType = useDeleteType();
  const createInstitution = useCreateInstitution();
  const updateInstitution = useUpdateInstitution();
  const deleteInstitution = useDeleteInstitution();

  const [tab, setTab] = useState<Tab>("institutions");
  const [filterTypeId, setFilterTypeId] = useState("0");
  const [search, setSearch] = useState("");
  const [drawer, setDrawer] = useState<Drawer>(null);
  const [typeName, setTypeName] = useState("");
  const [typeSlug, setTypeSlug] = useState("");
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [district, setDistrict] = useState("");
  const [newTypeId, setNewTypeId] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const q = search.trim().toLowerCase();
  const visible = (institutions ?? []).filter((i) => (filterTypeId === "0" || i.institution_type_id === Number(filterTypeId)) && (!q || i.name.toLowerCase().includes(q)));
  const { slice, pagerProps } = usePaged(visible, 10);

  if (isLoading || typesLoading) return <Loading />;
  if (isError) return <ErrorMessage onRetry={() => refetch()} />;

  const typeLabel = (id: number) => types?.find((t) => t.id === id)?.name ?? "—";
  const chips = [{ key: "0", label: "সব" }, ...(types ?? []).map((t) => ({ key: String(t.id), label: t.name }))];

  function closeDrawer() {
    setDrawer(null);
    setError(null);
  }

  function openType(t?: { id: number; name: string }) {
    setTypeName(t?.name ?? "");
    setTypeSlug("");
    setDrawer({ kind: "type", id: t?.id, name: t?.name });
  }

  function submitType(e: React.FormEvent) {
    e.preventDefault();
    if (drawer?.kind !== "type") return;
    if (drawer.id) {
      updateType.mutate(
        { id: drawer.id, payload: { name: typeName.trim() } },
        { onSuccess: () => { closeDrawer(); toast.success("ধরন হালনাগাদ হয়েছে"); }, onError: (e2) => setError(errMsg(e2, "আপডেট করা যায়নি")) },
      );
    } else {
      createType.mutate(
        { name: typeName, slug: typeSlug, sort_order: (types?.length ?? 0) * 10 },
        { onSuccess: () => { closeDrawer(); toast.success("ধরন যোগ হয়েছে"); }, onError: (e2) => setError(errMsg(e2, "যোগ করা যায়নি")) },
      );
    }
  }

  function submitInstitution(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !slug.trim() || !newTypeId) return;
    createInstitution.mutate(
      { name, slug, institution_type_id: newTypeId, district: district || undefined },
      {
        onSuccess: () => { setName(""); setSlug(""); setDistrict(""); closeDrawer(); toast.success("প্রতিষ্ঠান যোগ হয়েছে"); },
        onError: (e2) => setError(errMsg(e2, "যোগ করা যায়নি")),
      },
    );
  }

  async function handleDeleteType(id: number, n: string) {
    if (!(await confirm({ title: "ধরন মুছবেন?", message: `"${n}" ধরনটি মুছে ফেলা হবে।`, confirmLabel: "মুছে ফেলুন" }))) return;
    deleteType.mutate(id, { onSuccess: () => toast.success("ধরন মুছে ফেলা হয়েছে"), onError: (e2) => toast.error(errMsg(e2, "মুছে ফেলা যায়নি")) });
  }

  async function handleDelete(id: number, n: string) {
    if (!(await confirm({ title: "প্রতিষ্ঠান মুছবেন?", message: `"${n}" মুছে ফেলা হবে।`, confirmLabel: "মুছে ফেলুন" }))) return;
    deleteInstitution.mutate(id, { onSuccess: () => toast.success("প্রতিষ্ঠান মুছে ফেলা হয়েছে"), onError: (e2) => toast.error(errMsg(e2, "মোছা যায়নি")) });
  }

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>
            প্রতিষ্ঠান ও ধরন<span className="count">{(institutions?.length ?? 0).toLocaleString("bn-BD")}টি</span>
          </h2>
          <p>ক্যাম্পাস নিউজের জন্য বিশ্ববিদ্যালয়, কলেজ, মাদ্রাসা ও স্কুলের তালিকা</p>
        </div>
        {tab === "institutions" ? (
          <button type="button" className="btn-primary" onClick={() => { setNewTypeId(0); setDrawer({ kind: "institution" }); }}>
            + প্রতিষ্ঠান
          </button>
        ) : (
          <button type="button" className="btn-primary" onClick={() => openType()}>
            + ধরন
          </button>
        )}
      </div>

      <div className="data-chips tab-row" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "institutions"} className={`data-chip ${tab === "institutions" ? "is-on" : ""}`} onClick={() => setTab("institutions")}>
          প্রতিষ্ঠান
        </button>
        <button type="button" role="tab" aria-selected={tab === "types"} className={`data-chip ${tab === "types" ? "is-on" : ""}`} onClick={() => setTab("types")}>
          ধরন
        </button>
      </div>

      {tab === "institutions" &&
        (visible.length === 0 && !q && filterTypeId === "0" ? (
          <EmptyState title="কোনো প্রতিষ্ঠান নেই" hint="প্রথম প্রতিষ্ঠান যোগ করুন।" />
        ) : (
          <>
            <DataToolbar search={search} onSearch={setSearch} placeholder="নাম খুঁজুন" chips={chips} activeChip={filterTypeId} onChip={setFilterTypeId} />
            <div className="data-box">
              <table className="admin-table dt">
                <thead>
                  <tr>
                    <th>নাম</th>
                    <th>ধরন</th>
                    <th>জেলা</th>
                    <th>স্ট্যাটাস</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {slice.map((inst) => (
                    <tr key={inst.id}>
                      <td>
                        <div className="cell-stack">
                          <b>{inst.name}</b>
                          <small>{inst.slug}</small>
                        </div>
                      </td>
                      <td>{typeLabel(inst.institution_type_id)}</td>
                      <td>{inst.district ?? "—"}</td>
                      <td>
                        <StatusBadge status={inst.is_active ? "active" : "inactive"} />
                      </td>
                      <td>
                        <RowActions
                          menu={[
                            { label: inst.is_active ? "নিষ্ক্রিয় করুন" : "সক্রিয় করুন", onClick: () => updateInstitution.mutate({ id: inst.id, payload: { is_active: !inst.is_active } }) },
                            { label: "মুছুন", danger: true, onClick: () => handleDelete(inst.id, inst.name) },
                          ]}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pager {...pagerProps} />
            </div>
          </>
        ))}

      {tab === "types" && (
        <div className="data-box">
          <table className="admin-table dt">
            <thead>
              <tr>
                <th>ধরন</th>
                <th>Slug</th>
                <th>প্রতিষ্ঠান</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(types ?? []).map((t) => (
                <tr key={t.id}>
                  <td>
                    <div className="cell-stack">
                      <b>{t.name}</b>
                    </div>
                  </td>
                  <td>
                    <span className="code-pill">{t.slug}</span>
                  </td>
                  <td className="cell-num">{(institutions ?? []).filter((i) => i.institution_type_id === t.id).length.toLocaleString("bn-BD")}</td>
                  <td>
                    <RowActions onEdit={() => openType(t)} menu={[{ label: "মুছুন", danger: true, onClick: () => handleDeleteType(t.id, t.name) }]} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AdminDrawer open={drawer?.kind === "institution"} title="নতুন প্রতিষ্ঠান" onClose={closeDrawer}>
        <form onSubmit={submitInstitution} className="admin-form">
          <label>
            ধরন
            <select value={newTypeId} onChange={(e) => setNewTypeId(Number(e.target.value))} required>
              <option value={0}>বেছে নিন…</option>
              {types?.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            নাম
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label>
            Slug
            <input value={slug} onChange={(e) => setSlug(e.target.value)} required />
          </label>
          <label>
            জেলা
            <input value={district} onChange={(e) => setDistrict(e.target.value)} />
          </label>
          {error && <p className="form-error">{error}</p>}
          <div className="drawer-actions">
            <button type="button" className="btn-secondary" onClick={closeDrawer}>
              বাতিল
            </button>
            <button type="submit" className="btn-primary" disabled={createInstitution.isPending || !newTypeId}>
              যোগ করুন
            </button>
          </div>
        </form>
      </AdminDrawer>

      <AdminDrawer open={drawer?.kind === "type"} title={drawer?.kind === "type" && drawer.id ? "ধরন সম্পাদনা" : "নতুন ধরন"} onClose={closeDrawer}>
        <form onSubmit={submitType} className="admin-form">
          <label>
            নাম
            <input value={typeName} onChange={(e) => setTypeName(e.target.value)} required />
          </label>
          {!(drawer?.kind === "type" && drawer.id) && (
            <label>
              Slug (ইংরেজিতে)
              <input value={typeSlug} onChange={(e) => setTypeSlug(e.target.value)} required />
            </label>
          )}
          {error && <p className="form-error">{error}</p>}
          <div className="drawer-actions">
            <button type="button" className="btn-secondary" onClick={closeDrawer}>
              বাতিল
            </button>
            <button type="submit" className="btn-primary" disabled={createType.isPending || updateType.isPending}>
              সংরক্ষণ করুন
            </button>
          </div>
        </form>
      </AdminDrawer>
    </div>
  );
}
