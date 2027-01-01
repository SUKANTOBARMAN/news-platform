import { useRef, useState } from "react";

import { updateFocalPoint } from "@/api/media";
import type { MediaAsset } from "@/types";

interface FocalPointPickerProps {
  asset: MediaAsset;
  imageUrl: string;
  onSaved: (focalX: number, focalY: number) => void;
}

/**
 * ছবিতে ক্লিক করলে সেই বিন্দুতে ক্রসহেয়ার বসে ও focal point সেভ হয় --
 * object-position: {x}% {y}% CSS দিয়ে যেকোনো aspect-ratio-তে অটো-ক্রপ
 * হওয়ার সময় এই বিন্দু (যেমন মানুষের মুখ) সবসময় visible থাকে।
 */
export default function FocalPointPicker({ asset, imageUrl, onSaved }: FocalPointPickerProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [focalX, setFocalX] = useState(asset.focal_x);
  const [focalY, setFocalY] = useState(asset.focal_y);
  const [isSaving, setIsSaving] = useState(false);

  async function handleClick(e: React.MouseEvent<HTMLDivElement>) {
    const container = e.currentTarget;
    const rect = container.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);
    setFocalX(x);
    setFocalY(y);

    setIsSaving(true);
    try {
      await updateFocalPoint(asset.id, x, y);
      onSaved(x, y);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="focal-point-picker">
      <p className="focal-point-hint">
        ছবির যেই অংশটা (যেমন মুখ) সবসময় দেখা যাওয়া দরকার, সেখানে ক্লিক করো।
      </p>
      <div className="focal-point-image-wrap" onClick={handleClick}>
        <img ref={imgRef} src={imageUrl} alt="" className="focal-point-image" />
        <div
          className="focal-point-crosshair"
          style={{ left: `${focalX}%`, top: `${focalY}%` }}
        />
      </div>
      {isSaving && <span className="autosave-indicator autosave-saving">সেভ হচ্ছে...</span>}

      <div className="focal-point-preview-row">
        <div className="focal-preview-box focal-preview-wide">
          <img src={imageUrl} alt="" style={{ objectPosition: `${focalX}% ${focalY}%` }} />
          <span>ওয়াইড (হিরো)</span>
        </div>
        <div className="focal-preview-box focal-preview-square">
          <img src={imageUrl} alt="" style={{ objectPosition: `${focalX}% ${focalY}%` }} />
          <span>স্কয়ার (থাম্বনেইল)</span>
        </div>
      </div>
    </div>
  );
}