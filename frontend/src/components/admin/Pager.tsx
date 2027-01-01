import { useEffect, useState } from "react";
import "./dataPages.css";

/** ক্লায়েন্ট-সাইড পেজিনেশন: const { slice, pagerProps } = usePaged(items, 10) */
export function usePaged<T>(items: T[], size = 10) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(items.length / size));
  useEffect(() => {
    if (page > pages) setPage(pages);
  }, [page, pages]);
  const slice = items.slice((page - 1) * size, page * size);
  return { slice, pagerProps: { page, pages, total: items.length, size, onPage: setPage } };
}

interface PagerProps {
  page: number;
  pages: number;
  total: number;
  size: number;
  onPage: (p: number) => void;
}

const bn = (n: number) => n.toLocaleString("bn-BD");

export default function Pager({ page, pages, total, size, onPage }: PagerProps) {
  if (total <= size) return <div className="data-pager"><span>মোট {bn(total)}টি</span></div>;
  const from = (page - 1) * size + 1;
  const to = Math.min(total, page * size);
  const nums = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1);
  return (
    <div className="data-pager">
      <span>
        {bn(from)}–{bn(to)} / মোট {bn(total)}টি
      </span>
      <span className="pager-btns">
        <button type="button" className="icon-btn sm" disabled={page === 1} onClick={() => onPage(page - 1)} aria-label="আগের পাতা">‹</button>
        {nums.map((n, i) => (
          <span key={n} style={{ display: "contents" }}>
            {i > 0 && nums[i - 1] !== n - 1 && <span className="pager-gap">…</span>}
            <button type="button" className={`icon-btn sm ${n === page ? "is-on" : ""}`} onClick={() => onPage(n)}>
              {bn(n)}
            </button>
          </span>
        ))}
        <button type="button" className="icon-btn sm" disabled={page === pages} onClick={() => onPage(page + 1)} aria-label="পরের পাতা">›</button>
      </span>
    </div>
  );
}
