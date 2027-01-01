import { useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { AudioLines, X, Upload, Trash2, ArrowLeft } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useToast } from "@/components/common/UiFeedback";
import {
  deleteTranscription, fetchAudioUrl, getTranscription, listTranscriptions, saveTranscription,
  transcribeStatus, uploadAudio, type Segment, type TranscribeJob,
} from "@/api/transcriptions";
import "@/components/editor/transcribe.css";

const bn = (n: number) => n.toLocaleString("bn-BD");
const clock = (s: number) => `${bn(Math.floor(s / 60)).padStart(1, "০")}:${bn(Math.floor(s % 60)).padStart(2, "০")}`;
const key = () => `tr${Math.random().toString(36).slice(2, 9)}`;

function etaText(j: TranscribeJob) {
  if (j.status === "queued") return "অপেক্ষায় আছে…";
  return `${bn(j.progress)}% — চলছে`;
}

/** অডিও ফাইল থেকে লেখা: আপলোড → অগ্রগতি → যাচাইযোগ্য খসড়া → লেখায় বসান */
export default function TranscribePanel({ editor }: { editor: Editor }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="icon-btn" title="অডিও ফাইল থেকে লেখা" onClick={() => setOpen(true)}>
        <AudioLines size={16} />
      </button>
      {open && <Modal editor={editor} onClose={() => setOpen(false)} />}
    </>
  );
}

function Modal({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [openId, setOpenId] = useState<number | null>(null);
  const [lang, setLang] = useState("bn");
  const [up, setUp] = useState<number | null>(null);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const st = useQuery({ queryKey: ["transcribe-status"], queryFn: transcribeStatus });
  const jobs = useQuery({
    queryKey: ["transcriptions"], queryFn: listTranscriptions,
    refetchInterval: (q) => (q.state.data?.some((j) => j.status === "queued" || j.status === "processing") ? 3000 : false),
  });

  async function send(file: File) {
    try {
      setUp(0);
      const j = await uploadAudio(file, lang, setUp);
      toast.success("আপলোড হয়েছে — রূপান্তর শুরু হবে");
      qc.invalidateQueries({ queryKey: ["transcriptions"] });
      void j;
    } catch (e: any) {
      const d = e?.response?.data?.detail;
      toast.error(typeof d === "string" ? d : "আপলোড করা যায়নি");
    } finally {
      setUp(null);
    }
  }

  return (
    <div className="tr-overlay" role="dialog" aria-modal="true" aria-label="অডিও থেকে লেখা" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="tr-modal">
        <header className="tr-head">
          {openId !== null && <button type="button" className="tr-x" onClick={() => setOpenId(null)} aria-label="ফিরে যান"><ArrowLeft size={18} /></button>}
          <h2>অডিও থেকে লেখা</h2>
          <button type="button" className="tr-x" onClick={onClose} aria-label="বন্ধ করুন"><X size={18} /></button>
        </header>

        {openId !== null ? (
          <Result id={openId} editor={editor} onDeleted={() => setOpenId(null)} />
        ) : (
          <div className="tr-body">
            {st.data && !st.data.available && <p className="tr-warn">এই সার্ভারে অডিও-থেকে-লেখা সেবা চালু নেই — প্রশাসককে জানান।</p>}
            <div
              className={`tr-drop${drag ? " is-over" : ""}`}
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) void send(f); }}
            >
              <Upload size={26} />
              <p>অডিও ফাইল এখানে ছাড়ুন, অথবা</p>
              <button type="button" className="tr-btn" disabled={!st.data?.available || up !== null} onClick={() => input.current?.click()}>ফাইল বাছুন</button>
              <input ref={input} type="file" hidden accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.webm" onChange={(e) => { const f = e.target.files?.[0]; if (f) void send(f); e.target.value = ""; }} />
              <label className="tr-lang">ভাষা:{" "}
                <select value={lang} onChange={(e) => setLang(e.target.value)}>
                  <option value="bn">বাংলা</option><option value="en">English</option><option value="hi">हिन्दी</option>
                </select>
              </label>
              {up !== null && <div className="tr-bar"><span style={{ width: `${up}%` }} /></div>}
              {st.data && (
                <small>সর্বোচ্চ {bn(st.data.max_mb)} MB / {bn(st.data.max_minutes)} মিনিট · দিনে {bn(st.data.daily_limit)}টি। অডিও {bn(st.data.audio_keep_days)} দিন, লেখা {bn(st.data.text_keep_days)} দিন পর নিজে মুছে যায়।</small>
              )}
              {st.data?.external && <small className="tr-warn">সতর্কতা: এই সার্ভারে অডিও বাইরের ক্লাউড সেবায় পাঠানো হয়।</small>}
            </div>

            <h3>আপনার কাজ</h3>
            {jobs.data?.length === 0 && <p className="tr-muted">এখনো কোনো অডিও দেননি।</p>}
            <ul className="tr-jobs">
              {jobs.data?.map((j) => (
                <li key={j.id}>
                  <button type="button" className="tr-job" onClick={() => j.status === "done" && setOpenId(j.id)} disabled={j.status !== "done"}>
                    <b>{j.filename}</b>
                    <span className={`tr-tag tr-${j.status}`}>
                      {j.status === "done" ? "তৈরি — যাচাই করুন" : j.status === "failed" ? "ব্যর্থ" : etaText(j)}
                    </span>
                    {j.duration_sec ? <small>{clock(j.duration_sec)}</small> : null}
                  </button>
                  {(j.status === "processing" || j.status === "queued") && <div className="tr-bar"><span style={{ width: `${Math.max(3, j.progress)}%` }} /></div>}
                  {j.status === "failed" && <small className="tr-warn">{j.error}</small>}
                  {j.status !== "processing" && (
                    <button type="button" className="tr-x" title="মুছুন" onClick={async () => { await deleteTranscription(j.id); qc.invalidateQueries({ queryKey: ["transcriptions"] }); }}><Trash2 size={15} /></button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

function Result({ id, editor, onDeleted }: { id: number; editor: Editor; onDeleted: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["transcription", id], queryFn: () => getTranscription(id) });
  const [segs, setSegs] = useState<Segment[] | null>(null);
  const [audio, setAudio] = useState<string | null>(null);
  const [cur, setCur] = useState(-1);
  const player = useRef<HTMLAudioElement>(null);

  useEffect(() => { if (q.data?.segments && segs === null) setSegs(q.data.segments); }, [q.data, segs]);
  useEffect(() => {
    let url: string | null = null;
    if (q.data?.has_audio) fetchAudioUrl(id).then((u) => { url = u; setAudio(u); }).catch(() => undefined);
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [id, q.data?.has_audio]);

  if (!q.data || !segs) return <div className="tr-body"><p className="tr-muted">লোড হচ্ছে…</p></div>;

  const setSeg = (i: number, patch: Partial<Segment>) => setSegs(segs.map((s, k) => (k === i ? { ...s, ...patch } : s)));

  function node(s: Segment, asQuote: boolean) {
    const mark = { type: "factCheck", attrs: { key: key(), status: "pending", note: "ট্রান্সক্রিপ্ট-খসড়া — যাচাই বাকি" } };
    const content = [{ type: "text", text: s.text, marks: [mark] }];
    return asQuote
      ? { type: "pullQuote", attrs: { attribution: s.speaker || null }, content }
      : { type: "paragraph", content };
  }
  function insert(items: Segment[], asQuote = false) {
    const list = items.filter((s) => s.text.trim());
    if (!list.length) return;
    editor.chain().focus().insertContent(list.map((s) => node(s, asQuote))).run();
    toast.success(`${bn(list.length)}টি অংশ বসেছে — "যাচাই বাকি" চিহ্নসহ`);
  }
  async function save() {
    try { await saveTranscription(id, segs!); qc.invalidateQueries({ queryKey: ["transcription", id] }); toast.success("সংরক্ষিত"); }
    catch { toast.error("সংরক্ষণ করা যায়নি"); }
  }
  async function remove() {
    await deleteTranscription(id); qc.invalidateQueries({ queryKey: ["transcriptions"] }); onDeleted();
  }

  return (
    <div className="tr-body">
      <p className="tr-draft">খসড়া — যাচাই করুন। বাংলা শনাক্তকরণ নিখুঁত নয়; নাম, সংখ্যা ও উক্তি অবশ্যই অডিওর সাথে মিলিয়ে নিন।</p>
      {audio ? <audio ref={player} src={audio} controls className="tr-audio" onTimeUpdate={(e) => {
        const t = e.currentTarget.currentTime;
        setCur(segs.findIndex((s) => t >= s.start && t < s.end));
      }} /> : <p className="tr-muted">অডিও আর সংরক্ষিত নেই (মেয়াদ শেষ) — শুধু লেখা আছে।</p>}
      <ul className="tr-segs">
        {segs.map((s, i) => (
          <li key={i} className={i === cur ? "is-cur" : ""}>
            <button type="button" className="tr-time" disabled={!audio} onClick={() => { if (player.current) { player.current.currentTime = s.start; void player.current.play(); } }}>{clock(s.start)}</button>
            <div className="tr-seg-main">
              <input className="tr-speaker" placeholder="বক্তা (যেমন: বক্তা ১)" value={s.speaker ?? ""} onChange={(e) => setSeg(i, { speaker: e.target.value })} />
              <textarea value={s.text} rows={2} onChange={(e) => setSeg(i, { text: e.target.value })} />
              <div className="tr-seg-actions">
                <button type="button" onClick={() => insert([s])}>লেখায় বসান</button>
                <button type="button" onClick={() => insert([s], true)}>উদ্ধৃতি হিসেবে</button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <footer className="tr-foot">
        <button type="button" className="tr-btn" onClick={() => insert(segs)}>সব বসান</button>
        <button type="button" className="tr-btn tr-ghost" onClick={save}>সম্পাদনা সংরক্ষণ</button>
        <button type="button" className="tr-btn tr-ghost tr-danger" onClick={remove}>অডিও ও লেখা মুছুন</button>
      </footer>
    </div>
  );
}
