/** অফলাইন সমর্থন: সম্পাদনাধীন লেখার কপি শুধু এই ডিভাইসে, ব্যবহারকারী-ভিত্তিক; লগআউটে মুছে যায়। */
import { authStorage } from "@/lib/authStorage";

const PREFIX = "offline:";

function ownerKey(): string | null {
  const t = authStorage.access();
  if (!t) return null;
  try {
    const payload = JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return String(payload.sub ?? "");
  } catch {
    return null;
  }
}

export function saveSnapshot(kind: string, id: number, data: unknown): void {
  const owner = ownerKey();
  if (!owner) return;
  try {
    localStorage.setItem(`${PREFIX}${kind}:${id}`, JSON.stringify({ owner, at: Date.now(), data }));
  } catch {
    /* কোটা ভরা — অফলাইন কপি ঐচ্ছিক */
  }
}

export function loadSnapshot<T>(kind: string, id: number): T | null {
  const owner = ownerKey();
  try {
    const raw = localStorage.getItem(`${PREFIX}${kind}:${id}`);
    if (!raw || !owner) return null;
    const v = JSON.parse(raw) as { owner: string; data: T };
    return v.owner === owner ? v.data : null;
  } catch {
    return null;
  }
}

/** সার্ভারে পৌঁছানো যায়নি (রেসপন্সই নেই) — অফলাইন/সার্ভার বন্ধ */
export function isNetworkError(err: unknown): boolean {
  return !!err && typeof err === "object" && "isAxiosError" in err && !(err as { response?: unknown }).response;
}

export async function clearOfflineData(): Promise<void> {
  try {
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith(PREFIX) || k.startsWith("collab-epoch-")) localStorage.removeItem(k);
    }
    const dbs = (await indexedDB.databases?.()) ?? [];
    await Promise.all(
      dbs
        .filter((d) => d.name && d.name.startsWith("article-"))
        .map((d) => new Promise<void>((res) => { const r = indexedDB.deleteDatabase(d.name!); r.onsuccess = r.onerror = r.onblocked = () => res(); })),
    );
  } catch {
    /* উপেক্ষা */
  }
}

export async function resetIndexedDb(name: string): Promise<void> {
  await new Promise<void>((res) => {
    const r = indexedDB.deleteDatabase(name);
    r.onsuccess = r.onerror = r.onblocked = () => res();
  });
}
