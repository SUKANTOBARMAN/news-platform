import { useRef, useState } from "react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { ArrowLeft, ArrowRight, GripVertical, Plus, Trash2 } from "lucide-react";

import { uploadMedia } from "@/api/media";
import CaptionFields from "@/components/editor/nodeviews/CaptionFields";
import { getMediaUrl } from "@/lib/utils";
import "@/components/editor/nodeviews/nodeviews.css";

interface GalleryImage {
  url: string;
  alt: string;
  caption: string;
  credit: string;
}

/**
 * উপরে থাম্বনেইল গ্রিড; যে ছবি ক্লিক করা হয় তার ক্যাপশন/ক্রেডিট/alt-এর টেক্সটবক্স
 * নিচের প্যানেলে খোলে। প্রথম ছবিটাই পাবলিক পেজে বড় "প্রধান" ছবি হয়, তাই ক্রম বদলানোর
 * বাটন আছে। পুরো state node.attrs.images-এ থাকে, তাই ডকুমেন্ট JSON-এই সেভ হয়।
 */
export default function ImageGalleryView({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const images: GalleryImage[] = node.attrs.images ?? [];
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [selected, setSelected] = useState(0);

  const active = Math.min(selected, Math.max(images.length - 1, 0));
  const current = images[active];

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    try {
      const uploaded: GalleryImage[] = [];
      for (const file of Array.from(files)) {
        const asset = await uploadMedia(file);
        uploaded.push({ url: getMediaUrl(asset.file_path), alt: asset.alt_text ?? "", caption: "", credit: "" });
      }
      updateAttributes({ images: [...images, ...uploaded] });
      setSelected(images.length); // নতুন যোগ হওয়া প্রথম ছবি সিলেক্ট
    } catch {
      window.alert("একটা বা একাধিক ছবি আপলোড করা যায়নি।");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function updateCurrent(patch: Partial<GalleryImage>) {
    const updated = [...images];
    updated[active] = { ...updated[active], ...patch };
    updateAttributes({ images: updated });
  }

  function moveCurrent(direction: -1 | 1) {
    const target = active + direction;
    if (target < 0 || target >= images.length) return;
    const updated = [...images];
    [updated[active], updated[target]] = [updated[target], updated[active]];
    updateAttributes({ images: updated });
    setSelected(target);
  }

  function removeCurrent() {
    updateAttributes({ images: images.filter((_, i) => i !== active) });
    setSelected(Math.max(0, active - 1));
  }

  return (
    <NodeViewWrapper className="gal-nv">
      <div className="gal-nv-header" contentEditable={false}>
        <span className="img-nv-grip gal-nv-grip" data-drag-handle title="টেনে সরাও">
          <GripVertical size={16} />
        </span>
        <span className="gal-nv-title">ফটো গ্যালারি · {images.length.toLocaleString("bn-BD")}টি ছবি</span>
        <button type="button" className="gal-nv-delete-all" onClick={deleteNode}>
          গ্যালারি মুছো
        </button>
      </div>

      {images.length > 0 && (
        <div className="gal-nv-grid" contentEditable={false}>
          {images.map((img, i) => (
            <button
              key={`${img.url}-${i}`}
              type="button"
              className={`gal-nv-thumb ${i === active ? "gal-nv-thumb-active" : ""}`}
              onClick={() => setSelected(i)}
            >
              <img src={img.url} alt="" />
              {i === 0 && <span className="gal-nv-cover-badge">প্রধান</span>}
              <span className="gal-nv-index">{(i + 1).toLocaleString("bn-BD")}</span>
            </button>
          ))}

          <button
            type="button"
            className="gal-nv-add-tile"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
          >
            <Plus size={20} />
            <span>{isUploading ? "আপলোড হচ্ছে…" : "ছবি যোগ"}</span>
          </button>
        </div>
      )}

      {images.length === 0 && (
        <button
          type="button"
          className="gal-nv-empty"
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading}
          contentEditable={false}
        >
          <Plus size={22} />
          {isUploading ? "আপলোড হচ্ছে…" : "এক বা একাধিক ছবি বেছে নাও"}
        </button>
      )}

      {current && (
        <div className="gal-nv-editor" contentEditable={false}>
          <div className="gal-nv-editor-bar">
            <span className="gal-nv-editor-title">
              ছবি {(active + 1).toLocaleString("bn-BD")} / {images.length.toLocaleString("bn-BD")}
            </span>
            <div className="gal-nv-editor-actions">
              <button type="button" onClick={() => moveCurrent(-1)} disabled={active === 0} title="আগে সরাও">
                <ArrowLeft size={15} />
              </button>
              <button
                type="button"
                onClick={() => moveCurrent(1)}
                disabled={active === images.length - 1}
                title="পরে সরাও"
              >
                <ArrowRight size={15} />
              </button>
              <button type="button" onClick={removeCurrent} title="এই ছবি সরাও" className="gal-nv-danger">
                <Trash2 size={15} />
              </button>
            </div>
          </div>

          <CaptionFields
            key={active}
            caption={current.caption}
            credit={current.credit}
            alt={current.alt}
            onChange={(patch) => updateCurrent(patch)}
          />
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        style={{ display: "none" }}
        onChange={handleFileSelect}
      />
    </NodeViewWrapper>
  );
}