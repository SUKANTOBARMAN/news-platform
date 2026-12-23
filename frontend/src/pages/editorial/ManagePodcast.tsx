import { useState } from "react";
import { useParams } from "react-router-dom";
import "@/pages/editorial/newsroom.css"

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useAddEpisode, useEpisodes, usePodcast } from "@/hooks/useMultimedia";

export default function ManagePodcastPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data: podcast, isLoading, isError } = usePodcast(slug ?? "");
  const { data: episodes, refetch } = useEpisodes(slug ?? "");
  const addEpisodeMutation = useAddEpisode(podcast?.id ?? 0);

  const [title, setTitle] = useState("");
  const [episodeSlug, setEpisodeSlug] = useState("");
  const [episodeNumber, setEpisodeNumber] = useState<number>((episodes?.length ?? 0) + 1);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    addEpisodeMutation.mutate(
      { title, slug: episodeSlug, episodeNumber },
      {
        onSuccess: () => {
          setTitle("");
          setEpisodeSlug("");
          refetch();
        },
      },
    );
  }

  if (isLoading) return <Loading />;
  if (isError || !podcast) return <ErrorMessage message="পডকাস্ট পাওয়া যায়নি।" />;

  return (
    <div className="admin-form-page">
      <h2>{podcast.title} — ম্যানেজ করো</h2>
      <p>
        পাবলিক লিংক: <a href={`/podcasts/${podcast.slug}`}>/podcasts/{podcast.slug}</a>
      </p>

      <h3>এপিসোড ({episodes?.length ?? 0})</h3>
      <ul className="episode-manage-list">
        {episodes?.map((ep) => (
          <li key={ep.id}>
            #{ep.episode_number} — {ep.title}
          </li>
        ))}
      </ul>

      <form onSubmit={handleSubmit} className="admin-form">
        <h4>নতুন এপিসোড যোগ করো</h4>
        <label>
          এপিসোড শিরোনাম
          <input value={title} onChange={(e) => setTitle(e.target.value)} required />
        </label>
        <label>
          Slug
          <input value={episodeSlug} onChange={(e) => setEpisodeSlug(e.target.value)} required />
        </label>
        <label>
          এপিসোড নাম্বার
          <input
            type="number"
            value={episodeNumber}
            onChange={(e) => setEpisodeNumber(Number(e.target.value))}
          />
        </label>
        <button type="submit" className="btn-primary" disabled={addEpisodeMutation.isPending}>
          {addEpisodeMutation.isPending ? "যোগ হচ্ছে..." : "এপিসোড যোগ করো"}
        </button>
      </form>
    </div>
  );
}