import { Link } from "react-router-dom";
import "@/pages/public/misc.css"
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useEvents } from "@/hooks/useEvents";
import { formatDateTime } from "@/lib/utils";

export default function EventsListPage() {
  const { data: events, isLoading, isError } = useEvents();

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div>
      <div className="admin-index-header">
        <h2>আসন্ন ইভেন্ট</h2>
        <Link to="/events/new" className="btn-primary">
          + ইভেন্ট আয়োজন করো
        </Link>
      </div>

      <div className="events-grid">
        {events?.map((event) => (
          <Link key={event.id} to={`/events/${event.slug}`} className="event-card">
            <h3>{event.title}</h3>
            <p className="event-time">{formatDateTime(event.start_time)}</p>
            {event.venue_name && <p className="event-venue">📍 {event.venue_name}</p>}
            {event.is_virtual && <span className="badge-virtual">ভার্চুয়াল</span>}
            {event.ticket_tiers.length > 0 && (
              <p className="event-price-range">
                শুরু {Math.min(...event.ticket_tiers.map((t) => t.price))} টাকা থেকে
              </p>
            )}
          </Link>
        ))}
      </div>

      {events?.length === 0 && <p>এখনো কোনো ইভেন্ট নেই।</p>}
    </div>
  );
}