import { useCurrentUser, useResendVerification } from "@/hooks/useAuth";
import "@/pages/public/authFlow.css";

/** লগইন করা কিন্তু ইমেইল-যাচাই না-হওয়া ইউজারের জন্য উপরে ছোট বার্তা */
export default function VerifyEmailBanner() {
  const { data: user } = useCurrentUser();
  const resend = useResendVerification();
  if (!user || !user.email || user.email_verified_at) return null;
  return (
    <div className="verify-banner" role="status">
      <span>
        {resend.isSuccess ? "যাচাই লিংক আবার পাঠানো হয়েছে — ইনবক্স দেখুন।" : `আপনার ইমেইল (${user.email}) এখনো যাচাই হয়নি।`}
      </span>
      {!resend.isSuccess && (
        <button type="button" onClick={() => resend.mutate()} disabled={resend.isPending}>
          {resend.isPending ? "পাঠানো হচ্ছে..." : "যাচাই লিংক আবার পাঠান"}
        </button>
      )}
    </div>
  );
}
