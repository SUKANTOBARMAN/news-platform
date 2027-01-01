import { useState } from "react";
import "@/pages/admin/adminExtras.css"
// import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useToast } from "@/components/common/UiFeedback";
import { useAddMenuItem, useCreateMenu } from "@/hooks/admin/useSettingsAdmin";
import { useMenu } from "@/hooks/useSettings";

const MENU_SLUG = "footer-nav";

export default function MenuBuilderPage() {
  const { data: menu, isLoading, isError, refetch } = useMenu(MENU_SLUG);
  const createMenuMutation = useCreateMenu();
  const addItemMutation = useAddMenuItem(menu?.id ?? 0, MENU_SLUG);
  const toast = useToast();

  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");

  function handleCreateMenu() {
    createMenuMutation.mutate(
      { name: "Footer Navigation", slug: MENU_SLUG },
      { onSuccess: () => refetch() },
    );
  }

  function handleAddItem(e: React.FormEvent) {
    e.preventDefault();
    addItemMutation.mutate(
      { label, url, sortOrder: menu?.items.length ?? 0 },
      {
        onSuccess: () => {
          setLabel("");
          setUrl("");
          toast.success("মেনু আইটেম যোগ হয়েছে");
        },
        onError: () => toast.error("যোগ করা যায়নি"),
      },
    );
  }

  if (isLoading) return <Loading />;

  if (isError || !menu) {
    return (
      <div className="admin-index-page">
        <h2>ফুটার মেনু</h2>
        <p>এখনো ফুটার মেনু তৈরি হয়নি।</p>
        <button className="btn-primary" onClick={handleCreateMenu} disabled={createMenuMutation.isPending}>
          {createMenuMutation.isPending ? "তৈরি হচ্ছে..." : "ফুটার মেনু তৈরি করো"}
        </button>
      </div>
    );
  }

  return (
    <div className="admin-index-page">
      <h2>ফুটার মেনু</h2>

      <div className="menu-items-list">
        {menu.items.map((item, i) => (
          <div key={item.id} className="menu-item-row">
            <span className="menu-item-num">{i + 1}</span>
            <span className="menu-item-label">{item.label}</span>
            <code>{item.url}</code>
          </div>
        ))}
        {menu.items.length === 0 && <p>এখনো কোনো আইটেম যোগ করা হয়নি।</p>}
      </div>

      <form onSubmit={handleAddItem} className="inline-create-form">
        <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="লেবেল" required />
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="/page/about-us" required />
        <button type="submit" className="btn-primary" disabled={addItemMutation.isPending}>
          {addItemMutation.isPending ? "যোগ হচ্ছে..." : "+ যোগ করো"}
        </button>
      </form>
    </div>
  );
}