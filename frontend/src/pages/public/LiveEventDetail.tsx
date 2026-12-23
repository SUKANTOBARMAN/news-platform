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
        {event.status === "live" && <span className="live-indicator-large">🔴 লাইভ চলছে</span>}
        <h1>{event.title}</h1>
        <span className="event-time">
          শুরু: {formatDateTime(event.start_time)}
          {event.end_time && ` — শেষ: ${formatDateTime(event.end_time)}`}
        </span>
      </div>

      <div className="live-updates-feed">
        {event.updates.map((update) => (
          <div
            key={update.id}
            className={`live-update-item ${update.is_breaking ? "update-breaking" : ""} ${
              update.is_pinned ? "update-pinned" : ""
            }`}
          >
            {update.is_breaking && <span className="badge-breaking">ব্রেকিং</span>}
            {update.is_pinned && <span className="pin-icon">📌</span>}
            <p>{update.content.text}</p>
            <span className="update-time">{formatDateTime(update.published_at)}</span>
          </div>
        ))}
        {event.updates.length === 0 && (
          <p className="no-updates">
            {event.status === "upcoming" ? "ইভেন্ট এখনো শুরু হয়নি।" : "এখনো কোনো আপডেট নেই।"}
          </p>
        )}
      </div>

      {event.status === "live" && (
        <p className="live-refresh-hint">🔄 প্রতি ৫ সেকেন্ডে অটো-রিফ্রেশ হচ্ছে</p>
      )}
    </div>
  );
}