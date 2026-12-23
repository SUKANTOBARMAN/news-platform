import { useRef, useState } from "react";

import FocalPointPicker from "@/components/editor/FocalPointPicker";
import { useMyMedia, useUploadMedia } from "@/hooks/useMedia";
import { getMediaUrl } from "@/lib/utils";
import type { MediaAsset } from "@/types";

interface FeaturedImageSelectorProps {
  selectedAssetId: number | null;
  onSelect: (asset: MediaAsset | null) => void;
}

export default function FeaturedImageSelector({ selectedAssetId, onSelect }: FeaturedImageSelectorProps) {
  const { data: myMedia } = useMyMedia();
  const uploadMutation = useUploadMedia();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [showFocalPicker, setShowFocalPicker] = useState(false);

  const selectedAsset = myMedia?.find((m) => m.id === selectedAssetId);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    uploadMutation.mutate(
      { file },
      {
        onSuccess: (asset) => {
          onSelect(asset);
          setShowPicker(false);
        },
      },
    );
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  return (
    <div className="featured-image-selector">
      <p className="sidebar-panel-label">ফিচার্ড ইমেজ</p>

      {selectedAsset ? (
        <>
          <div className="featured-image-preview">
            <img
              src={getMediaUrl(selectedAsset.file_path)}
              alt={selectedAsset.alt_text ?? ""}
              style={{ objectPosition: `${selectedAsset.focal_x}% ${selectedAsset.focal_y}%` }}
            />
            <div className="featured-image-actions">
              <button type="button" className="link-button" onClick={() => setShowFocalPicker(!showFocalPicker)}>
                {showFocalPicker ? "বন্ধ করো" : "ফোকাস পয়েন্ট সেট করো"}
              </button>
              <button type="button" className="link-button" onClick={() => onSelect(null)}>
                সরিয়ে ফেলো
              </button>
            </div>
          </div>

          {showFocalPicker && (
            <FocalPointPicker
              asset={selectedAsset}
              imageUrl={getMediaUrl(selectedAsset.file_path)}
              onSaved={() => {}}
            />
          )}
        </>
      ) : (
        <button type="button" className="featured-image-placeholder" onClick={() => setShowPicker(!showPicker)}>
          + ফিচার্ড ইমেজ বেছে নাও
        </button>
      )}

      {showPicker && (
        <div className="featured-image-picker">
          <input ref={fileInputRef} type="file" accept="image/*" onChange={handleUpload} />
          {uploadMutation.isPending && <p>আপলোড হচ্ছে...</p>}

          {myMedia && myMedia.length > 0 && (
            <>
              <p className="picker-divider">অথবা লাইব্রেরি থেকে বেছে নাও</p>
              <div className="media-picker-grid">
                {myMedia.map((asset) => (
                  <button
                    key={asset.id}
                    type="button"
                    className="media-picker-item"
                    onClick={() => {
                      onSelect(asset);
                      setShowPicker(false);
                    }}
                  >
                    <img src={getMediaUrl(asset.file_path)} alt={asset.alt_text ?? ""} />
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}