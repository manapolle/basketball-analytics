# Speed: perf branch lab vs live site

**Perf:** archived buffered lab on `perf/cdn-html-cache` @ `99a73278` (`workers.dev` then). That tip is **not** deployed as a separate host anymore; `workers.dev` now serves current `main`.  
**Site:** fresh lab + wire probes on `https://drbl.io` (2026-10-24), same script `scripts/audit-perf-lab.mjs` (Chromium 1280×800, 3 runs, warm-ish, EDGE).

---

## Buffered paint (ms, medians)

| Route | Perf FCP | Site FCP | Perf LCP | Site LCP | LCP Δ |
| --- | ---: | ---: | ---: | ---: | ---: |
| home `/` | 896 | 1224 | **4048** | **4992** | +944 |
| explore | 268 | 244 | **816** | **864** | +48 |
| standings | 232 | 264 | **864** | **884** | +20 |
| player | 284 | 260 | **1080** | **1244** | +164 |

Explore / standings / player are within noise of the perf lab. Home LCP is still slower (findings paragraph `P` LCP element on both).

---

## Warm HTML TTFB (brotli wire)

Colo EDGE hits on `drbl.io` (median of 3):

| Route | TTFB | Wire bytes |
| --- | ---: | ---: |
| `/` | **58 ms** | 35 KB |
| `/explore/players` | **71 ms** | 31 KB |
| `/players/4065648` | **79 ms** | 36 KB |
| `/games/401914126` | **70 ms** | 41 KB |
| `/standings` | 1.14 s* | 30 KB |
| `/scores` | 1.07 s* | 27 KB |

\*Those two samples were STALE/refresh in this pass; other EDGE hits on the same host are typically ~70–100 ms.

`workers.dev` (same Worker build) was ~70–90 ms on the same paths when EDGE/HIT.

---

## Read

- **Cache path speed matches** what the perf work aimed for: warm br HTML often **under 100 ms** TTFB.  
- **Paint speed:** explore/standings/player ≈ perf lab; **home LCP still the gap** (~5 s vs ~4 s).  
- You cannot hit the old perf tip live; comparison is archived lab vs current production under the same methodology.
