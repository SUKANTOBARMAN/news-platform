import { useState } from "react";
import { useNavigate } from "react-router-dom";
import "@/pages/public/misc.css"
import { useCreatePuzzle } from "@/hooks/usePuzzles";

interface QuestionDraft {
  question: string;
  options: string[];
  correct_index: number;
}

export default function CreatePuzzlePage() {
  const createMutation = useCreatePuzzle();
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [difficultyLevel, setDifficultyLevel] = useState("medium");
  const [questions, setQuestions] = useState<QuestionDraft[]>([
    { question: "", options: ["", ""], correct_index: 0 },
  ]);

  function generateSlug() {
    setSlug(title.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/\s+/g, "-"));
  }

  function updateQuestion(index: number, field: keyof QuestionDraft, value: string | number) {
    const updated = [...questions];
    updated[index] = { ...updated[index], [field]: value } as QuestionDraft;
    setQuestions(updated);
  }

  function updateOption(qIndex: number, oIndex: number, value: string) {
    const updated = [...questions];
    const options = [...updated[qIndex].options];
    options[oIndex] = value;
    updated[qIndex] = { ...updated[qIndex], options };
    setQuestions(updated);
  }

  function addQuestion() {
    setQuestions([...questions, { question: "", options: ["", ""], correct_index: 0 }]);
  }

  function addOption(qIndex: number) {
    const updated = [...questions];
    updated[qIndex] = { ...updated[qIndex], options: [...updated[qIndex].options, ""] };
    setQuestions(updated);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(
      {
        title,
        slug,
        difficulty_level: difficultyLevel,
        questions,
      },
      { onSuccess: () => navigate("/puzzles") },
    );
  }

  return (
    <div className="admin-form-page">
      <h2>নতুন কুইজ তৈরি করো</h2>
      <form onSubmit={handleSubmit} className="admin-form quiz-create-form">
        <label>
          শিরোনাম
          <input value={title} onChange={(e) => setTitle(e.target.value)} required />
        </label>
        <label>
          Slug
          <div className="slug-input-row">
            <input value={slug} onChange={(e) => setSlug(e.target.value)} required />
            <button type="button" onClick={generateSlug} className="btn-secondary">
              তৈরি করো
            </button>
          </div>
        </label>
        <label>
          কঠিনতা
          <select value={difficultyLevel} onChange={(e) => setDifficultyLevel(e.target.value)}>
            <option value="easy">সহজ</option>
            <option value="medium">মাঝারি</option>
            <option value="hard">কঠিন</option>
          </select>
        </label>

        <h4>প্রশ্ন</h4>
        {questions.map((q, qIndex) => (
          <div key={qIndex} className="question-editor">
            <input
              value={q.question}
              onChange={(e) => updateQuestion(qIndex, "question", e.target.value)}
              placeholder={`প্রশ্ন ${qIndex + 1}`}
              required
            />
            {q.options.map((opt, oIndex) => (
              <div key={oIndex} className="option-editor-row">
                <input
                  type="radio"
                  name={`correct-${qIndex}`}
                  checked={q.correct_index === oIndex}
                  onChange={() => updateQuestion(qIndex, "correct_index", oIndex)}
                />
                <input
                  value={opt}
                  onChange={(e) => updateOption(qIndex, oIndex, e.target.value)}
                  placeholder={`অপশন ${oIndex + 1}`}
                  required
                />
              </div>
            ))}
            <button type="button" className="btn-secondary small-button" onClick={() => addOption(qIndex)}>
              + অপশন
            </button>
          </div>
        ))}
        <button type="button" className="btn-secondary" onClick={addQuestion}>
          + আরেকটা প্রশ্ন
        </button>

        {createMutation.isError && <p className="form-error">তৈরি করা যায়নি — slug হয়তো আগে থেকেই আছে।</p>}

        <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
          {createMutation.isPending ? "তৈরি হচ্ছে..." : "কুইজ প্রকাশ করো"}
        </button>
      </form>
    </div>
  );
}