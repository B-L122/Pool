import { useState } from "react";

import type { Game, ScoreField } from "@/lib/pool";
import { formatGameDate } from "@/lib/pool";
import { cn } from "@/lib/utils";

const MAX_SCORE = 199;
const DIGITS_ONLY = /^\d*$/u;

interface ScoreBoxProps {
  label: string;
  value: number | null;
  onCommit: (value: number | null) => void;
}

/**
 * One editable score. Typing only changes the draft; the score is saved on
 * Enter or when focus leaves the box, and Escape puts the saved value back.
 * The parent remounts it (via `key`) whenever the saved value changes.
 */
const ScoreBox = ({ label, value, onCommit }: ScoreBoxProps) => {
  const saved = value === null ? "" : String(value);
  const [draft, setDraft] = useState(saved);

  const commit = () => {
    if (draft === saved) {
      return;
    }
    const next = draft === "" ? null : Math.min(Number(draft), MAX_SCORE);
    onCommit(next);
  };

  return (
    <label className="flex flex-col items-center gap-1">
      <span className="text-pool-muted text-[10px] font-medium tracking-wider uppercase">
        {label}
      </span>
      <input
        className={cn(
          "bg-pool-digit border-pool-line text-pool-text h-12 w-16 rounded-md border text-center font-mono text-3xl font-semibold tabular-nums outline-none",
          "focus:border-pool-match placeholder:text-pool-line"
        )}
        inputMode="numeric"
        maxLength={3}
        onBlur={commit}
        onChange={(event) => {
          if (DIGITS_ONLY.test(event.target.value)) {
            setDraft(event.target.value);
          }
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.currentTarget.blur();
          }
          if (event.key === "Escape") {
            setDraft(saved);
          }
        }}
        placeholder="–"
        value={draft}
      />
    </label>
  );
};

interface TeamScoresProps {
  game: Game;
  side: "away" | "home";
  onSave: (field: ScoreField, value: number | null) => void;
  showHalf: boolean;
}

const TeamScores = ({ game, side, onSave, showHalf }: TeamScoresProps) => {
  const halfField: ScoreField = side === "away" ? "halfAway" : "halfHome";
  const finalField: ScoreField = side === "away" ? "finalAway" : "finalHome";
  const team = side === "away" ? game.away : game.home;
  return (
    <div
      className={cn(
        "flex items-end gap-3",
        side === "home" && "flex-row-reverse text-right"
      )}
    >
      <div className="min-w-0 pb-1">
        <div className="text-pool-muted text-[10px] font-medium tracking-wider uppercase">
          {side}
        </div>
        <div className="text-pool-text truncate text-base font-semibold sm:text-lg">
          {team}
        </div>
      </div>
      <div className="flex gap-2">
        {showHalf ? (
          <ScoreBox
            key={`${game.id}-${halfField}-${game[halfField]}`}
            label="Half"
            onCommit={(value) => onSave(halfField, value)}
            value={game[halfField]}
          />
        ) : null}
        <ScoreBox
          key={`${game.id}-${finalField}-${game[finalField]}`}
          label="Final"
          onCommit={(value) => onSave(finalField, value)}
          value={game[finalField]}
        />
      </div>
    </div>
  );
};

interface ScoreboardProps {
  game: Game;
  onSave: (field: ScoreField, value: number | null) => void;
  /** False for a "Final" pool: only the final score boxes show. */
  showHalf: boolean;
}

export const Scoreboard = ({ game, onSave, showHalf }: ScoreboardProps) => (
  <section
    aria-label={`Week ${game.week} scores`}
    className="border-pool-line bg-pool-surface grid grid-cols-1 items-end gap-4 rounded-xl border p-4 md:grid-cols-[1fr_auto_1fr]"
  >
    <TeamScores game={game} onSave={onSave} showHalf={showHalf} side="away" />
    <div className="text-pool-muted pb-3 text-center text-xs">
      <div className="text-pool-text text-sm font-semibold">
        Week {game.week}
      </div>
      {formatGameDate(game.date)}
    </div>
    <TeamScores game={game} onSave={onSave} showHalf={showHalf} side="home" />
  </section>
);
