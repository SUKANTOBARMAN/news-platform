import { Outlet } from "react-router-dom";

import ConsentBanner from "@/components/common/ConsentBanner";
import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import { useSettingValue } from "@/hooks/useSettings";

export default function AppLayout() {
  const siteName = useSettingValue("site_name") ?? "নিউজ প্ল্যাটফর্ম";
  const footerText = useSettingValue("footer_text");

  return (
    <div className="app-shell">
      <Header siteName={siteName} />

      <main className="app-content">
        <Outlet />
      </main>

      <Footer siteName={siteName} footerText={footerText} />
      <ConsentBanner />
    </div>
  );
}