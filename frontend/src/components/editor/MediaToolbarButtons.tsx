import { useRef, useState } from "react";
import type { Editor } from "@tiptap/react";

import { uploadMedia } from "@/api/media";
import { getMediaUrl } from "@/lib/utils";

interface MediaToolbarButtonsProps {
  editor: Editor;
}

/**
 * ছবি আপলোডের পর সরাসরি এডিটরে বসে যায়, কোনো popup ছাড়া। কার্সর সাথে সাথে
 * ছবির নিচের ক্যাপশন বক্সে চলে যায় (autoFocusCaption), ক্রেডিট ও alt সেখানেই লেখা যায়।
 * FixedToolbar-এর ছবি বাটন id="rte-image-upload-trigger" দিয়ে এই ইনপুট চালু করে।
 */
export default function MediaToolbarButtons({ editor }: MediaToolbarButtonsProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [, setIsUploading] = useState(false);

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const asset = await uploadMedia(file);
      editor
        .chain()
        .focus()
        .insertContent({
          type: "articleImage",
          attrs: {
            src: getMediaUrl(asset.file_path),
            alt: asset.alt_text ?? "",
            caption: "",
            credit: "",
            autoFocusCaption: true,
          },
        } as never)
        .run();
    } catch {
      window.alert("ছবি আপলোড করা যায়নি।");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  return (
    <input
      id="rte-image-upload-trigger"
      ref={fileInputRef}
      type="file"
      accept="image/*"
      style={{ display: "none" }}
      onChange={handleImageUpload}
    />
  );
}