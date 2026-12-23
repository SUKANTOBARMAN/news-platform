import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";


import { useAllUsers } from "@/hooks/admin/useUsersAdmin";
import { useCreateInvoice } from "@/hooks/admin/useCirculationAdmin";
import type { InvoiceItemInput } from "@/api/circulation";

const UNITS = ["article", "word", "photo", "video", "hour"];

export default function InvoiceCreatePage() {
  const { data: users } = useAllUsers();
  const createMutation = useCreateInvoice();
  const navigate = useNavigate();

  const [userId, setUserId] = useState(0);
  const [periodStart, setPeriodStart] = useState("");
  const [periodEnd, setPeriodEnd] = useState("");
  const [items, setItems] = useState<InvoiceItemInput[]>([
    { description: "", quantity: 1, unit: "article", rate: 0 },
  ]);

  function updateItem(index: number, field: keyof InvoiceItemInput, value: string | number) {
    const updated = [...items];
    updated[index] = { ...updated[index], [field]: value };
    setItems(updated);
  }

  function addItem() {
    setItems([...items, { description: "", quantity: 1, unit: "article", rate: 0 }]);
  }

  function removeItem(index: number) {
    setItems(items.filter((_, i) => i !== index));
  }

  const total = items.reduce((sum, item) => sum + item.quantity * item.rate, 0);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(
      { userId, periodStart, periodEnd, items },
      {
        onSuccess: (invoice) => {
          navigate(`/admin/circulation/invoices/${invoice.id}`);
        },
      },
    );
  }

  return (
    <div className="admin-form-page">
      <div className="admin-form-header">
        <h2>নতুন ইনভয়েস</h2>
        <Link to="/admin/circulation">← চুক্তির তালিকায় ফিরে যাও</Link>
      </div>

      <form onSubmit={handleSubmit} className="admin-form invoice-form">
        <label>
          ফ্রিল্যান্সার
          <select value={userId} onChange={(e) => setUserId(Number(e.target.value))} required>
            <option value={0}>-- বেছে নাও --</option>
            {users?.map((u) => (
              <option key={u.id} value={u.id}>
                {u.first_name} {u.last_name}
              </option>
            ))}
          </select>
        </label>

        <div className="period-row">
          <label>
            শুরুর তারিখ
            <input type="date" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} required />
          </label>
          <label>
            শেষের তারিখ
            <input type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} required />
          </label>
        </div>

        <h4>লাইন আইটেম</h4>
        {items.map((item, i) => (
          <div key={i} className="invoice-item-row">
            <input
              value={item.description}
              onChange={(e) => updateItem(i, "description", e.target.value)}
              placeholder="বিবরণ (যেমন: আর্টিকেল ১)"
              required
            />
            <input
              type="number"
              value={item.quantity}
              onChange={(e) => updateItem(i, "quantity", Number(e.target.value))}
              placeholder="সংখ্যা"
              min={0.1}
              step={0.1}
            />
            <select value={item.unit} onChange={(e) => updateItem(i, "unit", e.target.value)}>
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
            <input
              type="number"
              value={item.rate}
              onChange={(e) => updateItem(i, "rate", Number(e.target.value))}
              placeholder="রেট"
            />
            <span className="item-amount">= {(item.quantity * item.rate).toFixed(2)}</span>
            {items.length > 1 && (
              <button type="button" className="link-button admin-delete" onClick={() => removeItem(i)}>
                ✕
              </button>
            )}
          </div>
        ))}
        <button type="button" className="btn-secondary" onClick={addItem}>
          + আরেকটা লাইন যোগ করো
        </button>

        <div className="invoice-total">সর্বমোট: {total.toFixed(2)} টাকা</div>

        {createMutation.isError && <p className="form-error">ইনভয়েস তৈরি করা যায়নি।</p>}

        <button
          type="submit"
          className="btn-primary"
          disabled={createMutation.isPending || userId === 0}
        >
          {createMutation.isPending ? "তৈরি হচ্ছে..." : "ইনভয়েস তৈরি করো"}
        </button>
      </form>
    </div>
  );
}