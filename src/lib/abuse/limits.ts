/**
 * Shared abuse caps for expensive public surfaces.
 * Edge rate limiting lives in worker.ts (cf-connecting-ip). These caps stop
 * pathological query shapes even when the client is under the IP budget.
 */

/** Ask DRBL natural-language / builder composed query. */
export const MAX_ASK_QUERY_CHARS = 240;

/** POST JSON bodies for write APIs (suggestions, one-shot, gm league). */
export const MAX_JSON_BODY_BYTES = 64 * 1024;

/** Franchise Lab seed POST — league JSON is huge; refuse oversized bodies early. */
export const MAX_GM_LEAGUE_BODY_BYTES = 8 * 1024;

/** Explore players infinite-scroll page index (1-based). */
export const MAX_EXPLORE_PLAYERS_PAGE = 200;

/** Compare player id query params. */
export const MAX_COMPARE_ID_CHARS = 32;

export function clampAskQuery(raw: string): { query: string; truncated: boolean } {
  const trimmed = raw.trim();
  if (trimmed.length <= MAX_ASK_QUERY_CHARS) {
    return { query: trimmed, truncated: false };
  }
  return {
    query: trimmed.slice(0, MAX_ASK_QUERY_CHARS).trimEnd(),
    truncated: true,
  };
}

export function clampExplorePage(page: number): number {
  if (!Number.isFinite(page) || page < 1) return 1;
  return Math.min(MAX_EXPLORE_PLAYERS_PAGE, Math.floor(page));
}

/**
 * Client IP for rate limiting. Only trust Cloudflare's connecting IP.
 * Never fall back to X-Forwarded-For (spoofable).
 */
export function cloudflareClientIp(headers: Headers): string | null {
  const ip = headers.get("cf-connecting-ip")?.trim();
  return ip || null;
}

export function contentLengthExceeds(
  request: Request,
  maxBytes: number
): boolean {
  const raw = request.headers.get("content-length");
  if (raw == null || raw === "") return false;
  const n = Number(raw);
  return Number.isFinite(n) && n > maxBytes;
}
