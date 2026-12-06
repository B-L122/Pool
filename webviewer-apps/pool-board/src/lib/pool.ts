// Pure pool logic: turning FileMaker records into a board, and scores into
// winners. Nothing here talks to FileMaker, so it is easy to reason about.

/** One row of the Pool Name table; `id` is its PrimaryKey, the ID_Pool value. */
export interface Pool {
  id: string;
  name: string;
  year: string;
  costPerSquare: number | null;
  payoutHalf: number | null;
  payoutFinal: number | null;
}

export interface Entrant {
  id: number;
  name: string;
  /** The entrant's box on the sheet, 1-100 (see `entrantCell`). */
  position: number;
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
  /** The entrant's box on the sheet, 1-100, copied from the entrant. */
  position: number;
  /** Empty until the week's numbers are drawn. */
  awayDigit: number | null;
  homeDigit: number | null;
}

/**
 * One week's header numbers from the WeekNumbers table. `home` runs across the
 * top (columns 1-10) and `away` down the side (rows 1-10), matching the board's
 * team labels.
 */
export interface WeekNumbers {
  week: number;
  home: number[];
  away: number[];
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

/**
 * The digit shown on each header of a board: `rows` down the side are the away
 * team's digits, `columns` across the top are the home team's.
 */
/** A header digit, or undefined while the week's numbers are not drawn. */
export type AxisDigit = number | undefined;

export interface BoardAxes {
  columns: AxisDigit[];
  rows: AxisDigit[];
}

/** Positions fill the board ten to a row: 1-10, 11-20, ... 91-100. */
export const entrantCell = (
  position: number
): { row: number; column: number } => ({
  column: (position - 1) % DIGIT_BASE,
  row: Math.floor((position - 1) / DIGIT_BASE),
});

/** The 1-100 position of a board cell; the inverse of `entrantCell`. */
export const cellPosition = (row: number, column: number): number =>
  row * DIGIT_BASE + column + 1;

/** How a header digit reads on screen: a dash until numbers are drawn. */
export const digitLabel = (digit: number | null | undefined): string =>
  digit === null || digit === undefined ? "–" : String(digit);

const IN_ORDER: number[] = Array.from({ length: DIGIT_BASE }, (_, i) => i);
const UNDRAWN: AxisDigit[] = IN_ORDER.map((): AxisDigit => undefined);

const mostCommon = (values: number[]): number | undefined => {
  const counts = new Map<number, number>();
  let best: number | undefined;
  let bestCount = 0;
  for (const value of values) {
    const count = (counts.get(value) ?? 0) + 1;
    counts.set(value, count);
    if (count > bestCount) {
      best = value;
      bestCount = count;
    }
  }
  return best;
};

const isEveryDigitOnce = (digits: (number | null | undefined)[]): boolean =>
  digits.length === DIGIT_BASE &&
  new Set(digits).size === DIGIT_BASE &&
  digits.every(
    (digit) => digit !== undefined && digit !== null && digit >= 0 && digit < 10
  );

/**
 * Keeps each name in the cell its position gives it (see `entrantCell`) and
 * moves the header digits instead. Each row's header is the away digit its
 * entrants hold this week, each column's the home digit. A week with no
 * numbers drawn yet shows blank headers; digits that do not form whole rows
 * and columns fall back to 0-9.
 */
export const boardAxes = (squares: Square[]): BoardAxes => {
  const columnDigits: number[][] = IN_ORDER.map(() => []);
  const rowDigits: number[][] = IN_ORDER.map(() => []);
  for (const square of squares) {
    if (square.awayDigit === null || square.homeDigit === null) {
      continue;
    }
    const { row, column } = entrantCell(square.position);
    rowDigits[row]?.push(square.awayDigit);
    columnDigits[column]?.push(square.homeDigit);
  }
  if (rowDigits.every((digits) => digits.length === 0)) {
    return { columns: UNDRAWN, rows: UNDRAWN };
  }
  const columns = columnDigits.map(mostCommon);
  const rows = rowDigits.map(mostCommon);
  return {
    columns: isEveryDigitOnce(columns) ? (columns as number[]) : IN_ORDER,
    rows: isEveryDigitOnce(rows) ? (rows as number[]) : IN_ORDER,
  };
};

/**
 * The header digits for a week: taken from the WeekNumbers table when it has a
 * complete row for the week, otherwise read off the squares (see `boardAxes`).
 * The sheet's Home numbers run across the top (columns, home team), its Away
 * numbers down the side (rows, away team).
 */
export const weekAxes = (
  numbers: WeekNumbers | undefined,
  squares: Square[]
): BoardAxes =>
  numbers && isEveryDigitOnce(numbers.home) && isEveryDigitOnce(numbers.away)
    ? { columns: numbers.home, rows: numbers.away }
    : boardAxes(squares);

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

export type LeaderSortKey = "name" | "half" | "final" | "total";

export interface LeaderSort {
  key: LeaderSortKey;
  descending: boolean;
}

/** The order the leaderboard opens in: most total wins first. */
export const DEFAULT_LEADER_SORT: LeaderSort = {
  descending: true,
  key: "total",
};

/** Numbers start high-to-low, names A-Z, on a column's first click. */
export const firstSortDirection = (key: LeaderSortKey): boolean =>
  key !== "name";

/**
 * Orders leaders by the chosen column. Ties keep the default order: more
 * total wins, then more final wins, then name.
 */
export const sortLeaders = (
  rows: LeaderRow[],
  { key, descending }: LeaderSort
): LeaderRow[] => {
  const byDefault = (a: LeaderRow, b: LeaderRow): number =>
    b.total - a.total || b.final - a.final || a.name.localeCompare(b.name);
  const byKey = (a: LeaderRow, b: LeaderRow): number =>
    key === "name" ? a.name.localeCompare(b.name) : a[key] - b[key];
  const direction = descending ? -1 : 1;
  return rows.toSorted((a, b) => direction * byKey(a, b) || byDefault(a, b));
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
