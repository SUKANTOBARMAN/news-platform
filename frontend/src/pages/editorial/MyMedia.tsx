import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useDeleteMedia, useMyMedia } from "@/hooks/useMedia";
import { getMediaUrl } from "@/lib/utils";
import "@/pages/editorial/newsroom.css"

export default function MyMediaPage() {
  const { data: media, isLoading, isError } = useMyMedia();
  const deleteMutation = useDeleteMedia();

  function handleDelete(id: number) {
    if (window.confirm("এই ছবিটা কি সত্যিই ডিলিট করতে চাও?")) {
      deleteMutation.mutate(id);
    }
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div>
      <h2>আমার মিডিয়া লাইব্রেরি</h2>
      <div className="media-grid">
        {media?.map((asset) => (
          <div key={asset.id} className="media-item">
            <img src={getMediaUrl(asset.file_path)} alt={asset.alt_text ?? ""} />
            <p className="media-filename">{asset.original_filename}</p>
            <button className="link-button admin-delete" onClick={() => handleDelete(asset.id)}>
              ডিলিট
            </button>
          </div>
        ))}
      </div>
      {media?.length === 0 && <p>এখনো কোনো ছবি আপলোড করোনি।</p>}
    </div>
  );
}