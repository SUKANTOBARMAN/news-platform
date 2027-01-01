import { useState } from "react";
import { useParams } from "react-router-dom";

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useAddTicketTier, useEvent } from "@/hooks/useEvents";
import { formatPrice } from "@/lib/utils";

export default function ManageEventPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data: event, isLoading, isError, refetch } = useEvent(slug ?? "");
  const addTierMutation = useAddTicketTier(event?.id ?? 0);

  const [tierName, setTierName] = useState("");
  const [price, setPrice] = useState(0);
  const [quantity, setQuantity] = useState(50);

  function handleAddTier(e: React.FormEvent) {
    e.preventDefault();
    addTierMutation.mutate(
      { tierName, price, quantityAvailable: quantity },
      {
        onSuccess: () => {
          setTierName("");
          setPrice(0);
          refetch();
        },
      },
    );
  }

  if (isLoading) return <Loading />;
  if (isError || !event) return <ErrorMessage message="ইভেন্ট পাওয়া যায়নি।" />;

  return (
    <div className="admin-form-page">
      <h2>{event.title} — ম্যানেজ করো</h2>
      <p>
        পাবলিক লিংক: <a href={`/events/${event.slug}`}>/events/{event.slug}</a>
      </p>

      <h3>টিকেট টায়ার</h3>
      <table className="admin-table">
        <thead>
          <tr>
            <th>নাম</th>
            <th>দাম</th>
            <th>মোট</th>
            <th>বিক্রি হয়েছে</th>
          </tr>
        </thead>
        <tbody>
          {event.ticket_tiers.map((tier) => (
            <tr key={tier.id}>
              <td>{tier.tier_name}</td>
              <td>{formatPrice(tier.price)}</td>
              <td>{tier.quantity_available}</td>
              <td>{tier.quantity_sold}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <form onSubmit={handleAddTier} className="admin-form">
        <h4>নতুন টায়ার যোগ করো</h4>
        <label>
          টায়ারের নাম (যেমন General, VIP)
          <input value={tierName} onChange={(e) => setTierName(e.target.value)} required />
        </label>
        <label>
          দাম
          <input type="number" value={price} onChange={(e) => setPrice(Number(e.target.value))} required />
        </label>
        <label>
          মোট টিকেট সংখ্যা
          <input
            type="number"
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value))}
            required
          />
        </label>
        <button type="submit" className="btn-primary" disabled={addTierMutation.isPending}>
          {addTierMutation.isPending ? "যোগ হচ্ছে..." : "টায়ার যোগ করো"}
        </button>
      </form>
    </div>
  );
}