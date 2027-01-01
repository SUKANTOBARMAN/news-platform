import { useEffect, useMemo, useRef } from "react";

import { pickVariant, track, type HeadlineTest } from "@/lib/headlineTest";

/**
 * শিরোনাম দেখানোর হুক। পরীক্ষা না থাকলে আসল শিরোনামই ফেরে।
 * count=true (তালিকা-কার্ড): পর্দায় এলে "দেখা", চাপলে "ক্লিক" গোনে। count=false (লেখার পাতা): শুধু একই বিকল্প দেখায়।
 */
export function useHeadlineTest(headline: string, test: HeadlineTest | null | undefined, count = true) {
  const chosen = useMemo(() => (test ? pickVariant(test) : null), [test]);
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!test || !chosen || !count || !ref.current) return;
    const el = ref.current;
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) { track(test, chosen.key, "view"); io.disconnect(); }
    }, { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, [test, chosen, count]);

  return {
    text: chosen?.text ?? headline,
    ref,
    onClick: () => { if (test && chosen && count) track(test, chosen.key, "click"); },
  };
}
