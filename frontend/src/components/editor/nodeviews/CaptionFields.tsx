import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

const MAX_CAPTION = 250;

interface CaptionFieldsProps {
  caption: string;
  credit: string;
  alt: string;
  onChange: (patch: Partial<{ caption: string; credit: string; alt: string }>) => void;
  /** সদ্য বসানো ছবির ক্ষেত্রে true -- মাউন্টের সময় কার্সর ক্যাপশন বক্সে যায় */
  autoFocus?: boolean;
  onAutoFocused?: () => void;
}

export default function CaptionFields({
  caption,
  credit,
  alt,
  onChange,
  autoFocus,
  onAutoFocused,
}: CaptionFieldsProps) {
  const captionRef = useRef<HTMLTextAreaElement>(null);
  const [altOpen, setAltOpen] = useState(Boolean(alt));

  // লেখার সাথে সাথে বক্সের উচ্চতা বাড়ে
  useLayoutEffect(() => {
    const el = captionRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [caption]);

  useEffect(() => {
    if (autoFocus) {
      captionRef.current?.focus();
      onAutoFocused?.();
    }
    // শুধু মাউন্টের সময় একবার
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const remaining = MAX_CAPTION - caption.length;

  return (
    <div className="cf-root" contentEditable={false}>
      <div className="cf-label-row">
        <label className="cf-label">ক্যাপশন</label>
        <span className={`cf-counter ${remaining < 30 ? "cf-counter-warn" : ""}`}>
          {caption.length.toLocaleString("bn-BD")}/{MAX_CAPTION.toLocaleString("bn-BD")}
        </span>
      </div>

      <textarea
        ref={captionRef}
        className="cf-caption-box"
        value={caption}
        maxLength={MAX_CAPTION}
        rows={1}
        placeholder="ছবির নিচে যা দেখা যাবে তা এখানে লিখুন…"
        onChange={(e) => onChange({ caption: e.target.value })}
      />

      <div className="cf-credit-row">
        <span className="cf-credit-prefix">ছবি:</span>
        <input
          className="cf-credit-input"
          value={credit}
          placeholder="ফটোগ্রাফার বা সংস্থার নাম (যেমন: এএফপি)"
          onChange={(e) => onChange({ credit: e.target.value })}
        />
      </div>

      <button type="button" className="cf-alt-toggle" onClick={() => setAltOpen(!altOpen)}>
        <ChevronDown size={13} className={altOpen ? "cf-alt-chevron-open" : ""} />
        Alt text (SEO ও স্ক্রিন-রিডারের জন্য)
        {!alt && <span className="cf-alt-empty-dot" title="এখনো খালি" />}
      </button>

      {altOpen && (
        <input
          className="cf-alt-input"
          value={alt}
          placeholder="ছবিতে কী আছে তার সংক্ষিপ্ত বর্ণনা"
          onChange={(e) => onChange({ alt: e.target.value })}
        />
      )}
    </div>
  );
}