import { useToggleFollow } from "@/hooks/useEngagement";

interface FollowButtonProps {
  followableType: "User" | "Category" | "Topic";
  followableId: number;
  followableName: string;
}

export default function FollowButton({
  followableType,
  followableId,
  followableName,
}: FollowButtonProps) {
  const { isFollowing, toggle, isPending } = useToggleFollow(followableType, followableId);

  return (
    <button
      className={`follow-button ${isFollowing ? "following-active" : ""}`}
      onClick={() => toggle()}
      disabled={isPending}
    >
      {isFollowing ? `✓ ${followableName} ফলো করছো` : `+ ${followableName} ফলো করো`}
    </button>
  );
}