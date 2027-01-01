import { useEffect, useState } from "react";
import type { Editor } from "@tiptap/react";
import { SpellCheck as SpellIcon } from "lucide-react";

import { spell } from "@/lib/spell";
import { useToast } from "@/components/common/UiFeedback";

type Menu = { x: number; y: number; word: string; from: number; to: number; sug: string[] | null };

const LS = "spell_enabled";

/** টুলবারের "বানান" বোতাম + ভুল শব্দে ক্লিক করলে সাজেশন মেনু */
export default function SpellCheckUI({ editor }: { editor: Editor }) {
  const toast = useToast();
  const [, force] = useState(0);
  const [menu, setMenu] = useState<Menu | null>(null);
  const storage = (editor.storage as unknown as Record<string, { enabled: boolean; count: number }>).spellcheck;

  useEffect(() => {
    const rerender = () => force((n) => n + 1);
    editor.on("transaction", rerender);
    const off = spell.onChange(rerender);
    return () => { editor.off("transaction", rerender); off(); };
  }, [editor]);

  async function enable(on: boolean) {
    (editor.commands as unknown as { setSpellcheck(v: boolean): void }).setSpellcheck(on);
    try { localStorage.setItem(LS, on ? "1" : "0"); } catch { /* ignore */ }
    if (on) {
      try { await spell.start(); } catch { toast.error("বানান-অভিধান লোড করা যায়নি"); (editor.commands as unknown as { setSpellcheck(v: boolean): void }).setSpellcheck(false); }
    }
    force((n) => n + 1);
  }

  // আগের পছন্দ মনে রাখা
  useEffect(() => {
    try { if (localStorage.getItem(LS) === "1") void enable(true); } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ভুল শব্দে ক্লিক/ডান-ক্লিক
  useEffect(() => {
    const dom = editor.view.dom;
    function open(e: MouseEvent) {
      const el = (e.target as HTMLElement).closest?.(".sp-err") as HTMLElement | null;
      if (!el) { setMenu(null); return; }
      const word = el.getAttribute("data-sp") ?? el.textContent ?? "";
      const pos = editor.view.posAtDOM(el, 0);
      if (e.type === "contextmenu") e.preventDefault();
      setMenu({ x: Math.min(e.clientX, window.innerWidth - 220), y: e.clientY + 14, word, from: pos, to: pos + word.length, sug: null });
      spell.suggest(word).then((sug) => setMenu((m) => (m && m.word === word ? { ...m, sug } : m)));
    }
    dom.addEventListener("click", open);
    dom.addEventListener("contextmenu", open);
    const close = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null);
    window.addEventListener("keydown", close);
    return () => { dom.removeEventListener("click", open); dom.removeEventListener("contextmenu", open); window.removeEventListener("keydown", close); };
  }, [editor]);

  const on = storage.enabled;
  const loading = on && spell.status === "loading";

  function replace(w: string) {
    if (!menu) return;
    editor.chain().focus().insertContentAt({ from: menu.from, to: menu.to }, w).run();
    setMenu(null);
  }

  return (
    <>
      <button
        type="button"
        className={`icon-btn${on ? " icon-btn-active" : ""}`}
        title={on ? "বানান-পরীক্ষা চালু (ক্লিক করে বন্ধ করুন)" : "বাংলা বানান-পরীক্ষা চালু করুন"}
        aria-pressed={on}
        onClick={() => enable(!on)}
      >
        <SpellIcon size={16} />
        {loading && <span className="sp-badge" style={{ background: "#888" }}>…</span>}
        {on && !loading && storage.count > 0 && <span className="sp-badge">{storage.count.toLocaleString("bn-BD")}</span>}
      </button>
      {menu && (
        <div className="sp-menu" style={{ left: menu.x, top: menu.y }} role="menu" onMouseDown={(e) => e.preventDefault()}>
          {menu.sug === null && <div className="sp-none">খোঁজা হচ্ছে…</div>}
          {menu.sug?.length === 0 && <div className="sp-none">সাজেশন নেই</div>}
          {menu.sug?.map((s) => <button key={s} type="button" className="sp-sug" onClick={() => replace(s)}>{s}</button>)}
          <hr />
          <button type="button" onClick={() => {
            spell.addCustom(menu.word).then(() => toast.success("অভিধানে যোগ হয়েছে (সবার জন্য)")).catch(() => toast.error("যোগ করা যায়নি"));
            setMenu(null);
          }}>＋ অভিধানে যোগ করুন (সবার জন্য)</button>
          <button type="button" onClick={() => { spell.ignore(menu.word); setMenu(null); }}>এড়িয়ে যান</button>
        </div>
      )}
    </>
  );
}
