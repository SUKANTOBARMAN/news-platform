import { apiClient } from "@/api/client";
import type { MediaAsset } from "@/types";

export async function uploadMedia(
  file: File,
  altText?: string,
  caption?: string,
): Promise<MediaAsset> {
  const formData = new FormData();
  formData.append("file", file);

  const { data } = await apiClient.post<MediaAsset>("/editorial/media/upload", formData, {
    params: { alt_text: altText, caption },
    // গুরুত্বপূর্ণ: Content-Type explicitly undefined দিতে হবে, নাহলে apiClient-এর
    // ডিফল্ট "application/json" হেডার override করে ফেলে, ব্রাউজার তখন সঠিক
    // multipart/form-data boundary সেট করতে পারে না -- ফলে backend "empty file" পায়।
    headers: { "Content-Type": undefined },
  });
  return data;
}

export async function listMyMedia(): Promise<MediaAsset[]> {
  const { data } = await apiClient.get<MediaAsset[]>("/editorial/media/");
  return data;
}

export async function deleteMedia(mediaId: number): Promise<void> {
  await apiClient.delete(`/editorial/media/${mediaId}`);
}

export async function updateFocalPoint(mediaId: number, focalX: number, focalY: number): Promise<MediaAsset> {
  const { data } = await apiClient.patch<MediaAsset>(`/editorial/media/${mediaId}/focal-point`, {
    focal_x: focalX,
    focal_y: focalY,
  });
  return data;
}