import { useReaction } from "@/hooks/useEngagement";
import { REACTION_EMOJIS, type ReactionType } from "@/types";

interface ReactionBarProps {
  articleId: number;
}

export default function ReactionBar({ articleId }: ReactionBarProps) {
  const { add } = useReaction(articleId);

  function handleClick(type: ReactionType) {
    add.mutate(type);
  }

  return (
    <div className="reaction-bar">
      <span className="reaction-label">কেমন লাগলো?</span>
      {(Object.keys(REACTION_EMOJIS) as ReactionType[]).map((type) => (
        <button
          key={type}
          className="reaction-button"
          onClick={() => handleClick(type)}
          disabled={add.isPending}
          title={type}
        >
          {REACTION_EMOJIS[type]}
        </button>
      ))}
      {add.isSuccess && <span className="reaction-thanks">ধন্যবাদ!</span>}
    </div>
  );
}