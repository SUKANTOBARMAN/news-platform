import { useState } from "react";
import type { Editor } from "@tiptap/react";

import {
  useAddEditorialComment,
  useEditorialComments,
  useResolveEditorialCommentThread,
} from "@/hooks/useEditorialComments";
import MentionTextarea, { renderMentions } from "@/components/editor/MentionTextarea";
import { formatDateTime } from "@/lib/utils";

interface EditorialCommentsSidebarProps {
  articleId: number;
  editor: Editor;
  activeCommentKey: string | null;
  onActiveCommentKeyChange: (key: string | null) => void;
}

interface ThreadGroup {
  commentKey: string;
  messages: { id: number; author_id: number; author_name?: string | null; body: string; created_at: string }[];
  isResolved: boolean;
}

export default function EditorialCommentsSidebar({
  articleId,
  editor,
  activeCommentKey,
  onActiveCommentKeyChange,
}: EditorialCommentsSidebarProps) {
  const { data: comments } = useEditorialComments(articleId);
  const addMutation = useAddEditorialComment(articleId);
  const resolveMutation = useResolveEditorialCommentThread(articleId);
  const [replyText, setReplyText] = useState("");

  const threads: ThreadGroup[] = [];
  const grouped = new Map<string, ThreadGroup>();
  for (const c of comments ?? []) {
    if (!grouped.has(c.comment_key)) {
      const group: ThreadGroup = { commentKey: c.comment_key, messages: [], isResolved: c.is_resolved };
      grouped.set(c.comment_key, group);
      threads.push(group);
    }
    const group = grouped.get(c.comment_key)!;
    group.messages.push(c);
    group.isResolved = group.isResolved || c.is_resolved;
  }

  const activeThread = threads.find((t) => t.commentKey === activeCommentKey);

  function scrollToHighlight(key: string) {
    onActiveCommentKeyChange(key);
    const el = document.querySelector(`[data-comment-key="${key}"]`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function handleReply(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCommentKey || !replyText.trim()) return;
    addMutation.mutate(
      { commentKey: activeCommentKey, body: replyText },
      { onSuccess: () => setReplyText("") },
    );
  }

  function handleResolve(key: string) {
    resolveMutation.mutate(key);
    // resolve হলে এডিটর থেকেও highlight mark সরিয়ে দেওয়া হয়
    const { state } = editor;
    state.doc.descendants((node, pos) => {
      node.marks.forEach((mark) => {
        if (mark.type.name === "editorialComment" && mark.attrs.commentKey === key) {
          editor.chain().setTextSelection({ from: pos, to: pos + node.nodeSize }).unsetMark("editorialComment").run();
        }
      });
    });
    onActiveCommentKeyChange(null);
  }

  const unresolvedThreads = threads.filter((t) => !t.isResolved);

  if (unresolvedThreads.length === 0 && !activeCommentKey) return null;

  return (
    <div className="editorial-comments-sidebar">
      <p className="sidebar-panel-label">এডিটোরিয়াল নোট ({unresolvedThreads.length})</p>

      <div className="comments-thread-list">
        {unresolvedThreads.map((thread) => (
          <button
            key={thread.commentKey}
            className={`comment-thread-preview ${activeCommentKey === thread.commentKey ? "comment-thread-active" : ""}`}
            onClick={() => scrollToHighlight(thread.commentKey)}
          >
            <p className="comment-thread-first-msg">{renderMentions(thread.messages[0]?.body ?? "")}</p>
            <span className="comment-thread-count">{thread.messages.length} বার্তা</span>
          </button>
        ))}
      </div>

      {activeCommentKey && (
        <div className="active-comment-thread">
          {(activeThread?.messages ?? []).map((msg) => (
            <div key={msg.id} className="comment-message">
              {msg.author_name && <strong className="comment-author">{msg.author_name}</strong>}
              <p>{renderMentions(msg.body)}</p>
              <span className="comment-message-time">{formatDateTime(msg.created_at)}</span>
            </div>
          ))}

          <form onSubmit={handleReply} className="comment-reply-form">
            <MentionTextarea
              value={replyText}
              onChange={setReplyText}
              placeholder={activeThread ? "রিপ্লাই লেখো… (@ দিয়ে কাউকে উল্লেখ করো)" : "নোট লেখো… (@ দিয়ে কাউকে উল্লেখ করো)"}
            />
            <div className="comment-reply-actions">
              <button type="submit" className="btn-secondary" disabled={addMutation.isPending || !replyText.trim()}>
                রিপ্লাই
              </button>
              <button
                type="button"
                className="btn-secondary comment-resolve-btn"
                onClick={() => handleResolve(activeCommentKey)}
                disabled={!activeThread}
              >
                ✓ সমাধান হয়েছে
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}