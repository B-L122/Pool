import { useState } from "react";

import type { Entrant, Game, GameWinners, LeaderRow, Square } from "@/lib/pool";
import { findWinners, lastDigit } from "@/lib/pool";
import { cn } from "@/lib/utils";

const LEADERBOARD_SIZE = 8;

const Panel = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => (
  <section className="border-pool-line bg-pool-surface rounded-xl border p-3.5">
    <h2 className="text-pool-muted mb-2 text-[10px] font-semibold tracking-wider uppercase">
      {title}
    </h2>
    {children}
  </section>
);

interface WinnerLineProps {
  label: string;
  tone: "half" | "final";
  away: number | null;
  home: number | null;
  winner: Square | null;
  entrantsById: Map<number, Entrant>;
}

const WinnerLine = ({
  label,
  tone,
  away,
  home,
  winner,
  entrantsById,
}: WinnerLineProps) => {
  const hasScore = away !== null && home !== null;
  const name = winner ? entrantsById.get(winner.entrantId)?.name : undefined;
  return (
    <div className="flex items-baseline justify-between gap-2 py-1">
      <div>
        <div className="text-pool-muted text-xs">{label}</div>
        <div
          className={cn(
            "text-sm font-semibold",
            tone === "half" ? "text-pool-half" : "text-pool-final",
            !hasScore && "text-pool-muted font-normal"
          )}
        >
          {hasScore ? (name ?? "No square") : "Waiting on score"}
        </div>
      </div>
      {hasScore ? (
        <span className="text-pool-muted font-mono text-xs tabular-nums">
          {lastDigit(away)}–{lastDigit(home)}
        </span>
      ) : null}
    </div>
  );
};

interface WinnersPanelProps {
  game: Game;
  winners: GameWinners;
  entrantsById: Map<number, Entrant>;
}

export const WinnersPanel = ({
  game,
  winners,
  entrantsById,
}: WinnersPanelProps) => (
  <Panel title={`Week ${game.week} winners`}>
    <WinnerLine
      away={game.halfAway}
      entrantsById={entrantsById}
      home={game.halfHome}
      label="Halftime"
      tone="half"
      winner={winners.half}
    />
    <WinnerLine
      away={game.finalAway}
      entrantsById={entrantsById}
      home={game.finalHome}
      label="Final"
      tone="final"
      winner={winners.final}
    />
  </Panel>
);

interface LeaderboardPanelProps {
  rows: LeaderRow[];
  onSelectEntrant: (entrantId: number) => void;
}

export const LeaderboardPanel = ({
  rows,
  onSelectEntrant,
}: LeaderboardPanelProps) => {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? rows : rows.slice(0, LEADERBOARD_SIZE);
  return (
    <Panel title="Season leaders">
      {rows.length === 0 ? (
        <p className="text-pool-muted text-xs">No winners yet.</p>
      ) : (
        <ol className="flex flex-col">
          {visible.map((row) => (
            <li key={row.entrantId}>
              <button
                className="hover:bg-pool-surface-2 flex w-full items-center justify-between gap-2 rounded px-1 py-1 text-left text-sm"
                onClick={() => onSelectEntrant(row.entrantId)}
                title={`Won in week ${row.weeks.join(", ")}`}
                type="button"
              >
                <span className="text-pool-text truncate">{row.name}</span>
                <span className="flex shrink-0 items-center gap-1.5 font-mono text-xs tabular-nums">
                  <span className="text-pool-half" title="Halftime wins">
                    {row.half}H
                  </span>
                  <span className="text-pool-final" title="Final wins">
                    {row.final}F
                  </span>
                  <span
                    className="text-pool-text min-w-[2.5ch] text-right font-semibold"
                    title="Total wins"
                  >
                    {row.total}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
      {rows.length > LEADERBOARD_SIZE ? (
        <button
          className="text-pool-muted hover:text-pool-text mt-1 text-xs"
          onClick={() => setShowAll((value) => !value)}
          type="button"
        >
          {showAll ? "Show fewer" : `Show all ${rows.length}`}
        </button>
      ) : null}
    </Panel>
  );
};

interface EntrantPanelProps {
  entrant: Entrant;
  selectedGame: Game;
  games: Game[];
  squaresByGame: Map<number, Square[]>;
  entrants: Entrant[];
  isSwapping: boolean;
  swapError: string | undefined;
  onSelectWeek: (game: Game) => void;
  onSwap: (otherEntrantId: number) => void;
  onClose: () => void;
}

export const EntrantPanel = ({
  entrant,
  selectedGame,
  games,
  squaresByGame,
  entrants,
  isSwapping,
  swapError,
  onSelectWeek,
  onSwap,
  onClose,
}: EntrantPanelProps) => {
  const [swapWith, setSwapWith] = useState("");
  const thisWeek = squaresByGame
    .get(selectedGame.id)
    ?.find((square) => square.entrantId === entrant.id);
  const others = entrants
    .filter((item) => item.id !== entrant.id)
    .toSorted((a, b) => a.name.localeCompare(b.name));

  return (
    <Panel title="Entrant">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div>
          <div className="text-pool-text text-base font-semibold">
            {entrant.name}
          </div>
          {thisWeek ? (
            <div className="text-pool-muted text-xs">
              Week {selectedGame.week} square: away {thisWeek.awayDigit}, home{" "}
              {thisWeek.homeDigit}
            </div>
          ) : null}
        </div>
        <button
          aria-label="Close entrant details"
          className="text-pool-muted hover:text-pool-text text-lg leading-none"
          onClick={onClose}
          type="button"
        >
          ×
        </button>
      </div>

      <ul className="grid max-h-52 grid-cols-1 overflow-y-auto pr-1 text-xs">
        {games.map((game) => {
          const square = squaresByGame
            .get(game.id)
            ?.find((item) => item.entrantId === entrant.id);
          const winners = findWinners(game, squaresByGame.get(game.id) ?? []);
          const wonHalf =
            square !== undefined && winners.half?.id === square.id;
          const wonFinal =
            square !== undefined && winners.final?.id === square.id;
          return (
            <li key={game.id}>
              <button
                className={cn(
                  "hover:bg-pool-surface-2 flex w-full items-center justify-between rounded px-1 py-0.5",
                  game.id === selectedGame.id && "bg-pool-surface-2"
                )}
                onClick={() => onSelectWeek(game)}
                type="button"
              >
                <span className="text-pool-muted">Wk {game.week}</span>
                <span className="flex items-center gap-2">
                  {wonHalf ? (
                    <span className="text-pool-half font-semibold">Half</span>
                  ) : null}
                  {wonFinal ? (
                    <span className="text-pool-final font-semibold">Final</span>
                  ) : null}
                  <span className="text-pool-text font-mono tabular-nums">
                    {square ? `${square.awayDigit}–${square.homeDigit}` : "—"}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {thisWeek ? (
        <form
          className="border-pool-line mt-3 flex flex-col gap-2 border-t pt-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (swapWith) {
              onSwap(Number(swapWith));
              setSwapWith("");
            }
          }}
        >
          <label className="text-pool-muted text-xs" htmlFor="swap-entrant">
            Swap week {selectedGame.week} square with
          </label>
          <div className="flex gap-2">
            <select
              className="bg-pool-digit border-pool-line text-pool-text min-w-0 flex-1 rounded-md border px-2 py-1.5 text-xs"
              id="swap-entrant"
              onChange={(event) => setSwapWith(event.target.value)}
              value={swapWith}
            >
              <option value="">Choose an entrant</option>
              {others.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            <button
              className="bg-pool-text text-pool-bg rounded-md px-3 text-xs font-semibold disabled:opacity-50"
              disabled={!swapWith || isSwapping}
              type="submit"
            >
              {isSwapping ? "Swapping…" : "Swap"}
            </button>
          </div>
          {swapError ? (
            <p className="text-destructive text-xs">{swapError}</p>
          ) : null}
        </form>
      ) : null}
    </Panel>
  );
};
