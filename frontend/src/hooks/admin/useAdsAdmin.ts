import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  createAdCampaign,
  createAdZone,
  listAdCampaigns,
  listAdZones,
  recordSpend,
  type AdCampaignCreatePayload,
} from "@/api/ads";

export function useAdZones() {
  return useQuery({
    queryKey: ["admin", "adZones"],
    queryFn: listAdZones,
  });
}

export function useCreateAdZone() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      zoneName,
      slug,
      width,
      height,
    }: {
      zoneName: string;
      slug: string;
      width?: number;
      height?: number;
    }) => createAdZone(zoneName, slug, width, height),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "adZones"] });
    },
  });
}

export function useAdCampaigns() {
  return useQuery({
    queryKey: ["admin", "adCampaigns"],
    queryFn: listAdCampaigns,
  });
}

export function useCreateAdCampaign() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: AdCampaignCreatePayload) => createAdCampaign(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "adCampaigns"] });
    },
  });
}

export function useRecordSpend() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ campaignId, amount }: { campaignId: number; amount: number }) =>
      recordSpend(campaignId, amount),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "adCampaigns"] });
    },
  });
}