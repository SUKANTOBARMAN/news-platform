import { useEffect, useRef, useState } from "react";

import { getStaff, type StaffUser } from "@/api/newsroom";

/** @ লিখলে সম্পাদকীয় কর্মীর তালিকা; বাছলে `@[নাম](user:ID)` টোকেন বসে (সার্ভার এটি দেখে নোটিফাই করে) */
export default function MentionTextarea({ value, onChange, placeholder, rows = 2 }: { value: string; onChange: (v: string) => void; placeholder?: string; rows?: number }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [query, setQuery] = useState<string | null>(null);
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [idx, setIdx] = useState(0);

  function detect(text: string, caret: number) {
    const m = /(^|\s)@([^\s@\[\]]{0,30})$/.exec(text.slice(0, caret));
    setQuery(m ? m[2] : null);
    setIdx(0);
  }

  useEffect(() => {
    if (query === null) return;
    let alive = true;
    const t = setTimeout(() => {
      getStaff(query || undefined).then((r) => alive && setUsers(r.slice(0, 6))).catch(() => alive && setUsers([]));
    }, 150);
    return () => { alive = false; clearTimeout(t); };
  }, [query]);

  function pick(u: StaffUser) {
    const el = ref.current;
    if (!el) return;
    const caret = el.selectionStart;
    const before = value.slice(0, caret).replace(/@[^\s@\[\]]{0,30}$/, "");
    const token = `@[${u.name.replace(/[\[\]]/g, "")}](user:${u.id}) `;
    const next = before + token + value.slice(caret);
    onChange(next);
    setQuery(null);
    setTimeout(() => { el.focus(); const pos = (before + token).length; el.setSelectionRange(pos, pos); }, 0);
  }

  const showList = query !== null && users.length > 0;
  return (
    <div className="mention-wrap">
      <textarea
        ref={ref}
        value={value}
        rows={rows}
        placeholder={placeholder}
        onChange={(e) => { onChange(e.target.value); detect(e.target.value, e.target.selectionStart); }}
        onKeyDown={(e) => {
          if (!showList) return;
          if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => (i + 1) % users.length); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => (i - 1 + users.length) % users.length); }
          else if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); pick(users[idx]); }
          else if (e.key === "Escape") setQuery(null);
        }}
      />
      {showList && (
        <ul className="mention-list" role="listbox">
          {users.map((u, i) => (
            <li key={u.id} role="option" aria-selected={i === idx}>
              <button type="button" className={i === idx ? "is-active" : ""} onMouseDown={(e) => { e.preventDefault(); pick(u); }}>
                <b>{u.name}</b> <span className="muted">{u.email}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** টোকেন → হাইলাইটেড @নাম */
export function renderMentions(body: string) {
  const parts: (string | JSX.Element)[] = [];
  const re = /@\[([^\]]*)\]\(user:(\d+)\)/g;
  let last = 0, m: RegExpExecArray | null, i = 0;
  while ((m = re.exec(body))) {
    if (m.index > last) parts.push(body.slice(last, m.index));
    parts.push(<span key={i++} className="mention-chip">@{m[1]}</span>);
    last = m.index + m[0].length;
  }
  if (last < body.length) parts.push(body.slice(last));
  return parts;
}
