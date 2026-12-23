import { useState } from "react";

import type {
  Entrant,
  Game,
  GameWinners,
  LeaderRow,
  LeaderSort,
  LeaderSortKey,
  Square,
} from "@/lib/pool";
import {
  DEFAULT_LEADER_SORT,
  digitsLabel,
  findWinners,
  firstSortDirection,
  formatMoney,
  lastDigit,
  sortLeaders,
} from "@/lib/pool";
import { cn } from "@/lib/utils";

const LEADERBOARD_SIZE = 8;

export const Panel = ({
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
  /** False for a "Final" pool: only the final winner shows. */
  showHalf: boolean;
}

export const WinnersPanel = ({
  game,
  winners,
  entrantsById,
  showHalf,
}: WinnersPanelProps) => (
  <Panel title={`Week ${game.week} winners`}>
    {showHalf ? (
      <WinnerLine
        away={game.halfAway}
        entrantsById={entrantsById}
        home={game.halfHome}
        label="Halftime"
        tone="half"
        winner={winners.half}
      />
    ) : null}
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

interface SortHeaderProps {
  label: string;
  title: string;
  sortKey: LeaderSortKey;
  sort: LeaderSort;
  onSort: (key: LeaderSortKey) => void;
  className?: string;
}

const SortHeader = ({
  label,
  title,
  sortKey,
  sort,
  onSort,
  className,
}: SortHeaderProps) => {
  const isActive = sort.key === sortKey;
  let arrow = "";
  if (isActive) {
    arrow = sort.descending ? " ▼" : " ▲";
  }
  return (
    <button
      aria-pressed={isActive}
      className={cn(
        "flex items-center",
        isActive ? "text-pool-text" : "text-pool-muted hover:text-pool-text",
        className
      )}
      onClick={() => onSort(sortKey)}
      title={title}
      type="button"
    >
      {label}
      {arrow}
    </button>
  );
};

interface LeaderboardPanelProps {
  rows: LeaderRow[];
  onSelectEntrant: (entrantId: number) => void;
  /** False for a "Final" pool: the halftime-wins column is hidden. */
  showHalf: boolean;
}

export const LeaderboardPanel = ({
  rows,
  onSelectEntrant,
  showHalf,
}: LeaderboardPanelProps) => {
  const [showAll, setShowAll] = useState(false);
  const [sort, setSort] = useState<LeaderSort>(DEFAULT_LEADER_SORT);
  const sorted = sortLeaders(rows, sort);
  const visible = showAll ? sorted : sorted.slice(0, LEADERBOARD_SIZE);
  const onSort = (key: LeaderSortKey) =>
    setSort((current) =>
      current.key === key
        ? { descending: !current.descending, key }
        : { descending: firstSortDirection(key), key }
    );
  return (
    <Panel title="Season leaders">
      {rows.length === 0 ? (
        <p className="text-pool-muted text-xs">No winners yet.</p>
      ) : (
        <div className="border-pool-line mb-1 flex items-center justify-between gap-2 border-b px-1 pb-1 text-[10px] font-semibold tracking-wider uppercase">
          <SortHeader
            label="Name"
            onSort={onSort}
            sort={sort}
            sortKey="name"
            title="Sort by name"
          />
          <span className="flex shrink-0 items-center gap-1.5 font-mono">
            {showHalf ? (
              <SortHeader
                className="min-w-[2ch] justify-center"
                label="H"
                onSort={onSort}
                sort={sort}
                sortKey="half"
                title="Sort by halftime wins"
              />
            ) : null}
            <SortHeader
              className="min-w-[2ch] justify-center"
              label="F"
              onSort={onSort}
              sort={sort}
              sortKey="final"
              title="Sort by final wins"
            />
            <SortHeader
              className="min-w-[2.5ch] justify-end"
              label="Tot"
              onSort={onSort}
              sort={sort}
              sortKey="total"
              title="Sort by total wins"
            />
            <SortHeader
              className="min-w-[6ch] justify-end"
              label="Won"
              onSort={onSort}
              sort={sort}
              sortKey="won"
              title="Sort by dollars won"
            />
          </span>
        </div>
      )}
      {rows.length === 0 ? null : (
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
                  {showHalf ? (
                    <span className="text-pool-half" title="Halftime wins">
                      {row.half}H
                    </span>
                  ) : null}
                  <span className="text-pool-final" title="Final wins">
                    {row.final}F
                  </span>
                  <span
                    className="text-pool-text min-w-[2.5ch] text-right font-semibold"
                    title="Total wins"
                  >
                    {row.total}
                  </span>
                  <span
                    className="text-pool-text min-w-[6ch] text-right font-semibold"
                    title="Dollars won"
                  >
                    {formatMoney(row.won)}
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
  onSelectWeek: (game: Game) => void;
  onClose: () => void;
}

export const EntrantPanel = ({
  entrant,
  selectedGame,
  games,
  squaresByGame,
  onSelectWeek,
  onClose,
}: EntrantPanelProps) => {
  const thisWeek = squaresByGame
    .get(selectedGame.id)
    ?.find((square) => square.entrantId === entrant.id);

  return (
    <Panel title="Entrant">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div>
          <div className="text-pool-text text-base font-semibold">
            {entrant.name}
          </div>
          {thisWeek ? (
            <div className="text-pool-muted text-xs">
              Week {selectedGame.week} square: away{" "}
              {digitsLabel(thisWeek.awayDigits, "/")}, home{" "}
              {digitsLabel(thisWeek.homeDigits, "/")}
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
                    {square
                      ? `${digitsLabel(square.awayDigits, "/")}–${digitsLabel(square.homeDigits, "/")}`
                      : "—"}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
};
