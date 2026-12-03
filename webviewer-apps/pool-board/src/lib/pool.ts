// Pure pool logic: turning FileMaker records into a board, and scores into
// winners. Nothing here talks to FileMaker, so it is easy to reason about.

export interface Entrant {
  id: number;
  name: string;
}

export interface Game {
  recordId: number;
  id: number;
  week: number;
  date: string;
  away: string;
  home: string;
  halfAway: number | null;
  halfHome: number | null;
  finalAway: number | null;
  finalHome: number | null;
}

export interface Square {
  recordId: number;
  id: number;
  gameId: number;
  entrantId: number;
  awayDigit: number;
  homeDigit: number;
}

export type ScoreField = "halfAway" | "halfHome" | "finalAway" | "finalHome";

export type GameStatus = "final" | "half" | "upcoming";

const DIGIT_BASE = 10;

/** FileMaker number fields arrive as `string | number`; empty means "no value". */
export const toNumberOrNull = (value: unknown): number | null => {
  if (value === "" || value === null || value === undefined) {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export const lastDigit = (score: number): number => score % DIGIT_BASE;

export const gameStatus = (game: Game): GameStatus => {
  if (game.finalAway !== null && game.finalHome !== null) {
    return "final";
  }
  if (game.halfAway !== null && game.halfHome !== null) {
    return "half";
  }
  return "upcoming";
};

export const squareKey = (awayDigit: number, homeDigit: number): string =>
  `${awayDigit}-${homeDigit}`;

export interface GameWinners {
  half: Square | null;
  final: Square | null;
}

export const findWinners = (game: Game, squares: Square[]): GameWinners => {
  const at = (away: number | null, home: number | null): Square | null => {
    if (away === null || home === null) {
      return null;
    }
    const awayDigit = lastDigit(away);
    const homeDigit = lastDigit(home);
    return (
      squares.find(
        (square) =>
          square.awayDigit === awayDigit && square.homeDigit === homeDigit
      ) ?? null
    );
  };
  return {
    final: at(game.finalAway, game.finalHome),
    half: at(game.halfAway, game.halfHome),
  };
};

/** The game to open on: the first one still missing a final score. */
export const defaultGame = (games: Game[]): Game | undefined =>
  games.find((game) => gameStatus(game) !== "final") ?? games.at(-1);

export interface LeaderRow {
  entrantId: number;
  name: string;
  half: number;
  final: number;
  total: number;
  weeks: number[];
}

export const buildLeaderboard = (
  games: Game[],
  squaresByGame: Map<number, Square[]>,
  entrantsById: Map<number, Entrant>
): LeaderRow[] => {
  const rows = new Map<number, LeaderRow>();
  const credit = (
    square: Square | null,
    kind: "half" | "final",
    week: number
  ) => {
    if (!square) {
      return;
    }
    const existing = rows.get(square.entrantId) ?? {
      entrantId: square.entrantId,
      final: 0,
      half: 0,
      name: entrantsById.get(square.entrantId)?.name ?? "Unknown",
      total: 0,
      weeks: [],
    };
    existing[kind] += 1;
    existing.total += 1;
    existing.weeks.push(week);
    rows.set(square.entrantId, existing);
  };
  for (const game of games) {
    const winners = findWinners(game, squaresByGame.get(game.id) ?? []);
    credit(winners.half, "half", game.week);
    credit(winners.final, "final", game.week);
  }
  // Most wins first; ties go to more final wins, then name.
  return [...rows.values()].toSorted(
    (a, b) =>
      b.total - a.total || b.final - a.final || a.name.localeCompare(b.name)
  );
};

/** "NEW ENGLAND PATRIOTS" -> "Patriots"; keeps the nickname for tight spaces. */
export const teamNickname = (team: string): string =>
  team.trim().split(/\s+/u).at(-1) ?? team;

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** FileMaker dates are `MM/DD/YYYY`; show them as "Nov 30". */
export const formatGameDate = (value: string): string => {
  const [month, day] = value.split("/").map(Number);
  const label = month ? MONTHS[month - 1] : undefined;
  return label && day ? `${label} ${day}` : value;
};
