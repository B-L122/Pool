import { RefreshCw, X } from "lucide-react";

import type { useUpdateScores } from "@/lib/pool-data";

type UpdateScores = ReturnType<typeof useUpdateScores>;

/** Starts the Update NFL Scores script and spins while it runs. */
export const UpdateScoresButton = ({ update }: { update: UpdateScores }) => (
  <button
    className="border-pool-line hover:border-pool-match flex h-8 items-center gap-1 rounded-md border px-2.5 text-sm disabled:opacity-60"
    disabled={update.isPending}
    onClick={() => update.mutate()}
    type="button"
  >
    <RefreshCw
      aria-hidden
      className={update.isPending ? "size-3.5 animate-spin" : "size-3.5"}
    />
    {update.isPending ? "Updating…" : "Update Scores"}
  </button>
);

const Message = ({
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

/** What the last score update did, until it is closed. */
export const UpdateScoresResult = ({ update }: { update: UpdateScores }) => {
  if (update.isSuccess) {
    return (
      <Message
        message={update.data.message}
        ok={update.data.ok}
        onClose={() => update.reset()}
      />
    );
  }
  if (update.isError) {
    const reason =
      update.error instanceof Error
        ? update.error.message
        : "Something went wrong.";
    return (
      <Message
        message={`Scores were not updated: ${reason}`}
        ok={false}
        onClose={() => update.reset()}
      />
    );
  }
  return null;
};
