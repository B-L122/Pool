import type { Game } from "@/lib/pool";
import { gameStatus } from "@/lib/pool";
import { cn } from "@/lib/utils";

interface WeekStripProps {
  games: Game[];
  selectedId: number | undefined;
  onSelect: (game: Game) => void;
}

const STATUS_DOT = {
  final: "bg-pool-final",
  half: "bg-pool-half",
  upcoming: "bg-pool-line",
} as const;

const STATUS_LABEL = {
  final: "final",
  half: "halftime only",
  upcoming: "not played",
} as const;

export const WeekStrip = ({ games, selectedId, onSelect }: WeekStripProps) => (
  <nav aria-label="Weeks" className="flex flex-wrap gap-1.5">
    {games.map((game) => {
      const status = gameStatus(game);
      const isSelected = game.id === selectedId;
      return (
        <button
          aria-current={isSelected ? "true" : undefined}
          aria-label={`Week ${game.week}, ${STATUS_LABEL[status]}`}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium tabular-nums transition",
            isSelected
              ? "border-pool-text bg-pool-text text-pool-bg"
              : "border-pool-line bg-pool-surface text-pool-muted hover:border-pool-muted hover:text-pool-text"
          )}
          key={game.id}
          onClick={() => onSelect(game)}
          type="button"
        >
          <span
            aria-hidden
            className={cn("size-1.5 rounded-full", STATUS_DOT[status])}
          />
          Wk {game.week}
        </button>
      );
    })}
  </nav>
);
