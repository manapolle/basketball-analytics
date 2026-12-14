"use client";

import { useQueryNavOptional } from "@/components/continuity/query-nav";
import { FilterSelect } from "@/components/explore/filter-bar";
import { useSetPlayerViewSeason } from "@/components/players/player-view-season";

function seasonLabel(season: string): string {
  return season;
}

/**
 * Season control for player deep tabs. Updates `?season=` and the view-season
 * provider so identity / nav stay in sync with the board.
 */
export function PlayerTabSeasonSelect({
  seasons,
  value,
  id = "player-tab-season",
}: {
  seasons: string[];
  value: string;
  id?: string;
}) {
  const queryNav = useQueryNavOptional();
  const setViewSeason = useSetPlayerViewSeason();
  const options = [...new Set(seasons)]
    .filter(Boolean)
    .sort((a, b) => b.localeCompare(a))
    .map((season) => ({ value: season, label: seasonLabel(season) }));

  if (options.length === 0) return null;

  const selected = options.some((o) => o.value === value) ? value : options[0]!.value;

  return (
    <FilterSelect
      id={id}
      label="Season"
      value={selected}
      options={options}
      placeholder="Season"
      onChange={(next) => {
        if (!next || next === selected) return;
        setViewSeason?.(next);
        queryNav?.replaceParams({ season: next });
      }}
    />
  );
}
