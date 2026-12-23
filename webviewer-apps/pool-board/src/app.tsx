import { globalSettings } from "@adk/fmdapi";
import { useNavigate } from "@tanstack/react-router";
import { ListOrdered, RefreshCw, Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { DigitWarning } from "@/components/board/digit-warning";
import { PayoutsTable } from "@/components/board/payouts-table";
import { PoolPicker } from "@/components/board/pool-picker";
import { Scoreboard } from "@/components/board/scoreboard";
import {
  EntrantPanel,
  LeaderboardPanel,
  WinnersPanel,
} from "@/components/board/side-panel";
import { SquaresGrid } from "@/components/board/squares-grid";
import { TeamNewsPicker, TeamPanel } from "@/components/board/team-panel";
import { WeekStrip } from "@/components/board/week-strip";
import type { Entrant, Game, Pool, ScoreField } from "@/lib/pool";
import {
  boardSide,
  buildLeaderboard,
  buildPayouts,
  defaultGame,
  digitProblems,
  finalOnly,
  findWinners,
  groupSquares,
  paysHalf,
  weekAxes,
} from "@/lib/pool";
import type { PoolData } from "@/lib/pool-data";
import {
  usePoolData,
  usePools,
  useSaveScore,
  useSelectedPool,
  useSelectPool,
  useUpdateScores,
} from "@/lib/pool-data";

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

interface BoardProps {
  data: PoolData;
  pool: Pool;
  picker: React.ReactNode;
}

const PoolHeader = ({
  pool,
  subtitle,
  children,
}: {
  pool: Pool;
  subtitle: string;
  children: React.ReactNode;
}) => (
  <header className="flex flex-wrap items-center justify-between gap-3">
    <div>
      <h1 className="text-lg font-semibold tracking-tight">
        {pool.name || "Untitled pool"}
      </h1>
      <p className="text-pool-muted text-xs">{subtitle}</p>
    </div>
    <div className="flex flex-wrap items-center gap-2">{children}</div>
  </header>
);

const UpdateScoresButton = ({
  onClick,
  pending,
}: {
  onClick: () => void;
  pending: boolean;
}) => (
  <button
    className="border-pool-line hover:border-pool-match flex h-8 items-center gap-1 rounded-md border px-2.5 text-sm disabled:opacity-60"
    disabled={pending}
    onClick={onClick}
    type="button"
  >
    <RefreshCw
      aria-hidden
      className={pending ? "size-3.5 animate-spin" : "size-3.5"}
    />
    {pending ? "Updating…" : "Update Scores"}
  </button>
);

const StandingsButton = () => {
  const navigate = useNavigate();
  return (
    <button
      className="border-pool-line hover:border-pool-match flex h-8 items-center gap-1 rounded-md border px-2.5 text-sm"
      onClick={() => navigate({ to: "/standings" })}
      type="button"
    >
      <ListOrdered aria-hidden className="size-3.5" />
      Standings
    </button>
  );
};

const UpdateScoresMessage = ({
  ok,
  message,
  onClose,
}: {
  ok: boolean;
  message: string;
  onClose: () => void;
}) => (
  <div
    className={
      ok
        ? "border-pool-line flex items-start justify-between gap-3 rounded-md border px-3 py-2 text-sm"
        : "border-destructive/50 text-destructive flex items-start justify-between gap-3 rounded-md border px-3 py-2 text-sm"
    }
    role={ok ? "status" : "alert"}
  >
    {/* FileMaker separates the result's lines with carriage returns. */}
    <p className="whitespace-pre-line">{message.replaceAll("\r", "\n")}</p>
    <button
      aria-label="Close"
      className="text-pool-muted hover:text-pool-text"
      onClick={onClose}
      type="button"
    >
      <X aria-hidden className="size-4" />
    </button>
  </div>
);

const Board = ({ data, pool, picker }: BoardProps) => {
  const { entrants, squares, weekNumbers } = data;
  // A "Final" pool shows final scores only; halftime is hidden everywhere.
  const showHalf = paysHalf(pool);
  const games = useMemo(
    () => (showHalf ? data.games : data.games.map(finalOnly)),
    [data.games, showHalf]
  );
  const [selectedGameId, setSelectedGameId] = useState<number | undefined>();
  const [selectedEntrantId, setSelectedEntrantId] = useState<
    number | undefined
  >();
  const [selectedTeam, setSelectedTeam] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const saveScore = useSaveScore(pool.id);
  const updateScores = useUpdateScores();

  const entrantsById = useMemo(
    () => new Map(entrants.map((entrant) => [entrant.id, entrant])),
    [entrants]
  );
  const side = boardSide(pool);
  const squaresByGame = useMemo(
    () => groupSquares(games, squares, weekNumbers, side),
    [games, squares, weekNumbers, side]
  );
  const payouts = useMemo(
    () => buildPayouts(pool, games, squaresByGame, entrantsById),
    [pool, games, squaresByGame, entrantsById]
  );
  const leaderboard = useMemo(() => buildLeaderboard(payouts), [payouts]);
  const seasonWon = useMemo(
    () => new Map(leaderboard.map((row) => [row.entrantId, row.won])),
    [leaderboard]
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

  const seasonLabel = pool.year ? `${pool.year} season · ` : "";

  if (!game) {
    return (
      <>
        <PoolHeader
          pool={pool}
          subtitle={`${seasonLabel}${entrants.length} entrants`}
        >
          {picker}
        </PoolHeader>
        <p className="text-pool-muted py-20 text-center">
          No games in this pool yet. Load its schedule with the Import Pool Data
          script, passing this pool&apos;s key as &quot;pool&quot;.
        </p>
      </>
    );
  }

  const gameSquares = squaresByGame.get(game.id) ?? [];
  const winners = findWinners(game, gameSquares);
  // Names stay where their Entrant ID puts them; the header digits move, and
  // come from the WeekNumbers table when the week has a row there.
  const drawnNumbers = weekNumbers.find((item) => item.week === game.week);
  const axes = weekAxes(drawnNumbers, gameSquares, side);
  const selectedEntrant: Entrant | undefined =
    selectedEntrantId === undefined
      ? undefined
      : entrantsById.get(selectedEntrantId);
  const selectedSquare = gameSquares.find(
    (square) => square.entrantId === selectedEntrantId
  );

  const onSaveScore = (field: ScoreField, value: number | null) =>
    saveScore.mutate({ field, game, value });

  const selectGame = (next: Game) => setSelectedGameId(next.id);

  return (
    <>
      <PoolHeader
        pool={pool}
        subtitle={`${seasonLabel}${entrants.length} entrants · ←/→ to change week`}
      >
        {picker}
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
        <TeamNewsPicker onSelect={setSelectedTeam} team={selectedTeam} />
        <UpdateScoresButton
          onClick={() => updateScores.mutate()}
          pending={updateScores.isPending}
        />
        <StandingsButton />
      </PoolHeader>

      {updateScores.isSuccess ? (
        <UpdateScoresMessage
          message={updateScores.data.message}
          ok={updateScores.data.ok}
          onClose={() => updateScores.reset()}
        />
      ) : null}
      {updateScores.isError ? (
        <UpdateScoresMessage
          message={`Scores were not updated: ${errorMessage(updateScores.error)}`}
          ok={false}
          onClose={() => updateScores.reset()}
        />
      ) : null}

      <WeekStrip games={games} onSelect={selectGame} selectedId={game.id} />

      {saveScore.isError ? (
        <p
          className="border-destructive/50 text-destructive rounded-md border px-3 py-2 text-sm"
          role="alert"
        >
          That score was not saved: {errorMessage(saveScore.error)}
        </p>
      ) : null}

      <Scoreboard
        game={game}
        onSave={onSaveScore}
        onSelectTeam={setSelectedTeam}
        showHalf={showHalf}
      />

      <DigitWarning game={game} problems={digitProblems(drawnNumbers)} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <SquaresGrid
          axes={axes}
          entrantsById={entrantsById}
          game={game}
          onSelect={(square) => setSelectedEntrantId(square.entrantId)}
          searchTerm={searchTerm}
          selectedSquareId={selectedSquare?.id}
          side={side}
          squares={gameSquares}
          winners={winners}
        />
        <aside className="flex flex-col gap-3">
          {selectedTeam === "" ? null : (
            <TeamPanel
              key={selectedTeam}
              onClose={() => setSelectedTeam("")}
              team={selectedTeam}
            />
          )}
          <WinnersPanel
            entrantsById={entrantsById}
            game={game}
            showHalf={showHalf}
            winners={winners}
          />
          {selectedEntrant ? (
            <EntrantPanel
              entrant={selectedEntrant}
              games={games}
              key={selectedEntrant.id}
              onClose={() => setSelectedEntrantId(undefined)}
              onSelectWeek={selectGame}
              selectedGame={game}
              squaresByGame={squaresByGame}
            />
          ) : null}
          <LeaderboardPanel
            onSelectEntrant={setSelectedEntrantId}
            rows={leaderboard}
            showHalf={showHalf}
          />
        </aside>
      </div>

      <PayoutsTable
        onSelectWeek={selectGame}
        pool={pool}
        seasonWon={seasonWon}
        selectedGameId={game.id}
        summary={payouts}
      />

      <footer className="text-pool-muted flex flex-wrap gap-4 text-xs">
        {showHalf ? (
          <span className="flex items-center gap-1.5">
            <span className="bg-pool-half size-2.5 rounded-sm" /> Halftime
            winner
          </span>
        ) : null}
        <span className="flex items-center gap-1.5">
          <span className="bg-pool-final size-2.5 rounded-sm" /> Final winner
        </span>
        <span>Click a square to see that entrant&apos;s season.</span>
      </footer>
    </>
  );
};

const Message = ({ children }: { children: React.ReactNode }) => (
  <Shell>
    <p className="text-pool-muted py-20 text-center">{children}</p>
  </Shell>
);

const App = () => {
  const pools = usePools();
  // FileMaker's Pool dropdowns and this board share one selection.
  const selected = useSelectedPool();
  const selectPool = useSelectPool();
  const chosenPoolId = selected.data;
  const poolList = pools.data ?? [];
  const selectedPool =
    poolList.find((item) => item.id === chosenPoolId) ?? poolList[0];
  const pool = usePoolData(selectedPool?.id);

  if (pools.isPending || selected.isPending) {
    return <Message>Loading pools…</Message>;
  }

  if (pools.isError) {
    return <Message>Could not load pools: {errorMessage(pools.error)}</Message>;
  }

  const picker = (
    <PoolPicker
      onSelect={(poolId) => selectPool.mutate(poolId)}
      pools={poolList}
      selectedCounts={
        pool.data
          ? {
              entrants: pool.data.entrants.length,
              games: pool.data.games.length,
              squares: pool.data.squares.length,
              weeks: pool.data.weekNumbers.length,
            }
          : undefined
      }
      selectedId={selectedPool?.id}
    />
  );

  if (!selectedPool) {
    return (
      <Shell>
        <div className="flex flex-col items-center gap-3 py-20">
          <p className="text-pool-muted">No pools yet. Start one.</p>
          {picker}
        </div>
      </Shell>
    );
  }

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
      <Board
        data={pool.data}
        key={selectedPool.id}
        picker={picker}
        pool={selectedPool}
      />
    </Shell>
  );
};

export default App;
