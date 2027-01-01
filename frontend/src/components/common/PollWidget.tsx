import { useState } from "react";

import { useCurrentUser } from "@/hooks/useAuth";
import { useVotePoll } from "@/hooks/usePolls";
import type { Poll } from "@/types";

interface PollWidgetProps {
  poll: Poll;
}

/**
 * ভোট দেওয়ার পর কে কোন অপশনে ভোট দিয়েছে backend response-এ জানানো হয় না
 * (শুধু আপডেটেড কাউন্ট আসে) -- তাই "already voted" অবস্থা ট্র্যাক করতে
 * ব্রাউজারের sessionStorage ব্যবহার করা হচ্ছে (per-tab, ইচ্ছাকৃতভাবে
 * localStorage না -- ভোট দেওয়ার পর রেজাল্ট একবার সেশনে দেখানোর জন্যই যথেষ্ট)।
 */
export default function PollWidget({ poll }: PollWidgetProps) {
  const { data: currentUser } = useCurrentUser();
  const voteMutation = useVotePoll(poll.id);

  const storageKey = `poll_voted_${poll.id}`;
  const [hasVoted, setHasVoted] = useState(() => sessionStorage.getItem(storageKey) === "true");

  function handleVote(optionId: number) {
    voteMutation.mutate(optionId, {
      onSuccess: () => {
        sessionStorage.setItem(storageKey, "true");
        setHasVoted(true);
      },
    });
  }

  const showResults = hasVoted || voteMutation.isSuccess;

  return (
    <div className="poll-widget">
      <h4 className="poll-question">📊 {poll.question}</h4>

      {!currentUser && !showResults && (
        <p className="login-prompt">
          ভোট দিতে <a href="/login">লগইন করো</a>
        </p>
      )}

      <div className="poll-options">
        {poll.options.map((option) => {
          const percentage =
            poll.total_votes > 0 ? Math.round((option.vote_count / poll.total_votes) * 100) : 0;

          if (showResults) {
            return (
              <div key={option.id} className="poll-result-bar">
                <div className="poll-result-label">
                  <span>{option.option_text}</span>
                  <span>{percentage}%</span>
                </div>
                <div className="poll-result-track">
                  <div className="poll-result-fill" style={{ width: `${percentage}%` }} />
                </div>
              </div>
            );
          }

          return (
            <button
              key={option.id}
              className="poll-option-button"
              onClick={() => handleVote(option.id)}
              disabled={!currentUser || voteMutation.isPending}
            >
              {option.option_text}
            </button>
          );
        })}
      </div>

      {voteMutation.isError && (
        <p className="form-error">ভোট দেওয়া যায়নি — তুমি হয়তো আগেই ভোট দিয়েছ।</p>
      )}

      <p className="poll-total-votes">মোট {poll.total_votes} জন ভোট দিয়েছেন</p>
    </div>
  );
}