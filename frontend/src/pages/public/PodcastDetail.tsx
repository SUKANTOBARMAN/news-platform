import { useState } from "react";
import { useParams } from "react-router-dom";
import "@/pages/public/misc.css"
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useEpisodes, usePodcast } from "@/hooks/useMultimedia";
import { formatDate } from "@/lib/utils";

export default function PodcastDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data: podcast, isLoading: podcastLoading, isError: podcastError } = usePodcast(slug ?? "");
  const { data: episodes, isLoading: episodesLoading } = useEpisodes(slug ?? "");

  const [currentId, setCurrentId] = useState<number | null>(null);

  if (podcastLoading || episodesLoading) return <Loading />;
  if (podcastError || !podcast) return <ErrorMessage message="পডকাস্ট পাওয়া যায়নি।" />;

  const sorted = (episodes ?? []).slice().sort((a, b) => (b.episode_number ?? 0) - (a.episode_number ?? 0));
  const current = sorted.find((e) => e.id === currentId) ?? null;

  return (
    <div className="podcast-detail">
      <div className="podcast-header">
        {podcast.cover_image_url ? <img className="ep-cover" src={podcast.cover_image_url} alt="" /> : <div className="podcast-icon-large" aria-hidden="true">🎙</div>}
        <div>
          <h1>{podcast.title}</h1>
          {podcast.description && <p>{podcast.description}</p>}
        </div>
      </div>

      {current && (
        <div className="ep-player">
          <div className="ep-player-top">
            {podcast.cover_image_url ? <img className="ep-cover" src={podcast.cover_image_url} alt="" /> : <div className="ep-cover" aria-hidden="true">🎙</div>}
            <div>
              <small style={{ color: "#777" }}>এখন চলছে</small>
              <h3 style={{ margin: "2px 0" }}>{current.title}</h3>
              <small>{podcast.title}</small>
            </div>
          </div>
          <audio key={current.id} controls autoPlay src={current.audio_url ?? undefined} preload="metadata">
            আপনার ব্রাউজার অডিও চালাতে পারে না।
          </audio>
        </div>
      )}

      <h3 className="section-rule">এপিসোড</h3>
      <div className="episodes-list">
        {sorted.map((episode) => (
            <div key={episode.id} className={`episode-item ${episode.id === currentId ? "is-current" : ""}`}>
              <span className="episode-number">
                {episode.episode_number ? `#${episode.episode_number}` : ""}
              </span>
              <div className="episode-info">
                <h4>{episode.title}</h4>
                {episode.description && <p>{episode.description}</p>}
                <span className="episode-date">
                  {episode.duration_seconds ? `${Math.max(1, Math.round(episode.duration_seconds / 60))} মিনিট` : ""}
                  {episode.duration_seconds && episode.published_at ? " · " : ""}
                  {episode.published_at ? formatDate(episode.published_at) : ""}
                </span>
              </div>
              {episode.audio_url ? (
                <button type="button" className="ep-play ep-play-sm" aria-label={`${episode.title} চালান`} onClick={() => setCurrentId(episode.id)}>
                  {episode.id === currentId ? "❚❚" : "▶"}
                </button>
              ) : (
                <span className="ep-soon">অডিও আসছে</span>
              )}
            </div>
          ))}
      </div>

      {episodes?.length === 0 && <EmptyState title="এখনো কোনো এপিসোড নেই" hint="প্রথম এপিসোড প্রকাশিত হলে এখানে দেখা যাবে।" />}
    </div>
  );
}