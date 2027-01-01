import { useConfirm } from "@/components/common/UiFeedback";
import { useState } from "react";
import { diffWords } from "diff";

import {
  useCreateRevisionSnapshot,
  useRevisionDetail,
  useRevisions,
  useRollbackToRevision,
} from "@/hooks/useEditorialArticles";
import { diffBlocks, richToBlocks } from "@/lib/richDiff";
import { formatDateTime } from "@/lib/utils";

interface VersionHistoryPanelProps {
  articleId: number;
  currentHeadline: string;
  currentRichContent: unknown;
}

const REVISION_TYPE_LABELS: Record<string, string> = {
  edit: "ম্যানুয়াল সেভ",
  rollback: "রোলব্যাক পয়েন্ট",
  publish: "পাবলিশ",
  auto: "স্বয়ংক্রিয়",
};

export default function VersionHistoryPanel({
  articleId,
  currentHeadline,
  currentRichContent,
}: VersionHistoryPanelProps) {
  const confirm = useConfirm();
  const { data: revisions } = useRevisions(articleId);
  const createMutation = useCreateRevisionSnapshot(articleId);
  const rollbackMutation = useRollbackToRevision(articleId);

  const [isOpen, setIsOpen] = useState(false);
  const [compareRevisionId, setCompareRevisionId] = useState<number | null>(null);
  const { data: compareRevision } = useRevisionDetail(articleId, compareRevisionId);
  // "বর্তমান" = null; নইলে অন্য একটি ভার্সনের সঙ্গে তুলনা
  const [againstId, setAgainstId] = useState<number | null>(null);
  const { data: againstRevision } = useRevisionDetail(articleId, againstId);

  function handleSaveSnapshot() {
    const reason = window.prompt("এই ভার্সনের একটা সংক্ষিপ্ত নোট দাও (ঐচ্ছিক):", "") ?? undefined;
    createMutation.mutate(reason || undefined);
  }

  async function handleRollback(revisionId: number, headline: string) {
    if (await confirm({ title: "পুরনো ভার্সনে ফিরে যাবেন?", message: `"${headline}" ভার্সনে ফিরে যাওয়া হবে। বর্তমান অবস্থা স্বয়ংক্রিয়ভাবে সংরক্ষিত হবে।`, confirmLabel: "ফিরে যান" })) {
      rollbackMutation.mutate(revisionId);
      setCompareRevisionId(null);
    }
  }

  return (
    <div className="version-history-panel">
      <button type="button" className="version-history-toggle" onClick={() => setIsOpen(!isOpen)}>
        📜 ভার্সন হিস্ট্রি ({revisions?.length ?? 0}) {isOpen ? "▴" : "▾"}
      </button>

      {isOpen && (
        <div className="version-history-content">
          <button className="btn-secondary version-save-btn" onClick={handleSaveSnapshot} disabled={createMutation.isPending}>
            {createMutation.isPending ? "সেভ হচ্ছে..." : "+ বর্তমান ভার্সন সেভ করো"}
          </button>

          <div className="version-list">
            {revisions?.map((rev) => (
              <div key={rev.id} className={`version-item ${compareRevisionId === rev.id ? "version-item-active" : ""}`}>
                <button className="version-item-main" onClick={() => setCompareRevisionId(rev.id === compareRevisionId ? null : rev.id)}>
                  <span className="version-item-title">{rev.snapshot_headline}</span>
                  <span className="version-item-meta">
                    <span className={`version-type-badge version-type-${rev.revision_type}`}>
                      {REVISION_TYPE_LABELS[rev.revision_type] ?? rev.revision_type}
                    </span>
                    {formatDateTime(rev.created_at)}
                  </span>
                  {rev.revision_reason && <span className="version-item-reason">"{rev.revision_reason}"</span>}
                </button>
                {compareRevisionId === rev.id && (
                  <button
                    className="btn-secondary version-rollback-btn"
                    onClick={() => handleRollback(rev.id, rev.snapshot_headline)}
                    disabled={rollbackMutation.isPending}
                  >
                    {rollbackMutation.isPending ? "ফিরিয়ে নেওয়া হচ্ছে..." : "⟲ এই ভার্সনে ফিরে যাও"}
                  </button>
                )}
              </div>
            ))}
            {revisions?.length === 0 && (
              <p className="disabled-hint">এখনো কোনো ভার্সন সেভ করা হয়নি — উপরের বাটনে প্রথম স্ন্যাপশট নাও।</p>
            )}
          </div>

          {compareRevisionId && (
            <label className="diff-against">
              তুলনা করুন:
              <select value={againstId ?? ""} onChange={(e) => setAgainstId(e.target.value ? Number(e.target.value) : null)}>
                <option value="">বর্তমান লেখার সঙ্গে</option>
                {revisions?.filter((r) => r.id !== compareRevisionId).map((r) => (
                  <option key={r.id} value={r.id}>{formatDateTime(r.created_at)} — {REVISION_TYPE_LABELS[r.revision_type] ?? r.revision_type}</option>
                ))}
              </select>
            </label>
          )}
          {compareRevision && (againstId === null || againstRevision) && (() => {
            const a = { headline: compareRevision.diff_data.headline, rich: compareRevision.diff_data.rich_content };
            const b = againstRevision
              ? { headline: againstRevision.diff_data.headline, rich: againstRevision.diff_data.rich_content }
              : { headline: currentHeadline, rich: currentRichContent };
            // পুরনো → নতুন ক্রমে দেখানো (সময় অনুযায়ী)
            const swap = againstRevision && new Date(againstRevision.created_at) < new Date(compareRevision.created_at);
            const fromV = swap ? b : a, toV = swap ? a : b;
            const lab = (r: typeof compareRevision) => formatDateTime(r.created_at);
            return (
              <DiffView
                from={fromV}
                to={toV}
                fromLabel={swap ? lab(againstRevision!) : lab(compareRevision)}
                toLabel={swap ? lab(compareRevision) : againstRevision ? lab(againstRevision) : "বর্তমান লেখা"}
              />
            );
          })()}
        </div>
      )}
    </div>
  );
}

function DiffView({
  from,
  to,
  fromLabel,
  toLabel,
}: {
  from: { headline: string; rich: unknown };
  to: { headline: string; rich: unknown };
  fromLabel: string;
  toLabel: string;
}) {
  const bn = (n: number) => n.toLocaleString("bn-BD");
  const headlineDiff = diffWords(from.headline, to.headline);
  const headlineChanged = from.headline !== to.headline;
  const body = diffBlocks(richToBlocks(from.rich), richToBlocks(to.rich));
  const same = !headlineChanged && body.added === 0 && body.removed === 0 && body.changed === 0;

  return (
    <div className="diff-view">
      <p className="diff-view-label">
        <b>{fromLabel}</b> → <b>{toLabel}</b>
      </p>
      {same ? (
        <p className="disabled-hint">দুই ভার্সনের লেখায় কোনো পার্থক্য নেই।</p>
      ) : (
        <p className="diff-stats">
          <span className="diff-added">+{bn(body.added)} শব্দ</span>{" "}
          <span className="diff-removed">−{bn(body.removed)} শব্দ</span>{" "}
          <span className="muted">· {bn(body.changed)}টি অনুচ্ছেদ বদলেছে</span>
        </p>
      )}

      {headlineChanged && (
        <div className="diff-section">
          <span className="diff-section-title">শিরোনাম</span>
          <div className="diff-text">
            {headlineDiff.map((part, i) => (
              <span key={i} className={part.added ? "diff-added" : part.removed ? "diff-removed" : ""}>{part.value}</span>
            ))}
          </div>
        </div>
      )}

      {!same && (
        <div className="diff-section">
          <span className="diff-section-title">মূল অংশ</span>
          <div className="diff-doc">
            {body.rows.map((r, i) => {
              if (r.kind === "skip") return <p key={i} className="diff-skip">··· {bn(r.count)}টি অপরিবর্তিত অনুচ্ছেদ ···</p>;
              if (r.kind === "same") return <p key={i} className="diff-line">{r.text}</p>;
              if (r.kind === "added") return <p key={i} className="diff-line diff-line-added"><span className="diff-sign">+</span>{r.text}</p>;
              if (r.kind === "removed") return <p key={i} className="diff-line diff-line-removed"><span className="diff-sign">−</span>{r.text}</p>;
              return (
                <p key={i} className="diff-line diff-line-changed">
                  <span className="diff-sign">~</span>
                  {r.parts.map((x, k) => <span key={k} className={x.added ? "diff-added" : x.removed ? "diff-removed" : ""}>{x.value}</span>)}
                </p>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
