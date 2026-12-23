// import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

// import {
//   createTopic,
//   listTopics,
//   type TopicCreatePayload,
// } from "@/api/taxonomy";

// export function useTopics(trendingOnly = false) {
//   return useQuery({
//     queryKey: ["topics", { trendingOnly }],
//     queryFn: () => listTopics(trendingOnly),
//   });
// }

// export function useCreateTopic() {
//   const queryClient = useQueryClient();
//   return useMutation({
//     mutationFn: (payload: TopicCreatePayload) => createTopic(payload),
//     onSuccess: () => {
//       queryClient.invalidateQueries({ queryKey: ["topics"] });
//     },
//   });
// }