import { Link } from "react-router-dom";
import "@/pages/public/misc.css"
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { usePuzzles } from "@/hooks/usePuzzles";

export default function PuzzlesListPage() {
  const { data: puzzles, isLoading, isError } = usePuzzles();

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div>
      <h2>কুইজ ও পাজল</h2>
      <div className="puzzle-grid">
        {puzzles?.map((puzzle) => (
          <Link key={puzzle.id} to={`/puzzles/${puzzle.slug}`} className="puzzle-card">
            <div className="puzzle-icon">🧩</div>
            <h3>{puzzle.title}</h3>
            <div className="puzzle-meta">
              <span className={`difficulty-badge difficulty-${puzzle.difficulty_level}`}>
                {puzzle.difficulty_level}
              </span>
              {puzzle.estimated_minutes && <span>~{puzzle.estimated_minutes} মিনিট</span>}
            </div>
          </Link>
        ))}
      </div>
      {puzzles?.length === 0 && <p>এখনো কোনো কুইজ তৈরি করা হয়নি।</p>}
    </div>
  );
}