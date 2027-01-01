import { useEffect, useState } from "react";
import { Link2, MessageCircle, Printer } from "lucide-react";

const SIZES = [1, 1.1, 1.2, 1.35, 1.5]; // rem — ডিফল্ট ইনডেক্স ২ (১.২rem)
const STORAGE_KEY = "article_font_step";

function readStep(): number {
  try {
    const v = Number(localStorage.getItem(STORAGE_KEY));
    return Number.isInteger(v) && v >= 0 && v < SIZES.length ? v : 2;
  } catch {
    return 2;
  }
}

/** ফন্ট-সাইজ বাড়ানো/কমানো + শেয়ার + প্রিন্ট */
export default function ArticleTools({ title }: { title: string }) {
  const [step, setStep] = useState(readStep);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    document.documentElement.style.setProperty("--article-font-size", `${SIZES[step]}rem`);
    try {
      localStorage.setItem(STORAGE_KEY, String(step));
    } catch {
      /* ব্যক্তিগত মোডে localStorage বন্ধ থাকতে পারে — উপেক্ষা */
    }
    return () => {
      document.documentElement.style.removeProperty("--article-font-size");
    };
  }, [step]);

  const url = typeof window === "undefined" ? "" : window.location.href;
  const enc = encodeURIComponent;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("লিংক কপি করুন:", url);
    }
  }

  return (
    <div className="np-tools" role="toolbar" aria-label="আর্টিকেল টুলস">
      <div className="np-tools-group">
        <button type="button" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0} aria-label="লেখা ছোট করুন">
          অ−
        </button>
        <button type="button" onClick={() => setStep((s) => Math.min(SIZES.length - 1, s + 1))} disabled={step === SIZES.length - 1} aria-label="লেখা বড় করুন">
          অ+
        </button>
      </div>
      <div className="np-tools-group">
        <a href={`https://wa.me/?text=${enc(`${title} ${url}`)}`} target="_blank" rel="noopener noreferrer" aria-label="হোয়াটসঅ্যাপে শেয়ার">
          <MessageCircle size={16} /> হোয়াটসঅ্যাপ
        </a>
        <a href={`https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`} target="_blank" rel="noopener noreferrer" aria-label="ফেসবুকে শেয়ার">
          ফেসবুক
        </a>
        <a href={`https://twitter.com/intent/tweet?url=${enc(url)}&text=${enc(title)}`} target="_blank" rel="noopener noreferrer" aria-label="এক্সে শেয়ার">
          এক্স
        </a>
        <button type="button" onClick={copyLink} aria-label="লিংক কপি">
          <Link2 size={16} />
          {copied && <span className="np-tools-copied">কপি হয়েছে</span>}
        </button>
        <button type="button" onClick={() => window.print()} aria-label="প্রিন্ট">
          <Printer size={16} />
        </button>
      </div>
    </div>
  );
}
