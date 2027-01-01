import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { deleteMedia, listMyMedia, uploadMedia } from "@/api/media";

export function useMyMedia() {
  const token = localStorage.getItem("access_token");
  return useQuery({
    queryKey: ["myMedia"],
    queryFn: listMyMedia,
    enabled: !!token,
  });
}

export function useUploadMedia() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ file, altText, caption }: { file: File; altText?: string; caption?: string }) =>
      uploadMedia(file, altText, caption),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["myMedia"] });
    },
  });
}

export function useDeleteMedia() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (mediaId: number) => deleteMedia(mediaId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["myMedia"] });
    },
  });
}