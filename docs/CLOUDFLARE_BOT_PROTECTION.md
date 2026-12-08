# Cloudflare bot protection for drbl.io (manual — do not auto-deploy)

Companion to [`ABUSE_AUDIT.md`](./ABUSE_AUDIT.md). **No dashboard changes are applied by CI.** Review, then configure in the Cloudflare UI. Prefer Managed Challenge over Block until Security Events prove clean.

Repo already rate-limits `/api/*` and `/ask?q=` in `worker.ts` via Workers Rate Limiting (`cf-connecting-ip`). This doc covers **zone** WAF / Bot Fight settings that workers.dev traffic does **not** inherit.

## Plan assumptions

| Feature | Typical plan |
|---|---|
| Bot Fight Mode | Free |
| Super Bot Fight Mode | Pro+ |
| WAF custom rules | Free (limited) / Pro+ |
| WAF rate limiting rules | Free (limited) / Pro+ |
| `cf.bot_management.score` | Enterprise Bot Management only — **do not use in rules unless subscribed** |
| Turnstile | Free widget; use only on proven-abuse POSTs |

If the zone is Free: enable Bot Fight Mode + custom rules you have quota for. If Pro+: prefer **Super Bot Fight Mode** (skippable for verified tools) over Free Bot Fight Mode.

## 0. workers.dev bypass (do first)

`wrangler.jsonc` has `"workers_dev": true`. Zone WAF on `drbl.io` does not protect `*.workers.dev`.

**Recommended (pick one):**

1. Cloudflare dashboard → Workers → `basketball-analytics` → Settings → disable workers.dev **or**
2. Keep workers.dev for ops, but add a Worker route / Access policy, or accept it as an unprotected alternate host and monitor.

Rollback: re-enable workers.dev.

## 1. Super Bot Fight Mode (Pro+) or Bot Fight Mode (Free)

### Pro+ — Super Bot Fight Mode (preferred)

Security → Settings → Bot traffic → Super Bot Fight Mode:

| Grouping | Initial action |
|---|---|
| Definitely automated | **Managed Challenge** |
| Likely automated | **Managed Challenge** |
| Verified bots | **Allow** |

Leave Static resource protection off initially (avoids fighting `_next/static`).

Rollback: set all groupings to Allow.

### Free — Bot Fight Mode

Security → Settings → Bot traffic → Bot Fight Mode → On.

**Caveat:** cannot Skip with custom rules. If it breaks a needed client, turn it off and upgrade to Super Bot Fight Mode.

## 2. Preserve search + social crawlers

Already in `src/app/robots.ts`: AI training crawlers disallowed; Googlebot/Bingbot allowed.

Optional custom rule (Log first, then Skip SBFM if needed) for verified search bots only if SBFM false-positives appear:

```txt
(cf.client.bot) or (http.user_agent contains "Googlebot") or (http.user_agent contains "bingbot")
```

Action: **Skip** → All Super Bot Fight Mode rules (Pro+ only).  
Do **not** Skip rate limiting for the whole site.

Social preview UAs (Slackbot, Twitterbot, facebookexternalhit, LinkedInBot) should generally pass as non-attacking; challenge only if they hammer expensive query URLs.

## 3. WAF custom rules (Managed Challenge)

Create under Security → Security rules → Custom rules. Deploy as **Managed Challenge** first; switch to Block only after Events look clean.

### 3a. AI training crawlers (align with robots.ts)

Name: `Block AI training crawlers`  
Expression (edit list to match `src/app/robots.ts`):

```txt
(http.user_agent contains "GPTBot") or (http.user_agent contains "ClaudeBot") or (http.user_agent contains "CCBot") or (http.user_agent contains "Bytespider") or (http.user_agent contains "Amazonbot") or (http.user_agent contains "Google-Extended") or (http.user_agent contains "meta-externalagent")
```

Action: **Block** (these are explicitly disallowed in robots.txt).

### 3b. Expensive HTML with empty referer storms (optional, Log → Challenge)

Name: `Challenge heavy SSR query storms`  
Expression:

```txt
(http.request.uri.path eq "/ask" and http.request.uri.query contains "q=" and not cf.client.bot)
or (http.request.uri.path eq "/compare" and http.request.uri.query contains "a=" and not cf.client.bot)
or (http.request.uri.path eq "/acquisitions" and http.request.uri.query contains "player=" and not cf.client.bot)
```

Action: **Managed Challenge**  
False-positive risk: real users sharing deep links may see a one-time challenge. Prefer rate limiting (below) if challenges annoy humans.

## 4. WAF rate limiting rules (zone)

These complement Worker binding limits. Characteristics: counting **per IP**, delay of a few seconds possible.

| Name | Match | Rate | Period | Action |
|---|---|---|---|---|
| RL ask queries | `http.request.uri.path eq "/ask" and http.request.uri.query contains "q="` | 20 requests | 1 minute | Managed Challenge |
| RL compare | `http.request.uri.path eq "/compare" and len(http.request.uri.query) > 0` | 30 requests | 1 minute | Managed Challenge |
| RL acquisitions | `http.request.uri.path eq "/acquisitions" and len(http.request.uri.query) > 0` | 30 requests | 1 minute | Managed Challenge |
| RL API writes | `(http.request.uri.path eq "/api/gm/league" or http.request.uri.path eq "/api/one-shot/leaderboard" or http.request.uri.path eq "/api/suggestions") and http.request.method eq "POST"` | 10 requests | 1 minute | Block |
| RL API general | `starts_with(http.request.uri.path, "/api/")` | 120 requests | 1 minute | Managed Challenge |

Exclude verified bots from SEO-sensitive rules if the UI offers “Use verified bot metadata” / `not cf.client.bot`.

**Household / campus risk:** IP-based limits can throttle NAT. Keep thresholds above one active human (scores poll ~1/min). Do not set API general below ~60/min without watching Events.

Rollback: disable or delete the rate limiting rule.

## 5. Turnstile (only if needed)

Do **not** put Turnstile on every pageview.

Candidates after demonstrated abuse:

- `POST /api/suggestions`
- `POST /api/one-shot/leaderboard`

Use invisible/managed widget + server `siteverify`. Not implemented in-repo until abuse is proven.

## 6. What success looks like

| Signal | Where |
|---|---|
| Drop in Security Events challenges with stable human conversions | Security → Analytics / Events |
| Fewer Worker isolate OOMs / CPU spikes on `/ask` | Workers Observability (errors only; invocation logs off by privacy) |
| `429` rate from Worker (`Retry-After: 60`) stays small for browsers | Synthetic checks + optional `x-drbl-abuse` metrics |
| Search indexing intact | Google Search Console / Bing Webmaster |
| Social previews still render | Manual Slack/X/LinkedIn unfurl test |

## 7. What metrics cannot tell you

- Cloudflare “visits” ≠ humans (bots included).
- Unknown browser/OS ≠ bots.
- Worker Rate Limiting is per colo / approximate; not a precise global quota.
- Without Enterprise Bot Management, you cannot threshold on bot score in custom rules.

## 8. Coordination with repo

After Worker deploys that add `HEAVY_PAGE_RATE_LIMITER` / `WRITE_API_RATE_LIMITER` bindings, verify in Workers → basketball-analytics → Settings → Rate limiting that new namespace IDs actually deny (see comment in `wrangler.jsonc`: some new namespace IDs never denied in testing). If a new namespace never trips, rely on zone WAF rate rules above until fixed.
