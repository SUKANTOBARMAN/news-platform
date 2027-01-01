import { apiClient } from "@/api/client";

export interface TranscribeStatus {
  available: boolean; provider: string; max_mb: number; max_minutes: number; daily_limit: number;
  audio_keep_days: number; text_keep_days: number; external: boolean;
}
export interface Segment { start: number; end: number; text: string; speaker?: string }
export interface TranscribeJob {
  id: number; filename: string; language: string; status: "queued" | "processing" | "done" | "failed";
  progress: number; duration_sec: number | null; error: string | null; created_at: string | null;
  has_audio: boolean; delete_after: string | null; text?: string | null; segments?: Segment[];
}

export const transcribeStatus = async () => (await apiClient.get<TranscribeStatus>("/editorial/transcriptions/status")).data;
export const listTranscriptions = async () => (await apiClient.get<TranscribeJob[]>("/editorial/transcriptions")).data;
export const getTranscription = async (id: number) => (await apiClient.get<TranscribeJob>(`/editorial/transcriptions/${id}`)).data;
export const deleteTranscription = async (id: number) => { await apiClient.delete(`/editorial/transcriptions/${id}`); };
export const saveTranscription = async (id: number, segments: Segment[]) =>
  (await apiClient.patch<TranscribeJob>(`/editorial/transcriptions/${id}`, { segments })).data;
export async function uploadAudio(file: File, language: string, onProgress?: (p: number) => void) {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("language", language);
  const { data } = await apiClient.post<TranscribeJob>("/editorial/transcriptions", fd, {
    headers: { "Content-Type": undefined }, // ব্রাউজার নিজে multipart boundary বসাবে
    onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)),
  });
  return data;
}
export async function fetchAudioUrl(id: number): Promise<string> {
  const { data } = await apiClient.get(`/editorial/transcriptions/${id}/audio`, { responseType: "blob" });
  return URL.createObjectURL(data);
}
