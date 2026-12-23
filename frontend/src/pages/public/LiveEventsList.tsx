import { Link } from "react-router-dom";
import "@/pages/public/misc.css"
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useLiveEvents } from "@/hooks/useMultimedia";
import { formatDateTime } from "@/lib/utils";

export default function LiveEventsListPage() {
  const { data: events, isLoading, isError } = useLiveEvents();

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div>
      <h2>লাইভ কভারেজ</h2>
      <div className="live-events-list">
        {events?.map((event) => (
          <Link key={event.id} to={`/live/${event.slug}`} className="live-event-item">
            {event.status === "live" && <span className="live-indicator">🔴 লাইভ</span>}
            <h3>{event.title}</h3>
            <span className="event-time">{formatDateTime(event.start_time)}</span>
            <span className={`badge-status status-${event.status === "live" ? "in_progress" : event.status === "ended" ? "closed" : "open"}`}>
              {event.status}
            </span>
          </Link>
        ))}
      </div>
      {events?.length === 0 && <p>এখনো কোনো লাইভ ইভেন্ট নেই।</p>}
    </div>
  );
}