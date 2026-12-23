import { useState } from "react";
import { useParams } from "react-router-dom";

import { useCreatePoll } from "@/hooks/usePolls";

export default function CreatePollPage() {
  const { articleId } = useParams<{ articleId: string }>();
  const createMutation = useCreatePoll();

  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);

  function updateOption(index: number, value: string) {
    const updated = [...options];
    updated[index] = value;
    setOptions(updated);
  }

  function addOptionField() {
    setOptions([...options, ""]);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validOptions = options.filter((o) => o.trim() !== "");
    createMutation.mutate({
      question,
      article_id: Number(articleId),
      options: validOptions.map((text) => ({ option_text: text })),
    });
  }

  return (
    <div className="admin-form-page">
      <h2>আর্টিকেলে পোল যোগ করো</h2>
      <form onSubmit={handleSubmit} className="admin-form">
        <label>
          প্রশ্ন
          <input value={question} onChange={(e) => setQuestion(e.target.value)} required />
        </label>

        <p>অপশন</p>
        {options.map((opt, i) => (
          <input
            key={i}
            value={opt}
            onChange={(e) => updateOption(i, e.target.value)}
            placeholder={`অপশন ${i + 1}`}
          />
        ))}
        <button type="button" className="btn-secondary" onClick={addOptionField}>
          + আরেকটা অপশন
        </button>

        {createMutation.isError && <p className="form-error">পোল তৈরি করা যায়নি।</p>}
        {createMutation.isSuccess && <p className="info-banner">পোল তৈরি হয়েছে! আর্টিকেল পেজে দেখো।</p>}

        <button
          type="submit"
          className="btn-primary"
          disabled={createMutation.isPending || options.filter((o) => o.trim()).length < 2}
        >
          {createMutation.isPending ? "তৈরি হচ্ছে..." : "পোল তৈরি করো"}
        </button>
      </form>
    </div>
  );
}