import { useState } from "react";

import EditDrawer, { type EditField } from "@/components/admin/EditDrawer";
import RowActions from "@/components/admin/RowActions";
import { integrityManage } from "@/api/manage";
import { useManageAction, useRefreshAfter } from "@/hooks/admin/useManage";
import { useArticleSocialPosts, useCreateSocialPost, usePublishSocialPost, useSocialAccounts } from "@/hooks/useSocial";
import { formatDateTime } from "@/lib/utils";

interface SocialPostPanelProps {
  articleId: number;
}

export default function SocialPostPanel({ articleId }: SocialPostPanelProps) {
  const { data: accounts } = useSocialAccounts();
  const { data: posts } = useArticleSocialPosts(articleId);
  const createMutation = useCreateSocialPost(articleId);
  const publishMutation = usePublishSocialPost(articleId);

  const run = useManageAction();
  const refresh = useRefreshAfter();
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const fields: EditField[] = [
    { key: "custom_text", label: "পোস্টের টেক্সট", type: "textarea" },
    {
      key: "social_account_id",
      label: "অ্যাকাউন্ট",
      type: "select",
      options: (accounts ?? []).map((a) => ({ value: String(a.id), label: `${a.platform} — ${a.account_handle}` })),
    },
  ];
  const [selectedAccountId, setSelectedAccountId] = useState(0);
  const [customText, setCustomText] = useState("");

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(
      { socialAccountId: selectedAccountId, customText: customText || undefined },
      {
        onSuccess: () => {
          setSelectedAccountId(0);
          setCustomText("");
        },
      },
    );
  }

  return (
    <div className="social-post-panel">
      <h4>সোশ্যাল মিডিয়ায় পোস্ট করো</h4>

      {posts && posts.length > 0 && (
        <div className="social-posts-history">
          {posts.map((post) => (
            <div key={post.id} className="social-post-item">
              <span className={`badge-status status-${post.status === "posted" ? "resolved" : post.status === "failed" ? "closed" : "open"}`}>
                {post.status}
              </span>
              {post.custom_text && <p>{post.custom_text}</p>}
              {post.posted_at && <span className="post-time">{formatDateTime(post.posted_at)}</span>}
              {post.status === "pending" && (
                <button
                  className="link-button"
                  onClick={() => publishMutation.mutate(post.id)}
                  disabled={publishMutation.isPending}
                >
                  এখনই পাবলিশ করো
                </button>
              )}
              {post.status !== "posted" && (
                <RowActions
                  onEdit={() => setEditing({ ...post, social_account_id: String(post.social_account_id) })}
                  menu={[
                    {
                      label: "মুছুন",
                      danger: true,
                      onClick: () => run({ title: "পোস্ট মুছবেন?", message: "শিডিউল করা পোস্টটি বাতিল হয়ে যাবে।", confirmLabel: "মুছুন", action: () => integrityManage.deleteSocialPost(post.id), success: "পোস্ট মোছা হয়েছে" }),
                    },
                  ]}
                />
              )}
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleCreate} className="inline-create-form">
        <select value={selectedAccountId} onChange={(e) => setSelectedAccountId(Number(e.target.value))} required>
          <option value={0}>-- অ্যাকাউন্ট বেছে নাও --</option>
          {accounts?.map((acc) => (
            <option key={acc.id} value={acc.id}>
              {acc.platform} — {acc.account_handle}
            </option>
          ))}
        </select>
        <input
          value={customText}
          onChange={(e) => setCustomText(e.target.value)}
          placeholder="কাস্টম টেক্সট (ঐচ্ছিক)"
        />
        <button type="submit" className="btn-secondary" disabled={createMutation.isPending || selectedAccountId === 0}>
          {createMutation.isPending ? "যোগ হচ্ছে..." : "পোস্ট শিডিউল করো"}
        </button>
      </form>
      <EditDrawer
        open={editing !== null}
        title="সোশ্যাল পোস্ট সম্পাদনা"
        fields={fields}
        initial={editing}
        onSave={(v) => refresh(integrityManage.updateSocialPost(Number(editing?.id), { ...v, social_account_id: Number(v.social_account_id) }))}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}
