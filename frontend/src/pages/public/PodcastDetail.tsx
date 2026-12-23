import { useParams } from "react-router-dom";
import "@/pages/public/misc.css"
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useEpisodes, usePodcast } from "@/hooks/useMultimedia";
import { formatDate } from "@/lib/utils";

export default function PodcastDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data: podcast, isLoading: podcastLoading, isError: podcastError } = usePodcast(slug ?? "");
  const { data: episodes, isLoading: episodesLoading } = useEpisodes(slug ?? "");

  if (podcastLoading || episodesLoading) return <Loading />;
  if (podcastError || !podcast) return <ErrorMessage message="পডকাস্ট পাওয়া যায়নি।" />;

  return (
    <div className="podcast-detail">
      <div className="podcast-header">
        <div className="podcast-icon-large">🎙️</div>
        <div>
          <h1>{podcast.title}</h1>
          {podcast.description && <p>{podcast.description}</p>}
        </div>
      </div>

      <h3>এপিসোড</h3>
      <div className="episodes-list">
        {episodes
          ?.slice()
          .sort((a, b) => (b.episode_number ?? 0) - (a.episode_number ?? 0))
          .map((episode) => (
            <div key={episode.id} className="episode-item">
              <span className="episode-number">
                {episode.episode_number ? `#${episode.episode_number}` : ""}
              </span>
              <div className="episode-info">
                <h4>{episode.title}</h4>
                {episode.description && <p>{episode.description}</p>}
                {episode.published_at && (
                  <span className="episode-date">{formatDate(episode.published_at)}</span>
                )}
              </div>
            </div>
          ))}
      </div>

      {episodes?.length === 0 && <p>এখনো কোনো এপিসোড প্রকাশিত হয়নি।</p>}
    </div>
  );
}