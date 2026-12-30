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
  /** The Pool payouts field: "Haft/Final" pays both, "Final" pays only finals. */
  payoutType: string;
  /** 100 (a 10x10 board) or 25 (5x5, two numbers per header). */
  totalSquares: number;
}

export interface Entrant {
  id: number;
  name: string;
  /** The entrant's box on the sheet, 1-100 or 1-25 (see `entrantCell`). */
  position: number;
}

export interface Game {
  recordId: number;
  id: number;
  week: number;
  date: string;
  away: string;
  home: string;
  /** Every score is the running score at that point, not one quarter's points. */
  q1Away: number | null;
  q1Home: number | null;
  halfAway: number | null;
  halfHome: number | null;
  q3Away: number | null;
  q3Home: number | null;
  finalAway: number | null;
  finalHome: number | null;
}

export interface Square {
  recordId: number;
  id: number;
  gameId: number;
  entrantId: number;
  /** The entrant's box on the sheet, copied from the entrant. */
  position: number;
  /**
   * The last digits this square holds this week: one each way on a 100-square
   * board, two on a 25-square board. Empty until the numbers are drawn.
   */
  awayDigits: number[];
  homeDigits: number[];
}

/** A week's drawn numbers as stored, each null until drawn. */
export interface DrawnNumbers {
  away: (number | null)[];
  home: (number | null)[];
}

/**
 * One week's header numbers from the WeekNumbers table. `home` runs across the
 * top (columns 1-10) and `away` down the side (rows 1-10), matching the board's
 * team labels.
 */
export interface WeekNumbers extends DrawnNumbers {
  week: number;
}

export type ScoreField =
  | "q1Away"
  | "q1Home"
  | "halfAway"
  | "halfHome"
  | "q3Away"
  | "q3Home"
  | "finalAway"
  | "finalHome";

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
          square.awayDigits.includes(awayDigit) &&
          square.homeDigits.includes(homeDigit)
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

/** A header digit, or undefined while the week's numbers are not drawn. */
export type AxisDigit = number | undefined;

/**
 * The digits shown on each header of a board: `rows` down the side are the
 * away team's, `columns` across the top the home team's. Each header holds one
 * digit on a 10x10 board and two on a 5x5 board; empty until drawn.
 */
export interface BoardAxes {
  columns: number[][];
  rows: number[][];
}

const SMALL_POOL_SQUARES = 25;
const SMALL_BOARD_SIDE = 5;

/** Cells across (and down) a pool's board: 10, or 5 for a 25-square pool. */
export const boardSide = (pool: Pool): number =>
  pool.totalSquares === SMALL_POOL_SQUARES ? SMALL_BOARD_SIDE : DIGIT_BASE;

/** Positions fill the board a row at a time: 1-10, 11-20, ... (or 1-5, 6-10, ...). */
export const entrantCell = (
  position: number,
  side = DIGIT_BASE
): { row: number; column: number } => ({
  column: (position - 1) % side,
  row: Math.floor((position - 1) / side),
});

const drawn = (digit: number | null | undefined): number[] =>
  digit === null || digit === undefined ? [] : [digit];

/**
 * A 10x10 square's digits, worked out the way FileMaker's Square::Digit_Away
 * and Digit_Home calculations do: the square's row picks the week's Away
 * number, its column the Home number. Empty until that number is drawn.
 * Done here because those calculations are unstored, and reading them for a
 * season's squares made the board slow to open on FileMaker Go.
 */
export const squareDigits = (
  numbers: DrawnNumbers | undefined,
  position: number
): { awayDigits: number[]; homeDigits: number[] } => {
  const { row, column } = entrantCell(position);
  return {
    awayDigits: drawn(numbers?.away[row]),
    homeDigits: drawn(numbers?.home[column]),
  };
};

/** The position of a board cell; the inverse of `entrantCell`. */
export const cellPosition = (
  row: number,
  column: number,
  side = DIGIT_BASE
): number => row * side + column + 1;

/** How a header or square's digits read on screen: a dash until drawn. */
export const digitsLabel = (digits: number[], separator = " "): string =>
  digits.length === 0 ? "–" : digits.join(separator);

const IN_ORDER: number[] = Array.from({ length: DIGIT_BASE }, (_, i) => i);
const undrawn = (side: number): number[][] =>
  Array.from({ length: side }, (): number[] => []);
const eachAlone = (digits: number[]): number[][] =>
  digits.map((digit) => [digit]);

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

const isEveryDigitOnce = (
  digits: (number | null | undefined)[]
): digits is number[] =>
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
    const [awayDigit] = square.awayDigits;
    const [homeDigit] = square.homeDigits;
    if (awayDigit === undefined || homeDigit === undefined) {
      continue;
    }
    const { row, column } = entrantCell(square.position);
    rowDigits[row]?.push(awayDigit);
    columnDigits[column]?.push(homeDigit);
  }
  if (rowDigits.every((digits) => digits.length === 0)) {
    return { columns: undrawn(DIGIT_BASE), rows: undrawn(DIGIT_BASE) };
  }
  const columns = columnDigits.map(mostCommon);
  const rows = rowDigits.map(mostCommon);
  return {
    columns: eachAlone(isEveryDigitOnce(columns) ? columns : IN_ORDER),
    rows: eachAlone(isEveryDigitOnce(rows) ? rows : IN_ORDER),
  };
};

/** What is wrong with one team's ten numbers for a week. */
export interface DigitProblem {
  side: "away" | "home";
  /** Digits 0-9 entered more than once. */
  repeated: number[];
  /** Digits 0-9 not entered at all; all ten when the side is blank. */
  missing: number[];
  /** Entries that are not a single digit, such as 12. */
  invalid: number[];
}

/**
 * The teams whose numbers for a week are not each digit 0-9 exactly once, so
 * the board can say so. A week with nothing entered yet has no problems.
 */
export const digitProblems = (
  numbers: DrawnNumbers | undefined
): DigitProblem[] => {
  if (
    !numbers ||
    [...numbers.away, ...numbers.home].every((digit) => digit === null)
  ) {
    return [];
  }
  const problems: DigitProblem[] = [];
  for (const side of ["home", "away"] as const) {
    const digits = numbers[side];
    if (!isEveryDigitOnce(digits)) {
      const entered = digits.filter((digit) => digit !== null);
      problems.push({
        invalid: entered.filter((digit) => !IN_ORDER.includes(digit)),
        missing: IN_ORDER.filter((digit) => !entered.includes(digit)),
        repeated: IN_ORDER.filter(
          (digit) => entered.filter((item) => item === digit).length > 1
        ),
        side,
      });
    }
  }
  return problems;
};

/** Splits ten drawn digits into `side` headers of equal size. */
const groupDigits = (digits: number[], side: number): number[][] => {
  const size = DIGIT_BASE / side;
  return Array.from({ length: side }, (_, i) =>
    digits.slice(i * size, (i + 1) * size)
  );
};

/**
 * The header digits for a week: taken from the WeekNumbers table when it has a
 * complete row for the week, otherwise read off the squares (see `boardAxes`).
 * The sheet's Home numbers run across the top (columns, home team), its Away
 * numbers down the side (rows, away team).
 */
export const weekAxes = (
  numbers: WeekNumbers | undefined,
  squares: Square[],
  side = DIGIT_BASE
): BoardAxes => {
  if (
    numbers &&
    isEveryDigitOnce(numbers.home) &&
    isEveryDigitOnce(numbers.away)
  ) {
    return {
      columns: groupDigits(numbers.home, side),
      rows: groupDigits(numbers.away, side),
    };
  }
  // A 5x5 board's squares carry no pairs of their own to read headers from.
  return side === DIGIT_BASE
    ? boardAxes(squares)
    : { columns: undrawn(side), rows: undrawn(side) };
};

/**
 * Each game's squares as the pool plays them. On a 10x10 board a square keeps
 * the digits `squareDigits` read from its week. On a 5x5 board each square takes the two
 * digits of its row's header and the two of its column's, from that week's
 * numbers, so it wins on any of its four combinations.
 */
export const groupSquares = (
  games: Game[],
  squares: Square[],
  weekNumbers: WeekNumbers[],
  side: number
): Map<number, Square[]> => {
  const grouped = new Map<number, Square[]>();
  for (const square of squares) {
    const list = grouped.get(square.gameId) ?? [];
    list.push(square);
    grouped.set(square.gameId, list);
  }
  if (side === DIGIT_BASE) {
    return grouped;
  }
  for (const game of games) {
    const list = grouped.get(game.id) ?? [];
    const axes = weekAxes(
      weekNumbers.find((item) => item.week === game.week),
      list,
      side
    );
    grouped.set(
      game.id,
      list.map((square) => {
        const { row, column } = entrantCell(square.position, side);
        return {
          ...square,
          awayDigits: axes.rows[row] ?? [],
          homeDigits: axes.columns[column] ?? [],
        };
      })
    );
  }
  return grouped;
};

export interface LeaderRow {
  entrantId: number;
  name: string;
  half: number;
  final: number;
  total: number;
  /** Dollars won: what the pool pays for each of those wins. */
  won: number;
  weeks: number[];
}

/** What one halftime and one final win pay in a pool (see `buildPayouts`). */
export interface Prizes {
  half: number;
  final: number;
}

/**
 * Who has won what, read off the weekly payouts so carryovers count. Open
 * "Box" squares are not people, so their wins are left out.
 */
export const buildLeaderboard = (summary: PayoutSummary): LeaderRow[] => {
  const rows = new Map<number, LeaderRow>();
  const credit = (
    line: PayoutLine | undefined,
    kind: "half" | "final",
    week: number
  ) => {
    if (line?.status !== "paid" || line.entrantId === undefined) {
      return;
    }
    const existing = rows.get(line.entrantId) ?? {
      entrantId: line.entrantId,
      final: 0,
      half: 0,
      name: line.name ?? "Unknown",
      total: 0,
      weeks: [],
      won: 0,
    };
    existing[kind] += 1;
    existing.total += 1;
    existing.won += line.amount;
    existing.weeks.push(week);
    rows.set(line.entrantId, existing);
  };
  for (const { game, half, final } of summary.weeks) {
    credit(half, "half", game.week);
    credit(final, "final", game.week);
  }
  // Most wins first; ties go to more final wins, then name.
  return [...rows.values()].toSorted(
    (a, b) =>
      b.total - a.total || b.final - a.final || a.name.localeCompare(b.name)
  );
};

export type LeaderSortKey = "name" | "half" | "final" | "total" | "won";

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

/**
 * Whether a pool pays a halftime winner. The Pool Type value list spells it
 * "Haft/Final", so either spelling counts; "Final" pays only the final.
 */
export const paysHalf = (pool: Pool): boolean =>
  /\bha(?:lf|ft)\b/iu.test(pool.payoutType);

/**
 * A game as a Final pool sees it: quarter and halftime scores dropped, so no
 * halftime winner, halftime-only status or halftime win shows anywhere on the board.
 */
export const finalOnly = (game: Game): Game => ({
  ...game,
  halfAway: null,
  halfHome: null,
  q1Away: null,
  q1Home: null,
  q3Away: null,
  q3Home: null,
});

/** A Half/Final pool pays both prizes; a Final pool pays the final only. */
export const poolPrizes = (pool: Pool): Prizes => ({
  final: pool.payoutFinal ?? 0,
  half: paysHalf(pool) ? (pool.payoutHalf ?? 0) : 0,
});

/**
 * paid: a person won it. carried: an open "Box" square won the final, so the
 * pot rolls to the next final. open: an open "Box" square won the halftime,
 * which pays nobody and does not carry. unclaimed: no square holds the score.
 * pending: no score yet.
 */
export type PayoutStatus =
  | "paid"
  | "carried"
  | "open"
  | "unclaimed"
  | "pending";

/** One half or final result for a week: who won it and what they get. */
export interface PayoutLine {
  status: PayoutStatus;
  /** The winning entrant; undefined when nobody holds the square. */
  entrantId: number | undefined;
  name: string | undefined;
  /** What the pool pays the winner, carryover included; 0 unless paid. */
  amount: number;
  /** The part of the pot that rolled in from earlier Box finals. */
  carryIn: number;
  /** Last digits of the score, away then home, once the score is in. */
  digits: [number, number] | undefined;
}

const OPEN_BOX = /^box\s*\d+$/iu;

/** An unsold square: its placeholder entrant is still named "Box 74". */
export const isOpenBox = (name: string | undefined): boolean =>
  OPEN_BOX.test(name?.trim() ?? "");

export interface WeekPayout {
  game: Game;
  /** Undefined when the pool pays the final only. */
  half: PayoutLine | undefined;
  final: PayoutLine;
  total: number;
}

export interface PayoutSummary {
  weeks: WeekPayout[];
  paysHalf: boolean;
  halfAmount: number;
  finalAmount: number;
  /** Paid to winners in weeks with a score. */
  paid: number;
  /** Still to pay: halves and finals not yet scored, plus the carryover. */
  remaining: number;
  /** Box-final pots riding on the next final that gets a score. */
  carryover: number;
  /**
   * The Superbowl payout: the pool total less every weekly payout, paid and
   * still to pay. Undefined when the pool has no cost per square.
   */
  superbowl: number | undefined;
}

const payoutLine = (
  away: number | null,
  home: number | null,
  winner: Square | null,
  amount: number,
  entrantsById: Map<number, Entrant>
): PayoutLine => {
  const empty = {
    amount: 0,
    carryIn: 0,
    digits: undefined,
    entrantId: undefined,
    name: undefined,
  };
  if (away === null || home === null) {
    return { ...empty, status: "pending" };
  }
  const digits: [number, number] = [lastDigit(away), lastDigit(home)];
  if (!winner) {
    return { ...empty, digits, status: "unclaimed" };
  }
  const name = entrantsById.get(winner.entrantId)?.name ?? "Unknown";
  return {
    amount,
    carryIn: 0,
    digits,
    entrantId: winner.entrantId,
    name,
    status: "paid",
  };
};

/** A week on the schedule with no game, such as a bye, has no teams. */
const hasTeams = (game: Game): boolean =>
  game.away.trim() !== "" || game.home.trim() !== "";

/**
 * What each week pays and to whom. A Half/Final pool pays Payout Half to the
 * halftime winner and Payout Final to the final winner; a Final pool pays
 * Payout Final only. When an open "Box" square wins a final, nobody is paid
 * and the pot rolls onto the next final that gets a score, growing until a
 * person wins it. A Box halftime win pays nobody and does not carry.
 */
export const buildPayouts = (
  pool: Pool,
  games: Game[],
  squaresByGame: Map<number, Square[]>,
  entrantsById: Map<number, Entrant>
): PayoutSummary => {
  const halfPaid = paysHalf(pool);
  const { half: halfAmount, final: finalAmount } = poolPrizes(pool);
  let paid = 0;
  let remaining = 0;
  let carryover = 0;
  let carryShown = false;
  const weeks = games.map((game): WeekPayout => {
    const winners = findWinners(game, squaresByGame.get(game.id) ?? []);
    let half = halfPaid
      ? payoutLine(
          game.halfAway,
          game.halfHome,
          winners.half,
          halfAmount,
          entrantsById
        )
      : undefined;
    if (half?.status === "paid" && isOpenBox(half.name)) {
      half = { ...half, amount: 0, status: "open" };
    }
    // A bye never gets a score, so it owes nothing.
    const owed = hasTeams(game);
    if (half?.status === "pending" && owed) {
      remaining += halfAmount;
    }

    let final = payoutLine(
      game.finalAway,
      game.finalHome,
      winners.final,
      finalAmount + carryover,
      entrantsById
    );
    if (final.status === "paid" && isOpenBox(final.name)) {
      final = { ...final, amount: 0, carryIn: carryover, status: "carried" };
      carryover += finalAmount;
    } else if (final.status === "paid") {
      final = { ...final, carryIn: carryover };
      carryover = 0;
    } else if (final.status === "pending" && owed) {
      remaining += finalAmount;
      // The next game to play shows what it is riding on.
      if (!carryShown) {
        final = { ...final, carryIn: carryover };
        carryShown = true;
      }
    }

    const total = (half?.amount ?? 0) + final.amount;
    paid += total;
    return { final, game, half, total };
  });
  const stillToPay = remaining + carryover;
  // The same sum as the Pool Total field in FileMaker.
  const poolTotal =
    pool.costPerSquare === null
      ? undefined
      : pool.costPerSquare * pool.totalSquares;
  return {
    carryover,
    finalAmount,
    halfAmount,
    paid,
    paysHalf: halfPaid,
    remaining: stillToPay,
    superbowl:
      poolTotal === undefined ? undefined : poolTotal - paid - stillToPay,
    weeks,
  };
};

const WHOLE_DOLLARS = new Intl.NumberFormat("en-US", {
  currency: "USD",
  maximumFractionDigits: 0,
  style: "currency",
});
const DOLLARS_AND_CENTS = new Intl.NumberFormat("en-US", {
  currency: "USD",
  style: "currency",
});

/** $250, or $62.50 when there are cents. */
export const formatMoney = (amount: number): string =>
  Number.isInteger(amount)
    ? WHOLE_DOLLARS.format(amount)
    : DOLLARS_AND_CENTS.format(amount);
