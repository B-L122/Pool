import { useState } from "react";

import { formatGameDate } from "@/lib/pool";
import type { ScheduleGame } from "@/lib/schedule";
import {
  formatKickoff,
  useScheduleWeeks,
  useTeamSchedule,
  useWeekSchedule,
} from "@/lib/schedule";
import type { ConferenceStandings } from "@/lib/standings";
import { cn } from "@/lib/utils";

type Mode = "week" | "team";

const MODE_OPTIONS: { value: Mode; label: string }[] = [
  { label: "By week", value: "week" },
  { label: "By team", value: "team" },
];

const selectClass =
  "bg-pool-surface border-pool-line text-pool-text focus:border-pool-match h-8 rounded-md border px-2 text-sm outline-none";

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : "Something went wrong.";

const Message = ({ children }: { children: string }) => (
  <p className="text-pool-muted py-12 text-center text-sm">{children}</p>
);

/** Loading, error and empty states shared by both modes. */
const GamesState = ({
  error,
  isError,
  isPending,
  onRetry,
}: {
  error: unknown;
  isError: boolean;
  isPending: boolean;
  onRetry: () => void;
}) => {
  if (isPending) {
    return <Message>Loading games…</Message>;
  }
  if (isError) {
    return (
      <div className="py-12 text-center">
        <p className="text-pool-text font-semibold">
          Could not load the schedule.
        </p>
        <p className="text-pool-muted mt-1 text-sm">{errorMessage(error)}</p>
        <button
          className="border-pool-line mt-4 rounded-md border px-3 py-1.5 text-sm"
          onClick={onRetry}
          type="button"
        >
          Try again
        </button>
      </div>
    );
  }
  return null;
};

const hasScore = (game: ScheduleGame) =>
  game.final && game.homeScore !== null && game.awayScore !== null;

type Tone = "won" | "lost" | "upcoming";

const NAME_TONE = {
  lost: "text-pool-muted",
  upcoming: "text-pool-text",
  won: "text-pool-text font-semibold",
} as const;

const TeamName = ({ name, tone }: { name: string; tone: Tone }) => (
  <span className={cn("min-w-0 truncate", NAME_TONE[tone])}>{name}</span>
);

const toneOf = (scored: boolean, won: boolean): Tone => {
  if (!scored) {
    return "upcoming";
  }
  return won ? "won" : "lost";
};

const Score = ({ value, won }: { value: number | null; won: boolean }) => (
  <span
    className={cn(
      "w-7 shrink-0 text-right font-mono tabular-nums",
      won ? "text-pool-text font-semibold" : "text-pool-muted"
    )}
  >
    {value}
  </span>
);

const WeekGameRow = ({ game }: { game: ScheduleGame }) => {
  const scored = hasScore(game);
  const away = game.awayScore ?? 0;
  const home = game.homeScore ?? 0;
  const awayWon = scored && away > home;
  const homeWon = scored && home > away;
  return (
    <li className="border-pool-line flex items-center gap-3 border-t px-3 py-2 text-sm">
      <span className="text-pool-muted w-16 shrink-0 font-mono text-xs tabular-nums">
        {formatKickoff(game.time)}
      </span>
      <span className="flex min-w-0 flex-1 items-center justify-end gap-2">
        <TeamName name={game.away} tone={toneOf(scored, awayWon)} />
        {scored ? <Score value={game.awayScore} won={awayWon} /> : null}
      </span>
      <span className="text-pool-muted shrink-0 text-xs">@</span>
      <span className="flex min-w-0 flex-1 items-center gap-2">
        {scored ? <Score value={game.homeScore} won={homeWon} /> : null}
        <TeamName name={game.home} tone={toneOf(scored, homeWon)} />
      </span>
      <span
        className={cn(
          "w-12 shrink-0 text-right text-[10px] font-semibold tracking-wider uppercase",
          game.final ? "text-pool-final" : "text-pool-muted"
        )}
      >
        {game.final ? "Final" : ""}
      </span>
    </li>
  );
};

/** Games of one week, grouped under a heading for each day. */
const groupByDay = (games: ScheduleGame[]) => {
  const days: { key: string; label: string; games: ScheduleGame[] }[] = [];
  for (const game of games) {
    const last = days.at(-1);
    if (last && last.key === game.date) {
      last.games.push(game);
    } else {
      days.push({
        games: [game],
        key: game.date,
        label: `${game.day} ${formatGameDate(game.date)}`,
      });
    }
  }
  return days;
};

const WeekGames = ({
  games,
  week,
}: {
  games: ScheduleGame[];
  week: number | undefined;
}) => {
  if (games.length === 0) {
    return <Message>{`No games in week ${week}.`}</Message>;
  }
  return (
    <div className="flex flex-col gap-3">
      {groupByDay(games).map((day) => (
        <section
          className="border-pool-line bg-pool-surface overflow-hidden rounded-xl border"
          key={day.key}
        >
          <h3 className="text-pool-muted px-3 pt-2.5 pb-1.5 text-[10px] font-semibold tracking-wider uppercase">
            {day.label}
          </h3>
          <ul>
            {day.games.map((game) => (
              <WeekGameRow game={game} key={`${game.away}@${game.home}`} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
};

const WeekSchedule = () => {
  const weeks = useScheduleWeeks();
  const [chosenWeek, setChosenWeek] = useState<number | undefined>();
  const week = chosenWeek ?? weeks.data?.currentWeek;
  const games = useWeekSchedule(week);

  if (weeks.isPending || weeks.isError) {
    return (
      <GamesState
        error={weeks.error}
        isError={weeks.isError}
        isPending={weeks.isPending}
        onRetry={() => weeks.refetch()}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <nav aria-label="Weeks" className="flex flex-wrap gap-1.5">
        {weeks.data.weeks.map((item) => {
          const isSelected = item === week;
          return (
            <button
              aria-current={isSelected ? "true" : undefined}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium tabular-nums transition",
                isSelected
                  ? "border-pool-text bg-pool-text text-pool-bg"
                  : "border-pool-line bg-pool-surface text-pool-muted hover:border-pool-muted hover:text-pool-text"
              )}
              key={item}
              onClick={() => setChosenWeek(item)}
              type="button"
            >
              <span
                aria-hidden
                className={cn(
                  "size-1.5 rounded-full",
                  item < weeks.data.currentWeek
                    ? "bg-pool-final"
                    : "bg-pool-line"
                )}
              />
              Wk {item}
            </button>
          );
        })}
      </nav>
      {games.isSuccess ? (
        <WeekGames games={games.data} week={week} />
      ) : (
        <GamesState
          error={games.error}
          isError={games.isError}
          isPending={games.isPending}
          onRetry={() => games.refetch()}
        />
      )}
    </div>
  );
};

const resultOf = (game: ScheduleGame, team: string) => {
  const isHome = game.home === team;
  const scored = isHome ? game.homeScore : game.awayScore;
  const allowed = isHome ? game.awayScore : game.homeScore;
  if (!game.final || scored === null || allowed === null) {
    return null;
  }
  let outcome: "W" | "L" | "T" = "T";
  if (scored > allowed) {
    outcome = "W";
  } else if (scored < allowed) {
    outcome = "L";
  }
  return { outcome, text: `${outcome} ${scored}-${allowed}` };
};

const RESULT_TONE = {
  L: "text-pool-half",
  T: "text-pool-muted",
  W: "text-pool-final",
} as const;

const TeamGameRow = ({ game, team }: { game: ScheduleGame; team: string }) => {
  const isHome = game.home === team;
  const result = resultOf(game, team);
  return (
    <tr className="border-pool-line border-t">
      <td className="text-pool-muted px-2 py-1.5 text-right font-mono tabular-nums">
        {game.week}
      </td>
      <td className="text-pool-muted px-2 py-1.5 whitespace-nowrap">
        {game.day} {formatGameDate(game.date)}
      </td>
      <td className="px-2 py-1.5 whitespace-nowrap">
        <span className="text-pool-muted mr-1.5 inline-block w-4 text-xs">
          {isHome ? "vs" : "@"}
        </span>
        {isHome ? game.away : game.home}
      </td>
      <td
        className={cn(
          "px-2 py-1.5 text-right font-mono whitespace-nowrap tabular-nums",
          result ? RESULT_TONE[result.outcome] : "text-pool-muted"
        )}
      >
        {result ? result.text : formatKickoff(game.time)}
      </td>
    </tr>
  );
};

const TeamSchedule = ({
  conferences,
}: {
  conferences: ConferenceStandings[];
}) => {
  const [team, setTeam] = useState("");
  const games = useTeamSchedule(team);

  const division = conferences
    .flatMap((conference) => conference.divisions)
    .find((item) => item.rows.some((row) => row.team === team));
  const row = division?.rows.find((item) => item.team === team);
  const record = row
    ? [row.wins, row.losses, ...(row.ties > 0 ? [row.ties] : [])].join("-")
    : "";

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm">
          <span className="text-pool-muted">Team</span>
          <select
            className={selectClass}
            onChange={(event) => setTeam(event.target.value)}
            value={team}
          >
            <option value="">Pick a team</option>
            {conferences.flatMap((conference) =>
              conference.divisions.map((item) => (
                <optgroup key={item.division} label={item.division}>
                  {item.rows
                    .map((teamRow) => teamRow.team)
                    .toSorted((a, b) => a.localeCompare(b))
                    .map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                </optgroup>
              ))
            )}
          </select>
        </label>
        {row && division ? (
          <p className="text-sm">
            <span className="font-semibold">{team}</span>
            <span className="text-pool-muted">
              {" "}
              · {record} · {division.division}
            </span>
          </p>
        ) : null}
      </div>
      {team === "" ? <Message>Pick a team to see its games.</Message> : null}
      {team !== "" && games.isSuccess ? (
        <section className="border-pool-line bg-pool-surface rounded-xl border p-3.5">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-pool-muted text-[11px]">
                  <th className="px-2 py-1 text-right font-medium">Wk</th>
                  <th className="px-2 py-1 text-left font-medium">Date</th>
                  <th className="px-2 py-1 text-left font-medium">Opponent</th>
                  <th className="px-2 py-1 text-right font-medium">Result</th>
                </tr>
              </thead>
              <tbody>
                {games.data.map((game) => (
                  <TeamGameRow
                    game={game}
                    key={`${game.week}-${game.date}`}
                    team={team}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
      {team !== "" && !games.isSuccess ? (
        <GamesState
          error={games.error}
          isError={games.isError}
          isPending={games.isPending}
          onRetry={() => games.refetch()}
        />
      ) : null}
    </div>
  );
};

/** The NFL schedule, one week at a time or one team's season. */
export const ScheduleView = ({
  conferences,
}: {
  conferences: ConferenceStandings[];
}) => {
  const [mode, setMode] = useState<Mode>("week");
  return (
    <div className="flex flex-col gap-3">
      <fieldset
        aria-label="Schedule view"
        className="border-pool-line m-0 flex h-8 w-fit overflow-hidden rounded-md border p-0 text-sm"
      >
        {MODE_OPTIONS.map((option) => (
          <button
            aria-pressed={mode === option.value}
            className={cn(
              "px-2.5",
              mode === option.value
                ? "bg-pool-match text-pool-bg font-medium"
                : "hover:bg-pool-surface"
            )}
            key={option.value}
            onClick={() => setMode(option.value)}
            type="button"
          >
            {option.label}
          </button>
        ))}
      </fieldset>
      {mode === "week" ? (
        <WeekSchedule />
      ) : (
        <TeamSchedule conferences={conferences} />
      )}
    </div>
  );
};
