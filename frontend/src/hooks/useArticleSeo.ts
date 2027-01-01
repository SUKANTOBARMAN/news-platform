import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";

import { getArticleMeta, getSlugRedirect } from "@/api/seo";

const MANAGED = "data-seo-managed";

function setMeta(attr: "name" | "property", key: string, value: string) {
  const el = document.createElement("meta");
  el.setAttribute(attr, key);
  el.setAttribute("content", value);
  el.setAttribute(MANAGED, "1");
  document.head.appendChild(el);
}

/** আর্টিকেল পেজের <head> — title, description, canonical, Open Graph, Twitter, JSON-LD (পেজ ছাড়লে মুছে যায়) */
export function useArticleSeo(slug: string, enabled: boolean) {
  const { data } = useQuery({ queryKey: ["article-meta", slug], queryFn: () => getArticleMeta(slug), enabled: enabled && !!slug, staleTime: 300_000 });

  useEffect(() => {
    if (!data) return;
    const prevTitle = document.title;
    document.title = data.title;
    setMeta("name", "description", data.description);
    setMeta("name", "robots", data.robots);
    Object.entries(data.og).forEach(([k, v]) => setMeta("property", k, v));
    Object.entries(data.twitter).forEach(([k, v]) => setMeta("name", k, v));
    const link = document.createElement("link");
    link.rel = "canonical";
    link.href = data.canonical;
    link.setAttribute(MANAGED, "1");
    document.head.appendChild(link);
    const ld = document.createElement("script");
    ld.type = "application/ld+json";
    ld.text = JSON.stringify(data.json_ld);
    ld.setAttribute(MANAGED, "1");
    document.head.appendChild(ld);
    return () => {
      document.title = prevTitle;
      document.head.querySelectorAll(`[${MANAGED}]`).forEach((n) => n.remove());
    };
  }, [data]);
}

/** পুরনো slug হলে নতুন slug খুঁজে দেয় (404 হলে ব্যবহার) */
export function useSlugRedirect(slug: string, enabled: boolean) {
  return useQuery({ queryKey: ["slug-redirect", slug], queryFn: () => getSlugRedirect(slug), enabled: enabled && !!slug, retry: false });
}
