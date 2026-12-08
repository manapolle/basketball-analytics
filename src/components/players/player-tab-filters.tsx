"use client";

import type { ReactNode } from "react";

import { FilterBar } from "@/components/explore/filter-bar";
import { PlayerTabSeasonSelect } from "@/components/players/player-tab-season-select";
import { cn } from "@/lib/utils";

/**
 * Shared filter cluster for player `?view=` tabs: season first, then tab controls.
 */
export function PlayerTabFilters({
  label,
  seasons,
  season,
  pending,
  className,
  children,
}: {
  label: string;
  seasons?: string[];
  season?: string;
  pending?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const showSeason = Boolean(seasons?.length && season);
  if (!showSeason && !children) return null;

  return (
    <FilterBar label={label} pending={pending} className={className}>
      <div
        className={cn(
          "flex w-full min-w-0 flex-wrap items-center gap-2"
        )}
      >
        {showSeason ? (
          <PlayerTabSeasonSelect seasons={seasons!} value={season!} />
        ) : null}
        {children}
      </div>
    </FilterBar>
  );
}
