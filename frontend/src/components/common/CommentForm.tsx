import { useState } from "react";

interface CommentFormProps {
  onSubmit: (body: string) => void;
  isSubmitting: boolean;
  placeholder?: string;
}

export default function CommentForm({ onSubmit, isSubmitting, placeholder }: CommentFormProps) {
  const [body, setBody] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    onSubmit(body);
    setBody("");
  }

  return (
    <form onSubmit={handleSubmit} className="comment-form">
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder={placeholder ?? "তোমার মতামত লেখো..."}
        rows={3}
        required
      />
      <button type="submit" className="btn-primary" disabled={isSubmitting || !body.trim()}>
        {isSubmitting ? "পাঠানো হচ্ছে..." : "কমেন্ট করো"}
      </button>
    </form>
  );
}