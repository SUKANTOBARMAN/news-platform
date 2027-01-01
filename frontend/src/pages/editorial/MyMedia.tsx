import { useRef, useState } from "react";

import "@/components/admin/dataPages.css";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useConfirm, useToast } from "@/components/common/UiFeedback";
import { useDeleteMedia, useMyMedia, useUploadMedia } from "@/hooks/useMedia";
import { formatDate, getMediaUrl } from "@/lib/utils";

const OK_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_MB = 10;

function size(bytes: number) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export default function MyMediaPage() {
  const confirm = useConfirm();
  const toast = useToast();
  const { data: media, isLoading, isError, refetch } = useMyMedia();
  const deleteMutation = useDeleteMedia();
  const uploadMutation = useUploadMedia();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleFiles(files: FileList | File[]) {
    const list = Array.from(files);
    if (list.length === 0) return;
    setBusy(true);
    let done = 0;
    for (const file of list) {
      if (!OK_TYPES.includes(file.type)) {
        toast.error(`${file.name}: শুধু JPG, PNG, WebP বা GIF চলবে`);
        continue;
      }
      if (file.size > MAX_MB * 1024 * 1024) {
        toast.error(`${file.name}: ${MAX_MB} MB-এর বেশি`);
        continue;
      }
      try {
        await uploadMutation.mutateAsync({ file });
        done += 1;
      } catch {
        toast.error(`${file.name}: আপলোড হয়নি`);
      }
    }
    setBusy(false);
    if (done > 0) toast.success(`${done.toLocaleString("bn-BD")}টি ছবি আপলোড হয়েছে`);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function handleDelete(id: number) {
    if (await confirm({ title: "ছবি মুছবেন?", message: "মুছে ফেললে আর ফেরত পাওয়া যাবে না।", confirmLabel: "মুছে ফেলুন" })) {
      deleteMutation.mutate(id, {
        onSuccess: () => toast.success("ছবি মুছে ফেলা হয়েছে"),
        onError: (err) => {
          // @ts-expect-error axios error shape
          const d = err?.response?.data?.detail;
          toast.error(typeof d === "string" ? d : "ছবি মোছা যায়নি");
        },
      });
    }
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage onRetry={() => refetch()} />;

  const list = media ?? [];

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>
            আমার মিডিয়া<span className="count">{list.length.toLocaleString("bn-BD")}টি</span>
          </h2>
          <p>আপলোড করা ছবি — আর্টিকেলে ব্যবহার করুন</p>
        </div>
        <button type="button" className="btn-primary" onClick={() => inputRef.current?.click()} disabled={busy}>
          + আপলোড
        </button>
      </div>

      <div
        className={`dropzone ${dragOver ? "is-over" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          void handleFiles(e.dataTransfer.files);
        }}
      >
        <b>{busy ? "আপলোড হচ্ছে…" : "ছবি টেনে আনুন"}</b>
        <span>অথবা ক্লিক করে বাছুন · JPG, PNG, WebP · সর্বোচ্চ {MAX_MB.toLocaleString("bn-BD")} MB</span>
        <button type="button" className="btn-secondary" onClick={() => inputRef.current?.click()} disabled={busy}>
          ফাইল বাছুন
        </button>
        <input ref={inputRef} type="file" accept={OK_TYPES.join(",")} multiple hidden onChange={(e) => e.target.files && void handleFiles(e.target.files)} />
      </div>

      {list.length === 0 ? (
        <EmptyState title="এখনো কোনো ছবি নেই" hint="উপরে ছবি টেনে এনে ছাড়ুন।" />
      ) : (
        <div className="media-tiles">
          {list.map((asset) => (
            <figure key={asset.id} className="media-tile">
              <img src={getMediaUrl(asset.file_path)} alt={asset.alt_text ?? ""} loading="lazy" />
              <figcaption>
                <b title={asset.original_filename}>{asset.original_filename}</b>
                <small>
                  {size(asset.file_size)} · {formatDate(asset.created_at)}
                </small>
                <button type="button" className="link-button admin-delete" onClick={() => handleDelete(asset.id)}>
                  মুছুন
                </button>
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}
