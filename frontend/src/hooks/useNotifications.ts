import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { listMyNotifications, markAllNotificationsRead, markNotificationAsRead } from "@/api/marketing";

/**
 * প্রতি ৩০ সেকেন্ডে রিফ্রেশ হয় (refetchInterval) -- ছোট, হালকা polling
 * প্যাটার্ন। বাস্তব প্রোডাকশনে এটা WebSocket/SSE দিয়ে push করা হতো
 * (দেখো System Design নোট, Redis Pub/Sub অংশ), কিন্তু ফ্রন্টএন্ড scaffold-এ
 * সরল polling দিয়েই যথেষ্ট কাজ চলবে।
 */
export function useMyNotifications() {
  const token = localStorage.getItem("access_token");
  return useQuery({
    queryKey: ["notifications"],
    queryFn: () => listMyNotifications(),
    enabled: !!token,
    refetchInterval: 30_000,
  });
}

export function useMarkAsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (notificationId: number) => markNotificationAsRead(notificationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

export function useMarkAllAsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });
}
