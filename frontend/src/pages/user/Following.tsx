import { Link } from "react-router-dom";

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useMyFollowings, useUnfollow } from "@/hooks/useEngagement";
import "@/pages/home.css";

const TYPE_LABELS: Record<string, string> = {
  Category: "ক্যাটাগরি",
  Topic: "টপিক",
  User: "লেখক",
  Institution: "প্রতিষ্ঠান",
  category: "ক্যাটাগরি",
  topic: "টপিক",
  author: "লেখক",
  institution: "প্রতিষ্ঠান",
};

const HREF: Record<string, (slug: string) => string> = {
  Category: (s) => `/category/${s}`,
  Topic: (s) => `/topic/${s}`,
  User: (s) => `/author/${s}`,
  Institution: (s) => `/campus/${s}`,
  category: (s) => `/category/${s}`,
  topic: (s) => `/topic/${s}`,
  author: (s) => `/author/${s}`,
  institution: (s) => `/campus/${s}`,
};

export default function FollowingPage() {
  const { data: followings, isLoading, isError } = useMyFollowings();
  const unfollow = useUnfollow();

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage message="দেখতে লগইন করতে হবে।" />;

  const grouped = followings?.reduce<Record<string, typeof followings>>((acc, f) => {
    acc[f.followable_type] = [...(acc[f.followable_type] ?? []), f];
    return acc;
  }, {});

  return (
    <div>
      <h2>আমি যা ফলো করি</h2>

      {Object.entries(grouped ?? {}).map(([type, items]) => (
        <div key={type} className="following-group">
          <h3>{TYPE_LABELS[type] ?? type}</h3>
          <div className="following-items">
            {items.map((item) => {
              const displayName = item.name ?? `${TYPE_LABELS[type] ?? type} #${item.followable_id}`;
              const linkBuilder = HREF[type];

              return (
                <div key={item.id} className="following-item">
                  {item.slug && linkBuilder ? (
                    <Link to={linkBuilder(item.slug)}>{displayName}</Link>
                  ) : (
                    <span>{displayName}</span>
                  )}
                  <button
                    type="button"
                    className="link-button"
                    style={{ marginLeft: "0.75rem" }}
                    disabled={unfollow.isPending}
                    onClick={() =>
                      unfollow.mutate({
                        followable_type: item.followable_type,
                        followable_id: item.followable_id,
                      })
                    }
                  >
                    আনফলো
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {(!followings || followings.length === 0) && (
        <p>
          এখনো কিছু ফলো করোনি। <Link to="/">হোমপেজে গিয়ে একটা ক্যাটাগরিতে ঢুকে ফলো করা শুরু করো</Link>
        </p>
      )}
    </div>
  );
}
