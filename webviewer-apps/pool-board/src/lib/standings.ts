// NFL standings, added up from the finished games in NFL Schedule and grouped
// by the divisions in NFL teams info.

import { useQuery } from "@tanstack/react-query";

import {
  NFLScheduleLayout,
  NFLTeamLayout,
} from "@/config/schemas/filemaker/client";

import { toNumberOrNull } from "./pool";

// One season is at most ~285 games and 32 teams; the caps leave headroom.
const SCHEDULE_LIMIT = 400;
const TEAM_LIMIT = 64;

export interface FinishedGame {
  week: number;
  date: string;
  home: string;
  away: string;
  homeScore: number;
  awayScore: number;
}

export interface Team {
  name: string;
  division: string;
  conference: string;
}

export interface StandingRow {
  team: string;
  wins: number;
  losses: number;
  ties: number;
  pct: number;
  pointsFor: number;
  pointsAgainst: number;
  diff: number;
  /** "W3", "L1", "T1", or "" before a team has played. */
  streak: string;
}

export interface DivisionStandings {
  division: string;
  rows: StandingRow[];
}

export interface ConferenceStandings {
  /** "AFC" or "NFC". */
  conference: string;
  divisions: DivisionStandings[];
}

export interface StandingsData {
  games: FinishedGame[];
  teams: Team[];
}

const loadStandingsData = async (): Promise<StandingsData> => {
  const [scheduleRes, teamRes] = await Promise.all([
    NFLScheduleLayout.find({
      ignoreEmptyResult: true,
      limit: SCHEDULE_LIMIT,
      query: { Status: "==Final" },
      sort: [
        { fieldName: "Date", sortOrder: "ascend" },
        { fieldName: "Week", sortOrder: "ascend" },
      ],
    }),
    NFLTeamLayout.list({ limit: TEAM_LIMIT }),
  ]);

  const games: FinishedGame[] = [];
  for (const { fieldData } of scheduleRes.data) {
    const homeScore = toNumberOrNull(fieldData.Score_FinalHome);
    const awayScore = toNumberOrNull(fieldData.Score_FinalAway);
    if (homeScore === null || awayScore === null) {
      continue;
    }
    games.push({
      away: String(fieldData.Away ?? ""),
      awayScore,
      date: String(fieldData.Date ?? ""),
      home: String(fieldData.Home ?? ""),
      homeScore,
      week: Number(fieldData.Week),
    });
  }

  const teams = teamRes.data.map(({ fieldData }) => ({
    conference: String(fieldData.Conference ?? ""),
    division: String(fieldData.Division ?? ""),
    name: String(fieldData.TEAM ?? ""),
  }));

  return { games, teams };
};

/** Every finished NFL game and every team, read live from FileMaker. */
export const useStandingsData = () =>
  useQuery({ queryFn: loadStandingsData, queryKey: ["nfl-standings"] });

type Result = "W" | "L" | "T";

interface Tally {
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
  results: Result[];
}

const emptyTally = (): Tally => ({
  losses: 0,
  pointsAgainst: 0,
  pointsFor: 0,
  results: [],
  ties: 0,
  wins: 0,
});

const record = (tally: Tally, scored: number, allowed: number) => {
  tally.pointsFor += scored;
  tally.pointsAgainst += allowed;
  if (scored > allowed) {
    tally.wins += 1;
    tally.results.push("W");
  } else if (scored < allowed) {
    tally.losses += 1;
    tally.results.push("L");
  } else {
    tally.ties += 1;
    tally.results.push("T");
  }
};

const streakOf = (results: Result[]): string => {
  const last = results.at(-1);
  if (!last) {
    return "";
  }
  let count = 0;
  for (let i = results.length - 1; i >= 0 && results[i] === last; i -= 1) {
    count += 1;
  }
  return `${last}${count}`;
};

const toRow = (team: string, tally: Tally): StandingRow => {
  const played = tally.wins + tally.losses + tally.ties;
  return {
    diff: tally.pointsFor - tally.pointsAgainst,
    losses: tally.losses,
    // A tie counts as half a win, as the NFL figures it.
    pct: played === 0 ? 0 : (tally.wins + tally.ties / 2) / played,
    pointsAgainst: tally.pointsAgainst,
    pointsFor: tally.pointsFor,
    streak: streakOf(tally.results),
    team,
    ties: tally.ties,
    wins: tally.wins,
  };
};

/** Best record first; point difference breaks a tie, then the team name. */
const byRecord = (a: StandingRow, b: StandingRow) =>
  b.pct - a.pct || b.diff - a.diff || a.team.localeCompare(b.team);

/** "AFC East" -> "AFC". */
const conferenceOf = (team: Team) =>
  team.division.split(" ")[0] ?? team.conference;

const DIVISION_ORDER = ["East", "North", "South", "West"];
const divisionRank = (division: string) =>
  DIVISION_ORDER.indexOf(division.split(" ")[1] ?? "");

/**
 * Win–loss records for every team, grouped AFC then NFC, each with its four
 * divisions in East, North, South, West order. Games must be in date order so
 * the streak reads from the latest result.
 */
export const buildStandings = ({
  games,
  teams,
}: StandingsData): ConferenceStandings[] => {
  const tallies = new Map(teams.map((team) => [team.name, emptyTally()]));
  for (const game of games) {
    const home = tallies.get(game.home);
    const away = tallies.get(game.away);
    if (home) {
      record(home, game.homeScore, game.awayScore);
    }
    if (away) {
      record(away, game.awayScore, game.homeScore);
    }
  }

  const byDivision = new Map<string, StandingRow[]>();
  for (const team of teams) {
    const rows = byDivision.get(team.division) ?? [];
    rows.push(toRow(team.name, tallies.get(team.name) ?? emptyTally()));
    byDivision.set(team.division, rows);
  }

  const conferences = new Map<string, DivisionStandings[]>();
  for (const team of teams) {
    const conference = conferenceOf(team);
    const divisions = conferences.get(conference) ?? [];
    if (!divisions.some((item) => item.division === team.division)) {
      divisions.push({
        division: team.division,
        rows: (byDivision.get(team.division) ?? []).toSorted(byRecord),
      });
    }
    conferences.set(conference, divisions);
  }

  return [...conferences.entries()]
    .toSorted(([a], [b]) => a.localeCompare(b))
    .map(([conference, divisions]) => ({
      conference,
      divisions: divisions.toSorted(
        (a, b) => divisionRank(a.division) - divisionRank(b.division)
      ),
    }));
};

export interface SeededRow {
  seed: number;
  /** "East", "North", "South" or "West". */
  division: string;
  row: StandingRow;
}

/** How many teams in each conference make the playoffs. */
export const PLAYOFF_SPOTS = 7;

const tag = (division: string, row: StandingRow) => ({
  division: division.split(" ")[1] ?? division,
  row,
});

/**
 * A conference's 16 teams in seed order, the NFL way: the four division
 * leaders are seeds 1-4 by record, then everyone else by record, so seeds
 * 5-7 are the wild cards.
 */
export const seedConference = ({
  divisions,
}: ConferenceStandings): SeededRow[] => {
  const leaders = divisions
    .filter((item) => item.rows.length > 0)
    .map((item) => tag(item.division, item.rows[0] as StandingRow));
  const others = divisions.flatMap((item) =>
    item.rows.slice(1).map((row) => tag(item.division, row))
  );
  return [
    ...leaders.toSorted((a, b) => byRecord(a.row, b.row)),
    ...others.toSorted((a, b) => byRecord(a.row, b.row)),
  ].map((item, index) => ({ ...item, seed: index + 1 }));
};

/** ".750", "1.000", ".000" — the way standings print a percentage. */
export const formatPct = (pct: number) =>
  pct.toFixed(3).replace(/^0(?=\.)/u, "");

/** "10-4", or "10-4-1" with a tie. */
export const formatRecord = ({ wins, losses, ties }: StandingRow): string =>
  [wins, losses, ...(ties > 0 ? [ties] : [])].join("-");

/** One team's standings row and division, or undefined if it is not listed. */
export const findTeamStanding = (
  conferences: ConferenceStandings[],
  team: string
): { division: string; row: StandingRow } | undefined => {
  for (const { divisions } of conferences) {
    for (const { division, rows } of divisions) {
      const row = rows.find((item) => item.team === team);
      if (row) {
        return { division, row };
      }
    }
  }
  return undefined;
};
