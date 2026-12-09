import { useEffect } from "react";

export type DocumentMetaOptions = {
  title: string;
  description?: string | undefined;
  ogType?: "website" | "article" | undefined;
  twitterCard?: "summary" | "summary_large_image" | undefined;
};

function upsertMeta(attr: "name" | "property", key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

/** Keeps document title and social metadata synchronized across client routes. */
export function useDocumentMeta(options: DocumentMetaOptions) {
  useEffect(() => {
    document.title = options.title;
    upsertMeta("property", "og:title", options.title);
    upsertMeta("property", "og:type", options.ogType ?? "website");
    upsertMeta("name", "twitter:card", options.twitterCard ?? "summary");
    if (options.description) {
      upsertMeta("name", "description", options.description);
      upsertMeta("property", "og:description", options.description);
    }
  }, [options.title, options.description, options.ogType, options.twitterCard]);
}
