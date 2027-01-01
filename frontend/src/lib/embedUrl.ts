/** সোশ্যাল/মিডিয়া এমবেড: লেবেল, লিংক-শনাক্তকরণ (দ্রুত, শুধু পেস্ট-প্রম্পটের জন্য), ক্লিকে iframe বসানো। */

export const PLATFORM_LABELS: Record<string, string> = {
  youtube: "ইউটিউব", vimeo: "ভিমিও", spotify: "স্পটিফাই", soundcloud: "সাউন্ডক্লাউড",
  twitter: "X", facebook: "ফেসবুক", instagram: "ইনস্টাগ্রাম", tiktok: "টিকটক", telegram: "টেলিগ্রাম", threads: "থ্রেডস",
};

const HOSTS = /^(?:www\.|m\.|mobile\.)?(youtube\.com|youtu\.be|vimeo\.com|open\.spotify\.com|soundcloud\.com|twitter\.com|x\.com|facebook\.com|fb\.watch|instagram\.com|tiktok\.com|t\.me)$/i;

/** পেস্ট করা লেখা একটিমাত্র চেনা-হোস্টের লিংক কি? (চূড়ান্ত যাচাই সার্ভারে) */
export function looksEmbeddable(text: string): string | null {
  const t = text.trim();
  if (!t || /\s/.test(t) || t.length > 2048) return null;
  try {
    const u = new URL(t);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password) return null;
    return HOSTS.test(u.hostname) && u.pathname.length > 1 ? t : null;
  } catch {
    return null;
  }
}

interface FrameSpec { src: string; aspect?: string; height?: number }

export function frameSpec(platform: string, id: string, url: string): FrameSpec | null {
  const enc = encodeURIComponent;
  switch (platform) {
    case "youtube": return id ? { src: `https://www.youtube-nocookie.com/embed/${enc(id)}`, aspect: "16 / 9" } : null;
    case "vimeo": return id ? { src: `https://player.vimeo.com/video/${enc(id)}?dnt=1`, aspect: "16 / 9" } : null;
    case "spotify": return id ? { src: `https://open.spotify.com/embed/${id.split("/").map(enc).join("/")}`, height: id.startsWith("track") || id.startsWith("episode") ? 152 : 352 } : null;
    case "soundcloud": return { src: `https://w.soundcloud.com/player/?url=${enc(url)}`, height: 166 };
    case "twitter": return id ? { src: `https://platform.twitter.com/embed/Tweet.html?id=${enc(id)}&dnt=true`, height: 520 } : null;
    case "instagram": return id ? { src: `https://www.instagram.com/${id.split("/").map(enc).join("/")}/embed`, height: 640 } : null;
    case "tiktok": return id ? { src: `https://www.tiktok.com/embed/v2/${enc(id)}`, height: 740 } : null;
    case "facebook": return { src: `https://www.facebook.com/plugins/post.php?href=${enc(url)}&show_text=true&width=500`, height: 560 };
    case "telegram": return id ? { src: `https://t.me/${id.split("/").map(enc).join("/")}?embed=1`, height: 420 } : null;
    default: return null;
  }
}

/** ক্লিক করলে তবেই তৃতীয় পক্ষের iframe লোড হয় — তার আগে কোনো স্ক্রিপ্ট/ট্র্যাকার নয় */
export function activateEmbedCard(card: HTMLElement): void {
  if (card.dataset.loaded === "1") return;
  const platform = card.dataset.platform ?? "";
  const spec = frameSpec(platform, card.dataset.embedId ?? "", card.dataset.url ?? "");
  if (!spec || !/^https:\/\//.test(spec.src)) return;
  const wrap = document.createElement("div");
  wrap.className = "embed-frame";
  if (spec.aspect) wrap.style.aspectRatio = spec.aspect;
  const f = document.createElement("iframe");
  f.src = spec.src;
  f.loading = "lazy";
  f.title = `${PLATFORM_LABELS[platform] ?? "এমবেড"} এমবেড`;
  f.setAttribute("sandbox", "allow-scripts allow-same-origin allow-popups allow-presentation allow-forms");
  f.setAttribute("allow", "encrypted-media; fullscreen; picture-in-picture");
  f.referrerPolicy = "strict-origin-when-cross-origin";
  f.style.cssText = `width:100%;border:0;${spec.aspect ? "height:100%;" : `height:${spec.height ?? 400}px;`}`;
  wrap.appendChild(f);
  card.dataset.loaded = "1";
  card.replaceChildren(wrap);
  const url = card.dataset.url ?? "";
  if (/^https?:\/\//.test(url)) {
    const a = document.createElement("a");
    a.className = "embed-original";
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer nofollow";
    a.textContent = "মূল পোস্ট দেখুন ↗";
    card.appendChild(a);
  }
}
