import { useState } from "react";
import { useParams } from "react-router-dom";
import "@/pages/public/misc.css"
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import {
  useEndLiveEvent,
  useLiveEvent,
  usePostLiveUpdate,
  useStartLiveEvent,
} from "@/hooks/useMultimedia";
import { formatDateTime } from "@/lib/utils";

export default function LiveEventControlPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data: event, isLoading, isError } = useLiveEvent(slug ?? "");
  const startMutation = useStartLiveEvent(event?.id ?? 0, slug ?? "");
  const endMutation = useEndLiveEvent(event?.id ?? 0, slug ?? "");
  const postUpdateMutation = usePostLiveUpdate(event?.id ?? 0, slug ?? "");

  const [updateText, setUpdateText] = useState("");
  const [isBreaking, setIsBreaking] = useState(false);

  function handlePostUpdate(e: React.FormEvent) {
    e.preventDefault();
    postUpdateMutation.mutate(
      { text: updateText, isBreaking },
      {
        onSuccess: () => {
          setUpdateText("");
          setIsBreaking(false);
        },
      },
    );
  }

  if (isLoading) return <Loading />;
  if (isError || !event) return <ErrorMessage message="ইভেন্ট পাওয়া যায়নি।" />;

  return (
    <div className="live-control-page">
      <h2>{event.title} — লাইভ কন্ট্রোল</h2>
      <p>
        পাবলিক লিংক: <a href={`/live/${event.slug}`}>/live/{event.slug}</a>
      </p>

      <div className="live-control-status">
        <span className={`badge-status status-${event.status === "live" ? "in_progress" : "open"}`}>
          {event.status}
        </span>

        {event.status === "upcoming" && (
          <button className="btn-primary" onClick={() => startMutation.mutate()} disabled={startMutation.isPending}>
            {startMutation.isPending ? "শুরু হচ্ছে..." : "▶ লাইভ শুরু করো"}
          </button>
        )}
        {event.status === "live" && (
          <button className="btn-danger" onClick={() => endMutation.mutate()} disabled={endMutation.isPending}>
            {endMutation.isPending ? "শেষ হচ্ছে..." : "⏹ লাইভ শেষ করো"}
          </button>
        )}
      </div>

      {event.status === "live" && (
        <form onSubmit={handlePostUpdate} className="live-update-form">
          <textarea
            value={updateText}
            onChange={(e) => setUpdateText(e.target.value)}
            placeholder="নতুন আপডেট লেখো..."
            rows={3}
            required
          />
          <label className="checkbox-label">
            <input type="checkbox" checked={isBreaking} onChange={(e) => setIsBreaking(e.target.checked)} />
            ব্রেকিং হিসেবে পোস্ট করো
          </label>
          <button
            type="submit"
            className="btn-primary"
            disabled={postUpdateMutation.isPending || !updateText.trim()}
          >
            {postUpdateMutation.isPending ? "পোস্ট হচ্ছে..." : "আপডেট পোস্ট করো"}
          </button>
        </form>
      )}

      {event.status === "upcoming" && (
        <p className="live-hint">লাইভ আপডেট পোস্ট করতে প্রথমে "লাইভ শুরু করো" চাপো।</p>
      )}

      <h3>আগের আপডেট ({event.updates.length})</h3>
      <div className="live-updates-feed">
        {event.updates.map((update) => (
          <div key={update.id} className="live-update-item">
            <p>{update.content.text}</p>
            <span className="update-time">{formatDateTime(update.published_at)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}