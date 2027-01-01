import type { Peer } from "@/lib/collabSession";
import "@/components/editor/collab.css";

interface Props {
  peers: Peer[];
  status: "connecting" | "connected" | "disconnected";
  canWrite: boolean;
  synced: boolean;
  onFallback?: () => void;
  maxWriters: number;
}

const STATUS_TEXT = { connecting: "সংযোগ হচ্ছে…", connected: "সংযুক্ত", disconnected: "সংযোগ বিচ্ছিন্ন — আবার চেষ্টা চলছে" } as const;

export default function CollabBar({ peers, status, canWrite, synced, onFallback, maxWriters }: Props) {
  // একই ব্যক্তি একাধিক ট্যাবে থাকলে নাম+রঙ দিয়ে একবারই দেখাই
  const seen = new Set<string>();
  const uniq = peers.filter((p) => {
    const k = `${p.name}|${p.color}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return (
    <div className={`collab-bar is-${status}`} role="status" aria-live="polite">
      <span className="collab-dot" aria-hidden="true" />
      <span className="collab-status">{status === "disconnected" && synced ? "অফলাইন — লেখা এই ডিভাইসে জমছে, ইন্টারনেট ফিরলে নিজে সিঙ্ক হবে" : STATUS_TEXT[status]}</span>
      <span className="collab-count">· {uniq.length.toLocaleString("bn-BD")} জন এই লেখায়</span>
      <span className="collab-avatars">
        {uniq.map((p) => (
          <span key={p.clientId} className="collab-avatar" style={{ background: p.color }} title={`${p.name}${p.me ? " (আপনি)" : ""}${p.writer ? "" : " — শুধু পড়ছেন"}`}>
            {(p.name || "?").trim().charAt(0)}
          </span>
        ))}
      </span>
      {!synced && status !== "connected" && onFallback && (
        <button type="button" className="collab-fallback" onClick={onFallback}>সহ-সম্পাদনা ছাড়াই লিখুন (একা)</button>
      )}
      {!canWrite && <span className="collab-ro">আপনি শুধু পড়তে পারবেন (সর্বোচ্চ {maxWriters.toLocaleString("bn-BD")} জন একসাথে লিখতে পারেন, রিভিউ-পরবর্তী লেখা বদলানো যায় না)</span>}
    </div>
  );
}
