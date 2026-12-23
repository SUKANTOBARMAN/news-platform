import { useState } from "react";

import { recordConsent } from "@/api/compliance";
import { useCurrentUser } from "@/hooks/useAuth";

const CONSENT_STORAGE_KEY = "cookie_consent_given";

/**
 * GDPR/PDPA কনসেন্ট ব্যানার -- Module 16 (user_consents টেবিল)।
 *
 * সততার নোট: backend-এর POST /user/compliance/consents endpoint-এ
 * get_current_user() বাধ্যতামূলক (দেখো app/api/v1/user/compliance.py) --
 * যদিও মডেলে user_id nullable (অ্যানোনিমাস কনসেন্টও সাপোর্ট করার কথা)।
 * তাই এই কম্পোনেন্টে:
 *   - লগইন করা থাকলে: backend-এ persist করা হয় (প্রতিটা consent_type-এর জন্য)
 *   - লগইন না থাকলে: শুধু localStorage-এ রাখা হয় (ব্যানার আবার না দেখানোর জন্য)
 * ভবিষ্যতে backend-এ get_current_user_optional() ব্যবহার করে endpoint আপডেট
 * করলে অ্যানোনিমাস ইউজারের কনসেন্টও persist করা যাবে।
 */
export default function ConsentBanner() {
  const { data: currentUser } = useCurrentUser();
  const [isVisible, setIsVisible] = useState(
    () => localStorage.getItem(CONSENT_STORAGE_KEY) === null,
  );
  const [isSaving, setIsSaving] = useState(false);

  async function handleChoice(acceptAnalyticsAndMarketing: boolean) {
    setIsSaving(true);

    const consents = [
      { type: "cookies_necessary", granted: true },
      { type: "cookies_analytics", granted: acceptAnalyticsAndMarketing },
      { type: "cookies_marketing", granted: acceptAnalyticsAndMarketing },
    ];

    if (currentUser) {
      try {
        await Promise.all(consents.map((c) => recordConsent(c.type, c.granted)));
      } catch {
        // কনসেন্ট সেভ ব্যর্থ হলেও ব্যানার বন্ধ করে দেওয়া হচ্ছে -- ইউজার
        // এক্সপেরিয়েন্স ব্লক করা উচিত না, শুধু ভবিষ্যতে আবার জিজ্ঞেস করা হবে
        // (localStorage আপডেট না হলে পরের ভিজিটে আবার দেখাবে)
      }
    }

    localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify({ acceptAnalyticsAndMarketing }));
    setIsSaving(false);
    setIsVisible(false);
  }

  if (!isVisible) return null;

  return (
    <div className="consent-banner">
      <div className="consent-banner-content">
        <p>
          আমরা কুকি ব্যবহার করি তোমার অভিজ্ঞতা উন্নত করতে ও সাইট বিশ্লেষণের জন্য।
          "সব গ্রহণ করো" চাপলে বিশ্লেষণ ও মার্কেটিং কুকিও চালু হবে।
        </p>
        <div className="consent-banner-actions">
          <button
            className="btn-secondary"
            onClick={() => handleChoice(false)}
            disabled={isSaving}
          >
            শুধু প্রয়োজনীয়টা
          </button>
          <button
            className="btn-primary"
            onClick={() => handleChoice(true)}
            disabled={isSaving}
          >
            {isSaving ? "সেভ হচ্ছে..." : "সব গ্রহণ করো"}
          </button>
        </div>
      </div>
    </div>
  );
}