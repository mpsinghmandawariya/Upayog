const CDN_BASE = import.meta.env.VITE_CDN_BASE_URL?.trim().replace(/\/+$/, "") || "";
const API_BASE = import.meta.env.VITE_API_BASE_URL?.trim() || "";

function getApiOrigin(): string {
  if (!API_BASE) return "";
  try {
    return new URL(API_BASE, window.location.origin).origin;
  } catch {
    return "";
  }
}

/**
 * Resolves uploaded media and static asset paths through the configured CDN edge URL
 * when available, falling back cleanly to the API origin or same-origin relative path.
 */
export function resolveAssetUrl(urlOrPath?: string | null): string {
  if (!urlOrPath) return "";
  const trimmed = urlOrPath.trim();
  if (!trimmed) return "";

  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:")
  ) {
    return trimmed;
  }

  const normalizedPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  if (CDN_BASE && normalizedPath.startsWith("/uploads/")) {
    return `${CDN_BASE}${normalizedPath}`;
  }

  const apiOrigin = typeof window !== "undefined" ? getApiOrigin() : "";
  if (normalizedPath.startsWith("/uploads/") && apiOrigin) {
    return `${apiOrigin}${normalizedPath}`;
  }

  return normalizedPath;
}

export function getClientCdnSummary(): { enabled: boolean; baseUrl: string | null } {
  return {
    enabled: Boolean(CDN_BASE),
    baseUrl: CDN_BASE || null
  };
}
