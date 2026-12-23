// The NFL schedule, one week or one team at a time, read live from
// NFL Schedule. Each find returns at most a week's or a season's games.

import { useQuery } from "@tanstack/react-query";

import { NFLScheduleLayout } from "@/config/schemas/filemaker/client";

import { toNumberOrNull } from "./pool";

// A week has at most 16 games and a team plays 17; the cap leaves headroom.
const GAMES_LIMIT = 40;

export interface ScheduleGame {
  week: number;
  /** "Thu", "Sun", … */
  day: string;
  /** FileMaker date, MM/DD/YYYY. */
  date: string;
  /** "8:15PM" as stored. */
  time: string;
  home: string;
  away: string;
  homeScore: number | null;
  awayScore: number | null;
  final: boolean;
}

const TIME_PATTERN = /^(?<hour>\d{1,2}):(?<minute>\d{2})\s*(?<half>[AP])M$/iu;
const MINUTES_PER_HOUR = 60;
const HALF_DAY_HOURS = 12;

/** "8:15PM" -> minutes after midnight, so games sort by kickoff. */
const kickoffMinutes = (time: string): number => {
  const match = TIME_PATTERN.exec(time.trim());
  if (!match) {
    return Number.MAX_SAFE_INTEGER;
  }
  const hour = Number(match.groups?.hour) % HALF_DAY_HOURS;
  const pm = match.groups?.half?.toUpperCase() === "P" ? HALF_DAY_HOURS : 0;
  return (hour + pm) * MINUTES_PER_HOUR + Number(match.groups?.minute);
};

/** "8:15PM" -> "8:15 PM". */
export const formatKickoff = (time: string): string =>
  time.trim().replace(/\s*(?<half>[AP]M)$/iu, " $<half>");

/** MM/DD/YYYY -> a sortable YYYYMMDD number. */
const dateKey = (date: string): number => {
  const [month, day, year] = date.split("/").map(Number);
  return (year ?? 0) * 10_000 + (month ?? 0) * 100 + (day ?? 0);
};

const byKickoff = (a: ScheduleGame, b: ScheduleGame) =>
  dateKey(a.date) - dateKey(b.date) ||
  kickoffMinutes(a.time) - kickoffMinutes(b.time) ||
  a.away.localeCompare(b.away);

/** How a finished game went for one of its teams, or null before the final. */
export const resultOf = (game: ScheduleGame, team: string) => {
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

type ScheduleQuery = Parameters<typeof NFLScheduleLayout.find>[0]["query"];

const findGames = async (query: ScheduleQuery): Promise<ScheduleGame[]> => {
  const res = await NFLScheduleLayout.find({
    ignoreEmptyResult: true,
    limit: GAMES_LIMIT,
    query,
  });
  return res.data
    .map(({ fieldData }) => ({
      away: String(fieldData.Away ?? ""),
      awayScore: toNumberOrNull(fieldData.Score_FinalAway),
      date: String(fieldData.Date ?? ""),
      day: String(fieldData.Day ?? ""),
      final: fieldData.Status === "Final",
      home: String(fieldData.Home ?? ""),
      homeScore: toNumberOrNull(fieldData.Score_FinalHome),
      time: String(fieldData.Time ?? ""),
      week: Number(fieldData.Week),
    }))
    .toSorted(byKickoff);
};

/** Every game of one week, in kickoff order. */
export const useWeekSchedule = (week: number | undefined) =>
  useQuery({
    enabled: week !== undefined,
    queryFn: () => findGames({ Week: `==${week}` }),
    queryKey: ["nfl-schedule", "week", week],
  });

/** Every game one team plays, home or away, in date order. */
export const useTeamSchedule = (team: string) =>
  useQuery({
    enabled: team !== "",
    queryFn: () => findGames([{ Home: `==${team}` }, { Away: `==${team}` }]),
    queryKey: ["nfl-schedule", "team", team],
  });

export interface ScheduleWeeks {
  /** The season's weeks, 1 through the last. */
  weeks: number[];
  /** The first week that still has a game to play, or the last week. */
  currentWeek: number;
}

const loadWeeks = async (): Promise<ScheduleWeeks> => {
  const [lastRes, openRes] = await Promise.all([
    NFLScheduleLayout.list({
      limit: 1,
      sort: [{ fieldName: "Week", sortOrder: "descend" }],
    }),
    // Any game not marked Final, earliest week first.
    NFLScheduleLayout.find({
      ignoreEmptyResult: true,
      limit: 1,
      query: [{ Week: ">0" }, { Status: "==Final", omit: "true" }],
      sort: [{ fieldName: "Week", sortOrder: "ascend" }],
    }),
  ]);
  const lastWeek = Number(lastRes.data[0]?.fieldData.Week ?? 0);
  const openWeek = Number(openRes.data[0]?.fieldData.Week ?? lastWeek);
  return {
    currentWeek: openWeek || lastWeek,
    weeks: Array.from({ length: lastWeek }, (_, index) => index + 1),
  };
};

/** How many weeks the season has and which one is being played now. */
export const useScheduleWeeks = () =>
  useQuery({ queryFn: loadWeeks, queryKey: ["nfl-schedule", "weeks"] });
