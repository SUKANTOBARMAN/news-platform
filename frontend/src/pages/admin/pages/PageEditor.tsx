import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import "@/components/admin/dataPages.css";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useToast } from "@/components/common/UiFeedback";
import { useAdminPages, useCreatePage, useUpdatePageById } from "@/hooks/admin/useSettingsAdmin";

type Block = { type: string; text: string };

/** "## শিরোনাম" লাইন = heading; ফাঁকা লাইন দিয়ে আলাদা অনুচ্ছেদ = paragraph */
function textToBlocks(text: string): Block[] {
  return text
    .split(/\n\s*\n/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => (chunk.startsWith("## ") ? { type: "heading", text: chunk.slice(3).trim() } : { type: "paragraph", text: chunk }));
}

function blocksToText(blocks: Block[] | undefined): string {
  return (blocks ?? []).map((b) => (b.type === "heading" ? `## ${b.text}` : b.text)).join("\n\n");
}

/** নতুন পেজ (/admin/pages/new) ও সম্পাদনা (/admin/pages/:id/edit) — একই ফর্ম */
export default function PageEditorPage() {
  const { id } = useParams<{ id: string }>();
  const editingId = id ? Number(id) : null;
  const navigate = useNavigate();
  const toast = useToast();

  const { data: pages, isLoading, isError } = useAdminPages();
  const createMutation = useCreatePage();
  const updateMutation = useUpdatePageById();

  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [body, setBody] = useState("");
  const [metaDescription, setMetaDescription] = useState("");
  const [isActive, setIsActive] = useState(false);
  const [loaded, setLoaded] = useState(editingId === null);

  const existing = editingId !== null ? pages?.find((p) => p.id === editingId) : undefined;

  useEffect(() => {
    if (existing && !loaded) {
      setTitle(existing.title);
      setSlug(existing.slug);
      setBody(blocksToText(existing.content?.blocks));
      setMetaDescription(existing.meta_description ?? "");
      setIsActive(existing.is_active);
      setLoaded(true);
    }
  }, [existing, loaded]);

  if (editingId !== null && isLoading) return <Loading />;
  if (editingId !== null && (isError || (!existing && !isLoading))) return <ErrorMessage message="পেজ পাওয়া যায়নি।" />;

  function generateSlug() {
    setSlug(title.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/\s+/g, "-"));
  }

  function handleSubmit(e: React.FormEvent, publish: boolean) {
    e.preventDefault();
    const content = { blocks: textToBlocks(body) };
    if (editingId !== null) {
      updateMutation.mutate(
        { id: editingId, payload: { title, content, meta_description: metaDescription || undefined, is_active: publish } },
        { onSuccess: () => { toast.success("পেজ সংরক্ষিত হয়েছে"); navigate("/admin/pages"); } },
      );
    } else {
      createMutation.mutate(
        { title, slug, content, meta_description: metaDescription || undefined },
        {
          onSuccess: (page) => {
            // backend নতুন পেজ ডিফল্টে সক্রিয় বানায় — খসড়া হলে সাথে সাথে নিষ্ক্রিয় করি
            if (!publish) updateMutation.mutate({ id: page.id, payload: { is_active: false } });
            toast.success(publish ? "পেজ প্রকাশ হয়েছে" : "খসড়া সংরক্ষিত হয়েছে");
            navigate("/admin/pages");
          },
        },
      );
    }
  }

  const busy = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>{editingId !== null ? "পেজ সম্পাদনা" : "নতুন পেজ"}</h2>
          <p>
            <Link to="/admin/pages">← সব পেজ</Link>
          </p>
        </div>
      </div>

      <form className="page-editor" onSubmit={(e) => handleSubmit(e, isActive)}>
        <div className="form-card admin-form">
          <label>
            শিরোনাম
            <input value={title} onChange={(e) => setTitle(e.target.value)} required />
          </label>
          <label>
            Slug
            <div className="slug-input-row">
              <input value={slug} onChange={(e) => setSlug(e.target.value)} required disabled={editingId !== null} />
              {editingId === null && (
                <button type="button" onClick={generateSlug} className="btn-secondary">
                  তৈরি করুন
                </button>
              )}
            </div>
            <small className="field-hint">পাবলিক লিংক: /page/{slug || "…"}</small>
          </label>
          <label>
            বিষয়বস্তু
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={14} required />
            <small className="field-hint">ফাঁকা লাইন দিয়ে অনুচ্ছেদ আলাদা করুন। উপশিরোনামের জন্য লাইনের শুরুতে “## ” লিখুন।</small>
          </label>
        </div>

        <aside className="page-editor-side">
          <div className="form-card admin-form">
            <h3 className="box-title">প্রকাশ</h3>
            <label className="checkbox-label">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
              সাইটে প্রকাশিত
            </label>
            <label>
              মেটা বিবরণ (SEO)
              <textarea value={metaDescription} onChange={(e) => setMetaDescription(e.target.value)} rows={3} maxLength={300} />
            </label>
            {(createMutation.isError || updateMutation.isError) && <p className="form-error">সংরক্ষণ করা যায়নি — slug হয়তো আগে থেকেই আছে।</p>}
            <div className="page-editor-actions">
              <button type="button" className="btn-secondary" disabled={busy} onClick={(e) => handleSubmit(e, false)}>
                খসড়া সংরক্ষণ
              </button>
              <button type="submit" className="btn-primary" disabled={busy}>
                {busy ? "সংরক্ষণ হচ্ছে..." : isActive ? "প্রকাশ করুন" : "সংরক্ষণ করুন"}
              </button>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
