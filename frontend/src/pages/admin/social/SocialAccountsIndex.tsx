import { useState } from "react";

import AdminDrawer from "@/components/admin/AdminDrawer";
import "@/components/admin/dataPages.css";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useConfirm, useToast } from "@/components/common/UiFeedback";
import { useConnectSocialAccount, useDisconnectSocialAccount, useSocialAccounts } from "@/hooks/useSocial";

const PLATFORMS = [
  { value: "twitter", label: "Twitter / X", mark: "X" },
  { value: "facebook", label: "Facebook", mark: "f" },
  { value: "linkedin", label: "LinkedIn", mark: "in" },
];

export default function SocialAccountsIndexPage() {
  const { data: accounts, isLoading, isError, refetch } = useSocialAccounts();
  const connectMutation = useConnectSocialAccount();
  const disconnectMutation = useDisconnectSocialAccount();
  const confirm = useConfirm();
  const toast = useToast();

  const [drawer, setDrawer] = useState(false);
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
          setDrawer(false);
          toast.success("অ্যাকাউন্ট যুক্ত হয়েছে");
        },
      },
    );
  }

  async function handleDisconnect(id: number, handle: string) {
    const ok = await confirm({ title: `${handle} বিচ্ছিন্ন করবেন?`, message: "এই অ্যাকাউন্টে আর স্বয়ংক্রিয় পোস্ট যাবে না।", confirmLabel: "বিচ্ছিন্ন করুন" });
    if (ok) disconnectMutation.mutate(id, { onSuccess: () => toast.success("অ্যাকাউন্ট বিচ্ছিন্ন করা হয়েছে") });
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage onRetry={() => refetch()} />;

  const list = accounts ?? [];

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>
            সোশ্যাল মিডিয়া<span className="count">{list.length.toLocaleString("bn-BD")}টি</span>
          </h2>
          <p>প্রকাশিত খবর যেসব অ্যাকাউন্টে শেয়ার হবে</p>
        </div>
        <button type="button" className="btn-primary" onClick={() => setDrawer(true)}>
          + অ্যাকাউন্ট যুক্ত করুন
        </button>
      </div>

      <div className="privacy-note">
        এটি আসল OAuth সংযোগ নয় — এখানে শুধু হ্যান্ডেল ও একটি টোকেন সংরক্ষণ হয়। প্ল্যাটফর্মের API ইন্টিগ্রেশন পরে যুক্ত হবে।
      </div>

      {list.length === 0 ? (
        <EmptyState title="কোনো অ্যাকাউন্ট যুক্ত নেই" hint="উপরের বোতামে চেপে প্রথম অ্যাকাউন্ট যুক্ত করুন।" />
      ) : (
        <div className="acct-grid">
          {list.map((a) => {
            const p = PLATFORMS.find((x) => x.value === a.platform);
            return (
              <article key={a.id} className="acct-card">
                <header>
                  <span className="acct-mark">{p?.mark ?? "•"}</span>
                  <div className="cell-stack">
                    <b>{p?.label ?? a.platform}</b>
                    <small>{a.account_handle}</small>
                  </div>
                  <span className="st-badge is-ok">সংযুক্ত</span>
                </header>
                <footer>
                  <button type="button" className="btn-secondary btn-sm is-danger" disabled={disconnectMutation.isPending} onClick={() => handleDisconnect(a.id, a.account_handle)}>
                    বিচ্ছিন্ন করুন
                  </button>
                </footer>
              </article>
            );
          })}
        </div>
      )}

      <AdminDrawer open={drawer} title="সোশ্যাল অ্যাকাউন্ট যুক্ত করুন" onClose={() => setDrawer(false)}>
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
            <input value={accountHandle} onChange={(e) => setAccountHandle(e.target.value)} placeholder="@yourpaper" required />
          </label>
          <label>
            অ্যাক্সেস টোকেন
            <input type="password" value={accessToken} onChange={(e) => setAccessToken(e.target.value)} placeholder="টোকেন দিন" required />
          </label>
          {connectMutation.isError && <p className="form-error">যুক্ত করা যায়নি।</p>}
          <div className="drawer-actions">
            <button type="button" className="btn-secondary" onClick={() => setDrawer(false)}>
              বাতিল
            </button>
            <button type="submit" className="btn-primary" disabled={connectMutation.isPending}>
              {connectMutation.isPending ? "যুক্ত হচ্ছে..." : "যুক্ত করুন"}
            </button>
          </div>
        </form>
      </AdminDrawer>
    </div>
  );
}
