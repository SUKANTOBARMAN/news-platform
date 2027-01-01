import { useState } from "react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";

/**
 * ছোট superscript মার্কার হিসেবে দেখা যায়, ক্লিক করলে একটা popover খোলে
 * যেখানে citation text ও (ঐচ্ছিক) URL সরাসরি ইনলাইনে এডিট করা যায় --
 * window.prompt() ব্যবহার করা হয়নি, ছবির caption-এর মতোই লাইভ-টাইপিং প্যাটার্ন।
 *
 * সততার নোট: সিকোয়েন্সিয়াল নাম্বারিং (১, ২, ৩...) এখনো নেই -- প্রতিটা
 * citation একই "†" মার্কার দেখায় (ডকুমেন্টে citation যোগ/মুছলে সব নাম্বার
 * পুনর্গণনা করা জটিল, তাই এই প্রথম পাসে বাদ দেওয়া হয়েছে)।
 */
export default function CitationView({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const { text, url } = node.attrs;
  const [isOpen, setIsOpen] = useState(!text); // নতুন insert করা হলে সরাসরি খোলা অবস্থায় শুরু হয়

  return (
    <NodeViewWrapper as="span" className="citation-nodeview">
      <button
        type="button"
        className="citation-marker"
        onClick={() => setIsOpen(!isOpen)}
        title={text || "ফুটনোট যোগ করো"}
      >
        †
      </button>

      {isOpen && (
        <span className="citation-popover" contentEditable={false}>
          <textarea
            value={text}
            onChange={(e) => updateAttributes({ text: e.target.value })}
            placeholder="উৎস/রেফারেন্স টেক্সট লেখো..."
            className="citation-textarea"
            rows={2}
            autoFocus
          />
          <input
            value={url}
            onChange={(e) => updateAttributes({ url: e.target.value })}
            placeholder="লিংক (ঐচ্ছিক)"
            className="citation-url-input"
          />
          <div className="citation-popover-actions">
            <button type="button" className="link-button admin-delete" onClick={deleteNode}>
              মুছে ফেলো
            </button>
            <button type="button" className="btn-secondary citation-done-btn" onClick={() => setIsOpen(false)}>
              হয়েছে
            </button>
          </div>
        </span>
      )}
    </NodeViewWrapper>
  );
}