import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { useCreatePitch, useDesks } from "@/hooks/useNewsroom";

export default function CreatePitchPage() {
  const { data: desks } = useDesks();
  const createMutation = useCreatePitch();
  const navigate = useNavigate();

  const [deskId, setDeskId] = useState(0);
  const [headlineDraft, setHeadlineDraft] = useState("");
  const [pitchText, setPitchText] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(
      { deskId, headlineDraft, pitchText },
      { onSuccess: () => navigate("/editorial/newsroom/pitches") },
    );
  }

  return (
    <div className="admin-form-page">
      <h2>নতুন স্টোরি পিচ</h2>
      <form onSubmit={handleSubmit} className="admin-form">
        <label>
          ডেস্ক
          <select value={deskId} onChange={(e) => setDeskId(Number(e.target.value))} required>
            <option value={0}>-- বেছে নাও --</option>
            {desks?.map((desk) => (
              <option key={desk.id} value={desk.id}>
                {desk.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          প্রস্তাবিত হেডলাইন
          <input value={headlineDraft} onChange={(e) => setHeadlineDraft(e.target.value)} required />
        </label>
        <label>
          পিচ বিস্তারিত (কেন এই স্টোরি গুরুত্বপূর্ণ)
          <textarea
            value={pitchText}
            onChange={(e) => setPitchText(e.target.value)}
            rows={5}
            required
          />
        </label>

        {createMutation.isError && <p className="form-error">পিচ পাঠানো যায়নি।</p>}

        <button type="submit" className="btn-primary" disabled={createMutation.isPending || deskId === 0}>
          {createMutation.isPending ? "পাঠানো হচ্ছে..." : "পিচ পাঠাও"}
        </button>
      </form>
    </div>
  );
}