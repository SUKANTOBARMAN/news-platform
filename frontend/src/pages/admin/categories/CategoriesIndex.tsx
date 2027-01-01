import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import DataToolbar from "@/components/admin/DataToolbar";
import RowActions from "@/components/admin/RowActions";
import "@/components/admin/dataPages.css";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useConfirm, useToast } from "@/components/common/UiFeedback";
import { useCategoriesAdmin, useDeleteCategory } from "@/hooks/admin/useCategoriesAdmin";
import type { Category } from "@/types";

/** প্যারেন্ট → সন্তান ক্রমে সাজানো (গাছ), প্রতিটির স্তর (depth) সহ */
function toTree(cats: Category[]): { cat: Category; depth: number }[] {
  const byParent = new Map<number | null, Category[]>();
  const ids = new Set(cats.map((c) => c.id));
  cats.forEach((c) => {
    const key = c.parent_id !== null && ids.has(c.parent_id) ? c.parent_id : null;
    byParent.set(key, [...(byParent.get(key) ?? []), c]);
  });
  const out: { cat: Category; depth: number }[] = [];
  const walk = (parent: number | null, depth: number) => {
    (byParent.get(parent) ?? [])
      .slice()
      .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, "bn"))
      .forEach((c) => {
        out.push({ cat: c, depth });
        walk(c.id, depth + 1);
      });
  };
  walk(null, 0);
  return out;
}

export default function CategoriesIndexPage() {
  const confirm = useConfirm();
  const toast = useToast();
  const { data: categories, isLoading, isError, refetch } = useCategoriesAdmin();
  const deleteMutation = useDeleteCategory();
  const [search, setSearch] = useState("");
  const [chip, setChip] = useState("all");

  const tree = useMemo(() => toTree(categories ?? []), [categories]);

  async function handleDelete(id: number, name: string) {
    const ok = await confirm({ title: "ক্যাটাগরি ডিলিট করবেন?", message: `"${name}" ক্যাটাগরিটা মুছে ফেলা হবে।`, confirmLabel: "মুছে ফেলুন" });
    if (!ok) return;
    deleteMutation.mutate(id, {
      onSuccess: () => toast.success("ক্যাটাগরি মুছে ফেলা হয়েছে"),
      onError: () => toast.error("ডিলিট করা যায়নি — সম্ভবত সাব-ক্যাটাগরি আছে, আগে সেগুলো সরান"),
    });
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage onRetry={() => refetch()} />;

  const q = search.trim().toLowerCase();
  const rows = tree.filter(({ cat }) => {
    if (chip === "menu" && !cat.is_menu_item) return false;
    if (chip === "home" && !cat.show_on_homepage) return false;
    return !q || cat.name.toLowerCase().includes(q) || cat.slug.includes(q);
  });
  const nameOf = (id: number | null) => (id === null ? "" : (categories ?? []).find((c) => c.id === id)?.name ?? "");

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>
            ক্যাটাগরি<span className="count">{(categories ?? []).length.toLocaleString("bn-BD")}টি</span>
          </h2>
          <p>ক্যাটাগরির গাছ — কোনটি মেনু ও হোমপেজে দেখাবে</p>
        </div>
        <Link to="/admin/categories/new" className="btn-primary">
          + নতুন ক্যাটাগরি
        </Link>
      </div>

      {(categories ?? []).length === 0 ? (
        <EmptyState title="এখনো কোনো ক্যাটাগরি নেই" actionTo="/admin/categories/new" actionLabel="+ নতুন ক্যাটাগরি" />
      ) : (
        <div className="data-box">
          <DataToolbar
            search={search}
            onSearch={setSearch}
            placeholder="ক্যাটাগরি খুঁজুন…"
            chips={[
              { key: "all", label: "সব" },
              { key: "menu", label: "মেনুতে আছে" },
              { key: "home", label: "হোমপেজে আছে" },
            ]}
            activeChip={chip}
            onChip={setChip}
          />
          <table className="admin-table dt">
            <thead>
              <tr>
                <th>নাম</th>
                <th>Slug</th>
                <th>মেনুতে</th>
                <th>হোমপেজে</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ cat, depth }) => (
                <tr key={cat.id}>
                  <td>
                    <div className="tree-cell">
                      <span className="tree-indent" style={{ width: depth * 22 }} />
                      <span className="tree-mark">{depth ? "└" : "▾"}</span>
                      <b>{cat.name}</b>
                      {depth > 0 && cat.parent_id !== null && <small className="tree-parent">{nameOf(cat.parent_id)}-এর অধীনে</small>}
                    </div>
                  </td>
                  <td>
                    <span className="code-pill">{cat.slug}</span>
                  </td>
                  <td>
                    <span className={`st-badge ${cat.is_menu_item ? "is-ok" : ""}`}>{cat.is_menu_item ? "আছে" : "নেই"}</span>
                  </td>
                  <td>
                    <span className={`st-badge ${cat.show_on_homepage ? "is-ok" : ""}`}>
                      {cat.show_on_homepage ? `আছে · ক্রম ${cat.sort_order.toLocaleString("bn-BD")}` : "নেই"}
                    </span>
                  </td>
                  <td>
                    <RowActions
                      editTo={`/admin/categories/${cat.id}/edit`}
                      menu={[{ label: "ডিলিট", danger: true, onClick: () => handleDelete(cat.id, cat.name), disabled: deleteMutation.isPending }]}
                    />
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={5}>কিছু পাওয়া যায়নি।</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
