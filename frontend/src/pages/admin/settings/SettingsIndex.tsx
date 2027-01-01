import { useState } from "react";
import "@/pages/admin/adminExtras.css"

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useAllSettings, useUpsertSetting } from "@/hooks/admin/useSettingsAdmin";
import { useToast } from "@/components/common/UiFeedback";

const COMMON_KEYS = [
  { key: "site_name", label: "সাইটের নাম" },
  { key: "site_tagline", label: "ট্যাগলাইন" },
  { key: "contact_email", label: "যোগাযোগের ইমেইল" },
  { key: "footer_text", label: "ফুটার টেক্সট" },
];

export default function SettingsIndexPage() {
  const { data: settings, isLoading, isError } = useAllSettings();
  const upsertMutation = useUpsertSetting();
  const toast = useToast();

  const [values, setValues] = useState<Record<string, string>>({});

  function getValue(key: string) {
    if (key in values) return values[key];
    return settings?.find((s) => s.key === key)?.value ?? "";
  }

  function handleChange(key: string, value: string) {
    setValues({ ...values, [key]: value });
  }

  function handleSave(key: string) {
    upsertMutation.mutate(
      { key, value: getValue(key), isPublic: true },
      {
        onSuccess: () => toast.success("সেটিং সংরক্ষিত হয়েছে"),
        onError: () => toast.error("সংরক্ষণ করা যায়নি"),
      },
    );
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div className="admin-index-page">
      <h2>সাইট সেটিংস</h2>
      <p className="settings-hint">প্রতিটি ঘর আলাদাভাবে সেভ হয়। পরিবর্তন সঙ্গে সঙ্গে পাবলিক সাইটে দেখা যাবে।</p>

      <div className="settings-form">
        {COMMON_KEYS.map(({ key, label }) => (
          <div key={key} className="setting-row">
            <label>{label}</label>
            <div className="setting-input-group">
              <input value={getValue(key)} onChange={(e) => handleChange(key, e.target.value)} />
              <button
                className="btn-secondary"
                onClick={() => handleSave(key)}
                disabled={upsertMutation.isPending}
              >
                সেভ
              </button>
            </div>
          </div>
        ))}
      </div>

    </div>
  );
}