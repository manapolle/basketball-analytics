/**
 * Coarse abuse telemetry. No IPs, no query strings, no bodies.
 * Counters live in the isolate; Workers Observability may retain console lines
 * briefly. This is for deploy-time grepping and synthetic tests — not a SIEM.
 */

export type AbuseMetricKind =
  | "rate_limited"
  | "query_clamped"
  | "body_too_large"
  | "heavy_page";

type Bucket = {
  kind: AbuseMetricKind;
  route: string;
  count: number;
};

const buckets = new Map<string, Bucket>();

function key(kind: AbuseMetricKind, route: string): string {
  return `${kind}:${route}`;
}

/** Increment a counter and occasionally emit a compact console line. */
export function noteAbuse(
  kind: AbuseMetricKind,
  route: string,
  every = 25
): void {
  const k = key(kind, route);
  const prev = buckets.get(k);
  const next: Bucket = prev
    ? { ...prev, count: prev.count + 1 }
    : { kind, route, count: 1 };
  buckets.set(k, next);
  if (next.count === 1 || next.count % every === 0) {
    console.warn(
      JSON.stringify({
        drbl_abuse: true,
        kind: next.kind,
        route: next.route,
        count: next.count,
      })
    );
  }
}

/** Test helper — snapshot then clear. */
export function takeAbuseMetrics(): Bucket[] {
  const out = [...buckets.values()].map((b) => ({ ...b }));
  buckets.clear();
  return out;
}
