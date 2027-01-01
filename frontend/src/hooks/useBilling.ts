import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  cancelSubscription,
  checkInstitutionalAccess,
  getMySubscription,
  listMySubscriptionEvents,
  listMyTransactions,
  listPlans,
  subscribe,
} from "@/api/billing";

export function usePlans() {
  return useQuery({ queryKey: ["plans"], queryFn: listPlans });
}

export function useMySubscription() {
  const token = localStorage.getItem("access_token");
  return useQuery({
    queryKey: ["mySubscription"],
    queryFn: getMySubscription,
    enabled: !!token,
    retry: false,
  });
}

export function useSubscribe() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ planId, sourceArticleId }: { planId: number; sourceArticleId?: number }) =>
      subscribe(planId, sourceArticleId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mySubscription"] });
    },
  });
}

export function useCancelSubscription() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: cancelSubscription,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mySubscription"] });
    },
  });
}

export function useMyTransactions() {
  const token = localStorage.getItem("access_token");
  return useQuery({
    queryKey: ["myTransactions"],
    queryFn: listMyTransactions,
    enabled: !!token,
  });
}

export function useMySubscriptionEvents() {
  const token = localStorage.getItem("access_token");
  return useQuery({
    queryKey: ["mySubscriptionEvents"],
    queryFn: listMySubscriptionEvents,
    enabled: !!token,
  });
}

export function useCheckInstitutionalAccess() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (email: string) => checkInstitutionalAccess(email),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mySubscription"] });
    },
  });
}