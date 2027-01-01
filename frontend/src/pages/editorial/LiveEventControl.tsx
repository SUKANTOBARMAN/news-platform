import { useState } from "react";
import { useParams } from "react-router-dom";

import "@/components/admin/dataPages.css";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useConfirm, useToast } from "@/components/common/UiFeedback";
import { useEndLiveEvent, useLiveEvent, usePostLiveUpdate, useStartLiveEvent } from "@/hooks/useMultimedia";
import { formatDateTime } from "@/lib/utils";

export default function LiveEventControlPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data: event, isLoading, isError } = useLiveEvent(slug ?? "");
  const startMutation = useStartLiveEvent(event?.id ?? 0, slug ?? "");
  const endMutation = useEndLiveEvent(event?.id ?? 0, slug ?? "");
  const postUpdateMutation = usePostLiveUpdate(event?.id ?? 0, slug ?? "");
  const confirm = useConfirm();
  const toast = useToast();

  const [updateText, setUpdateText] = useState("");
  const [isBreaking, setIsBreaking] = useState(false);

  function handlePostUpdate(e: React.FormEvent) {
    e.preventDefault();
    postUpdateMutation.mutate(
      { text: updateText, isBreaking },
      {
        onSuccess: () => {
          setUpdateText("");
          setIsBreaking(false);
          toast.success("আপডেট পোস্ট হয়েছে");
        },
      },
    );
  }

  async function handleEnd() {
    const ok = await confirm({ title: "লাইভ কভারেজ শেষ করবেন?", message: "শেষ করলে আর নতুন আপডেট পোস্ট করা যাবে না।", confirmLabel: "হ্যাঁ, শেষ করুন" });
    if (ok) endMutation.mutate(undefined, { onSuccess: () => toast.success("লাইভ শেষ হয়েছে") });
  }

  if (isLoading) return <Loading />;
  if (isError || !event) return <ErrorMessage message="ইভেন্ট পাওয়া যায়নি।" />;

  const live = event.status === "live";

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>{event.title}</h2>
          <p>
            লাইভ কন্ট্রোল · পাবলিক লিংক: <a href={`/live/${event.slug}`}>/live/{event.slug}</a>
          </p>
        </div>
        {event.status === "upcoming" && (
          <button type="button" className="btn-primary" onClick={() => startMutation.mutate()} disabled={startMutation.isPending}>
            {startMutation.isPending ? "শুরু হচ্ছে..." : "▶ লাইভ শুরু করুন"}
          </button>
        )}
      </div>

      <div className="poll-split">
        <div>
          {live ? (
            <form onSubmit={handlePostUpdate} className="admin-form form-card">
              <h3 className="box-title">নতুন আপডেট</h3>
              <textarea value={updateText} onChange={(e) => setUpdateText(e.target.value)} placeholder="কী ঘটছে লিখুন…" rows={3} required />
              <div className="live-compose-row">
                <label className="checkbox-label">
                  <input type="checkbox" checked={isBreaking} onChange={(e) => setIsBreaking(e.target.checked)} />
                  ব্রেকিং
                </label>
                <button type="submit" className="btn-primary" disabled={postUpdateMutation.isPending || !updateText.trim()}>
                  {postUpdateMutation.isPending ? "পোস্ট হচ্ছে..." : "পোস্ট করুন"}
                </button>
              </div>
            </form>
          ) : (
            <p className="privacy-note">
              {event.status === "upcoming" ? "আপডেট পোস্ট করতে আগে “লাইভ শুরু করুন” চাপুন।" : "এই কভারেজ শেষ হয়েছে।"}
            </p>
          )}

          <div className="data-box" style={{ marginTop: 14 }}>
            <h3 className="box-title" style={{ margin: 16 }}>
              আপডেট ফিড<span className="count">{event.updates.length.toLocaleString("bn-BD")}টি</span>
            </h3>
            {event.updates.length === 0 && <p className="field-hint" style={{ padding: "0 16px 16px" }}>এখনো কোনো আপডেট নেই।</p>}
            <ul className="feed-list">
              {event.updates.map((u) => (
                <li key={u.id}>
                  <time>{formatDateTime(u.published_at)}</time>
                  <p>{u.content.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <aside className="poll-preview">
          <small>অবস্থা</small>
          <h3>{live ? <span style={{ color: "#a4161a" }}>● সরাসরি চলছে</span> : event.status === "upcoming" ? "শুরু হয়নি" : "শেষ"}</h3>
          {live && (
            <button type="button" className="btn-secondary is-danger" style={{ width: "100%" }} onClick={handleEnd} disabled={endMutation.isPending}>
              ⏹ কভারেজ শেষ করুন
            </button>
          )}
        </aside>
      </div>
    </div>
  );
}
