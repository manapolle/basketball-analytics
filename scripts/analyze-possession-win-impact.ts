/**
 * Correlate team possession efficiency stats with winning (point differential).
 * Run: npx tsx scripts/analyze-possession-win-impact.ts
 */
import { fetchTeamSeasonStats } from "../src/data/providers/nba/team-season-client";
import {
  canonicalSeasonFromStartYear,
  currentNbaStartYear,
} from "../src/data/providers/historical/season-range";
import {
  estimateSeasonPossessions,
  seasonDefensiveRating,
  seasonOffensiveRating,
  seasonPace,
  seasonPointsAllowedPerPossession,
  seasonPointsPerPossession,
} from "../src/lib/team-page-metrics";

function corr(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < 5) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const a = xs[i]! - mx;
    const b = ys[i]! - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  if (dx <= 0 || dy <= 0) return null;
  return num / Math.sqrt(dx * dy);
}

function spearman(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  const rank = (arr: number[]) => {
    const idx = arr.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
    const r = new Array<number>(n);
    for (let i = 0; i < n; i++) r[idx[i]!.i] = i + 1;
    return r;
  };
  return corr(rank(xs), rank(ys));
}

function r2(r: number | null): number | null {
  return r == null ? null : r * r;
}

type Row = {
  team: string;
  gp: number;
  avgDiff: number;
  ppp: number;
  pap: number;
  netPpp: number;
  prevented: number;
  ortg: number;
  drtg: number;
  pace: number;
  possPerG: number | null;
  ts: number | null;
  ppg: number;
  oppPpg: number;
};

async function analyze(season: string) {
  const board = await fetchTeamSeasonStats(season);
  const sample: Row[] = [];
  for (const row of board) {
    if (!(row.gamesPlayed >= 10)) continue;
    if (!Number.isFinite(row.avgDiff)) continue;
    const ppp = seasonPointsPerPossession(row);
    const pap = seasonPointsAllowedPerPossession(row);
    const ortg = seasonOffensiveRating(row);
    const drtg = seasonDefensiveRating(row);
    const pace = seasonPace(row);
    const poss = estimateSeasonPossessions(row);
    if (ppp == null || pap == null || ortg == null || drtg == null || pace == null) {
      continue;
    }
    sample.push({
      team: row.abbreviation,
      gp: row.gamesPlayed,
      avgDiff: row.avgDiff,
      ppp,
      pap,
      netPpp: ppp - pap,
      prevented: 0,
      ortg,
      drtg,
      pace,
      possPerG: poss != null ? poss / row.gamesPlayed : null,
      ts: Number.isFinite(row.trueShootingPct) ? row.trueShootingPct : null,
      ppg: row.ppg,
      oppPpg: row.oppPpg,
    });
  }
  if (sample.length < 10) {
    return { season, n: sample.length, error: "thin sample" };
  }
  const leaguePap = sample.reduce((s, r) => s + r.pap, 0) / sample.length;
  const leaguePpp = sample.reduce((s, r) => s + r.ppp, 0) / sample.length;
  for (const r of sample) r.prevented = leaguePap - r.pap;

  const y = sample.map((r) => r.avgDiff);
  const metric = (xs: number[]) => ({
    pearson: corr(xs, y),
    spearman: spearman(xs, y),
    r2: r2(corr(xs, y)),
  });

  const withPoss = sample.filter((r) => r.possPerG != null);
  const withTs = sample.filter((r) => r.ts != null);

  return {
    season,
    n: sample.length,
    leaguePpp: +leaguePpp.toFixed(4),
    leaguePap: +leaguePap.toFixed(4),
    vsAvgDiff: {
      scoredPpp: metric(sample.map((r) => r.ppp)),
      allowedPap: metric(sample.map((r) => r.pap)),
      netPpp: metric(sample.map((r) => r.netPpp)),
      prevented: metric(sample.map((r) => r.prevented)),
      ortg: metric(sample.map((r) => r.ortg)),
      drtg: metric(sample.map((r) => r.drtg)),
      pace: metric(sample.map((r) => r.pace)),
      possPerGame: {
        pearson: corr(
          withPoss.map((r) => r.possPerG!),
          withPoss.map((r) => r.avgDiff)
        ),
        spearman: spearman(
          withPoss.map((r) => r.possPerG!),
          withPoss.map((r) => r.avgDiff)
        ),
      },
      ts: {
        pearson: corr(
          withTs.map((r) => r.ts!),
          withTs.map((r) => r.avgDiff)
        ),
      },
      ppg: metric(sample.map((r) => r.ppg)),
      oppPpg: metric(sample.map((r) => r.oppPpg)),
    },
    // Partial: how much PAP adds after controlling for PPP (simple residual corr)
    papAfterPpp: (() => {
      const ppp = sample.map((r) => r.ppp);
      const pap = sample.map((r) => r.pap);
      // residual of avgDiff on PPP
      const rPy = corr(ppp, y)!;
      const rPp = corr(ppp, pap)!;
      // approx: corr(pap, y | ppp) via formula
      const rAy = corr(pap, y)!;
      const denom = Math.sqrt((1 - rPy * rPy) * (1 - rPp * rPp));
      if (!(denom > 0)) return null;
      return (rAy - rPy * rPp) / denom;
    })(),
    top5Net: [...sample]
      .sort((a, b) => b.netPpp - a.netPpp)
      .slice(0, 5)
      .map((r) => ({
        team: r.team,
        net: +r.netPpp.toFixed(3),
        diff: r.avgDiff,
        ppp: +r.ppp.toFixed(3),
        pap: +r.pap.toFixed(3),
      })),
    bot5Net: [...sample]
      .sort((a, b) => a.netPpp - b.netPpp)
      .slice(0, 5)
      .map((r) => ({
        team: r.team,
        net: +r.netPpp.toFixed(3),
        diff: r.avgDiff,
        ppp: +r.ppp.toFixed(3),
        pap: +r.pap.toFixed(3),
      })),
  };
}

async function main() {
  const current = currentNbaStartYear();
  const seasons = [
    canonicalSeasonFromStartYear(current - 1),
    canonicalSeasonFromStartYear(current - 2),
    canonicalSeasonFromStartYear(current - 3),
    "2021-22",
  ];
  const out = [];
  for (const season of seasons) {
    try {
      out.push(await analyze(season));
    } catch (error) {
      out.push({
        season,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  console.log(JSON.stringify(out, null, 2));
}

main();
