"use client";

import { useQueryNavOptional } from "@/components/continuity/query-nav";
import { PlayerTabFilters } from "@/components/players/player-tab-filters";
import { ChoiceChip, ChoiceTrack } from "@/components/ui/choice-chip";
import type { PlayerSeasonKind } from "@/lib/player-destination";

/** Season + regular/playoffs for the Shooting tab. */
export function PlayerShootingFilters({
  seasons,
  season,
  seasonType,
}: {
  seasons: string[];
  season: string;
  seasonType: PlayerSeasonKind;
}) {
  const queryNav = useQueryNavOptional();

  return (
    <PlayerTabFilters label="Shooting filters" seasons={seasons} season={season}>
      <ChoiceTrack aria-label="Season type">
        {(
          [
            ["regular", "Regular"],
            ["playoffs", "Playoffs"],
          ] as const
        ).map(([id, label]) => (
          <ChoiceChip
            key={id}
            active={seasonType === id}
            onClick={() =>
              queryNav?.replaceParams({
                seasonType: id === "playoffs" ? "playoffs" : null,
              })
            }
          >
            {label}
          </ChoiceChip>
        ))}
      </ChoiceTrack>
    </PlayerTabFilters>
  );
}
