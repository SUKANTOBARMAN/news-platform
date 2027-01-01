import { useEffect, useState } from "react";

import { acquireLock, getLockStatus, releaseLock, type LockStatus } from "@/api/articles";
import { useCurrentUser } from "@/hooks/useAuth";

interface EditorialLockBannerProps {
  articleId: number;
  /** অন্য কেউ লক ধরে থাকলে তার নাম (না থাকলে null) — এডিটর শুধু-পড়া মোডে যায় */
  onLockedByOther?: (name: string | null) => void;
}

/**
 * পেজ খোলার সাথে সাথে lock অ্যাকুয়ার করে, প্রতি ৩ মিনিটে রিফ্রেশ করে
 * (backend-এ ৫ মিনিটের lock duration), আর পেজ ছাড়লে release করে। অন্য কেউ
 * lock ধরে রাখলে "Editing by X" ব্যানার দেখায় এবং কোনো এডিট ব্লক করে না
 * (backend নিজেই conflict হলে 409 রিটার্ন করে) -- এটা শুধু informational।
 */
export default function EditorialLockBanner({ articleId, onLockedByOther }: EditorialLockBannerProps) {
  const { data: currentUser } = useCurrentUser();
  const [lockStatus, setLockStatus] = useState<LockStatus | null>(null);

  useEffect(() => {
    let intervalId: ReturnType<typeof setInterval>;

    async function refreshLock() {
      try {
        await acquireLock(articleId);
        const status = await getLockStatus(articleId);
        setLockStatus(status);
      } catch {
        const status = await getLockStatus(articleId).catch(() => null);
        setLockStatus(status);
      }
    }

    refreshLock();
    intervalId = setInterval(refreshLock, 3 * 60 * 1000);

    return () => {
      clearInterval(intervalId);
      releaseLock(articleId).catch(() => {});
    };
  }, [articleId]);

  const otherName =
    lockStatus?.locked && lockStatus.locked_by_user_id !== currentUser?.id ? lockStatus.locked_by_name ?? "অন্য একজন" : null;
  useEffect(() => {
    onLockedByOther?.(otherName);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otherName]);

  if (!lockStatus?.locked) return null;
  if (lockStatus.locked_by_user_id === currentUser?.id) return null; // নিজেই লক করলে দেখানোর দরকার নেই

  return (
    <div className="editorial-lock-banner">
      🔒 এই আর্টিকেলটি এখন <strong>{lockStatus.locked_by_name}</strong> এডিট করছেন। সংঘর্ষ এড়াতে এডিটর এখন শুধু-পড়া মোডে আছে।
    </div>
  );
}