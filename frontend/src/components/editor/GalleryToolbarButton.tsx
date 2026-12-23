import { useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { Images } from "lucide-react";

import { uploadMedia } from "@/api/media";
import { getMediaUrl } from "@/lib/utils";

interface GalleryToolbarButtonProps {
  editor: Editor;
}

/**
 * ক্লিক করলে ফাইল পিকার খোলে (একাধিক ছবি সিলেক্ট করা যায়), সব আপলোড শেষে
 * একটা imageGallery নোড বসিয়ে দেয় -- তারপর ইউজার নোডের ভেতরেই আরও ছবি
 * যোগ/মুছতে ও ক্যাপশন এডিট করতে পারে (ImageGalleryView.tsx দেখো)।
 */
export default function GalleryToolbarButton({ editor }: GalleryToolbarButtonProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    try {
      const uploaded = [];
      for (const file of Array.from(files)) {
        const asset = await uploadMedia(file);
        uploaded.push({ url: getMediaUrl(asset.file_path), alt: "", caption: "", credit: "" });
      }
      editor.chain().focus().insertContent({ type: "imageGallery", attrs: { images: uploaded } }).run();
    } catch {
      window.alert("গ্যালারির ছবি আপলোড করা যায়নি।");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        style={{ display: "none" }}
        onChange={handleFileSelect}
      />
      <button
        type="button"
        className="icon-btn"
        onClick={() => fileInputRef.current?.click()}
        disabled={isUploading}
        title="ছবির গ্যালারি যোগ করো (একাধিক ছবি)"
      >
        <Images size={16} />
      </button>
    </>
  );
}