import { useState } from "react";
import { ChevronDown } from "lucide-react";

interface SidebarAccordionSectionProps {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

/**
 * সাইডবারের প্রতিটা প্যানেল (Related, Translation, Embargo, Corrections,
 * Social, Syndication) আলাদা "কার্ড" হিসেবে না দেখিয়ে একটা একক কার্ডের
 * ভেতরে collapsible সেকশন হিসেবে দেখায় -- এতে sidebar-এ ভিজ্যুয়াল ক্লাটার
 * অনেক কমে যায়, শুধু যেটা দরকার সেটাই খুলে দেখা যায়।
 */
export default function SidebarAccordionSection({
  title,
  defaultOpen = false,
  children,
}: SidebarAccordionSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="accordion-section">
      <button type="button" className="accordion-header" onClick={() => setIsOpen(!isOpen)}>
        <span>{title}</span>
        <ChevronDown size={15} className={isOpen ? "accordion-chevron-open" : ""} />
      </button>
      {isOpen && <div className="accordion-body">{children}</div>}
    </div>
  );
}