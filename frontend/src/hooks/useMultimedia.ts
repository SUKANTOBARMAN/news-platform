import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import { uploadEpisodeAudio, uploadPodcastCover } from "@/api/uploads";
import {
  addEpisode,
  createLiveEvent,
  createPodcast,
  endLiveEvent,
  getLiveEventBySlug,
  getPodcastBySlug,
  listEpisodes,
  listLiveEvents,
  listPodcasts,
  postLiveUpdate,
  startLiveEvent,
} from "@/api/multimedia";

// ── Podcasts ──

export function usePodcasts() {
  return useQuery({ queryKey: ["podcasts"], queryFn: listPodcasts });
}

export function usePodcast(slug: string) {
  return useQuery({
    queryKey: ["podcast", slug],
    queryFn: () => getPodcastBySlug(slug),
    enabled: !!slug,
  });
}

export function useEpisodes(podcastSlug: string) {
  return useQuery({
    queryKey: ["episodes", podcastSlug],
    queryFn: () => listEpisodes(podcastSlug),
    enabled: !!podcastSlug,
  });
}

export function useCreatePodcast() {
  const navigate = useNavigate();
  return useMutation({
    mutationFn: async ({ title, slug, description, cover }: { title: string; slug: string; description?: string; cover?: File | null }) => {
      const podcast = await createPodcast(title, slug, description);
      if (cover) {
        try {
          return await uploadPodcastCover(podcast.id, cover);
        } catch {
          return podcast;
        }
      }
      return podcast;
    },
    onSuccess: (podcast) => {
      navigate(`/podcasts/${podcast.slug}/manage`);
    },
  });
}

export function useAddEpisode(podcastId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      title,
      slug,
      episodeNumber,
    }: {
      title: string;
      slug: string;
      episodeNumber?: number;
    }) => addEpisode(podcastId, title, slug, episodeNumber),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["episodes"] });
    },
  });
}

// ── Live Events ──

/**
 * status_filter না দিয়ে সব ইভেন্ট আনা হচ্ছে -- refetchInterval দিয়ে প্রতি
 * ১৫ সেকেন্ডে রিফ্রেশ হয় যাতে upcoming → live ট্রানজিশন দ্রুত ধরা পড়ে।
 */
export function useLiveEvents() {
  return useQuery({
    queryKey: ["liveEvents"],
    queryFn: () => listLiveEvents(),
    refetchInterval: 15_000,
  });
}

/**
 * এটাই আসল "লাইভ" অভিজ্ঞতা তৈরি করে -- প্রতি ৫ সেকেন্ডে নতুন আপডেট আছে
 * কিনা চেক করে। বাস্তব প্রোডাকশনে WebSocket/Redis Pub-Sub দিয়ে push করা
 * হতো (দেখো System Design নোট), কিন্তু polling দিয়েও যথেষ্ট ভালো UX পাওয়া যায়।
 */
export function useLiveEvent(slug: string) {
  return useQuery({
    queryKey: ["liveEvent", slug],
    queryFn: () => getLiveEventBySlug(slug),
    enabled: !!slug,
    refetchInterval: (query) => (query.state.data?.status === "live" ? 5_000 : false),
  });
}

export function useCreateLiveEvent() {
  const navigate = useNavigate();
  return useMutation({
    mutationFn: createLiveEvent,
    onSuccess: (event) => {
      navigate(`/live/${event.slug}/control`);
    },
  });
}

export function useStartLiveEvent(eventId: number, slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => startLiveEvent(eventId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["liveEvent", slug] });
    },
  });
}

export function useEndLiveEvent(eventId: number, slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => endLiveEvent(eventId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["liveEvent", slug] });
    },
  });
}

export function usePostLiveUpdate(eventId: number, slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ text, isBreaking }: { text: string; isBreaking?: boolean }) =>
      postLiveUpdate(eventId, text, isBreaking),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["liveEvent", slug] });
    },
  });
}


import { getArticleAudio, requestAudioGeneration } from "@/api/multimedia";

export function useArticleAudio(slug: string) {
  return useQuery({
    queryKey: ["articleAudio", slug],
    queryFn: () => getArticleAudio(slug),
    enabled: !!slug,
    retry: false,
  });
}

export function useRequestAudio(articleId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => requestAudioGeneration(articleId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["articleAudio"] });
    },
  });
}
export function useUploadEpisodeAudio(podcastSlug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ episodeId, file }: { episodeId: number; file: File }) => uploadEpisodeAudio(episodeId, file),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["episodes", podcastSlug] }),
  });
}

export function useUploadPodcastCover(podcastSlug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ podcastId, file }: { podcastId: number; file: File }) => uploadPodcastCover(podcastId, file),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["podcast", podcastSlug] }),
  });
}
