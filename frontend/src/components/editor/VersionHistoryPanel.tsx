import { useState } from "react";
import { diffWords } from "diff";

import {
  useCreateRevisionSnapshot,
  useRevisionDetail,
  useRevisions,
  useRollbackToRevision,
} from "@/hooks/useEditorialArticles";
import { formatDateTime, richContentToPlainText } from "@/lib/utils";
import type { RevisionDetail } from "@/types";

interface VersionHistoryPanelProps {
  articleId: number;
  currentHeadline: string;
  currentRichContent: unknown;
}

const REVISION_TYPE_LABELS: Record<string, string> = {
  edit: "ম্যানুয়াল সেভ",
  rollback: "রোলব্যাক পয়েন্ট",
  publish: "পাবলিশ",
};

export default function VersionHistoryPanel({
  articleId,
  currentHeadline,
  currentRichContent,
}: VersionHistoryPanelProps) {
  const { data: revisions } = useRevisions(articleId);
  const createMutation = useCreateRevisionSnapshot(articleId);
  const rollbackMutation = useRollbackToRevision(articleId);

  const [isOpen, setIsOpen] = useState(false);
  const [compareRevisionId, setCompareRevisionId] = useState<number | null>(null);
  const { data: compareRevision } = useRevisionDetail(articleId, compareRevisionId);

  function handleSaveSnapshot() {
    const reason = window.prompt("এই ভার্সনের একটা সংক্ষিপ্ত নোট দাও (ঐচ্ছিক):", "") ?? undefined;
    createMutation.mutate(reason || undefined);
  }

  function handleRollback(revisionId: number, headline: string) {
    if (window.confirm(`"${headline}" ভার্সনে ফিরে যেতে চাও? বর্তমান অবস্থা স্বয়ংক্রিয়ভাবে সংরক্ষিত হবে।`)) {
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

          {compareRevision && (
            <DiffView
              revision={compareRevision}
              currentHeadline={currentHeadline}
              currentRichContent={currentRichContent}
            />
          )}
        </div>
      )}
    </div>
  );
}

function DiffView({
  revision,
  currentHeadline,
  currentRichContent,
}: {
  revision: RevisionDetail;
  currentHeadline: string;
  currentRichContent: unknown;
}) {
  const oldHeadline = revision.diff_data.headline;
  const oldBody = richContentToPlainText(revision.diff_data.rich_content);
  const currentBody = richContentToPlainText(currentRichContent);

  const headlineDiff = diffWords(oldHeadline, currentHeadline);
  const bodyDiff = diffWords(oldBody, currentBody);

  return (
    <div className="diff-view">
      <p className="diff-view-label">এই ভার্সন বনাম বর্তমান অবস্থার পার্থক্য</p>

      <div className="diff-section">
        <span className="diff-section-title">শিরোনাম</span>
        <div className="diff-text">
          {headlineDiff.map((part, i) => (
            <span key={i} className={part.added ? "diff-added" : part.removed ? "diff-removed" : ""}>
              {part.value}
            </span>
          ))}
        </div>
      </div>

      <div className="diff-section">
        <span className="diff-section-title">মূল অংশ</span>
        <div className="diff-text">
          {bodyDiff.map((part, i) => (
            <span key={i} className={part.added ? "diff-added" : part.removed ? "diff-removed" : ""}>
              {part.value}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}