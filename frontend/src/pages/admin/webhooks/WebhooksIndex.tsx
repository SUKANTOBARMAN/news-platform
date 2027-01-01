import { useConfirm } from "@/components/common/UiFeedback";
import { useState } from "react";
import "@/pages/admin/adminExtras.css"

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import {
  useCreateWebhook,
  useDeleteWebhook,
  useTestWebhook,
  useToggleWebhook,
  useWebhookLogs,
  useWebhooks,
} from "@/hooks/admin/useWebhooksAdmin";
import { formatDateTime } from "@/lib/utils";

const EVENT_TYPES = [
  "article.published",
  "comment.created",
  "subscription.cancelled",
  "user.registered",
];

export default function WebhooksIndexPage() {
  const confirm = useConfirm();
  const { data: webhooks, isLoading, isError } = useWebhooks();
  const createMutation = useCreateWebhook();
  const toggleMutation = useToggleWebhook();
  const deleteMutation = useDeleteWebhook();

  const [name, setName] = useState("");
  const [targetUrl, setTargetUrl] = useState("");
  const [eventType, setEventType] = useState(EVENT_TYPES[0]);
  const [expandedWebhookId, setExpandedWebhookId] = useState<number | null>(null);

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(
      { name, target_url: targetUrl, event_type: eventType },
      {
        onSuccess: () => {
          setName("");
          setTargetUrl("");
        },
      },
    );
  }

  async function handleDelete(id: number, name: string) {
    if (await confirm({ title: "ওয়েবহুক ডিলিট করবেন?", message: `"${name}" ওয়েবহুকটা মুছে ফেলা হবে।`, confirmLabel: "মুছে ফেলুন" })) {
      deleteMutation.mutate(id);
    }
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div className="admin-index-page">
      <h2>ওয়েবহুক</h2>
      <p className="page-description">
        নির্দিষ্ট ইভেন্ট ঘটলে বাইরের সিস্টেমে (Slack, Zapier, নিজস্ব সার্ভার) স্বয়ংক্রিয়ভাবে
        নোটিফিকেশন পাঠাও।
      </p>

      <form onSubmit={handleCreate} className="admin-form">
        <label>
          নাম
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Slack Notifier" required />
        </label>
        <label>
          টার্গেট URL
          <input
            value={targetUrl}
            onChange={(e) => setTargetUrl(e.target.value)}
            placeholder="https://hooks.slack.com/..."
            required
          />
        </label>
        <label>
          ইভেন্ট টাইপ
          <select value={eventType} onChange={(e) => setEventType(e.target.value)}>
            {EVENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
          {createMutation.isPending ? "তৈরি হচ্ছে..." : "+ ওয়েবহুক তৈরি করো"}
        </button>
      </form>

      <div className="webhooks-list">
        {webhooks?.map((webhook) => (
          <WebhookCard
            key={webhook.id}
            webhook={webhook}
            isExpanded={expandedWebhookId === webhook.id}
            onToggleExpand={() =>
              setExpandedWebhookId(expandedWebhookId === webhook.id ? null : webhook.id)
            }
            onToggleActive={() => toggleMutation.mutate(webhook.id)}
            onDelete={() => handleDelete(webhook.id, webhook.name)}
          />
        ))}
      </div>
      {webhooks?.length === 0 && <p>এখনো কোনো ওয়েবহুক তৈরি করা হয়নি।</p>}
    </div>
  );
}

function WebhookCard({
  webhook,
  isExpanded,
  onToggleExpand,
  onToggleActive,
  onDelete,
}: {
  webhook: { id: number; name: string; target_url: string; event_type: string; secret_key: string; is_active: boolean };
  isExpanded: boolean;
  onToggleExpand: () => void;
  onToggleActive: () => void;
  onDelete: () => void;
}) {
  const testMutation = useTestWebhook(webhook.id);
  const { data: logs } = useWebhookLogs(webhook.id);

  return (
    <div className="webhook-card">
      <div className="webhook-card-header">
        <div>
          <h3>{webhook.name}</h3>
          <code className="webhook-url">{webhook.target_url}</code>
          <span className="webhook-event-badge">{webhook.event_type}</span>
        </div>
        <div className="webhook-card-actions">
          <label className="toggle-switch">
            <input type="checkbox" checked={webhook.is_active} onChange={onToggleActive} />
            <span className="toggle-slider" />
          </label>
          <button className="btn-secondary" onClick={() => testMutation.mutate()} disabled={testMutation.isPending}>
            {testMutation.isPending ? "টেস্ট হচ্ছে..." : "টেস্ট পাঠাও"}
          </button>
          <button className="link-button admin-delete" onClick={onDelete}>
            ডিলিট
          </button>
        </div>
      </div>

      <button className="link-button" onClick={onToggleExpand}>
        {isExpanded ? "লগ লুকাও" : `লগ দেখো (${logs?.length ?? 0})`}
      </button>

      {isExpanded && (
        <div className="webhook-logs">
          {logs?.map((log) => (
            <div key={log.id} className={`webhook-log-item ${log.is_success ? "log-success" : "log-failed"}`}>
              <span>{log.is_success ? "✓" : "✗"} {log.response_status ?? "N/A"}</span>
              <span>{formatDateTime(log.created_at)}</span>
            </div>
          ))}
          {logs?.length === 0 && <p>এখনো কোনো ডেলিভারি লগ নেই।</p>}
        </div>
      )}
    </div>
  );
}