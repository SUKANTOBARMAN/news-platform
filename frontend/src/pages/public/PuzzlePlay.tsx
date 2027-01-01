import { useState } from "react";
import { useParams } from "react-router-dom";
import "@/pages/public/misc.css"
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useCurrentUser } from "@/hooks/useAuth";
import { usePuzzle, useSubmitPuzzle } from "@/hooks/usePuzzles";

export default function PuzzlePlayPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data: puzzle, isLoading, isError } = usePuzzle(slug ?? "");
  const { data: currentUser } = useCurrentUser();
  const submitMutation = useSubmitPuzzle(puzzle?.id ?? 0);

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);

  function selectAnswer(optionIndex: number) {
    const updated = [...answers];
    updated[currentQuestionIndex] = optionIndex;
    setAnswers(updated);
  }

  function handleNext() {
    if (puzzle && currentQuestionIndex < puzzle.questions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    }
  }

  function handleSubmit() {
    submitMutation.mutate(answers);
  }

  if (isLoading) return <Loading />;
  if (isError || !puzzle) return <ErrorMessage message="কুইজ পাওয়া যায়নি।" />;

  if (submitMutation.isSuccess) {
    const session = submitMutation.data;
    return (
      <div className="puzzle-result">
        <h2>🎉 সম্পন্ন হয়েছে!</h2>
        <p className="puzzle-score">তোমার স্কোর: {session.score}%</p>
        <p>
          {puzzle.questions.length} টা প্রশ্নের মধ্যে তুমি{" "}
          {Math.round((puzzle.questions.length * (session.score ?? 0)) / 100)} টার সঠিক উত্তর দিয়েছ।
        </p>
      </div>
    );
  }

  if (!currentUser) {
    return <ErrorMessage message="কুইজ খেলতে লগইন করতে হবে।" />;
  }

  const currentQuestion = puzzle.questions[currentQuestionIndex];
  const isLastQuestion = currentQuestionIndex === puzzle.questions.length - 1;
  const hasAnsweredCurrent = answers[currentQuestionIndex] !== undefined;
  const allAnswered = answers.length === puzzle.questions.length && !answers.includes(undefined as unknown as number);

  return (
    <div className="puzzle-play">
      <h2>{puzzle.title}</h2>
      <p className="puzzle-progress">
        প্রশ্ন {currentQuestionIndex + 1} / {puzzle.questions.length}
      </p>

      <div className="puzzle-question-card">
        <h3>{currentQuestion.question}</h3>
        <div className="puzzle-options">
          {currentQuestion.options.map((option, i) => (
            <button
              key={i}
              className={`puzzle-option-button ${answers[currentQuestionIndex] === i ? "option-selected" : ""}`}
              onClick={() => selectAnswer(i)}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <div className="puzzle-navigation">
        {!isLastQuestion && (
          <button className="btn-primary" onClick={handleNext} disabled={!hasAnsweredCurrent}>
            পরের প্রশ্ন →
          </button>
        )}
        {isLastQuestion && (
          <button
            className="btn-primary"
            onClick={handleSubmit}
            disabled={!allAnswered || submitMutation.isPending}
          >
            {submitMutation.isPending ? "জমা হচ্ছে..." : "উত্তর জমা দাও"}
          </button>
        )}
      </div>
    </div>
  );
}