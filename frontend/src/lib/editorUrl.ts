/** এডিটরে ব্যবহৃত URL-এর যাচাই/স্বাভাবিকীকরণ (সার্ভারের যাচাইয়ের সাথে মিল রেখে) */

const SOCIAL: { platform: string; hosts: string[] }[] = [
  { platform: "twitter", hosts: ["twitter.com", "x.com"] },
  { platform: "instagram", hosts: ["instagram.com"] },
  { platform: "facebook", hosts: ["facebook.com", "fb.watch", "fb.com"] },
  { platform: "tiktok", hosts: ["tiktok.com"] },
  { platform: "youtube", hosts: ["youtube.com", "youtu.be"] },
  { platform: "telegram", hosts: ["t.me"] },
  { platform: "threads", hosts: ["threads.net"] },
  { platform: "vimeo", hosts: ["vimeo.com"] },
  { platform: "spotify", hosts: ["open.spotify.com"] },
  { platform: "soundcloud", hosts: ["soundcloud.com"] },
];
const YT_HOSTS = ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "youtube-nocookie.com", "www.youtube-nocookie.com"];

function hostMatches(host: string, list: string[]) {
  host = host.toLowerCase();
  return list.some((h) => host === h || host.endsWith("." + h));
}

/** স্কিম না থাকলে https:// বসায়; ইমেইল/ফোন চিনে mailto:/tel: দেয়; অনুমোদনহীন হলে null */
export function normalizeLink(input: string): string | null {
  let v = input.trim();
  if (!v) return null;
  if (/^[\w.+-]+@[\w-]+\.[\w.-]+$/.test(v)) return `mailto:${v}`;
  if (/^\+?[\d\s-]{6,}$/.test(v)) return `tel:${v.replace(/\s|-/g, "")}`;
  if (v.startsWith("/") && !v.startsWith("//")) return v;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(v)) v = `https://${v}`;
  try {
    const u = new URL(v);
    if (!["http:", "https:", "mailto:", "tel:"].includes(u.protocol)) return null;
    if ((u.protocol === "http:" || u.protocol === "https:") && !u.hostname.includes(".")) return null;
    return u.protocol === "mailto:" || u.protocol === "tel:" ? v : u.toString();
  } catch {
    return null;
  }
}

export function normalizeHttp(input: string): URL | null {
  const n = normalizeLink(input);
  if (!n || !/^https?:/i.test(n)) return null;
  try {
    return new URL(n);
  } catch {
    return null;
  }
}

export function parseYoutube(input: string): string | null {
  const u = normalizeHttp(input);
  if (!u || !hostMatches(u.hostname, YT_HOSTS)) return null;
  return u.toString();
}

export function parseSocial(input: string): { url: string; platform: string } | null {
  const u = normalizeHttp(input);
  if (!u) return null;
  const hit = SOCIAL.find((s) => hostMatches(u.hostname, s.hosts));
  return hit ? { url: u.toString(), platform: hit.platform } : null;
}

export function parseAudio(input: string): string | null {
  const v = input.trim();
  if (v.startsWith("/") && !v.startsWith("//")) return v;
  const u = normalizeHttp(v);
  return u ? u.toString() : null;
}
