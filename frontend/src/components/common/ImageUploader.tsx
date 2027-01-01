import { useRef, useState } from "react";

import { useUploadMedia } from "@/hooks/useMedia";
// import { getMediaUrl } from "@/lib/utils";
import type { MediaAsset } from "@/types";

interface ImageUploaderProps {
  onUploaded: (asset: MediaAsset) => void;
}

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_SIZE_MB = 10;

export default function ImageUploader({ onUploaded }: ImageUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadMutation = useUploadMedia();

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [altText, setAltText] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setValidationError("শুধু JPEG, PNG, WebP অথবা GIF ফাইল আপলোড করা যাবে।");
      return;
    }
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      setValidationError(`ফাইল সাইজ ${MAX_SIZE_MB}MB-এর বেশি হতে পারবে না।`);
      return;
    }

    setValidationError(null);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  function handleUpload() {
    if (!selectedFile) return;
    uploadMutation.mutate(
      { file: selectedFile, altText: altText || undefined },
      {
        onSuccess: (asset) => {
          onUploaded(asset);
          setSelectedFile(null);
          setPreviewUrl(null);
          setAltText("");
          if (fileInputRef.current) fileInputRef.current.value = "";
        },
      },
    );
  }

  return (
    <div className="image-uploader">
      <input
        ref={fileInputRef}
        type="file"
        accept={ALLOWED_TYPES.join(",")}
        onChange={handleFileSelect}
      />

      {validationError && <p className="form-error">{validationError}</p>}

      {previewUrl && (
        <div className="image-preview">
          <img src={previewUrl} alt="প্রিভিউ" />
          <input
            value={altText}
            onChange={(e) => setAltText(e.target.value)}
            placeholder="Alt text (অ্যাক্সেসিবিলিটির জন্য)"
          />
          <button
            type="button"
            className="btn-primary"
            onClick={handleUpload}
            disabled={uploadMutation.isPending}
          >
            {uploadMutation.isPending ? "আপলোড হচ্ছে..." : "আপলোড করো"}
          </button>
        </div>
      )}

      {uploadMutation.isError && <p className="form-error">আপলোড ব্যর্থ হয়েছে, আবার চেষ্টা করো।</p>}
    </div>
  );
}