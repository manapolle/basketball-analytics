# Production vs `perf/cdn-html-cache` (matched)

**Measured:** 2026-10-24 ~02:30 UTC (after #87, bake align `e2efff3f`, #88)  
**Production:** `https://drbl.io` @ `main`  
**Perf baseline:** `99a73278` lab medians (`reports/perf-cdn-html-regression-audit/REPORT.md` §7)

Artifacts: `size-compare-final.json`, `perf-lab-final.log` (under this folder / `/tmp/tm/prod-vs-perf/`).

---

## Verdict

**Warm HTML sizes match the perf band (≤1.15×) on all six guardrail routes.**  
EDGE cache + home `/api/home/*` deferrals remain live. Buffered LCP matches or beats perf on explore/standings; home stays in the known ~4s findings-paragraph class; player LCP improved (~2.2s vs prior ~4.4s) but is still above the perf 1080 ms median.

---

## 1. HTML size (warm, `Accept-Encoding: identity`)

| Route | Perf median | Prod | Ratio | Cache |
| --- | ---: | ---: | ---: | --- |
| `/` | 236 868 | 238 087 | **1.005** | EDGE |
| `/explore/players` | 215 742 | 228 818 | **1.061** | EDGE |
| `/players/4065648` | 260 510 | 275 201 | **1.056** | EDGE |
| `/standings` | 222 380 | 229 752 | **1.033** | EDGE |
| `/scores` | 141 986 | 156 846 | **1.105** | EDGE |
| `/games/401914126` | 305 543 | 306 908 | **1.004** | EDGE |

---

## 2. Buffered LCP (Chromium 1280×800, 3 runs, EDGE)

| Route | Perf LCP med | Prod LCP med | Notes |
| --- | ---: | ---: | --- |
| home `/` | 4048 | **4444** | Still `P` findings copy; known gap |
| explore | 816 | **244** | At/under perf |
| standings | 864 | **856** | Match |
| player Tatum | 1080 | **2248** | Better than pre-fix (~4.4s); LCP is `H1` |

---

## 3. What we shipped to match

| Gap | Fix |
| --- | --- |
| #84 incomplete | #85–#86 slim helpers + build deps |
| Explore 4.6× / bake miss | #87 Impact default + slim rows; bake rebuild Impact + pageSize **25** |
| Game 4× Flight | Slim analysis, omit final PBP from SSR, archive shots client, possession open-on-demand (#88) |
| Player 3.7× | Client career board; Impact-only percentile SSR (#88) |
| Standings 1.6× | Team-stats client API (#87) |

---

## 4. Still open (not size-band blockers)

1. **Home lab LCP ~4s** — findings paragraph LCP element (called out on perf too).  
2. **Player lab LCP ~2.2s** — above perf 1080 ms; HTML size is matched.  
3. Cold MISS on heavy pages can still be multi-second before EDGE warm.
