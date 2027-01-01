interface SeoScoreIndicatorProps {
  headline: string;
  metaTitle: string;
  metaDescription: string;
}

interface ScoreCheck {
  label: string;
  passed: boolean;
}

/**
 * সততার নোট: এটা একটা সরলীকৃত heuristic স্কোরার -- Yoast/RankMath-এর মতো
 * সত্যিকারের কি-ওয়ার্ড-ডেনসিটি/readability এলগরিদম না, শুধু দৈর্ঘ্য-ভিত্তিক
 * কয়েকটা বেসিক চেক (headline length, meta length উপস্থিতি)।
 */
export default function SeoScoreIndicator({ headline, metaTitle, metaDescription }: SeoScoreIndicatorProps) {
  const checks: ScoreCheck[] = [
    { label: "হেডলাইন ৪০-৭০ অক্ষরের মধ্যে", passed: headline.length >= 40 && headline.length <= 70 },
    { label: "মেটা টাইটেল দেওয়া আছে", passed: metaTitle.length > 0 },
    { label: "মেটা ডেসক্রিপশন ১২০-১৬০ অক্ষরের মধ্যে", passed: metaDescription.length >= 120 && metaDescription.length <= 160 },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  const scorePercent = Math.round((passedCount / checks.length) * 100);
  const scoreColor = scorePercent >= 80 ? "good" : scorePercent >= 40 ? "ok" : "poor";

  return (
    <div className="seo-score-indicator">
      <div className="seo-score-header">
        <span>SEO স্কোর</span>
        <span className={`seo-score-badge seo-score-${scoreColor}`}>{scorePercent}%</span>
      </div>
      <ul className="seo-score-checklist">
        {checks.map((check) => (
          <li key={check.label} className={check.passed ? "seo-check-pass" : "seo-check-fail"}>
            {check.passed ? "✓" : "○"} {check.label}
          </li>
        ))}
      </ul>
    </div>
  );
}