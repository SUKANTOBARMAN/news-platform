import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { getHeadlineTest, startHeadlineTest, stopHeadlineTest } from "@/api/articles";
import { useConfirm, useToast } from "@/components/common/UiFeedback";

const bn = (n: number) => n.toLocaleString("bn-BD");
const err = (e: unknown) => (e as { response?: { data?: { detail?: string } } }).response?.data?.detail ?? "ব্যর্থ হয়েছে";

/** পাঠকের ওপর লাইভ A/B: বিকল্প শিরোনাম ভাগ করে দেখানো, ক্লিক-হার তুলনা, বিজয়ী প্রয়োগ */
export default function HeadlineLiveTest({ articleId, items, published, onApplied }: { articleId: number; items: string[]; published: boolean; onApplied: (h: string) => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const qc = useQueryClient();
  const [pick, setPick] = useState<string[]>([]);
  const [minImp, setMinImp] = useState(500);
  const q = useQuery({
    queryKey: ["headlineTest", articleId], queryFn: () => getHeadlineTest(articleId),
    refetchInterval: (s) => (s.state.data?.test?.status === "running" ? 15000 : false),
  });
  const t = q.data?.test;
  const running = t?.status === "running";

  async function start() {
    try {
      const r = await startHeadlineTest(articleId, pick, minImp);
      qc.setQueryData(["headlineTest", articleId], { test: r.test, article_status: "published" });
      setPick([]);
      toast.success("A/B পরীক্ষা চালু হয়েছে — পাঠক ভাগ হয়ে বিকল্প দেখবেন");
    } catch (e) { toast.error(err(e)); }
  }
  async function stop(winner: string | null, apply: boolean) {
    if (apply && !(await confirm({ title: "বিজয়ী প্রয়োগ", message: "এই শিরোনাম মূল শিরোনাম হবে এবং পরীক্ষা শেষ হবে। চালিয়ে যাবেন?" }))) return;
    try {
      const r = await stopHeadlineTest(articleId, winner, apply);
      qc.setQueryData(["headlineTest", articleId], { test: r.test, article_status: "published" });
      if (apply && r.headline) { onApplied(r.headline); qc.invalidateQueries({ queryKey: ["editorialArticle", articleId] }); qc.invalidateQueries({ queryKey: ["headlineVariants", articleId] }); }
      toast.success(apply ? "বিজয়ী শিরোনাম প্রয়োগ হয়েছে" : "পরীক্ষা বন্ধ হয়েছে");
    } catch (e) { toast.error(err(e)); }
  }

  const maxCtr = t ? Math.max(0.01, ...t.variants.map((v) => v.ctr)) : 1;

  return (
    <div className="hl-live">
      <p className="hl-sub">লাইভ A/B পরীক্ষা (পাঠকের ওপর)</p>
      {!published && !t && <p className="hl-note">লেখাটি প্রকাশের পর এখানে পরীক্ষা চালানো যাবে।</p>}

      {t && (
        <div className="hl-live-box">
          <div className="hl-live-head">
            <b>{running ? "● চলছে" : "পরীক্ষা শেষ"}</b>
            <span>{t.enough_data ? "যথেষ্ট তথ্য জমেছে" : `প্রতি বিকল্পে অন্তত ${bn(t.min_impressions)} বার দেখা দরকার`}</span>
          </div>
          {t.variants.map((v) => (
            <div key={v.key} className={`hl-live-row${t.leader_key === v.key && t.enough_data ? " is-lead" : ""}${t.winner_key === v.key ? " is-win" : ""}`}>
              <div className="hl-live-title"><span className="hl-tag">{v.key}</span> {v.text}{t.winner_key === v.key && <span className="hl-tag">বিজয়ী</span>}</div>
              <div className="hl-live-bar"><span style={{ width: `${(v.ctr / maxCtr) * 100}%` }} /></div>
              <div className="hl-live-nums">ক্লিক-হার <b>{bn(v.ctr)}%</b> · {bn(v.clicks)} ক্লিক / {bn(v.impressions)} বার দেখা</div>
              {running && t.enough_data && <button type="button" onClick={() => stop(v.key, true)}>এটি প্রয়োগ করুন</button>}
            </div>
          ))}
          {t.leader_key && (
            <p className={`hl-verdict${t.significant ? " is-sig" : ""}`}>
              {t.significant
                ? `${t.leader_key} এগিয়ে — পার্থক্য আকস্মিক হওয়ার সম্ভাবনা কম (নির্ভরযোগ্যতা ${bn(t.confidence)}%)।`
                : t.enough_data ? `এখনো স্পষ্ট বিজয়ী নেই (নির্ভরযোগ্যতা ${bn(t.confidence)}%) — আরও সময় দিন।` : "ফল নির্ভরযোগ্য হতে আরও পাঠক লাগবে — এখনই বিজয়ী বাছবেন না।"}
            </p>
          )}
          {running && <button type="button" onClick={() => stop(null, false)}>পরীক্ষা বন্ধ করুন (শিরোনাম বদলাবে না)</button>}
        </div>
      )}

      {published && !running && (
        <div className="hl-live-start">
          <p className="hl-note">বিকল্প বাছুন (১–৩টি; মূল শিরোনাম "A")।{items.length === 0 && " আগে উপরে বিকল্প শিরোনাম যোগ করুন।"}</p>
          {items.map((it) => (
            <label key={it} className="hl-live-opt">
              <input type="checkbox" checked={pick.includes(it)} disabled={!pick.includes(it) && pick.length >= 3}
                onChange={(e) => setPick(e.target.checked ? [...pick, it] : pick.filter((x) => x !== it))} /> {it}
            </label>
          ))}
          <label className="hl-live-opt">প্রতি বিকল্পে ন্যূনতম দেখা:{" "}
            <input type="number" min={50} step={50} value={minImp} onChange={(e) => setMinImp(Math.max(50, Number(e.target.value) || 500))} style={{ width: "6rem" }} />
          </label>
          <button type="button" disabled={!pick.length} onClick={start}>পরীক্ষা শুরু করুন</button>
        </div>
      )}
    </div>
  );
}
