import { Printer } from "lucide-react";
import { createPortal } from "react-dom";

import type {
  BoardAxes,
  Entrant,
  Game,
  GameWinners,
  PayoutLine,
  PayoutSummary,
  Pool,
  Square,
} from "@/lib/pool";
import {
  cellPosition,
  digitsLabel,
  formatGameDate,
  formatMoney,
  isOpenBox,
  teamNickname,
} from "@/lib/pool";
import { cn } from "@/lib/utils";

/**
 * With no page margin there is no room for the browser's own header and footer,
 * which would print this app's internal file path. The sheet pads itself
 * instead. Kept here, not in index.css, so other pages print as usual.
 */
const PAGE_STYLE = "@page { size: letter portrait; margin: 0; }";

/** Opens the print dialog; the print styles swap the board for PrintSheet. */
export const PrintButton = () => (
  <button
    className="border-pool-line hover:border-pool-match flex h-8 items-center gap-1 rounded-md border px-2.5 text-sm"
    onClick={() => window.print()}
    title="Print this week's board with the weekly payouts"
    type="button"
  >
    <Printer aria-hidden className="size-3.5" />
    Print
  </button>
);

const scoreLabel = (away: number | null, home: number | null): string =>
  away === null || home === null ? "–" : `${away}–${home}`;

const matchup = (game: Game): string =>
  game.away.trim() === "" && game.home.trim() === ""
    ? "No game"
    : `${teamNickname(game.away)} @ ${teamNickname(game.home)}`;

interface PrintBoardProps {
  axes: BoardAxes;
  entrantsById: Map<number, Entrant>;
  game: Game;
  side: number;
  squares: Square[];
  winners: GameWinners;
}

const PrintBoard = ({
  axes,
  entrantsById,
  game,
  side,
  squares,
  winners,
}: PrintBoardProps) => {
  const byPosition = new Map(
    squares.map((square) => [square.position, square])
  );
  return (
    <table className="w-full table-fixed border-collapse text-center text-[10px] leading-tight">
      <thead>
        <tr>
          <th
            className="w-14 pr-1 pb-0.5 text-right align-bottom text-[10px]"
            rowSpan={2}
            scope="col"
          >
            {teamNickname(game.away) || "Away"} (down)
          </th>
          <th className="pb-0.5 text-[11px]" colSpan={side} scope="colgroup">
            {teamNickname(game.home) || "Home"} (across)
          </th>
        </tr>
        <tr>
          {axes.columns.map((digits, column) => (
            <th
              className="border border-neutral-500 bg-neutral-200 py-0.5 text-[13px]"
              key={column}
              scope="col"
            >
              {digitsLabel(digits)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {axes.rows.map((awayDigits, row) => (
          <tr className={side < 10 ? "h-[0.8in]" : "h-[0.4in]"} key={row}>
            <th
              className="border border-neutral-500 bg-neutral-200 text-[13px]"
              scope="row"
            >
              {digitsLabel(awayDigits)}
            </th>
            {axes.columns.map((_, column) => {
              const square = byPosition.get(cellPosition(row, column, side));
              const name = square
                ? entrantsById.get(square.entrantId)?.name
                : undefined;
              // Sold squares stand out from the open "Box 12" ones.
              const isSold = name !== undefined && !isOpenBox(name);
              const isHalf = square !== undefined && winners.half === square;
              const isFinal = square !== undefined && winners.final === square;
              // Words as well as shading, so a black and white copy still reads.
              const result = [isHalf && "HALF", isFinal && "FINAL"]
                .filter(Boolean)
                .join(" + ");
              return (
                <td
                  className={cn(
                    "overflow-hidden border border-neutral-500 px-0.5 break-words",
                    side < 10 && "text-[13px]",
                    isSold && "font-bold",
                    isOpenBox(name) && result === "" && "text-pool-open",
                    isHalf && "bg-amber-200",
                    isFinal && "bg-green-200"
                  )}
                  key={column}
                >
                  {square ? (name ?? "Unassigned") : ""}
                  {result ? (
                    <span className="block text-[8px] font-bold">{result}</span>
                  ) : null}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
};

const winnerText = (line: PayoutLine, finalAmount: number): string => {
  switch (line.status) {
    case "paid": {
      return line.name ?? "";
    }
    case "carried": {
      return `${line.name} – carries over ${formatMoney(line.carryIn + finalAmount)}`;
    }
    case "open": {
      return `${line.name} – not paid`;
    }
    case "unclaimed": {
      return "No square";
    }
    default: {
      return line.carryIn > 0
        ? `Playing for ${formatMoney(line.carryIn + finalAmount)}`
        : "";
    }
  }
};

const PrintPayoutCells = ({
  line,
  finalAmount,
}: {
  line: PayoutLine;
  finalAmount: number;
}) => (
  <>
    <td className="px-1 text-center whitespace-nowrap">
      {line.digits?.join("–")}
    </td>
    <td className={cn("px-1", line.status === "paid" && "font-semibold")}>
      {winnerText(line, finalAmount)}
    </td>
    <td className="px-1 text-right whitespace-nowrap">
      {line.status === "paid" ? formatMoney(line.amount) : ""}
    </td>
  </>
);

const PrintPayouts = ({
  selectedGameId,
  summary,
}: {
  selectedGameId: number;
  summary: PayoutSummary;
}) => {
  const {
    carryover,
    finalAmount,
    halfAmount,
    paid,
    paysHalf,
    remaining,
    superbowl,
  } = summary;
  return (
    <section>
      <div className="mb-0.5 flex items-baseline justify-between">
        <h2 className="text-[13px] font-bold">Weekly payouts</h2>
        <span className="text-[11px]">
          {paysHalf ? `${formatMoney(halfAmount)} half, ` : ""}
          {formatMoney(finalAmount)} final
        </span>
      </div>
      <table
        className={cn(
          "w-full border-collapse leading-normal tabular-nums",
          paysHalf ? "text-[9px]" : "text-[11px]"
        )}
      >
        <thead>
          <tr className="border-y border-neutral-500 bg-neutral-200 text-left">
            <th className="px-1" scope="col">
              Wk
            </th>
            <th className="px-1" scope="col">
              Date
            </th>
            <th className="px-1" scope="col">
              Game
            </th>
            {paysHalf ? (
              <th className="px-1 text-center" colSpan={3} scope="colgroup">
                Halftime
              </th>
            ) : null}
            <th className="px-1 text-center" colSpan={3} scope="colgroup">
              Final
            </th>
            <th className="px-1 text-right" scope="col">
              Week
            </th>
          </tr>
        </thead>
        <tbody>
          {summary.weeks.map(({ game, half, final, total }) => (
            <tr
              className={cn(
                "break-inside-avoid border-b border-neutral-300",
                game.id === selectedGameId && "bg-neutral-100"
              )}
              key={game.id}
            >
              <td className="px-1">{game.week}</td>
              <td className="px-1 whitespace-nowrap">
                {formatGameDate(game.date)}
              </td>
              <td className="px-1 whitespace-nowrap">{matchup(game)}</td>
              {half ? (
                <PrintPayoutCells finalAmount={finalAmount} line={half} />
              ) : null}
              <PrintPayoutCells finalAmount={finalAmount} line={final} />
              <td className="px-1 text-right font-semibold">
                {total > 0 ? formatMoney(total) : ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-1 flex justify-between text-[11px]">
        <span>
          Still to pay {formatMoney(remaining)}
          {carryover > 0
            ? ` (includes ${formatMoney(carryover)} carryover)`
            : ""}
          {superbowl === undefined ? null : (
            <strong className="ml-4">Superbowl {formatMoney(superbowl)}</strong>
          )}
        </span>
        <strong>Paid to date {formatMoney(paid)}</strong>
      </p>
    </section>
  );
};

interface PrintSheetProps extends PrintBoardProps {
  payouts: PayoutSummary;
  pool: Pool;
  showHalf: boolean;
  /** The week's numbers were entered wrong, so its winners are in doubt. */
  hasDigitProblems: boolean;
}

/**
 * The paper version of the board: the selected week's squares, then every
 * week's payouts, sized to share one Letter page. It sits beside the app's
 * root, shown only on paper, and index.css hides the root while printing.
 */
export const PrintSheet = ({
  payouts,
  pool,
  showHalf,
  hasDigitProblems,
  ...board
}: PrintSheetProps) => {
  const { game } = board;
  return createPortal(
    <div className="print-sheet hidden bg-white p-[0.4in] text-black print:block">
      <style>{PAGE_STYLE}</style>
      <header className="mb-1 flex items-end justify-between">
        <div>
          <h1 className="text-base leading-tight font-bold">
            {pool.name || "Untitled pool"}
            {pool.year ? ` · ${pool.year}` : ""}
          </h1>
          <p className="text-[11px]">
            Week {game.week}
            {game.date ? ` · ${formatGameDate(game.date)}` : ""} ·{" "}
            {matchup(game)}
          </p>
        </div>
        <p className="text-right text-[11px]">
          {showHalf ? (
            <>
              1st Qtr {scoreLabel(game.q1Away, game.q1Home)} · Half{" "}
              {scoreLabel(game.halfAway, game.halfHome)}
              <br />
              3rd Qtr {scoreLabel(game.q3Away, game.q3Home)} ·{" "}
            </>
          ) : null}
          Final {scoreLabel(game.finalAway, game.finalHome)}
        </p>
      </header>
      {hasDigitProblems ? (
        <p className="mb-1 text-[10px] font-bold">
          Week {game.week} numbers were entered wrong. Do not rely on this board
          or its winners until they are fixed.
        </p>
      ) : null}
      <PrintBoard {...board} />
      <div className="h-2" />
      <PrintPayouts selectedGameId={game.id} summary={payouts} />
    </div>,
    document.body
  );
};
