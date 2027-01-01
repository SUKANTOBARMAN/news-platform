import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  createSyndicationPartner,
  createWireSource,
  listArticleSyndications,
  listSyndicationPartners,
  listWireIngestions,
  listWireSources,
  mapWireIngestion,
  rejectWireIngestion,
  simulateWireIngest,
  syncSyndicatedArticle,
  syndicateArticle,
} from "@/api/wireSyndication";

export function useWireSources() {
  return useQuery({ queryKey: ["wireSources"], queryFn: listWireSources });
}

export function useCreateWireSource() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ name, sourceType }: { name: string; sourceType: string }) =>
      createWireSource(name, sourceType),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["wireSources"] }),
  });
}

export function useWireIngestions(statusFilter?: string) {
  return useQuery({
    queryKey: ["wireIngestions", statusFilter],
    queryFn: () => listWireIngestions(statusFilter),
  });
}

export function useSimulateWireIngest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      sourceId,
      externalId,
      headline,
      body,
    }: {
      sourceId: number;
      externalId: string;
      headline: string;
      body: string;
    }) => simulateWireIngest(sourceId, externalId, headline, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["wireIngestions"] }),
  });
}

export function useMapWireIngestion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ ingestionId, articleId }: { ingestionId: number; articleId: number }) =>
      mapWireIngestion(ingestionId, articleId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["wireIngestions"] }),
  });
}

export function useRejectWireIngestion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ingestionId: number) => rejectWireIngestion(ingestionId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["wireIngestions"] }),
  });
}

export function useSyndicationPartners() {
  return useQuery({ queryKey: ["syndicationPartners"], queryFn: listSyndicationPartners });
}

export function useCreateSyndicationPartner() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      partnerName,
      contentDelayHours,
      revenueSharePercentage,
    }: {
      partnerName: string;
      contentDelayHours: number;
      revenueSharePercentage: number;
    }) => createSyndicationPartner(partnerName, contentDelayHours, revenueSharePercentage),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["syndicationPartners"] }),
  });
}

export function useArticleSyndications(articleId: number) {
  return useQuery({
    queryKey: ["syndications", articleId],
    queryFn: () => listArticleSyndications(articleId),
    enabled: !!articleId,
  });
}

export function useSyndicateArticle(articleId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (partnerId: number) => syndicateArticle(articleId, partnerId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["syndications", articleId] }),
  });
}

export function useSyncSyndicatedArticle(articleId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (syndicatedId: number) => syncSyndicatedArticle(syndicatedId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["syndications", articleId] }),
  });
}