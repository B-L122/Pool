import type { Game, PayoutLine, PayoutSummary, Pool } from "@/lib/pool";
import { formatGameDate, formatMoney, teamNickname } from "@/lib/pool";
import { cn } from "@/lib/utils";

interface PayoutCellsProps {
  line: PayoutLine;
  tone: "half" | "final";
  /** Dollars each entrant has won so far this season. */
  seasonWon: Map<number, number>;
}

const PayoutCells = ({ line, tone, seasonWon }: PayoutCellsProps) => {
  let winner = <span className="text-pool-muted">–</span>;
  if (line.status === "paid") {
    const season =
      line.entrantId === undefined ? undefined : seasonWon.get(line.entrantId);
    winner = (
      <span className="flex flex-col leading-tight">
        <span
          className={cn(
            "font-semibold",
            tone === "half" ? "text-pool-half" : "text-pool-final"
          )}
        >
          {line.name}
        </span>
        {season === undefined ? null : (
          <span
            className="text-pool-muted text-[11px] tabular-nums"
            title={`${line.name} has won ${formatMoney(season)} this season`}
          >
            Season {formatMoney(season)}
          </span>
        )}
      </span>
    );
  } else if (line.status === "unclaimed") {
    winner = <span className="text-pool-muted">No square</span>;
  }
  return (
    <>
      <td className="text-pool-muted px-2 py-1.5 text-center font-mono whitespace-nowrap tabular-nums">
        {line.digits ? `${line.digits[0]}–${line.digits[1]}` : ""}
      </td>
      <td className="px-2 py-1.5">{winner}</td>
      <td className="px-2 py-1.5 text-right font-mono tabular-nums">
        {line.status === "paid" ? formatMoney(line.amount) : ""}
      </td>
    </>
  );
};

interface PayoutsTableProps {
  pool: Pool;
  summary: PayoutSummary;
  /** Dollars each entrant has won so far this season. */
  seasonWon: Map<number, number>;
  selectedGameId: number;
  onSelectWeek: (game: Game) => void;
}

/** Every week of the selected pool: its halftime and final winners and pay. */
export const PayoutsTable = ({
  pool,
  summary,
  seasonWon,
  selectedGameId,
  onSelectWeek,
}: PayoutsTableProps) => {
  const { weeks, paysHalf, halfAmount, finalAmount, paid, remaining } = summary;
  const rule = paysHalf
    ? `Half/Final · ${formatMoney(halfAmount)} half, ${formatMoney(finalAmount)} final`
    : `Final only · ${formatMoney(finalAmount)} final`;
  return (
    <section className="border-pool-line bg-pool-surface rounded-xl border p-3.5">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-pool-muted text-[10px] font-semibold tracking-wider uppercase">
          Weekly payouts · {pool.name || "Untitled pool"}
        </h2>
        <span className="text-pool-muted text-xs">{rule}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[36rem] border-collapse text-sm">
          <thead>
            <tr className="text-pool-muted border-pool-line border-b text-[10px] font-semibold tracking-wider uppercase">
              <th className="px-2 py-1 text-left" scope="col">
                Wk
              </th>
              <th className="px-2 py-1 text-left" scope="col">
                Game
              </th>
              {paysHalf ? (
                <th
                  className="text-pool-half px-2 py-1"
                  colSpan={3}
                  scope="colgroup"
                >
                  Halftime
                </th>
              ) : null}
              <th
                className="text-pool-final px-2 py-1"
                colSpan={3}
                scope="colgroup"
              >
                Final
              </th>
              <th className="px-2 py-1 text-right" scope="col">
                Week
              </th>
            </tr>
          </thead>
          <tbody>
            {weeks.map(({ game, half, final, total }) => (
              <tr
                className={cn(
                  "border-pool-line hover:bg-pool-surface-2 border-b last:border-b-0",
                  game.id === selectedGameId && "bg-pool-surface-2"
                )}
                key={game.id}
              >
                <td className="px-2 py-1.5">
                  <button
                    aria-current={
                      game.id === selectedGameId ? "true" : undefined
                    }
                    aria-label={`Show week ${game.week} on the board`}
                    className="text-pool-muted hover:text-pool-text font-mono tabular-nums underline-offset-2 hover:underline"
                    onClick={() => onSelectWeek(game)}
                    type="button"
                  >
                    {game.week}
                  </button>
                </td>
                <td className="px-2 py-1.5 whitespace-nowrap">
                  <span className="text-pool-muted mr-2 text-xs">
                    {formatGameDate(game.date)}
                  </span>
                  {teamNickname(game.away)} @ {teamNickname(game.home)}
                </td>
                {half ? (
                  <PayoutCells line={half} seasonWon={seasonWon} tone="half" />
                ) : null}
                <PayoutCells line={final} seasonWon={seasonWon} tone="final" />
                <td className="px-2 py-1.5 text-right font-mono font-semibold tabular-nums">
                  {total > 0 ? formatMoney(total) : ""}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-pool-line border-t text-xs">
              <td
                className="text-pool-muted px-2 pt-2"
                colSpan={paysHalf ? 8 : 5}
              >
                Still to pay {formatMoney(remaining)}
                <span className="text-pool-text float-right font-semibold">
                  Paid to date
                </span>
              </td>
              <td className="px-2 pt-2 text-right font-mono text-sm font-semibold tabular-nums">
                {formatMoney(paid)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
};
