import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, X } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { searchArticles } from "@/api/search";

/** সার্চ ওভারলে — Ctrl/⌘+K বা আইকনে খোলে, টাইপ করলে লাইভ ফল, Esc-এ বন্ধ */
export default function SearchOverlay() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 30);
    else setQ("");
  }, [open]);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);

  const { data, isFetching } = useQuery({
    queryKey: ["search-overlay", debounced],
    queryFn: () => searchArticles(debounced),
    enabled: open && debounced.length >= 2,
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (q.trim().length < 2) return;
    setOpen(false);
    navigate(`/search?q=${encodeURIComponent(q.trim())}`);
  }

  return (
    <>
      <button type="button" className="theme-toggle" onClick={() => setOpen(true)} aria-label="সার্চ (Ctrl+K)" title="সার্চ (Ctrl+K)">
        <Search size={18} aria-hidden />
      </button>
      {open && (
        <div className="so-backdrop" onClick={() => setOpen(false)} role="dialog" aria-modal="true" aria-label="সার্চ">
          <div className="so-box" onClick={(e) => e.stopPropagation()}>
            <form onSubmit={submit} className="so-form">
              <Search size={20} aria-hidden />
              <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="খবর, বিষয় বা স্থান খুঁজুন…" aria-label="সার্চ" />
              <button type="button" className="so-close" onClick={() => setOpen(false)} aria-label="বন্ধ করুন">
                <X size={18} aria-hidden />
              </button>
            </form>
            <div className="so-results">
              {debounced.length < 2 && <p className="so-hint">কমপক্ষে ২ অক্ষর লিখুন। Enter চাপলে সব ফল দেখাবে।</p>}
              {debounced.length >= 2 && isFetching && <p className="so-hint">খোঁজা হচ্ছে…</p>}
              {debounced.length >= 2 && !isFetching && (data?.length ?? 0) === 0 && <p className="so-hint">কিছু পাওয়া যায়নি।</p>}
              {(data ?? []).slice(0, 6).map((a) => (
                <Link key={a.id} to={`/articles/${a.slug}`} className="so-item" onClick={() => setOpen(false)}>
                  {a.kicker && <span className="so-kicker">{a.kicker}</span>}
                  <b>{a.headline}</b>
                </Link>
              ))}
              {(data?.length ?? 0) > 0 && (
                <button type="button" className="so-all" onClick={submit}>
                  সব ফল দেখুন →
                </button>
              )}
            </div>
            <div className="so-foot"><kbd>Esc</kbd> বন্ধ · <kbd>Ctrl</kbd>+<kbd>K</kbd> খুলুন/বন্ধ</div>
          </div>
        </div>
      )}
    </>
  );
}
