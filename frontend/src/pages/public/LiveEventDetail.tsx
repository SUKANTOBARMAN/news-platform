import { useParams } from "react-router-dom";
import "@/pages/public/misc.css"
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useLiveEvent } from "@/hooks/useMultimedia";
import { formatDateTime } from "@/lib/utils";

export default function LiveEventDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data: event, isLoading, isError } = useLiveEvent(slug ?? "");

  if (isLoading) return <Loading />;
  if (isError || !event) return <ErrorMessage message="ইভেন্ট পাওয়া যায়নি।" />;

  return (
    <div className="live-event-detail">
      <div className="live-event-header">
        {event.status === "live" && <span className="live-indicator-large"><i className="live-dot" aria-hidden="true" />সরাসরি</span>}
        <h1>{event.title}</h1>
        <span className="event-time">
          শুরু: {formatDateTime(event.start_time)}
          {event.end_time && ` — শেষ: ${formatDateTime(event.end_time)}`}
        </span>
      </div>

      <div className="live-layout">
      <div className="live-updates-feed">
        {event.updates.map((update) => (
          <div
            key={update.id}
            className={`live-update-item ${update.is_breaking ? "update-breaking" : ""} ${
              update.is_pinned ? "update-pinned" : ""
            }`}
          >
            <span className="update-time" title={formatDateTime(update.published_at)}>
              {new Date(update.published_at).toLocaleTimeString("bn-BD", { hour: "2-digit", minute: "2-digit" })}
            </span>
            <div className="update-body">
              <p>{update.content.text}</p>
              {update.is_breaking && <span className="badge-breaking">ব্রেকিং</span>}
            </div>
          </div>
        ))}
        {event.updates.length === 0 && (
          <p className="no-updates">
            {event.status === "upcoming" ? "ইভেন্ট এখনো শুরু হয়নি।" : "এখনো কোনো আপডেট নেই।"}
          </p>
        )}
      </div>

      {event.updates.some((u) => u.is_pinned) && (
        <aside className="live-pinned">
          <h3>পিন করা</h3>
          {event.updates
            .filter((u) => u.is_pinned)
            .map((u) => (
              <p key={u.id}>{u.content.text}</p>
            ))}
        </aside>
      )}
      </div>

      {event.status === "live" && (
        <p className="live-refresh-hint">প্রতি ৫ সেকেন্ডে নিজে থেকে আপডেট হচ্ছে</p>
      )}
    </div>
  );
}