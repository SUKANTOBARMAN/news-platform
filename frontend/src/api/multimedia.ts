import { apiClient } from "@/api/client";
import type { LiveEvent, Podcast, PodcastEpisode, AudioArticle } from "@/types";

// ── Public ──

export async function listPodcasts(): Promise<Podcast[]> {
  const { data } = await apiClient.get<Podcast[]>("/public/multimedia/podcasts");
  return data;
}

export async function getPodcastBySlug(slug: string): Promise<Podcast> {
  const { data } = await apiClient.get<Podcast>(`/public/multimedia/podcasts/${slug}`);
  return data;
}

export async function listEpisodes(podcastSlug: string): Promise<PodcastEpisode[]> {
  const { data } = await apiClient.get<PodcastEpisode[]>(
    `/public/multimedia/podcasts/${podcastSlug}/episodes`,
  );
  return data;
}

export async function listLiveEvents(statusFilter?: string): Promise<LiveEvent[]> {
  const { data } = await apiClient.get<LiveEvent[]>("/public/multimedia/live-events", {
    params: statusFilter ? { status_filter: statusFilter } : undefined,
  });
  return data;
}

export async function getLiveEventBySlug(slug: string): Promise<LiveEvent> {
  const { data } = await apiClient.get<LiveEvent>(`/public/multimedia/live-events/${slug}`);
  return data;
}

// ── Editorial ──

export async function createPodcast(title: string, slug: string, description?: string): Promise<Podcast> {
  const { data } = await apiClient.post<Podcast>("/editorial/multimedia/podcasts", {
    title,
    slug,
    description,
  });
  return data;
}

export async function addEpisode(
  podcastId: number,
  title: string,
  slug: string,
  episodeNumber?: number,
): Promise<PodcastEpisode> {
  const { data } = await apiClient.post<PodcastEpisode>(
    `/editorial/multimedia/podcasts/${podcastId}/episodes`,
    { title, slug, episode_number: episodeNumber },
  );
  return data;
}

export async function createLiveEvent(payload: {
  title: string;
  slug: string;
  primary_category_id: number;
  is_breaking?: boolean;
}): Promise<LiveEvent> {
  const { data } = await apiClient.post<LiveEvent>("/editorial/multimedia/live-events", payload);
  return data;
}

export async function startLiveEvent(eventId: number): Promise<LiveEvent> {
  const { data } = await apiClient.post<LiveEvent>(`/editorial/multimedia/live-events/${eventId}/start`);
  return data;
}

export async function endLiveEvent(eventId: number): Promise<LiveEvent> {
  const { data } = await apiClient.post<LiveEvent>(`/editorial/multimedia/live-events/${eventId}/end`);
  return data;
}

export async function postLiveUpdate(
  eventId: number,
  text: string,
  isBreaking = false,
): Promise<LiveEvent> {
  const { data } = await apiClient.post(`/editorial/multimedia/live-events/${eventId}/updates`, {
    content: { type: "text", text },
    is_breaking: isBreaking,
  });
  return data;
}


export async function requestAudioGeneration(articleId: number): Promise<AudioArticle> {
  const { data } = await apiClient.post<AudioArticle>(
    `/editorial/multimedia/articles/${articleId}/audio`,
  );
  return data;
}

export async function getArticleAudio(slug: string): Promise<AudioArticle> {
  const { data } = await apiClient.get<AudioArticle>(`/public/articles/${slug}/audio`);
  return data;
}