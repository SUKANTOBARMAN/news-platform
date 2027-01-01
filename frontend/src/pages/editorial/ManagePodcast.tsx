import { useState } from "react";
import { useParams } from "react-router-dom";

import "@/components/admin/dataPages.css";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useToast } from "@/components/common/UiFeedback";
import CoverPicker from "@/components/common/CoverPicker";
import {
  useAddEpisode,
  useEpisodes,
  usePodcast,
  useUploadEpisodeAudio,
  useUploadPodcastCover,
} from "@/hooks/useMultimedia";

export default function ManagePodcastPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data: podcast, isLoading, isError } = usePodcast(slug ?? "");
  const { data: episodes, refetch } = useEpisodes(slug ?? "");
  const addEpisodeMutation = useAddEpisode(podcast?.id ?? 0);
  const uploadAudio = useUploadEpisodeAudio(slug ?? "");
  const uploadCover = useUploadPodcastCover(slug ?? "");
  const toast = useToast();
  const [coverFile, setCoverFile] = useState<File | null>(null);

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
          setEpisodeNumber((episodes?.length ?? 0) + 2);
          refetch();
          toast.success("এপিসোড যোগ হয়েছে");
        },
      },
    );
  }

  function handleAudio(episodeId: number, file: File | undefined) {
    if (!file) return;
    uploadAudio.mutate(
      { episodeId, file },
      {
        onSuccess: () => toast.success("অডিও আপলোড হয়েছে"),
        onError: () => toast.error("অডিও আপলোড হয়নি — ফাইলের ধরন/সাইজ দেখুন"),
      },
    );
  }

  function handleCover(file: File | null) {
    setCoverFile(file);
    if (!file || !podcast) return;
    uploadCover.mutate(
      { podcastId: podcast.id, file },
      {
        onSuccess: () => {
          toast.success("কভার ছবি আপডেট হয়েছে");
          setCoverFile(null);
        },
        onError: () => toast.error("কভার আপলোড হয়নি"),
      },
    );
  }

  if (isLoading) return <Loading />;
  if (isError || !podcast) return <ErrorMessage message="পডকাস্ট পাওয়া যায়নি।" />;

  const list = (episodes ?? []).slice().sort((a, b) => (b.episode_number ?? 0) - (a.episode_number ?? 0));

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>
            {podcast.title}
            <span className="count">{list.length.toLocaleString("bn-BD")}টি এপিসোড</span>
          </h2>
          <p>
            পাবলিক লিংক: <a href={`/podcasts/${podcast.slug}`}>/podcasts/{podcast.slug}</a>
          </p>
        </div>
      </div>

      <div className="form-card" style={{ marginBottom: 16 }}>
        <h3 className="box-title">কভার ছবি</h3>
        <CoverPicker file={coverFile} onChange={handleCover} currentUrl={podcast.cover_image_url ?? null} />
      </div>

      <div className="poll-split">
        <div>
          {list.length === 0 ? (
            <EmptyState title="এখনো কোনো এপিসোড নেই" hint="ডানের ফর্মে প্রথম এপিসোড যোগ করুন।" />
          ) : (
            <div className="data-box">
              <table className="admin-table dt">
                <thead>
                  <tr>
                    <th style={{ width: 70 }}>নম্বর</th>
                    <th>শিরোনাম</th>
                    <th style={{ width: 200 }}>অডিও</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((ep) => (
                    <tr key={ep.id}>
                      <td>
                        <span className="rank-no">{(ep.episode_number ?? 0).toLocaleString("bn-BD")}</span>
                      </td>
                      <td>
                        <div className="cell-stack">
                          <b>{ep.title}</b>
                        </div>
                      </td>
                      <td>
                        {ep.audio_url ? <audio controls preload="none" src={ep.audio_url} style={{ width: "100%" }} /> : <span className="field-hint">অডিও নেই</span>}
                        <label className="btn-secondary" style={{ display: "inline-block", marginTop: 4, cursor: "pointer" }}>
                          {ep.audio_url ? "বদলান" : "অডিও আপলোড"}
                          <input type="file" accept="audio/*" hidden onChange={(e) => { handleAudio(ep.id, e.target.files?.[0]); e.target.value = ""; }} />
                        </label>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="admin-form form-card">
          <h3 className="box-title">নতুন এপিসোড</h3>
          <label>
            শিরোনাম
            <input value={title} onChange={(e) => setTitle(e.target.value)} required />
          </label>
          <label>
            Slug
            <input value={episodeSlug} onChange={(e) => setEpisodeSlug(e.target.value)} required />
          </label>
          <label>
            এপিসোড নম্বর
            <input type="number" min={1} value={episodeNumber} onChange={(e) => setEpisodeNumber(Number(e.target.value))} />
          </label>
          <p className="field-hint">এপিসোড যোগ করার পর তালিকা থেকে অডিও আপলোড করুন।</p>
          <button type="submit" className="btn-primary" disabled={addEpisodeMutation.isPending}>
            {addEpisodeMutation.isPending ? "যোগ হচ্ছে..." : "এপিসোড যোগ করুন"}
          </button>
        </form>
      </div>
    </div>
  );
}
