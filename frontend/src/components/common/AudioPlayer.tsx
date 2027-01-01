import { useArticleAudio } from "@/hooks/useMultimedia";

interface AudioPlayerProps {
  slug: string;
}

export default function AudioPlayer({ slug }: AudioPlayerProps) {
  const { data: audio } = useArticleAudio(slug);

  if (!audio || audio.status !== "ready" || !audio.audio_url) return null;

  return (
    <div className="audio-player-container">
      <p className="audio-player-label">🎧 এই আর্টিকেলটা শুনো</p>
      <audio controls src={audio.audio_url} className="audio-player">
        তোমার ব্রাউজার অডিও প্লেব্যাক সাপোর্ট করে না।
      </audio>
    </div>
  );
}