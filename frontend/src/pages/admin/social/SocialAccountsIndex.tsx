import { useState } from "react";
import "@/pages/admin/adminExtras.css"

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useConnectSocialAccount, useDisconnectSocialAccount, useSocialAccounts } from "@/hooks/useSocial";

const PLATFORMS = [
  { value: "twitter", label: "Twitter/X", icon: "𝕏" },
  { value: "facebook", label: "Facebook", icon: "📘" },
  { value: "linkedin", label: "LinkedIn", icon: "💼" },
];

export default function SocialAccountsIndexPage() {
  const { data: accounts, isLoading, isError } = useSocialAccounts();
  const connectMutation = useConnectSocialAccount();
  const disconnectMutation = useDisconnectSocialAccount();

  const [platform, setPlatform] = useState("twitter");
  const [accountHandle, setAccountHandle] = useState("");
  const [accessToken, setAccessToken] = useState("");

  function handleConnect(e: React.FormEvent) {
    e.preventDefault();
    connectMutation.mutate(
      { platform, accountHandle, accessToken },
      {
        onSuccess: () => {
          setAccountHandle("");
          setAccessToken("");
        },
      },
    );
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div className="admin-index-page">
      <h2>সোশ্যাল মিডিয়া অ্যাকাউন্ট</h2>
      <p className="page-description">
        সততার নোট: এটা সত্যিকারের OAuth কানেকশন না (এই স্ক্যাফোল্ডে কোনো Twitter/Facebook
        API ইন্টিগ্রেশন নেই) — শুধু ম্যানুয়ালি account handle ও একটা placeholder
        access token সেভ করছে, ওয়ার্কফ্লো দেখানোর জন্য।
      </p>

      <form onSubmit={handleConnect} className="admin-form">
        <label>
          প্ল্যাটফর্ম
          <select value={platform} onChange={(e) => setPlatform(e.target.value)}>
            {PLATFORMS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          অ্যাকাউন্ট হ্যান্ডেল
          <input
            value={accountHandle}
            onChange={(e) => setAccountHandle(e.target.value)}
            placeholder="@newsplatform"
            required
          />
        </label>
        <label>
          অ্যাক্সেস টোকেন (placeholder)
          <input
            value={accessToken}
            onChange={(e) => setAccessToken(e.target.value)}
            placeholder="যেকোনো টেক্সট দাও"
            required
          />
        </label>
        <button type="submit" className="btn-primary" disabled={connectMutation.isPending}>
          {connectMutation.isPending ? "কানেক্ট হচ্ছে..." : "+ অ্যাকাউন্ট কানেক্ট করো"}
        </button>
      </form>

      <div className="social-accounts-list">
        {accounts?.map((account) => (
          <div key={account.id} className="social-account-card">
            <span className="platform-icon">
              {PLATFORMS.find((p) => p.value === account.platform)?.icon}
            </span>
            <span>{account.account_handle}</span>
            <button
              className="link-button admin-delete"
              onClick={() => disconnectMutation.mutate(account.id)}
              disabled={disconnectMutation.isPending}
            >
              ডিসকানেক্ট
            </button>
          </div>
        ))}
      </div>
      {accounts?.length === 0 && <p>এখনো কোনো অ্যাকাউন্ট কানেক্ট করা হয়নি।</p>}
    </div>
  );
}