import { Plus, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";

import type { Pool } from "@/lib/pool";
import { formatMoney, paysHalf } from "@/lib/pool";
import type { PayoutType, PoolSettings, SquareCount } from "@/lib/pool-data";
import {
  PAYOUT_TYPES,
  SQUARE_COUNTS,
  useCreatePool,
  useDeletePool,
} from "@/lib/pool-data";

const inputClass =
  "bg-pool-surface border-pool-line text-pool-text placeholder:text-pool-muted focus:border-pool-match h-8 rounded-md border px-2 text-sm outline-none";

const currentYear = (): string => String(new Date().getFullYear());

const poolLabel = (pool: Pool): string =>
  pool.year ? `${pool.name || "Untitled pool"} · ${pool.year}` : pool.name;

const SQUARE_COUNT_LABELS: Record<SquareCount, string> = {
  100: "100 (10×10)",
  25: "25 (5×5, two numbers per square)",
};

const PAYOUT_TYPE_LABELS: Record<PayoutType, string> = {
  Final: "Final only",
  "Haft/Final": "Halftime and final",
};

/** Money fields as typed: kept as text so a field can be left empty. */
interface MoneyFields {
  costPerSquare: string;
  payoutHalf: string;
  payoutFinal: string;
  payoutType: PayoutType;
}

const moneyText = (value: number | null): string =>
  value === null ? "" : String(value);

/** The form starts with the source pool's cost and payouts, or blanks. */
const moneyFrom = (source: Pool | undefined): MoneyFields => ({
  costPerSquare: moneyText(source?.costPerSquare ?? null),
  payoutFinal: moneyText(source?.payoutFinal ?? null),
  payoutHalf: moneyText(source?.payoutHalf ?? null),
  payoutType: source && !paysHalf(source) ? "Final" : "Haft/Final",
});

const parseMoney = (text: string): number | null => {
  const trimmed = text.trim();
  if (!trimmed) {
    return null;
  }
  const value = Number(trimmed);
  return Number.isFinite(value) && value >= 0 ? value : Number.NaN;
};

const toSettings = (
  money: MoneyFields,
  totalSquares: SquareCount
): PoolSettings => ({
  costPerSquare: parseMoney(money.costPerSquare),
  payoutFinal: parseMoney(money.payoutFinal),
  payoutHalf:
    money.payoutType === "Final" ? null : parseMoney(money.payoutHalf),
  payoutType: money.payoutType,
  totalSquares,
});
const DEFAULT_TOTAL_GAMES = "18";
const WHOLE_NUMBER = /^\d+$/u;

/** A whole number of 1 or more, or NaN for anything else. */
const parseTotalGames = (text: string): number => {
  const trimmed = text.trim();
  const value = WHOLE_NUMBER.test(trimmed) ? Number(trimmed) : Number.NaN;
  return value >= 1 ? value : Number.NaN;
};

interface MoneyInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

const MoneyInput = ({ label, value, onChange }: MoneyInputProps) => (
  <label className="flex flex-1 flex-col gap-1 text-xs">
    <span className="text-pool-muted">{label}</span>
    <span className="relative">
      <span
        aria-hidden
        className="text-pool-muted absolute top-1/2 left-2 -translate-y-1/2 text-sm"
      >
        $
      </span>
      <input
        className={`${inputClass} w-full pl-5 tabular-nums`}
        inputMode="decimal"
        min="0"
        onChange={(event) => onChange(event.target.value)}
        placeholder="0"
        step="any"
        type="number"
        value={value}
      />
    </span>
  </label>
);

interface NewPoolFormProps {
  pools: Pool[];
  defaultSourceId: string | undefined;
  onClose: () => void;
  onCreated: (poolId: string) => void;
}

const NewPoolForm = ({
  pools,
  defaultSourceId,
  onClose,
  onCreated,
}: NewPoolFormProps) => {
  const createPool = useCreatePool();
  const [name, setName] = useState("");
  const [year, setYear] = useState(currentYear);
  const [sourceId, setSourceId] = useState(defaultSourceId ?? "");
  const [totalGamesText, setTotalGamesText] = useState(DEFAULT_TOTAL_GAMES);
  const [totalSquares, setTotalSquares] = useState<SquareCount>(100);
  const totalGames = parseTotalGames(totalGamesText);
  const hasBadTotalGames = Number.isNaN(totalGames);
  const [money, setMoney] = useState(() =>
    moneyFrom(pools.find((pool) => pool.id === defaultSourceId))
  );

  const settings = toSettings(money, totalSquares);
  const amounts = [
    settings.costPerSquare,
    settings.payoutHalf,
    settings.payoutFinal,
  ];
  const hasBadAmount = amounts.some((amount) => Number.isNaN(amount));
  const halfPaid = money.payoutType !== "Final";
  const collected = (settings.costPerSquare ?? 0) * totalSquares;
  const perWeek =
    (halfPaid ? (settings.payoutHalf ?? 0) : 0) + (settings.payoutFinal ?? 0);
  const sourcePool = pools.find((pool) => pool.id === sourceId);

  const setField = (field: keyof MoneyFields) => (value: string) =>
    setMoney((current) => ({ ...current, [field]: value }));

  const onSourceChange = (nextId: string) => {
    setSourceId(nextId);
    setMoney(moneyFrom(pools.find((pool) => pool.id === nextId)));
  };

  const onSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || hasBadAmount || hasBadTotalGames) {
      return;
    }
    createPool.mutate(
      {
        name: name.trim(),
        settings,
        sourcePoolId: sourceId,
        totalGames,
        year: year.trim(),
      },
      { onSuccess: onCreated }
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="presentation"
    >
      <form
        aria-labelledby="new-pool-title"
        className="bg-pool-surface border-pool-line flex w-full max-w-sm flex-col gap-3 rounded-lg border p-4"
        onSubmit={onSubmit}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-semibold" id="new-pool-title">
            New pool
          </h2>
          <button
            aria-label="Close"
            className="text-pool-muted hover:text-pool-text"
            onClick={onClose}
            type="button"
          >
            <X aria-hidden className="size-4" />
          </button>
        </div>
        <label className="flex flex-col gap-1 text-xs">
          <span className="text-pool-muted">Name</span>
          <input
            autoFocus
            className={inputClass}
            onChange={(event) => setName(event.target.value)}
            placeholder="NFL Monday Night"
            required
            value={name}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="text-pool-muted">Year</span>
          <input
            className={inputClass}
            onChange={(event) => setYear(event.target.value)}
            value={year}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="text-pool-muted">Copy schedule from</span>
          <select
            className={inputClass}
            onChange={(event) => onSourceChange(event.target.value)}
            value={sourceId}
          >
            {pools.map((pool) => (
              <option key={pool.id} value={pool.id}>
                {poolLabel(pool)}
              </option>
            ))}
            <option value="">No schedule (blank weeks)</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="text-pool-muted">Total games</span>
          <input
            className={`${inputClass} w-24 tabular-nums`}
            inputMode="numeric"
            min="1"
            onChange={(event) => setTotalGamesText(event.target.value)}
            required
            step="1"
            type="number"
            value={totalGamesText}
          />
          {hasBadTotalGames ? (
            <span className="text-destructive" role="alert">
              Enter a whole number of 1 or more.
            </span>
          ) : null}
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="text-pool-muted">Total squares</span>
          <select
            className={inputClass}
            onChange={(event) =>
              setTotalSquares(Number(event.target.value) as SquareCount)
            }
            value={totalSquares}
          >
            {SQUARE_COUNTS.map((count) => (
              <option key={count} value={count}>
                {SQUARE_COUNT_LABELS[count]}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="border-pool-line flex flex-col gap-3 rounded-md border p-3">
          <legend className="text-pool-muted px-1 text-xs">
            Cost and payouts
            {sourcePool ? " · filled in from the schedule's pool" : ""}
          </legend>
          <div className="flex gap-2">
            <MoneyInput
              label="Cost per square"
              onChange={setField("costPerSquare")}
              value={money.costPerSquare}
            />
            <label className="flex flex-1 flex-col gap-1 text-xs">
              <span className="text-pool-muted">Pays out</span>
              <select
                className={inputClass}
                onChange={(event) => setField("payoutType")(event.target.value)}
                value={money.payoutType}
              >
                {PAYOUT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {PAYOUT_TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex gap-2">
            {halfPaid ? (
              <MoneyInput
                label="Halftime payout"
                onChange={setField("payoutHalf")}
                value={money.payoutHalf}
              />
            ) : null}
            <MoneyInput
              label="Final payout"
              onChange={setField("payoutFinal")}
              value={money.payoutFinal}
            />
          </div>
          {hasBadAmount ? (
            <p className="text-destructive text-xs" role="alert">
              Amounts must be zero or more.
            </p>
          ) : (
            <p className="text-pool-muted text-xs tabular-nums">
              {totalSquares} squares collect {formatMoney(collected)}; each week
              pays out {formatMoney(perWeek)}.
            </p>
          )}
        </fieldset>
        <p className="text-pool-muted text-xs">
          Adds {totalSquares} entrants named Box 1-{totalSquares}, the games
          without scores, a square for every entrant each week, and empty week
          numbers.
        </p>
        {createPool.isError ? (
          <p className="text-destructive text-sm" role="alert">
            The pool was not created:{" "}
            {createPool.error instanceof Error
              ? createPool.error.message
              : "Something went wrong."}
          </p>
        ) : null}
        <div className="flex justify-end gap-2">
          <button
            className="border-pool-line rounded-md border px-3 py-1.5 text-sm"
            onClick={onClose}
            type="button"
          >
            Cancel
          </button>
          <button
            className="bg-pool-match text-pool-digit rounded-md px-3 py-1.5 text-sm font-semibold disabled:opacity-60"
            disabled={
              createPool.isPending ||
              !name.trim() ||
              hasBadAmount ||
              hasBadTotalGames
            }
            type="submit"
          >
            {createPool.isPending ? "Creating…" : "Create pool"}
          </button>
        </div>
      </form>
    </div>
  );
};

/** How many records of each kind a pool holds, from its loaded board data. */
export interface PoolCounts {
  entrants: number;
  games: number;
  squares: number;
  weeks: number;
}

const plural = (count: number, one: string, many: string): string =>
  `${count.toLocaleString()} ${count === 1 ? one : many}`;

const countsText = (counts: PoolCounts | undefined): string =>
  counts
    ? `${plural(counts.entrants, "entrant", "entrants")}, ${plural(counts.games, "game", "games")}, ${plural(counts.squares, "square", "squares")} and ${plural(counts.weeks, "week-number row", "week-number rows")}`
    : "all of its entrants, games, squares and week numbers";

interface DeletePoolDialogProps {
  pool: Pool;
  counts: PoolCounts | undefined;
  onClose: () => void;
}

/** Confirms, then deletes the pool and everything in it. Keep is the safe way out. */
const DeletePoolDialog = ({ pool, counts, onClose }: DeletePoolDialogProps) => {
  const deletePool = useDeletePool();
  const busy = deletePool.isPending;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy, onClose]);

  const onDelete = () => {
    deletePool.mutate(pool.id, { onSuccess: onClose });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) {
          onClose();
        }
      }}
      role="presentation"
    >
      <div
        aria-labelledby="delete-pool-title"
        aria-modal="true"
        className="bg-pool-surface border-pool-line flex w-full max-w-sm flex-col gap-3 rounded-lg border p-4"
        role="alertdialog"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-semibold" id="delete-pool-title">
            Delete pool
          </h2>
          <button
            aria-label="Close"
            className="text-pool-muted hover:text-pool-text"
            disabled={busy}
            onClick={onClose}
            type="button"
          >
            <X aria-hidden className="size-4" />
          </button>
        </div>
        <p className="text-sm">
          Permanently delete <strong>{poolLabel(pool)}</strong>?
        </p>
        <p className="text-pool-muted text-sm">
          This removes {countsText(counts)}, and the pool itself. It cannot be
          undone.
        </p>
        {deletePool.isError ? (
          <p className="text-destructive text-sm" role="alert">
            Nothing was deleted:{" "}
            {deletePool.error instanceof Error
              ? deletePool.error.message
              : "Something went wrong."}
          </p>
        ) : null}
        <div className="flex justify-end gap-2">
          <button
            autoFocus
            className="border-pool-line rounded-md border px-3 py-1.5 text-sm"
            disabled={busy}
            onClick={onClose}
            type="button"
          >
            Keep
          </button>
          <button
            className="bg-destructive text-destructive-foreground rounded-md px-3 py-1.5 text-sm font-semibold disabled:opacity-60"
            disabled={busy}
            onClick={onDelete}
            type="button"
          >
            {busy ? "Deleting…" : "Delete permanently"}
          </button>
        </div>
      </div>
    </div>
  );
};

interface PoolPickerProps {
  pools: Pool[];
  selectedId: string | undefined;
  selectedCounts?: PoolCounts;
  onSelect: (poolId: string) => void;
}

/** Chooses which pool the board shows, starts a new one, and deletes one. */
export const PoolPicker = ({
  pools,
  selectedId,
  selectedCounts,
  onSelect,
}: PoolPickerProps) => {
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const selectedPool = pools.find((pool) => pool.id === selectedId);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2">
        <span className="sr-only">Pool</span>
        <select
          className={`${inputClass} pr-6`}
          onChange={(event) => onSelect(event.target.value)}
          value={selectedId ?? ""}
        >
          {pools.map((pool) => (
            <option key={pool.id} value={pool.id}>
              {poolLabel(pool)}
            </option>
          ))}
        </select>
      </label>
      <button
        className="border-pool-line hover:border-pool-match flex h-8 items-center gap-1 rounded-md border px-2.5 text-sm"
        onClick={() => setCreating(true)}
        type="button"
      >
        <Plus aria-hidden className="size-3.5" />
        New Pool
      </button>
      {selectedPool ? (
        <button
          className="border-pool-line hover:border-destructive hover:text-destructive flex h-8 items-center gap-1 rounded-md border px-2.5 text-sm"
          onClick={() => setDeleting(true)}
          type="button"
        >
          <Trash2 aria-hidden className="size-3.5" />
          Delete Pool
        </button>
      ) : null}
      {deleting && selectedPool ? (
        <DeletePoolDialog
          counts={selectedCounts}
          onClose={() => setDeleting(false)}
          pool={selectedPool}
        />
      ) : null}
      {creating ? (
        <NewPoolForm
          defaultSourceId={selectedId}
          pools={pools}
          onClose={() => setCreating(false)}
          onCreated={(poolId) => {
            setCreating(false);
            onSelect(poolId);
          }}
        />
      ) : null}
    </div>
  );
};
