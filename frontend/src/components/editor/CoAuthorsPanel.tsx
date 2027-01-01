import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/api/client";
import { removeAuthor } from "@/api/articles";
import { useAllUsers } from "@/hooks/admin/useUsersAdmin";
import type { Article } from "@/types";

interface CoAuthorsPanelProps {
  article: Article;
}

const CONTRIBUTION_TYPES = [
  { value: "co_author", label: "সহ-লেখক" },
  { value: "editor", label: "এডিটর" },
  { value: "photographer", label: "ফটোগ্রাফার" },
  { value: "translator", label: "অনুবাদক" },
];

export default function CoAuthorsPanel({ article }: CoAuthorsPanelProps) {
  const queryClient = useQueryClient();
  const { data: allUsers } = useAllUsers();

  const [selectedUserId, setSelectedUserId] = useState(0);
  const [contributionType, setContributionType] = useState("co_author");

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ["editorialArticle", article.id] });
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedUserId) return;
    await apiClient.post(`/editorial/articles/${article.id}/authors`, {
      user_id: selectedUserId,
      contribution_type: contributionType,
    });
    setSelectedUserId(0);
    invalidate();
  }

  async function handleRemove(userId: number) {
    await removeAuthor(article.id, userId);
    invalidate();
  }

  const existingAuthorIds = new Set(article.authors.map((a) => a.user_id));
  const availableUsers = allUsers?.filter((u) => !existingAuthorIds.has(u.id));

  function getUserName(userId: number) {
    const user = allUsers?.find((u) => u.id === userId);
    return user ? `${user.first_name} ${user.last_name}` : `User #${userId}`;
  }

  return (
    <div className="coauthors-panel">
      <p className="sidebar-panel-label">লেখক ও অবদানকারী</p>

      <div className="coauthors-list">
        {article.authors.map((author) => (
          <div key={author.id} className="coauthor-item">
            <span>{getUserName(author.user_id)}</span>
            <span className="coauthor-role">
              {author.is_primary ? "মূল লেখক" : CONTRIBUTION_TYPES.find((t) => t.value === author.contribution_type)?.label}
            </span>
            {!author.is_primary && (
              <button className="link-button admin-delete" onClick={() => handleRemove(author.user_id)}>
                সরাও
              </button>
            )}
          </div>
        ))}
      </div>

      <form onSubmit={handleAdd} className="coauthor-add-form">
        <select value={selectedUserId} onChange={(e) => setSelectedUserId(Number(e.target.value))}>
          <option value={0}>-- ব্যবহারকারী বেছে নাও --</option>
          {availableUsers?.map((u) => (
            <option key={u.id} value={u.id}>
              {u.first_name} {u.last_name}
            </option>
          ))}
        </select>
        <select value={contributionType} onChange={(e) => setContributionType(e.target.value)}>
          {CONTRIBUTION_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
        <button type="submit" className="btn-secondary" disabled={!selectedUserId}>
          + যোগ করো
        </button>
      </form>
    </div>
  );
}