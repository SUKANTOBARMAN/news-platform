import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { getHeadlineVariants, promoteHeadlineVariant, putHeadlineVariants } from "@/api/articles";
import { useToast } from "@/components/common/UiFeedback";
import HeadlineLiveTest from "@/components/editor/HeadlineLiveTest";
import { analyzeHeadline, scoreLabel } from "@/lib/headlineScore";

/** শিরোনাম বিশ্লেষণ + বিকল্প শিরোনাম পাশাপাশি তুলনা; সেরাটি এক ক্লিকে মূল শিরোনাম */
export default function HeadlineLab({ articleId, headline, onPromoted, published = false }: { articleId: number; headline: string; onPromoted: (h: string) => void; published?: boolean }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const { data } = useQuery({ queryKey: ["headlineVariants", articleId], queryFn: () => getHeadlineVariants(articleId), enabled: open });
  const items = data?.items ?? [];
  const cur = analyzeHeadline(headline);

  async function save(next: string[]) {
    try {
      const r = await putHeadlineVariants(articleId, next);
      qc.setQueryData(["headlineVariants", articleId], r);
    } catch (e) {
      toast.error((e as { response?: { data?: { detail?: string } } }).response?.data?.detail ?? "সংরক্ষণ করা যায়নি");
    }
  }
  async function promote(text: string) {
    try {
      const r = await promoteHeadlineVariant(articleId, text);
      qc.setQueryData(["headlineVariants", articleId], r);
      qc.invalidateQueries({ queryKey: ["editorialArticle", articleId] });
      onPromoted(r.headline);
      toast.success("মূল শিরোনাম বদলানো হয়েছে");
    } catch (e) {
      toast.error((e as { response?: { data?: { detail?: string } } }).response?.data?.detail ?? "বদলানো যায়নি");
    }
  }

  const rows = [{ text: headline, main: true }, ...items.map((t) => ({ text: t, main: false }))].map((r) => ({ ...r, res: analyzeHeadline(r.text) }));
  const best = Math.max(...rows.map((r) => r.res.score));
  const bn = (n: number) => n.toLocaleString("bn-BD");

  return (
    <div className="hl-lab">
      <button type="button" className="hl-toggle" onClick={() => setOpen((o) => !o)}>
        <span className={`hl-score hl-${cur.score >= 75 ? "good" : cur.score >= 50 ? "mid" : "bad"}`}>{bn(cur.score)}</span>
        শিরোনাম বিশ্লেষণ · {scoreLabel(cur.score)} · {bn(cur.chars)} অক্ষর {open ? "▴" : "▾"}
      </button>
      {open && (
        <div className="hl-body">
          <ul className="hl-tips">
            {cur.tips.map((t, i) => <li key={i} className={`hl-tip hl-tip-${t.level}`}>{t.level === "good" ? "✓" : t.level === "warn" ? "!" : "✕"} {t.text}</li>)}
          </ul>
          <p className="hl-sub">বিকল্প শিরোনাম (সর্বোচ্চ ৮টি) — তুলনা করে সেরাটি বাছুন</p>
          <table className="hl-table">
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className={r.res.score === best && rows.length > 1 ? "is-best" : ""}>
                  <td className="hl-num"><span className={`hl-score hl-${r.res.score >= 75 ? "good" : r.res.score >= 50 ? "mid" : "bad"}`}>{bn(r.res.score)}</span></td>
                  <td>{r.text || <i className="muted">(খালি)</i>}{r.main && <span className="hl-tag">বর্তমান</span>}</td>
                  <td className="hl-act">
                    {!r.main && <button type="button" onClick={() => promote(r.text)}>মূল করুন</button>}
                    {!r.main && <button type="button" aria-label="মুছুন" onClick={() => save(items.filter((x) => x !== r.text))}>✕</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {items.length < 8 && (
            <form className="hl-add" onSubmit={(e) => { e.preventDefault(); if (draft.trim()) { void save([...items, draft.trim()]); setDraft(""); } }}>
              <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="নতুন বিকল্প শিরোনাম লিখুন…" maxLength={300} />
              <button type="submit" disabled={!draft.trim()}>যোগ</button>
            </form>
          )}
          <p className="hl-note">স্কোর নিয়মভিত্তিক পরামর্শ (দৈর্ঘ্য, সংখ্যা, ক্লিকবেইট ইত্যাদি) — চূড়ান্ত সিদ্ধান্ত সম্পাদকের।</p>
          <HeadlineLiveTest articleId={articleId} items={items} published={published} onApplied={onPromoted} />
        </div>
      )}
    </div>
  );
}
