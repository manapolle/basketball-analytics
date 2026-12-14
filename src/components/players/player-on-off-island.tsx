import { PlayerOnOffPanel, type PlayerOnOffStint } from "@/components/players/player-on-off-panel";
import { PlayerTabFilters } from "@/components/players/player-tab-filters";
import { teamColorAuto } from "@/components/players/player-play-types";
import {
  getOnOffSeasons,
  getPlayerOnOffData,
  getPlayerOnOffSeasons,
  type PlayerOnOffStintData,
} from "@/data/queries/on-off";
import { playerDetail } from "@/lib/on-off/derive";
import { type } from "@/lib/design-system";
import { cn } from "@/lib/utils";

const DETAIL_OPTIONS = { teammates: 10, lineups: 8 };

function toStints(data: PlayerOnOffStintData[]): PlayerOnOffStint[] {
  const stints: PlayerOnOffStint[] = [];
  for (const { file, league, playerId } of data) {
    const all = playerDetail(file, league, playerId, "all", DETAIL_OPTIONS);
    if (!all) continue;
    stints.push({
      teamAbbr: file.teamAbbr,
      color: teamColorAuto(file.teamAbbr),
      games: file.games,
      views: {
        all,
        clean: playerDetail(file, league, playerId, "clean", DETAIL_OPTIONS),
        clutch: playerDetail(file, league, playerId, "clutch", DETAIL_OPTIONS),
      },
    });
  }
  return stints;
}

export async function PlayerOnOffIsland({
  playerId,
  nbaIds,
  season,
  playerName,
}: {
  playerId: string;
  nbaIds: Array<string | null | undefined>;
  season: string;
  playerName: string;
}) {
  const [regularData, playoffData, history] = await Promise.all([
    getPlayerOnOffData(nbaIds, season),
    getPlayerOnOffData(nbaIds, season, "playoffs"),
    getPlayerOnOffSeasons(nbaIds),
  ]);
  const regular = toStints(regularData);
  const playoffs = toStints(playoffData);
  const playerSeasons = [
    ...new Set(history.map((row) => row.season).filter(Boolean)),
  ].sort((a, b) => b.localeCompare(a));

  if (!regular.length) {
    const seasons = await getOnOffSeasons();
    const seasonOptions = (
      playerSeasons.length
        ? playerSeasons
        : [...seasons].sort((a, b) => b.localeCompare(a))
    );
    return (
      <section id="onoff" className="scroll-mt-16 flex flex-col gap-3" aria-label="On/off">
        <div>
          <h2 className={type.heading}>On/off</h2>
          <p className={cn(type.bodySm, "mt-1 max-w-prose text-muted-foreground")}>
            {seasons.includes(season)
              ? `No regular-season possessions for ${playerName} in ${season}.`
              : `Possession-level on/off isn't built for ${season}. It covers ${
                  seasons.length ? seasons.slice().reverse().join(", ") : "no seasons yet"
                }.`}
          </p>
        </div>
        {seasonOptions.length ? (
          <PlayerTabFilters
            label="On/off filters"
            seasons={seasonOptions}
            season={season}
          />
        ) : null}
      </section>
    );
  }

  return (
    <PlayerOnOffPanel
      playerId={playerId}
      playerName={playerName}
      season={season}
      seasonOptions={
        playerSeasons.length
          ? playerSeasons
          : [season]
      }
      phases={{ regular, ...(playoffs.length ? { playoffs } : {}) }}
      history={history}
    />
  );
}
