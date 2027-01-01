import { apiClient } from "@/api/client";
import type { ClassifiedAd, Event, Podcast, PodcastEpisode } from "@/types";

function form(file: File) {
  const fd = new FormData();
  fd.append("file", file);
  return fd;
}

const MULTIPART = { headers: { "Content-Type": undefined } };

export async function uploadPodcastCover(podcastId: number, file: File): Promise<Podcast> {
  const { data } = await apiClient.post<Podcast>(`/editorial/multimedia/podcasts/${podcastId}/cover`, form(file), MULTIPART);
  return data;
}

export async function uploadEpisodeAudio(episodeId: number, file: File): Promise<PodcastEpisode> {
  const { data } = await apiClient.post<PodcastEpisode>(`/editorial/multimedia/episodes/${episodeId}/audio`, form(file), MULTIPART);
  return data;
}

export async function uploadEventCover(eventId: number, file: File): Promise<Event> {
  const { data } = await apiClient.post<Event>(`/user/events/${eventId}/cover`, form(file), MULTIPART);
  return data;
}

export async function uploadClassifiedCover(adId: number, file: File): Promise<ClassifiedAd> {
  const { data } = await apiClient.post<ClassifiedAd>(`/user/classifieds/${adId}/cover`, form(file), MULTIPART);
  return data;
}
