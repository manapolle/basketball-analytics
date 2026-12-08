/**
 * Abuse caps + IP trust helpers.
 * Run: npx tsx scripts/test-abuse-limits.ts
 */
import assert from "node:assert/strict";

import {
  MAX_ASK_QUERY_CHARS,
  MAX_EXPLORE_PLAYERS_PAGE,
  clampAskQuery,
  clampExplorePage,
  cloudflareClientIp,
  contentLengthExceeds,
} from "../src/lib/abuse/limits";
import { noteAbuse, takeAbuseMetrics } from "../src/lib/abuse/metrics";
import { parseExplorePlayersPage } from "../src/data/queries/explore-players-board";

// Ordinary visitor-sized ask query.
const short = clampAskQuery("  Who led the NBA in DRBL/100 last season?  ");
assert.equal(short.truncated, false);
assert.match(short.query, /^Who led/);

// Pathological long query is clamped, not rejected with 500.
const long = clampAskQuery("x".repeat(MAX_ASK_QUERY_CHARS + 80));
assert.equal(long.truncated, true);
assert.equal(long.query.length, MAX_ASK_QUERY_CHARS);

// Explore pagination cannot walk unbounded offsets.
assert.equal(clampExplorePage(1), 1);
assert.equal(clampExplorePage(0), 1);
assert.equal(clampExplorePage(9999), MAX_EXPLORE_PLAYERS_PAGE);
assert.equal(parseExplorePlayersPage("9999"), MAX_EXPLORE_PLAYERS_PAGE);
assert.equal(parseExplorePlayersPage("-3"), 1);

// Only cf-connecting-ip is trusted (spoofed XFF ignored).
const spoofed = new Headers({
  "x-forwarded-for": "1.2.3.4",
  "cf-connecting-ip": "203.0.113.9",
});
assert.equal(cloudflareClientIp(spoofed), "203.0.113.9");
assert.equal(cloudflareClientIp(new Headers({ "x-forwarded-for": "1.2.3.4" })), null);

// Body size gate uses Content-Length when present.
assert.equal(
  contentLengthExceeds(
    new Request("https://drbl.io/api/gm/league", {
      method: "POST",
      headers: { "content-length": "999999" },
    }),
    8 * 1024
  ),
  true
);
assert.equal(
  contentLengthExceeds(
    new Request("https://drbl.io/api/gm/league", {
      method: "POST",
      headers: { "content-length": "128" },
    }),
    8 * 1024
  ),
  false
);

// Metrics never require PII — route + kind only.
takeAbuseMetrics();
noteAbuse("rate_limited", "/ask", 1);
noteAbuse("rate_limited", "/ask", 1);
const snap = takeAbuseMetrics();
assert.equal(snap.length, 1);
assert.equal(snap[0]?.kind, "rate_limited");
assert.equal(snap[0]?.route, "/ask");
assert.equal(snap[0]?.count, 2);

console.log("abuse limits ok", {
  maxAsk: MAX_ASK_QUERY_CHARS,
  maxPage: MAX_EXPLORE_PLAYERS_PAGE,
});
