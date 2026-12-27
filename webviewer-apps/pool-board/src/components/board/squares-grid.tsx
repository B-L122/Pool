import type { BoardAxes, Entrant, Game, GameWinners, Square } from "@/lib/pool";
import { cellPosition, digitsLabel, isOpenBox, teamNickname } from "@/lib/pool";
import { cn } from "@/lib/utils";

interface SquaresGridProps {
  axes: BoardAxes;
  game: Game;
  squares: Square[];
  entrantsById: Map<number, Entrant>;
  winners: GameWinners;
  selectedSquareId: number | undefined;
  searchTerm: string;
  onSelect: (square: Square) => void;
  /** Cells across and down: 10, or 5 on a 25-square board. */
  side: number;
}

// Tailwind needs whole class names, so each board size spells its own.
const GRID_COLUMNS: Record<number, string> = {
  10: "grid-cols-[1.25rem_repeat(10,minmax(0,1fr))]",
  5: "grid-cols-[2.25rem_repeat(5,minmax(0,1fr))]",
};

const cellTone = (
  isHalf: boolean,
  isFinal: boolean,
  isOpen: boolean
): string => {
  if (isHalf && isFinal) {
    return "border-pool-final text-pool-final-ink bg-[linear-gradient(135deg,var(--pool-half)_50%,var(--pool-final)_50%)]";
  }
  if (isFinal) {
    return "border-pool-final bg-pool-final text-pool-final-ink";
  }
  if (isHalf) {
    return "border-pool-half bg-pool-half text-pool-half-ink";
  }
  if (isOpen) {
    return "border-pool-line bg-pool-surface text-pool-open hover:border-pool-muted hover:bg-pool-surface-2";
  }
  return "border-pool-line bg-pool-surface text-pool-text/85 hover:border-pool-muted hover:bg-pool-surface-2";
};

const winLabel = (isHalf: boolean, isFinal: boolean): string => {
  if (isHalf && isFinal) {
    return ", halftime and final winner";
  }
  if (isFinal) {
    return ", final winner";
  }
  if (isHalf) {
    return ", halftime winner";
  }
  return "";
};

export const SquaresGrid = ({
  axes,
  game,
  squares,
  entrantsById,
  winners,
  selectedSquareId,
  searchTerm,
  onSelect,
  side,
}: SquaresGridProps) => {
  const isSmall = side < 10;
  // Each name keeps the box its position gives it; the headers carry the digits.
  const byPosition = new Map(
    squares.map((square) => [square.position, square])
  );
  const term = searchTerm.trim().toLowerCase();

  return (
    <div className="flex gap-2">
      <div className="text-pool-muted flex w-4 items-center justify-center">
        <span className="rotate-180 text-[10px] font-medium tracking-wider whitespace-nowrap uppercase [writing-mode:vertical-rl]">
          {teamNickname(game.away)} last digit
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-pool-muted mb-1 text-center text-[10px] font-medium tracking-wider uppercase">
          {teamNickname(game.home)} last digit
        </div>
        <section
          aria-label={`Squares for week ${game.week}`}
          className={cn("grid gap-1", GRID_COLUMNS[side] ?? GRID_COLUMNS[10])}
        >
          <div className="contents">
            <div aria-hidden />
            {axes.columns.map((digit, column) => (
              <div
                className={cn(
                  "text-pool-text text-center font-mono font-semibold",
                  isSmall ? "text-base tracking-[0.4em]" : "text-sm"
                )}
                key={column}
              >
                {digitsLabel(digit)}
              </div>
            ))}
          </div>
          {axes.rows.map((awayDigit, row) => (
            <div className="contents" key={row}>
              <div
                aria-hidden
                className={cn(
                  "text-pool-text flex items-center justify-center text-center font-mono font-semibold whitespace-pre-line",
                  isSmall ? "text-base leading-snug" : "text-sm"
                )}
              >
                {/* Down the side, a pair stacks like the paper sheet. */}
                {digitsLabel(awayDigit, "\n")}
              </div>
              {axes.columns.map((homeDigit, column) => {
                const square = byPosition.get(cellPosition(row, column, side));
                if (!square) {
                  return (
                    <div
                      aria-hidden
                      className="border-pool-line rounded-md border border-dashed"
                      key={column}
                    />
                  );
                }
                const entrantName = entrantsById.get(square.entrantId)?.name;
                const name = entrantName ?? "Unassigned";
                // Sold squares stand out from the open "Box 12" ones.
                const isSold =
                  entrantName !== undefined && !isOpenBox(entrantName);
                const isHalf = winners.half?.id === square.id;
                const isFinal = winners.final?.id === square.id;
                const isMatch =
                  term !== "" && name.toLowerCase().includes(term);
                const isSelected = selectedSquareId === square.id;
                return (
                  <button
                    aria-label={`${name}, away ${digitsLabel(awayDigit, " or ")}, home ${digitsLabel(homeDigit, " or ")}${winLabel(isHalf, isFinal)}`}
                    aria-pressed={isSelected}
                    key={column}
                    className={cn(
                      "flex min-w-0 items-center justify-center overflow-hidden rounded-md border px-0.5 text-center leading-tight break-words transition",
                      isSmall ? "h-20 text-sm" : "h-11 text-[10px]",
                      isSold ? "font-bold" : "font-normal",
                      cellTone(isHalf, isFinal, isOpenBox(entrantName)),
                      isMatch && "ring-pool-match ring-2",
                      isSelected && "ring-pool-text ring-2"
                    )}
                    onClick={() => onSelect(square)}
                    title={`${name} · ${digitsLabel(awayDigit, "/")}–${digitsLabel(homeDigit, "/")}`}
                    type="button"
                  >
                    <span className="line-clamp-2">{name}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </section>
      </div>
    </div>
  );
};
