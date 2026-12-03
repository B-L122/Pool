import { globalSettings } from "@adk/fmdapi";
import { Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Scoreboard } from "@/components/board/scoreboard";
import {
  EntrantPanel,
  LeaderboardPanel,
  WinnersPanel,
} from "@/components/board/side-panel";
import { SquaresGrid } from "@/components/board/squares-grid";
import { WeekStrip } from "@/components/board/week-strip";
import type { Entrant, Game, ScoreField, Square } from "@/lib/pool";
import {
  boardAxes,
  buildLeaderboard,
  defaultGame,
  findWinners,
} from "@/lib/pool";
import type { PoolData } from "@/lib/pool-data";
import { usePoolData, useSaveScore, useSwapSquares } from "@/lib/pool-data";

// The layout ADK created for this app holds one web viewer, and it is named
// `web`. FileMaker returns every fmFetch callback to the viewer object of this
// name, so the two spellings are one setting in two places: change this alone
// and the app still renders but loses every request it makes.
globalSettings.setWebViewerName("web");

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : "Something went wrong.";

const isTypingTarget = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.tagName === "INPUT" ||
    target.tagName === "SELECT" ||
    target.tagName === "TEXTAREA");

const Shell = ({ children }: { children: React.ReactNode }) => (
  <main className="bg-pool-bg text-pool-text min-h-screen px-3 py-4 sm:px-5">
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4">
      {children}
    </div>
  </main>
);

const Board = ({ data }: { data: PoolData }) => {
  const { entrants, games, squares } = data;
  const [selectedGameId, setSelectedGameId] = useState<number | undefined>();
  const [selectedEntrantId, setSelectedEntrantId] = useState<
    number | undefined
  >();
  const [searchTerm, setSearchTerm] = useState("");
  const saveScore = useSaveScore();
  const swapSquares = useSwapSquares();

  const entrantsById = useMemo(
    () => new Map(entrants.map((entrant) => [entrant.id, entrant])),
    [entrants]
  );
  const squaresByGame = useMemo(() => {
    const grouped = new Map<number, Square[]>();
    for (const square of squares) {
      const list = grouped.get(square.gameId) ?? [];
      list.push(square);
      grouped.set(square.gameId, list);
    }
    return grouped;
  }, [squares]);
  const leaderboard = useMemo(
    () => buildLeaderboard(games, squaresByGame, entrantsById),
    [games, squaresByGame, entrantsById]
  );

  const game =
    games.find((item) => item.id === selectedGameId) ?? defaultGame(games);
  const gameIndex = game ? games.indexOf(game) : -1;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) {
        return;
      }
      const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      const next = step === undefined ? undefined : games[gameIndex + step];
      if (next) {
        setSelectedGameId(next.id);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [games, gameIndex]);

  if (!game) {
    return (
      <p className="text-pool-muted py-20 text-center">
        No games yet. Load the schedule into the Game table to get started.
      </p>
    );
  }

  const gameSquares = squaresByGame.get(game.id) ?? [];
  const winners = findWinners(game, gameSquares);
  // Names stay where they sat in the first game; the header digits move.
  const [referenceGame] = games;
  const axes = boardAxes(
    referenceGame ? (squaresByGame.get(referenceGame.id) ?? []) : [],
    gameSquares
  );
  const selectedEntrant: Entrant | undefined =
    selectedEntrantId === undefined
      ? undefined
      : entrantsById.get(selectedEntrantId);
  const selectedSquare = gameSquares.find(
    (square) => square.entrantId === selectedEntrantId
  );

  const onSaveScore = (field: ScoreField, value: number | null) =>
    saveScore.mutate({ field, game, value });

  const onSwap = (otherEntrantId: number) => {
    const other = gameSquares.find(
      (square) => square.entrantId === otherEntrantId
    );
    if (selectedSquare && other) {
      swapSquares.mutate({ first: selectedSquare, second: other });
    }
  };

  const selectGame = (next: Game) => setSelectedGameId(next.id);

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">
            Monday Night Pool
          </h1>
          <p className="text-pool-muted text-xs">
            2026 season · {entrants.length} entrants · ←/→ to change week
          </p>
        </div>
        <label className="relative">
          <span className="sr-only">Find an entrant</span>
          <Search
            aria-hidden
            className="text-pool-muted absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2"
          />
          <input
            className="bg-pool-surface border-pool-line text-pool-text placeholder:text-pool-muted focus:border-pool-match h-8 w-56 rounded-md border pr-2 pl-8 text-sm outline-none"
            onChange={(event) => setSearchTerm(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setSearchTerm("");
              }
            }}
            placeholder="Find an entrant"
            type="search"
            value={searchTerm}
          />
        </label>
      </header>

      <WeekStrip games={games} onSelect={selectGame} selectedId={game.id} />

      {saveScore.isError ? (
        <p
          className="border-destructive/50 text-destructive rounded-md border px-3 py-2 text-sm"
          role="alert"
        >
          That score was not saved: {errorMessage(saveScore.error)}
        </p>
      ) : null}

      <Scoreboard game={game} onSave={onSaveScore} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <SquaresGrid
          axes={axes}
          entrantsById={entrantsById}
          game={game}
          onSelect={(square) => {
            setSelectedEntrantId(square.entrantId);
            swapSquares.reset();
          }}
          searchTerm={searchTerm}
          selectedSquareId={selectedSquare?.id}
          squares={gameSquares}
          winners={winners}
        />
        <aside className="flex flex-col gap-3">
          <WinnersPanel
            entrantsById={entrantsById}
            game={game}
            winners={winners}
          />
          {selectedEntrant ? (
            <EntrantPanel
              entrant={selectedEntrant}
              entrants={entrants}
              games={games}
              isSwapping={swapSquares.isPending}
              key={selectedEntrant.id}
              onClose={() => setSelectedEntrantId(undefined)}
              onSelectWeek={selectGame}
              onSwap={onSwap}
              selectedGame={game}
              squaresByGame={squaresByGame}
              swapError={
                swapSquares.isError
                  ? `Swap failed: ${errorMessage(swapSquares.error)}`
                  : undefined
              }
            />
          ) : null}
          <LeaderboardPanel
            onSelectEntrant={setSelectedEntrantId}
            rows={leaderboard}
          />
        </aside>
      </div>

      <footer className="text-pool-muted flex flex-wrap gap-4 text-xs">
        <span className="flex items-center gap-1.5">
          <span className="bg-pool-half size-2.5 rounded-sm" /> Halftime winner
        </span>
        <span className="flex items-center gap-1.5">
          <span className="bg-pool-final size-2.5 rounded-sm" /> Final winner
        </span>
        <span>Click a square to see that entrant&apos;s season.</span>
      </footer>
    </>
  );
};

const App = () => {
  const pool = usePoolData();

  if (pool.isPending) {
    return (
      <Shell>
        <p className="text-pool-muted py-20 text-center">Loading the board…</p>
      </Shell>
    );
  }

  if (pool.isError) {
    return (
      <Shell>
        <div className="py-20 text-center">
          <p className="text-pool-text font-semibold">
            Could not load the pool.
          </p>
          <p className="text-pool-muted mt-1 text-sm">
            {errorMessage(pool.error)}
          </p>
          <button
            className="border-pool-line mt-4 rounded-md border px-3 py-1.5 text-sm"
            onClick={() => pool.refetch()}
            type="button"
          >
            Try again
          </button>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <Board data={pool.data} />
    </Shell>
  );
};

export default App;
