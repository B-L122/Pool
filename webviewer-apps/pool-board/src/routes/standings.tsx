import { useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useMemo } from "react";

import type { DivisionStandings, StandingRow } from "@/lib/standings";
import { buildStandings, formatPct, useStandingsData } from "@/lib/standings";
import { cn } from "@/lib/utils";

const HEADERS = ["W", "L", "T", "Pct", "PF", "PA", "Diff", "Strk"] as const;

const signed = (value: number) => (value > 0 ? `+${value}` : String(value));

const streakTone = (streak: string) => {
  if (streak.startsWith("W")) {
    return "text-pool-final";
  }
  if (streak.startsWith("L")) {
    return "text-pool-half";
  }
  return "text-pool-muted";
};

const TeamRow = ({ row }: { row: StandingRow }) => (
  <tr className="border-pool-line border-t">
    <td className="px-2 py-1.5 font-medium whitespace-nowrap">{row.team}</td>
    <td className="px-1.5 py-1.5 text-right font-mono tabular-nums">
      {row.wins}
    </td>
    <td className="px-1.5 py-1.5 text-right font-mono tabular-nums">
      {row.losses}
    </td>
    <td className="text-pool-muted px-1.5 py-1.5 text-right font-mono tabular-nums">
      {row.ties}
    </td>
    <td className="px-1.5 py-1.5 text-right font-mono tabular-nums">
      {formatPct(row.pct)}
    </td>
    <td className="text-pool-muted px-1.5 py-1.5 text-right font-mono tabular-nums">
      {row.pointsFor}
    </td>
    <td className="text-pool-muted px-1.5 py-1.5 text-right font-mono tabular-nums">
      {row.pointsAgainst}
    </td>
    <td
      className={cn(
        "px-1.5 py-1.5 text-right font-mono tabular-nums",
        row.diff > 0 && "text-pool-final",
        row.diff < 0 && "text-pool-half"
      )}
    >
      {signed(row.diff)}
    </td>
    <td
      className={cn(
        "px-1.5 py-1.5 text-right font-mono tabular-nums",
        streakTone(row.streak)
      )}
    >
      {row.streak || "–"}
    </td>
  </tr>
);

const DivisionTable = ({ division }: { division: DivisionStandings }) => (
  <section className="border-pool-line bg-pool-surface rounded-xl border p-3.5">
    <h3 className="text-pool-muted mb-1 text-[10px] font-semibold tracking-wider uppercase">
      {division.division}
    </h3>
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-pool-muted text-[11px]">
            <th className="px-2 py-1 text-left font-medium">Team</th>
            {HEADERS.map((header) => (
              <th className="px-1.5 py-1 text-right font-medium" key={header}>
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {division.rows.map((row) => (
            <TeamRow key={row.team} row={row} />
          ))}
        </tbody>
      </table>
    </div>
  </section>
);

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : "Something went wrong.";

const StandingsBody = () => {
  const standings = useStandingsData();
  const conferences = useMemo(
    () => (standings.data ? buildStandings(standings.data) : []),
    [standings.data]
  );

  if (standings.isPending) {
    return (
      <p className="text-pool-muted py-20 text-center">Loading standings…</p>
    );
  }

  if (standings.isError) {
    return (
      <div className="py-20 text-center">
        <p className="text-pool-text font-semibold">
          Could not load the standings.
        </p>
        <p className="text-pool-muted mt-1 text-sm">
          {errorMessage(standings.error)}
        </p>
        <button
          className="border-pool-line mt-4 rounded-md border px-3 py-1.5 text-sm"
          onClick={() => standings.refetch()}
          type="button"
        >
          Try again
        </button>
      </div>
    );
  }

  const lastWeek = Math.max(0, ...standings.data.games.map((g) => g.week));

  return (
    <>
      <p className="text-pool-muted -mt-2 text-xs">
        {standings.data.games.length} final games
        {lastWeek > 0 ? ` · through week ${lastWeek}` : ""} · ties broken by
        point difference
      </p>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {conferences.map((conference) => (
          <div className="flex flex-col gap-3" key={conference.conference}>
            <h2 className="text-base font-semibold tracking-tight">
              {conference.conference}
            </h2>
            {conference.divisions.map((division) => (
              <DivisionTable division={division} key={division.division} />
            ))}
          </div>
        ))}
      </div>
    </>
  );
};

/** NFL standings by conference and division, from NFL Schedule's final games. */
export const StandingsPage = () => {
  const navigate = useNavigate();
  return (
    <main className="bg-pool-bg text-pool-text min-h-screen px-3 py-4 sm:px-5">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-lg font-semibold tracking-tight">
            NFL Standings
          </h1>
          <button
            className="border-pool-line hover:border-pool-match flex h-8 items-center gap-1 rounded-md border px-2.5 text-sm"
            onClick={() => navigate({ to: "/" })}
            type="button"
          >
            <ArrowLeft aria-hidden className="size-3.5" />
            Back to board
          </button>
        </header>
        <StandingsBody />
      </div>
    </main>
  );
};
