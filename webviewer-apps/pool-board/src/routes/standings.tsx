import { Fragment, useMemo, useState } from "react";

import { ScheduleView } from "@/components/standings/schedule-view";
import { TeamNewsPicker, TeamPanel } from "@/components/standings/team-panel";
import {
  UpdateScoresButton,
  UpdateScoresResult,
} from "@/components/update-scores";
import { useUpdateScores } from "@/lib/pool-data";
import type {
  ConferenceStandings,
  DivisionStandings,
  StandingRow,
} from "@/lib/standings";
import {
  buildStandings,
  formatPct,
  PLAYOFF_SPOTS,
  seedConference,
  useStandingsData,
} from "@/lib/standings";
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

type View = "division" | "conference" | "schedule";

const VIEW_OPTIONS: { value: View; label: string }[] = [
  { label: "By division", value: "division" },
  { label: "By conference", value: "conference" },
  { label: "Schedule", value: "schedule" },
];

const StatCells = ({ row }: { row: StandingRow }) => (
  <>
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
  </>
);

const TeamRow = ({ row }: { row: StandingRow }) => (
  <tr className="border-pool-line border-t">
    <td className="px-2 py-1.5 font-medium whitespace-nowrap">{row.team}</td>
    <StatCells row={row} />
  </tr>
);

const StatHeaders = () => (
  <>
    {HEADERS.map((header) => (
      <th className="px-1.5 py-1 text-right font-medium" key={header}>
        {header}
      </th>
    ))}
  </>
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
            <StatHeaders />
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

/** Seeds, Team, Div and the 8 stat columns. */
const CONFERENCE_COLUMNS = 3 + HEADERS.length;

const ConferenceTable = ({
  conference,
}: {
  conference: ConferenceStandings;
}) => {
  const seeded = seedConference(conference);
  return (
    <section className="border-pool-line bg-pool-surface rounded-xl border p-3.5">
      <h2 className="text-base font-semibold tracking-tight">
        {conference.conference}
      </h2>
      <p className="text-pool-muted mb-1 text-[11px]">
        Seeds 1–4 are division leaders · 5–7 are wild cards
      </p>
      <div className="overflow-x-auto">
        {/* Two more columns than a division table, so cells sit a little closer. */}
        <table className="w-full text-sm [&_td]:px-1 [&_th]:px-1">
          <thead>
            <tr className="text-pool-muted text-[11px]">
              <th className="px-1.5 py-1 text-right font-medium">#</th>
              <th className="px-2 py-1 text-left font-medium">Team</th>
              <th className="px-1.5 py-1 text-left font-medium">Div</th>
              <StatHeaders />
            </tr>
          </thead>
          <tbody>
            {seeded.map((item) => (
              <Fragment key={item.row.team}>
                <tr
                  className={cn(
                    "border-pool-line border-t",
                    item.seed > PLAYOFF_SPOTS && "text-pool-muted"
                  )}
                >
                  <td className="px-1.5 py-1.5 text-right font-mono tabular-nums">
                    {item.seed}
                  </td>
                  <td className="px-2 py-1.5 font-medium whitespace-nowrap">
                    {item.row.team}
                  </td>
                  <td className="text-pool-muted px-1.5 py-1.5">
                    {item.division.charAt(0)}
                  </td>
                  <StatCells row={item.row} />
                </tr>
                {item.seed === PLAYOFF_SPOTS ? (
                  <tr>
                    <td className="px-0 py-1" colSpan={CONFERENCE_COLUMNS}>
                      <div className="text-pool-match flex items-center gap-2 text-[10px] font-semibold tracking-wider uppercase">
                        <span className="border-pool-match flex-1 border-t-2 border-dashed" />
                        Playoff line
                        <span className="border-pool-match flex-1 border-t-2 border-dashed" />
                      </div>
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : "Something went wrong.";

const StandingsBody = ({ view }: { view: View }) => {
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

  if (view === "schedule") {
    return <ScheduleView conferences={conferences} />;
  }

  const lastWeek = Math.max(0, ...standings.data.games.map((g) => g.week));

  return (
    <>
      <p className="text-pool-muted -mt-2 text-xs">
        {standings.data.games.length} final games
        {lastWeek > 0 ? ` · through week ${lastWeek}` : ""} · ties broken by
        point difference
      </p>
      {view === "conference" ? (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          {conferences.map((conference) => (
            <ConferenceTable
              conference={conference}
              key={conference.conference}
            />
          ))}
        </div>
      ) : (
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
      )}
    </>
  );
};

/**
 * NFL standings and schedule from NFL Schedule's games, with each team's news.
 * The NFL Standings and News layout opens the app on this page.
 */
export const StandingsPage = () => {
  const [view, setView] = useState<View>("division");
  const [team, setTeam] = useState("");
  const updateScores = useUpdateScores();
  return (
    <main className="bg-pool-bg text-pool-text min-h-screen px-3 py-4 sm:px-5">
      <div
        className={cn(
          "mx-auto flex w-full flex-col gap-4",
          // The news panel takes 18rem, so give it back to the tables.
          team === "" ? "max-w-7xl" : "max-w-[99rem]"
        )}
      >
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-lg font-semibold tracking-tight">
            {view === "schedule" ? "NFL Schedule" : "NFL Standings"}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <fieldset
              aria-label="Standings view"
              className="border-pool-line m-0 flex h-8 overflow-hidden rounded-md border p-0 text-sm"
            >
              {VIEW_OPTIONS.map((option) => (
                <button
                  aria-pressed={view === option.value}
                  className={cn(
                    "px-2.5",
                    view === option.value
                      ? "bg-pool-match text-pool-bg font-medium"
                      : "hover:bg-pool-surface"
                  )}
                  key={option.value}
                  onClick={() => setView(option.value)}
                  type="button"
                >
                  {option.label}
                </button>
              ))}
            </fieldset>
            <TeamNewsPicker onSelect={setTeam} team={team} />
            <UpdateScoresButton update={updateScores} />
          </div>
        </header>
        <UpdateScoresResult update={updateScores} />
        {team === "" ? (
          <StandingsBody view={view} />
        ) : (
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <div className="flex min-w-0 flex-col gap-4 max-lg:order-last [&_td]:px-1 [&_th]:px-1">
              <StandingsBody view={view} />
            </div>
            <TeamPanel key={team} onClose={() => setTeam("")} team={team} />
          </div>
        )}
      </div>
    </main>
  );
};
