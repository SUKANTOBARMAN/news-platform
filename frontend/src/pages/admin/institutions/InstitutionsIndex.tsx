import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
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

export default function InstitutionsIndexPage() {
  const { data: types, isLoading: typesLoading } = useTypesAdmin();
  const { data: institutions, isLoading, isError } = useInstitutionsAdmin();
  const createType = useCreateType();
  const updateType = useUpdateType();
  const deleteType = useDeleteType();
  const createInstitution = useCreateInstitution();
  const updateInstitution = useUpdateInstitution();
  const deleteInstitution = useDeleteInstitution();

  const [filterTypeId, setFilterTypeId] = useState(0);
  const [typeName, setTypeName] = useState("");
  const [typeSlug, setTypeSlug] = useState("");
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [district, setDistrict] = useState("");
  const [newTypeId, setNewTypeId] = useState(0);
  const [error, setError] = useState<string | null>(null);

  if (isLoading || typesLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  const typeName_ = (id: number) => types?.find((t) => t.id === id)?.name ?? "—";
  const visible = (institutions ?? []).filter((i) => !filterTypeId || i.institution_type_id === filterTypeId);

  function handleCreateType(e: React.FormEvent) {
    e.preventDefault();
    if (!typeName.trim() || !typeSlug.trim()) return;
    createType.mutate(
      { name: typeName, slug: typeSlug, sort_order: (types?.length ?? 0) * 10 },
      { onSuccess: () => { setTypeName(""); setTypeSlug(""); } },
    );
  }

  function handleEditType(id: number, currentName: string) {
    setError(null);
    const updated = window.prompt("নতুন নাম লিখুন:", currentName);
    if (!updated || !updated.trim() || updated.trim() === currentName) return;
    updateType.mutate(
      { id, payload: { name: updated.trim() } },
      {
        onError: (err: unknown) => {
          // @ts-expect-error axios error shape
          setError(err?.response?.data?.detail ?? "ধরন আপডেট করা যায়নি");
        },
      },
    );
  }

  function handleDeleteType(id: number, currentName: string) {
    setError(null);
    if (!window.confirm(`"${currentName}" ধরনটি মুছে ফেলতে চান?`)) return;
    deleteType.mutate(id, {
      onError: (err: unknown) => {
        // @ts-expect-error axios error shape
        setError(err?.response?.data?.detail ?? "মুছে ফেলা যায়নি");
      },
    });
  }

  function handleCreateInstitution(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !slug.trim() || !newTypeId) return;
    createInstitution.mutate(
      { name, slug, institution_type_id: newTypeId, district: district || undefined },
      { onSuccess: () => { setName(""); setSlug(""); setDistrict(""); } },
    );
  }

  function handleDelete(id: number) {
    setError(null);
    if (!window.confirm("এই প্রতিষ্ঠান মুছে ফেলতে চাও?")) return;
    deleteInstitution.mutate(id, {
      onError: (err: unknown) => {
        // @ts-expect-error axios error shape
        setError(err?.response?.data?.detail ?? "মোছা যায়নি");
      },
    });
  }

  return (
    <div className="admin-index-page">
      <div className="admin-index-header">
        <h2>প্রতিষ্ঠান ও ধরন</h2>
      </div>

      <form onSubmit={handleCreateType} className="inline-create-form">
        <input value={typeName} onChange={(e) => setTypeName(e.target.value)} placeholder="নতুন ধরনের নাম" />
        <input value={typeSlug} onChange={(e) => setTypeSlug(e.target.value)} placeholder="slug (ইংরেজিতে)" />
        <button type="submit" className="btn-secondary" disabled={createType.isPending}>
          + ধরন যোগ
        </button>
      </form>

      {types && types.length > 0 && (
        <table className="admin-table" style={{ marginBottom: "1.5rem" }}>
          <thead>
            <tr>
              <th>ধরনের নাম</th>
              <th>Slug</th>
              <th>অ্যাকশন</th>
            </tr>
          </thead>
          <tbody>
            {types.map((t) => (
              <tr key={t.id}>
                <td>{t.name}</td>
                <td>{t.slug}</td>
                <td className="admin-table-actions">
                  <button
                    type="button"
                    className="link-button"
                    title="সম্পাদনা"
                    onClick={() => handleEditType(t.id, t.name)}
                  >
                    <Pencil size={14} /> সম্পাদনা
                  </button>
                  <button
                    type="button"
                    className="link-button admin-delete"
                    title="মুছুন"
                    onClick={() => handleDeleteType(t.id, t.name)}
                  >
                    <Trash2 size={14} /> মুছুন
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <form onSubmit={handleCreateInstitution} className="inline-create-form">
        <select value={newTypeId} onChange={(e) => setNewTypeId(Number(e.target.value))}>
          <option value={0}>-- ধরন --</option>
          {types?.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="প্রতিষ্ঠানের নাম" />
        <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="slug" />
        <input value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="জেলা" />
        <button type="submit" className="btn-primary" disabled={createInstitution.isPending || !newTypeId}>
          + প্রতিষ্ঠান যোগ
        </button>
      </form>

      {error && <p className="form-error">{error}</p>}

      <div className="filter-tabs">
        <select value={filterTypeId} onChange={(e) => setFilterTypeId(Number(e.target.value))}>
          <option value={0}>সব ধরন ({institutions?.length ?? 0})</option>
          {types?.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
      </div>

      <table className="admin-table">
        <thead>
          <tr>
            <th>নাম</th>
            <th>ধরন</th>
            <th>জেলা</th>
            <th>স্ট্যাটাস</th>
            <th>অ্যাকশন</th>
          </tr>
        </thead>
        <tbody>
          {visible.map((inst) => (
            <tr key={inst.id}>
              <td>{inst.name}</td>
              <td>{typeName_(inst.institution_type_id)}</td>
              <td>{inst.district ?? "—"}</td>
              <td>{inst.is_active ? "সক্রিয়" : "নিষ্ক্রিয়"}</td>
              <td className="admin-table-actions">
                <button
                  className="link-button"
                  onClick={() => updateInstitution.mutate({ id: inst.id, payload: { is_active: !inst.is_active } })}
                >
                  {inst.is_active ? "নিষ্ক্রিয় করো" : "সক্রিয় করো"}
                </button>
                <button className="link-button admin-delete" onClick={() => handleDelete(inst.id)}>
                  মুছো
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
