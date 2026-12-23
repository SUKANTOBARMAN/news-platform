import { Link } from "react-router-dom";
import "@/pages/public/misc.css"
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { usePodcasts } from "@/hooks/useMultimedia";

export default function PodcastsListPage() {
  const { data: podcasts, isLoading, isError } = usePodcasts();

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div>
      <div className="admin-index-header">
        <h2>পডকাস্ট</h2>
        <Link to="/podcasts/new" className="btn-primary">
          + পডকাস্ট শুরু করো
        </Link>
      </div>

      <div className="podcast-grid">
        {podcasts?.map((podcast) => (
          <Link key={podcast.id} to={`/podcasts/${podcast.slug}`} className="podcast-card">
            <div className="podcast-icon">🎙️</div>
            <h3>{podcast.title}</h3>
            {podcast.description && <p>{podcast.description}</p>}
          </Link>
        ))}
      </div>

      {podcasts?.length === 0 && <p>এখনো কোনো পডকাস্ট নেই।</p>}
    </div>
  );
}