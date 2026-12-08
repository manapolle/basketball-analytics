# DRBL abuse / bot-protection audit (2026-10-31)

Phase 1 findings before code and Cloudflare changes. Traffic context: Cloudflare reported ~750k pageviews / ~748k visits (2026-10-17–31), ~96% unknown browser/OS, spike ~2026-10-23–24, heavy paths `/acquisitions`, `/compare`, `/ask`.

**Do not treat unknown UA / OS as proof of malice.** Many legitimate clients (privacy browsers, in-app WebViews, prefetch, link expanders, monitoring) omit or spoof those fields. Treat volume + expensive paths as the signal.

## Architecture (confirmed)

| Layer | What it is |
|---|---|
| Deploy | OpenNext on Cloudflare Workers (`wrangler.jsonc` → `worker.ts` wraps `.open-next/worker.js`) |
| Domains | Custom Domains `drbl.io` / `www.drbl.io` (www → apex 301 in `worker.ts`) |
| Also exposed | `workers_dev: true` → `*.workers.dev` serves the same Worker |
| Edge HTML cache | KV `PAGE_CACHE` for safe GET HTML (locale-keyed). Skips `/api`, `/internal`, `_next`, and query keys outside an allowlist |
| Edge rate limit | Workers Rate Limiting binding `API_RATE_LIMITER` (60 / 60s / IP / colo), keys `api:{ip}` and `ask:{ip}` |
| Client IP | `cf-connecting-ip` only (not `X-Forwarded-For`) |
| App analytics | Privacy policy: no first-party analytics. Cloudflare dashboard Web Analytics / Traffic counts **all** requests, including bots |

## Expensive surfaces (confirmed)

| Path | Cost | Edge RL today | Page cache |
|---|---|---|---|
| `/ask?q=…` | Full query engine SSR (known OOM risk under crawler storms) | Yes (`ask:{ip}`) | No (`q` not cacheable) |
| `/compare?a=&b=` | Multi-season career loads + compare math | **No** | No (`a`/`b` not cacheable) |
| `/acquisitions?team=&player=` | Transaction graph / story SSR | **No** | No |
| `/api/*` | Mixed; includes live scores, search→ESPN, explore board | Yes (`api:{ip}` 60/min) | N/A |
| `POST /api/gm/league` | Builds full real-season Franchise Lab league | Only general API 60/min | N/A |
| `POST /api/one-shot/leaderboard` | Write all-time board | General API | N/A |
| `POST /api/suggestions` | Write suggestions (honeypot field exists) | General API | N/A |
| `/api/search` | May call ESPN | General API | N/A |

Ask is **not** an LLM chat endpoint; it runs a local query engine. Workers AI appears only for optional tone/sentiment paths (privacy page), not `/ask`.

## Origin bypass (confirmed + hypothesis)

- **Confirmed:** Traffic to Custom Domains is Cloudflare-proxied; Worker sees `cf-connecting-ip`.
- **Confirmed:** `workers.dev` is enabled and serves the same build (perf lab notes hit it). Bots that discover the workers.dev hostname skip zone WAF/Bot Fight rules attached only to `drbl.io`.
- **Hypothesis:** Direct origin IP bypass is unlikely for Workers Custom Domains (no classic origin server), but workers.dev is the practical bypass for zone-only WAF.

## Analytics vs bots (confirmed)

- Site claims no user analytics; Cloudflare Traffic/Web Analytics still counts bots as visits.
- Unknown browser/OS share (~96%) is **compatible with** bot/scraper traffic **or** privacy clients; not dispositive alone.
- Oct 23–24 spike aligns with deploy/perf work windows in-repo; could be crawlers, warmers, or both.

## Risk ranking

| Priority | Issue | Status |
|---|---|---|
| P0 | `/compare` and `/acquisitions` heavy SSR uncapped at edge | Confirmed gap |
| P0 | `workers.dev` bypasses zone WAF | Confirmed |
| P0 | `POST /api/gm/league` can mint huge payloads at 60/min/IP | Confirmed |
| P1 | Ask query length / complexity uncapped in engine | Confirmed |
| P1 | Explore board `page` unbounded (CPU on huge offsets) | Confirmed |
| P1 | Single 60/min bucket for all `/api` (live scores share budget with heavy POSTs) | Confirmed design tradeoff |
| P2 | No app-level abuse metrics (privacy forbids request logs) | Confirmed |
| P2 | Zone Bot Fight / Super Bot Fight / WAF rate rules not in repo (dashboard-only) | Hypothesis: may be partially on |
| P3 | Turnstile on every page | Not recommended; only if POSTs abused |

## What we will not do

- Site-wide CAPTCHA / invasive fingerprinting
- Blanket country/ASN/UA bans without evidence
- Assume Enterprise `cf.bot_management.score`
- Block Googlebot / Bingbot / normal social preview crawlers
- Deploy Cloudflare dashboard settings without approval
