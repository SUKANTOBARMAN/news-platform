import { useRef } from "react";
import { Outlet } from "react-router-dom";

import VerifyEmailBanner from "@/components/common/VerifyEmailBanner";
import ConsentBanner from "@/components/common/ConsentBanner";
import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import { useSettingValue } from "@/hooks/useSettings";
import { useTableLabels } from "@/hooks/useTableLabels";
import "@/styles/newspaper.css";

export default function AppLayout() {
  const siteName = useSettingValue("site_name") ?? "নিউজ প্ল্যাটফর্ম";
  const footerText = useSettingValue("footer_text");
  const tagline = useSettingValue("site_tagline");
  const mainRef = useRef<HTMLElement>(null);
  useTableLabels(mainRef);

  return (
    <div className="app-shell">
      <Header siteName={siteName} tagline={tagline} />
      <VerifyEmailBanner />

      <main className="app-content" ref={mainRef}>
        <Outlet />
      </main>

      <Footer siteName={siteName} footerText={footerText} />
      <ConsentBanner />
    </div>
  );
}