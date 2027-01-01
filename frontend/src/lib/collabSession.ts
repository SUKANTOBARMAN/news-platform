import { HocuspocusProvider } from "@hocuspocus/provider";
import { IndexeddbPersistence } from "y-indexeddb";
import * as Y from "yjs";

import type { CollabAccess } from "@/api/collab";
import { authStorage } from "@/lib/authStorage";
import { resetIndexedDb } from "@/lib/offline";

export interface CollabSession {
  ydoc: Y.Doc;
  provider: HocuspocusProvider;
  access: CollabAccess;
  /** এই ডিভাইসের অফলাইন কপি লোড হয়েছে */
  localReady: Promise<void>;
  destroy: () => void;
}

export function collabUrl(): string {
  const env = (import.meta.env.VITE_COLLAB_URL as string | undefined) ?? "";
  if (env) return env;
  const proto = window.location.protocol === "https:" ? "wss" : "ws";
  // ডেভেলপমেন্টে collab সার্ভিস আলাদা পোর্টে; প্রোডাকশনে nginx-এর /collab পথে
  return import.meta.env.DEV ? `${proto}://${window.location.hostname}:4321` : `${proto}://${window.location.host}/collab`;
}

export async function createCollabSession(articleId: number, access: CollabAccess): Promise<CollabSession> {
  // অফলাইন কপি (IndexedDB): সার্ভারের অবস্থা রিসেট হয়ে থাকলে (epoch বদলালে) পুরনো কপি ফেলে দিই — নইলে পুরনো লেখা ফিরে আসত
  const dbName = `article-${articleId}`;
  const epochKey = `collab-epoch-${articleId}`;
  if (access.epoch && localStorage.getItem(epochKey) !== access.epoch) {
    await resetIndexedDb(dbName);
    localStorage.setItem(epochKey, access.epoch);
  }
  const ydoc = new Y.Doc();
  const idb = new IndexeddbPersistence(dbName, ydoc);
  const provider = new HocuspocusProvider({
    url: collabUrl(),
    name: `article-${articleId}`,
    document: ydoc,
    token: () => authStorage.access() ?? "",
  });
  provider.awareness?.setLocalStateField("writer", access.can_write);
  return {
    ydoc,
    provider,
    access,
    localReady: idb.whenSynced.then(() => undefined),
    destroy: () => {
      void idb.destroy();
      provider.destroy();
      ydoc.destroy();
    },
  };
}

export interface Peer {
  clientId: number;
  name: string;
  color: string;
  writer: boolean;
  me: boolean;
}

/** awareness থেকে সংযুক্ত সবার তালিকা + কে "নেতা" (সবচেয়ে ছোট clientID-র লেখক — সেই সার্ভারে সেভ করে) */
export function readPeers(session: CollabSession): { peers: Peer[]; leaderId: number | null } {
  const aw = session.provider.awareness;
  if (!aw) return { peers: [], leaderId: null };
  const peers: Peer[] = [];
  aw.getStates().forEach((st, clientId) => {
    const u = (st as { user?: { name?: string; color?: string }; writer?: boolean }).user;
    peers.push({
      clientId,
      name: u?.name ?? "অজানা",
      color: u?.color ?? "#64748b",
      writer: !!(st as { writer?: boolean }).writer,
      me: clientId === aw.clientID,
    });
  });
  const writers = peers.filter((p) => p.writer).map((p) => p.clientId);
  return { peers, leaderId: writers.length ? Math.min(...writers) : null };
}
