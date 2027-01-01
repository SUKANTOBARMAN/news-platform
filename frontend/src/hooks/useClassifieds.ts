import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import {
  createClassifiedAd,
  createClassifiedCategory,
  getClassifiedAd,
  listClassifiedAds,
  listClassifiedCategories,
  listMyClassifiedAds,
  type ClassifiedAdCreatePayload,
} from "@/api/classifieds";
import { uploadClassifiedCover } from "@/api/uploads";

export function useClassifiedCategories() {
  return useQuery({
    queryKey: ["classifiedCategories"],
    queryFn: listClassifiedCategories,
  });
}

export function useClassifiedAds(categoryId?: number) {
  return useQuery({
    queryKey: ["classifiedAds", categoryId],
    queryFn: () => listClassifiedAds(categoryId),
  });
}

export function useClassifiedAd(adId: number) {
  return useQuery({
    queryKey: ["classifiedAd", adId],
    queryFn: () => getClassifiedAd(adId),
    enabled: !!adId,
  });
}

export function useMyClassifiedAds() {
  const token = localStorage.getItem("access_token");
  return useQuery({
    queryKey: ["myClassifiedAds"],
    queryFn: listMyClassifiedAds,
    enabled: !!token,
  });
}

export function useCreateClassifiedAd() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: async ({ cover, ...payload }: ClassifiedAdCreatePayload & { cover?: File | null }) => {
      const ad = await createClassifiedAd(payload);
      if (cover) {
        try {
          return await uploadClassifiedCover(ad.id, cover);
        } catch {
          return ad;
        }
      }
      return ad;
    },
    onSuccess: (ad) => {
      queryClient.invalidateQueries({ queryKey: ["myClassifiedAds"] });
      queryClient.invalidateQueries({ queryKey: ["classifiedAds"] });
      navigate(`/classifieds/${ad.id}`);
    },
  });
}

export function useCreateClassifiedCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ name, slug }: { name: string; slug: string }) =>
      createClassifiedCategory(name, slug),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["classifiedCategories"] });
    },
  });
}