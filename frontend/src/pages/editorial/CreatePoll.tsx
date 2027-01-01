import { useState } from "react";
import { useParams } from "react-router-dom";

import "@/components/admin/dataPages.css";
import { useToast } from "@/components/common/UiFeedback";
import { usePollsPlaceholder } from "./pollHelpers";
import { useCreatePoll } from "@/hooks/usePolls";

export default function CreatePollPage() {
  const { articleId } = useParams<{ articleId: string }>();
  const createMutation = useCreatePoll();
  const toast = useToast();

  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const demo = usePollsPlaceholder(options);

  const update = (i: number, v: string) => setOptions(options.map((o, idx) => (idx === i ? v : o)));
  const remove = (i: number) => setOptions(options.filter((_, idx) => idx !== i));
  const valid = options.filter((o) => o.trim());

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(
      { question, article_id: Number(articleId), options: valid.map((text) => ({ option_text: text })) },
      { onSuccess: () => toast.success("পোল তৈরি হয়েছে — আর্টিকেল পেজে দেখা যাবে") },
    );
  }

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>আর্টিকেলে পোল যোগ করুন</h2>
          <p>পাঠকের মতামত নিন — ডানে দেখুন পাঠক কেমন দেখবেন</p>
        </div>
      </div>
      <div className="poll-split">
        <form onSubmit={handleSubmit} className="admin-form form-card">
          <label>
            প্রশ্ন
            <input value={question} onChange={(e) => setQuestion(e.target.value)} required placeholder="আপনার প্রশ্ন লিখুন" />
          </label>
          <div className="field-label">অপশন</div>
          {options.map((opt, i) => (
            <div key={i} className="opt-row">
              <input value={opt} onChange={(e) => update(i, e.target.value)} placeholder={`অপশন ${(i + 1).toLocaleString("bn-BD")}`} />
              {options.length > 2 && (
                <button type="button" className="icon-btn" aria-label="অপশন সরান" onClick={() => remove(i)}>
                  ✕
                </button>
              )}
            </div>
          ))}
          <button type="button" className="btn-secondary" onClick={() => setOptions([...options, ""])}>
            + অপশন যোগ
          </button>

          {createMutation.isError && <p className="form-error">পোল তৈরি করা যায়নি।</p>}

          <button type="submit" className="btn-primary" disabled={createMutation.isPending || valid.length < 2}>
            {createMutation.isPending ? "তৈরি হচ্ছে..." : "পোল প্রকাশ করুন"}
          </button>
        </form>

        <aside className="poll-preview">
          <small>প্রিভিউ — পাঠক এভাবে দেখবেন</small>
          <h3>{question || "[পোলের প্রশ্ন]"}</h3>
          {demo.map((o, i) => (
            <div key={i} className="prev-opt">
              <div className="prev-row">
                <span>{o.text}</span>
                <b>{o.pct.toLocaleString("bn-BD")}%</b>
              </div>
              <div className="prog">
                <i style={{ width: `${o.pct}%` }} />
              </div>
            </div>
          ))}
        </aside>
      </div>
    </div>
  );
}
