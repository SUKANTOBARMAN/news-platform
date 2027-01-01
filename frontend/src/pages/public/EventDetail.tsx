import { useState } from "react";
import { useParams } from "react-router-dom";
import "@/pages/public/misc.css"

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useCurrentUser } from "@/hooks/useAuth";
import { useBuyTicket, useEvent } from "@/hooks/useEvents";
import { formatDateTime, formatPrice } from "@/lib/utils";
import type { TicketTier } from "@/types";

export default function EventDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data: event, isLoading, isError } = useEvent(slug ?? "");
  const { data: currentUser } = useCurrentUser();
  const buyMutation = useBuyTicket(event?.id ?? 0);

  const [selectedTier, setSelectedTier] = useState<TicketTier | null>(null);
  const [attendeeName, setAttendeeName] = useState("");
  const [attendeeEmail, setAttendeeEmail] = useState("");

  function handleBuy(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTier) return;
    buyMutation.mutate({
      ticketTierId: selectedTier.id,
      attendeeName,
      attendeeEmail,
    });
  }

  if (isLoading) return <Loading />;
  if (isError || !event) return <ErrorMessage message="ইভেন্ট পাওয়া যায়নি।" />;

  if (buyMutation.isSuccess) {
    const attendee = buyMutation.data;
    return (
      <div className="ticket-confirmation">
        <h2>টিকেট কনফার্ম হয়েছে</h2>
        <div className="ticket-card">
          <p className="ticket-number-large">{attendee.ticket_number}</p>
          <p>
            <strong>নাম:</strong> {attendee.attendee_name}
          </p>
          <p>
            <strong>ইমেইল:</strong> {attendee.attendee_email}
          </p>
          <p>
            <strong>ইভেন্ট:</strong> {event.title}
          </p>
          <p>
            <strong>সময়:</strong> {formatDateTime(event.start_time)}
          </p>
        </div>
        <p className="ticket-hint">এই টিকেট নাম্বারটা ভেন্যুতে চেক-ইনের সময় দেখাতে হবে।</p>
      </div>
    );
  }

  return (
    <div className="event-detail">
      {event.cover_image_url && <img className="cover-img" src={event.cover_image_url} alt="" />}
      <h1>{event.title}</h1>
      <div className="event-meta">
        <span>{formatDateTime(event.start_time)} — {formatDateTime(event.end_time)}</span>
        {event.venue_name && <span>{event.venue_name}</span>}
        {event.is_virtual && <span className="badge-virtual">ভার্চুয়াল ইভেন্ট</span>}
      </div>

      <h3>টিকেট বেছে নাও</h3>
      <div className="ticket-tiers">
        {event.ticket_tiers.map((tier) => {
          const remaining = tier.quantity_available - tier.quantity_sold;
          const soldOut = remaining <= 0;
          return (
            <button
              key={tier.id}
              className={`ticket-tier-card ${selectedTier?.id === tier.id ? "tier-selected" : ""} ${
                soldOut ? "tier-sold-out" : ""
              }`}
              onClick={() => !soldOut && setSelectedTier(tier)}
              disabled={soldOut}
            >
              <span className="tier-name">{tier.tier_name}</span>
              <span className="tier-price">{formatPrice(tier.price)}</span>
              <span className="tier-remaining">
                {soldOut ? "টিকেট শেষ" : `${remaining}টা বাকি`}
              </span>
            </button>
          );
        })}
      </div>

      {event.ticket_tiers.length === 0 && <p>এখনো কোনো টিকেট টায়ার যোগ করা হয়নি।</p>}

      {selectedTier && (
        <>
          {currentUser ? (
            <form onSubmit={handleBuy} className="buy-ticket-form">
              <h3>{selectedTier.tier_name} টিকেট কেনো</h3>
              <label>
                নাম
                <input
                  value={attendeeName}
                  onChange={(e) => setAttendeeName(e.target.value)}
                  required
                />
              </label>
              <label>
                ইমেইল
                <input
                  type="email"
                  value={attendeeEmail}
                  onChange={(e) => setAttendeeEmail(e.target.value)}
                  required
                />
              </label>

              {buyMutation.isError && (
                <p className="form-error">টিকেট কেনা যায়নি — হয়তো সব টিকেট বিক্রি হয়ে গেছে।</p>
              )}

              <button type="submit" className="btn-primary" disabled={buyMutation.isPending}>
                {buyMutation.isPending
                  ? "প্রসেসিং..."
                  : `${formatPrice(selectedTier.price)} দিয়ে টিকেট কেনো`}
              </button>
            </form>
          ) : (
            <p className="login-prompt">
              টিকেট কিনতে <a href="/login">লগইন করো</a>
            </p>
          )}
        </>
      )}
    </div>
  );
}