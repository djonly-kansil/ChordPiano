import { previewPathPrefix } from "../preview-path-prefix.ts";

/** Public asset URL that still works when the preview is mounted under a path prefix. */
export function assetUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (typeof window === "undefined") return normalized;
  const prefix = previewPathPrefix(window.location.hostname, window.location.pathname);
  return prefix ? `${prefix}${normalized}` : normalized;
}
