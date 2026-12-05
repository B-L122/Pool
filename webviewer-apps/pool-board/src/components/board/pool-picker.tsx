import { Plus, X } from "lucide-react";
import { useState } from "react";

import type { Pool } from "@/lib/pool";
import { useCreatePool } from "@/lib/pool-data";

const inputClass =
  "bg-pool-surface border-pool-line text-pool-text placeholder:text-pool-muted focus:border-pool-match h-8 rounded-md border px-2 text-sm outline-none";

const currentYear = (): string => String(new Date().getFullYear());

const poolLabel = (pool: Pool): string =>
  pool.year ? `${pool.name || "Untitled pool"} · ${pool.year}` : pool.name;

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

  const onSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      return;
    }
    createPool.mutate(
      { name: name.trim(), sourcePoolId: sourceId, year: year.trim() },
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
            onChange={(event) => setSourceId(event.target.value)}
            value={sourceId}
          >
            {pools.map((pool) => (
              <option key={pool.id} value={pool.id}>
                {poolLabel(pool)}
              </option>
            ))}
            <option value="">No schedule (blank weeks 1-18)</option>
          </select>
        </label>
        <p className="text-pool-muted text-xs">
          Adds 100 entrants named Box 1-100, the games without scores, a square
          for every entrant each week, and empty week numbers. Cost and payouts
          are copied from the schedule&apos;s pool.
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
            disabled={createPool.isPending || !name.trim()}
            type="submit"
          >
            {createPool.isPending ? "Creating…" : "Create pool"}
          </button>
        </div>
      </form>
    </div>
  );
};

interface PoolPickerProps {
  pools: Pool[];
  selectedId: string | undefined;
  onSelect: (poolId: string) => void;
}

/** Chooses which pool the board shows, and starts a new one. */
export const PoolPicker = ({
  pools,
  selectedId,
  onSelect,
}: PoolPickerProps) => {
  const [creating, setCreating] = useState(false);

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
