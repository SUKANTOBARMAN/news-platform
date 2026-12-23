import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { createPoll, getArticlePoll, getPoll, votePoll, type PollCreatePayload } from "@/api/marketing";

export function usePoll(pollId: number) {
  return useQuery({
    queryKey: ["poll", pollId],
    queryFn: () => getPoll(pollId),
    enabled: !!pollId,
  });
}

/**
 * enabled: article থাকলেই query চলে, কিন্তু 404 (পোল নেই) হলে retry করে না --
 * বেশিরভাগ আর্টিকেলেই পোল থাকবে না, তাই বারবার চেষ্টা করা অপ্রয়োজনীয়।
 */
export function useArticlePoll(articleId: number) {
  return useQuery({
    queryKey: ["articlePoll", articleId],
    queryFn: () => getArticlePoll(articleId),
    enabled: !!articleId,
    retry: false,
    // 404 আর্টিকেলে পোল না-থাকার স্বাভাবিক অবস্থা -- global error toast/logger
    // থাকলে সেখানে এই query-র এরর দেখানো এড়াতে throwOnError: false রাখা হলো।
    throwOnError: false,
  });
}

export function useVotePoll(pollId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (pollOptionId: number) => votePoll(pollId, pollOptionId),
    onSuccess: (updatedPoll) => {
      queryClient.setQueryData(["poll", pollId], updatedPoll);
      queryClient.invalidateQueries({ queryKey: ["articlePoll"] });
    },
  });
}

export function useCreatePoll() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: PollCreatePayload) => createPoll(payload),
    onSuccess: (poll) => {
      if (poll.article_id) {
        queryClient.invalidateQueries({ queryKey: ["articlePoll", poll.article_id] });
      }
    },
  });
}