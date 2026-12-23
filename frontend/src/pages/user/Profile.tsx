import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useCurrentUser } from "@/hooks/useAuth";
import { formatDate } from "@/lib/utils";

export default function ProfilePage() {
  const { data: user, isLoading, isError } = useCurrentUser();

  if (isLoading) return <Loading />;
  if (isError || !user) return <ErrorMessage message="প্রোফাইল দেখতে লগইন করতে হবে।" />;

  return (
    <div className="profile-page">
      <h2>আমার প্রোফাইল</h2>
      <div className="profile-card">
        <p>
          <strong>নাম:</strong> {user.first_name} {user.last_name}
        </p>
        {user.email && (
          <p>
            <strong>ইমেইল:</strong> {user.email}
          </p>
        )}
        {user.phone && (
          <p>
            <strong>ফোন:</strong> {user.phone}
          </p>
        )}
        <p>
          <strong>সদস্য হয়েছেন:</strong> {formatDate(user.created_at)}
        </p>
        {user.roles.length > 0 && (
          <p>
            <strong>রোল:</strong> {user.roles.map((r) => r.name).join(", ")}
          </p>
        )}
      </div>
    </div>
  );
}