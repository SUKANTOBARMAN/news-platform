import { useEffect, useState } from "react";

/** পাতার ওপরে সরু লাল বার — আর্টিকেল কতটা পড়া হলো তা দেখায় */
export default function ReadingProgress({ targetSelector = ".article-body" }: { targetSelector?: string }) {
  const [pct, setPct] = useState(0);

  useEffect(() => {
    function update() {
      const el = document.querySelector(targetSelector);
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const total = rect.height - window.innerHeight * 0.5;
      const done = -rect.top + window.innerHeight * 0.3;
      setPct(total <= 0 ? 0 : Math.min(100, Math.max(0, (done / total) * 100)));
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [targetSelector]);

  return (
    <div className="np-progress" style={{ position: "fixed", top: 0, left: 0, right: 0, height: 3, zIndex: 100, pointerEvents: "none" }} role="progressbar" aria-label="পড়ার অগ্রগতি" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
      <div className="np-progress-bar" style={{ width: `${pct}%` }} />
    </div>
  );
}
