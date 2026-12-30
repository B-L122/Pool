// Loading and saving pool data through the generated FileMaker layout clients.

import { fmFetch } from "@adk/fmdapi";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod/v4";

import {
  EntrantLayout,
  GameLayout,
  PoolNameLayout,
  SquareLayout,
  WeekNumbersLayout,
} from "@/config/schemas/filemaker/client";

import type {
  DrawnNumbers,
  Entrant,
  Game,
  Pool,
  ScoreField,
  Square,
  WeekNumbers,
} from "./pool";
import { squareDigits, toNumberOrNull } from "./pool";

// A season is 100 entrants x 18 games; these caps leave plenty of headroom.
const ENTRANT_LIMIT = 500;
const GAME_LIMIT = 100;
const SQUARE_LIMIT = 5000;
const WEEK_LIMIT = 100;
const DIGIT_POSITIONS = Array.from({ length: 10 }, (_, i) => i + 1);

const POOL_LIMIT = 200;

/** A pool with Total Squares empty is a regular 10x10 board. */
const DEFAULT_SQUARES = 100;

/** The board sizes the New Pool form offers. */
export const SQUARE_COUNTS = [100, 25] as const;
export type SquareCount = (typeof SQUARE_COUNTS)[number];

const POOLS_KEY = ["pools"] as const;
const poolKey = (poolId: string) => ["pool", poolId] as const;

const toPool = (fieldData: Record<string, unknown>): Pool => ({
  costPerSquare: toNumberOrNull(fieldData["Cost per Square"]),
  id: String(fieldData.PrimaryKey ?? ""),
  name: String(fieldData.Name ?? ""),
  payoutFinal: toNumberOrNull(fieldData["Payout Final"]),
  payoutHalf: toNumberOrNull(fieldData["Payout Half"]),
  payoutType: String(fieldData["Pool payouts"] ?? ""),
  totalSquares: toNumberOrNull(fieldData["Total Squares"]) ?? DEFAULT_SQUARES,
  year: String(fieldData.Year ?? ""),
});

const loadPools = async (): Promise<Pool[]> => {
  const res = await PoolNameLayout.list({
    limit: POOL_LIMIT,
    sort: [
      { fieldName: "Year", sortOrder: "descend" },
      { fieldName: "Name", sortOrder: "ascend" },
    ],
  });
  return res.data.map(({ fieldData }) => toPool(fieldData));
};

/** Every pool in the Pool Name table, newest year first. */
export const usePools = () =>
  useQuery({ queryFn: loadPools, queryKey: POOLS_KEY });

const SELECTED_POOL_KEY = ["selected-pool"] as const;
const SELECTED_POOL_SCRIPT = "Selected Pool";

// What the Selected Pool script exits with.
const ZSelectedPoolResult = z.object({
  data: z.object({ poolId: z.string().optional() }).optional(),
  errorCode: z.coerce.number(),
  message: z.string().optional(),
});

/** Runs the Selected Pool script, optionally choosing a pool first. */
const runSelectedPool = async (poolId?: string): Promise<string> => {
  const raw: unknown = await fmFetch(
    SELECTED_POOL_SCRIPT,
    poolId ? { poolId } : {}
  );
  const result = ZSelectedPoolResult.parse(
    typeof raw === "string" ? JSON.parse(raw) : raw
  );
  if (result.errorCode !== 0) {
    throw new Error(result.message ?? "Could not read the selected pool.");
  }
  return result.data?.poolId ?? "";
};

/**
 * The pool FileMaker's Pool dropdowns have selected
 * (Pool Name::SelectedPoolID_global), so the board opens on the same pool.
 */
export const useSelectedPool = () =>
  useQuery({
    queryFn: () => runSelectedPool(),
    queryKey: SELECTED_POOL_KEY,
    refetchOnWindowFocus: true,
  });

/** Selects a pool for both this board and FileMaker's layouts. */
export const useSelectPool = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (poolId: string) => runSelectedPool(poolId),
    onMutate: (poolId: string) => {
      queryClient.setQueryData(SELECTED_POOL_KEY, poolId);
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: SELECTED_POOL_KEY }),
  });
};

/**
 * The Pool Type value list's two choices. "Haft/Final" is the file's own
 * spelling, kept so FileMaker's dropdown still shows it.
 */
export const PAYOUT_TYPES = ["Haft/Final", "Final"] as const;
export type PayoutType = (typeof PAYOUT_TYPES)[number];

/** Cost and payouts entered on the New Pool form. */
export interface PoolSettings {
  costPerSquare: number | null;
  payoutHalf: number | null;
  payoutFinal: number | null;
  payoutType: PayoutType;
  totalSquares: SquareCount;
}

export interface NewPoolInput {
  name: string;
  year: string;
  /** The pool whose schedule is copied; "" for blank weeks. */
  sourcePoolId: string;
  /**
   * How many games to create: the first ones of the copied schedule (never
   * more than it has), or blank weeks 1 to this number.
   */
  totalGames: number;
  settings: PoolSettings;
}

const NEW_POOL_SCRIPT = "New Pool";

// What the New Pool script exits with.
const ZNewPoolResult = z.object({
  data: z.object({ poolId: z.string().optional() }).optional(),
  errorCode: z.coerce.number(),
  message: z.string().optional(),
});

/** Writes the form's cost and payouts onto the new Pool Name record. */
const savePoolSettings = async (
  poolId: string,
  settings: PoolSettings
): Promise<void> => {
  const record = await PoolNameLayout.findOne({
    query: { PrimaryKey: `==${poolId}` },
  });
  await PoolNameLayout.update({
    fieldData: {
      "Cost per Square": settings.costPerSquare ?? "",
      "Payout Final": settings.payoutFinal ?? "",
      "Payout Half": settings.payoutHalf ?? "",
      "Pool payouts": settings.payoutType,
      "Total Squares": settings.totalSquares,
    },
    recordId: Number(record.data.recordId),
  });
};

/**
 * Builds a whole pool through the New Pool script: the Pool Name record, 100
 * (or 25) placeholder entrants, the copied schedule, empty week numbers and every
 * square, in one FileMaker transaction. Then saves the cost and payouts
 * entered on the form, which the script would otherwise copy from the source
 * pool, and the board size. Resolves with the new pool's key.
 */
export const useCreatePool = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      settings,
      ...scriptInput
    }: NewPoolInput): Promise<string> => {
      const raw: unknown = await fmFetch(NEW_POOL_SCRIPT, {
        ...scriptInput,
        totalSquares: settings.totalSquares,
      });
      const result = ZNewPoolResult.parse(
        typeof raw === "string" ? JSON.parse(raw) : raw
      );
      const poolId = result.data?.poolId;
      if (result.errorCode !== 0 || !poolId) {
        throw new Error(result.message ?? "The New Pool script failed.");
      }
      try {
        await savePoolSettings(poolId, settings);
      } catch (error) {
        // The pool exists by now; refresh the list so it shows either way.
        await queryClient.invalidateQueries({ queryKey: POOLS_KEY });
        const reason = error instanceof Error ? error.message : String(error);
        throw new Error(
          `The pool was created, but its cost and payouts were not saved (${reason}). Set them on the Pool Name layout.`,
          { cause: error }
        );
      }
      return poolId;
    },
    onSuccess: async (poolId) => {
      queryClient.setQueryData(SELECTED_POOL_KEY, poolId);
      await queryClient.invalidateQueries({ queryKey: POOLS_KEY });
    },
  });
};

const DELETE_POOL_SCRIPT = "Delete Pool";

// What the Delete Pool script exits with.
const ZDeletePoolResult = z.object({
  errorCode: z.coerce.number(),
  message: z.string().optional(),
});

/**
 * Deletes a whole pool through the Delete Pool script: its squares, entrants,
 * games, week numbers and Pool Name record, in one FileMaker transaction (all
 * or nothing). Called with a poolId the script asks nothing, so the board
 * confirms first. If it was the selected pool, the script clears the
 * selection, and the board falls back to the newest pool.
 */
export const useDeletePool = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (poolId: string): Promise<void> => {
      const raw: unknown = await fmFetch(DELETE_POOL_SCRIPT, { poolId });
      const result = ZDeletePoolResult.parse(
        typeof raw === "string" ? JSON.parse(raw) : raw
      );
      if (result.errorCode !== 0) {
        throw new Error(result.message ?? "The Delete Pool script failed.");
      }
    },
    onSuccess: async (_data, poolId) => {
      queryClient.removeQueries({ queryKey: poolKey(poolId) });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: POOLS_KEY }),
        queryClient.invalidateQueries({ queryKey: SELECTED_POOL_KEY }),
      ]);
    },
  });
};

export interface PoolData {
  entrants: Entrant[];
  games: Game[];
  squares: Square[];
  weekNumbers: WeekNumbers[];
}

const loadPool = async (poolId: string): Promise<PoolData> => {
  // Every table carries ID_Pool; an exact-match find keeps each pool to itself.
  // A pool with no records yet comes back empty rather than as an error.
  const query = { ID_Pool: `==${poolId}` };
  const [entrantRes, gameRes, squareRes, weekRes] = await Promise.all([
    EntrantLayout.find({
      ignoreEmptyResult: true,
      limit: ENTRANT_LIMIT,
      query,
    }),
    GameLayout.find({
      ignoreEmptyResult: true,
      limit: GAME_LIMIT,
      query,
      sort: [{ fieldName: "Week", sortOrder: "ascend" }],
    }),
    SquareLayout.find({ ignoreEmptyResult: true, limit: SQUARE_LIMIT, query }),
    WeekNumbersLayout.find({
      ignoreEmptyResult: true,
      limit: WEEK_LIMIT,
      query,
    }),
  ]);

  const entrants = entrantRes.data.map(({ fieldData }) => ({
    id: Number(fieldData.ID),
    name: String(fieldData.Name ?? ""),
    position: Number(fieldData.Position),
  }));
  const positionByEntrant = new Map(
    entrants.map((entrant) => [entrant.id, entrant.position])
  );

  const games = gameRes.data.map(({ fieldData, recordId }) => ({
    away: String(fieldData.Team_Away ?? ""),
    date: String(fieldData.GameDate ?? ""),
    finalAway: toNumberOrNull(fieldData.Score_FinalAway),
    finalHome: toNumberOrNull(fieldData.Score_FinalHome),
    halfAway: toNumberOrNull(fieldData.Score_HalfAway),
    halfHome: toNumberOrNull(fieldData.Score_HalfHome),
    home: String(fieldData.Team_Home ?? ""),
    id: Number(fieldData.ID),
    q1Away: toNumberOrNull(fieldData.Score_Q1Away),
    q1Home: toNumberOrNull(fieldData.Score_Q1Home),
    q3Away: toNumberOrNull(fieldData.Score_Q3Away),
    q3Home: toNumberOrNull(fieldData.Score_Q3Home),
    recordId: Number(recordId),
    week: Number(fieldData.Week),
  }));

  const drawnByWeek = weekRes.data.map(({ fieldData }) => {
    const fields = fieldData as Record<string, unknown>;
    return {
      away: DIGIT_POSITIONS.map((i) => toNumberOrNull(fields[`Away_${i}`])),
      home: DIGIT_POSITIONS.map((i) => toNumberOrNull(fields[`Home_${i}`])),
      week: Number(fieldData.Week),
    };
  });
  // A square reads its game's week's numbers; like FileMaker's relationship,
  // the first WeekNumbers record for a week wins.
  const drawnForWeek = new Map<number, DrawnNumbers>();
  for (const numbers of drawnByWeek) {
    if (!drawnForWeek.has(numbers.week)) {
      drawnForWeek.set(numbers.week, numbers);
    }
  }
  const weekByGame = new Map(games.map((game) => [game.id, game.week]));

  const squares = squareRes.data.map(({ fieldData, recordId }) => {
    const gameId = Number(fieldData.ID_Game);
    const position = positionByEntrant.get(Number(fieldData.ID_Entrant)) ?? 0;
    const week = weekByGame.get(gameId);
    return {
      ...squareDigits(
        week === undefined ? undefined : drawnForWeek.get(week),
        position
      ),
      entrantId: Number(fieldData.ID_Entrant),
      gameId,
      id: Number(fieldData.ID),
      position,
      recordId: Number(recordId),
    };
  });

  return { entrants, games, squares, weekNumbers: drawnByWeek };
};

export const usePoolData = (poolId: string | undefined) =>
  useQuery({
    enabled: Boolean(poolId),
    queryFn: () => loadPool(poolId ?? ""),
    queryKey: poolKey(poolId ?? ""),
  });

const UPDATE_SCORES_SCRIPT = "Update NFL Scores";

// What the Update NFL Scores script exits with. errorCode 1 means some weeks
// could not be downloaded; the message names them.
const ZUpdateScoresResult = z.object({
  errorCode: z.coerce.number(),
  message: z.string().optional(),
});

export interface UpdateScoresResult {
  ok: boolean;
  message: string;
}

/**
 * Downloads NFL scores from ESPN through the Update NFL Scores script, which
 * writes them into NFL Schedule and every pool's linked games, then reloads
 * every pool's board. "noDialog" stops the script from opening its own OK
 * dialog, which would hold the call until someone clicked it.
 */
export const useUpdateScores = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<UpdateScoresResult> => {
      const raw: unknown = await fmFetch(UPDATE_SCORES_SCRIPT, "noDialog");
      const result = ZUpdateScoresResult.parse(
        typeof raw === "string" ? JSON.parse(raw) : raw
      );
      return {
        message: result.message ?? "Scores updated.",
        ok: result.errorCode === 0,
      };
    },
    // The script also rewrites NFL Schedule, which records and results read.
    onSettled: () =>
      Promise.all(
        ["pool", "nfl-schedule", "nfl-standings"].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key] })
        )
      ),
  });
};

const SCORE_FIELD_NAMES = {
  finalAway: "Score_FinalAway",
  finalHome: "Score_FinalHome",
  halfAway: "Score_HalfAway",
  halfHome: "Score_HalfHome",
  q1Away: "Score_Q1Away",
  q1Home: "Score_Q1Home",
  q3Away: "Score_Q3Away",
  q3Home: "Score_Q3Home",
} as const satisfies Record<ScoreField, string>;

interface SaveScoreInput {
  game: Game;
  field: ScoreField;
  value: number | null;
}

/** Saves one score box; the board updates at once and rolls back on failure. */
export const useSaveScore = (poolId: string) => {
  const queryClient = useQueryClient();
  const key = poolKey(poolId);
  return useMutation({
    mutationFn: async ({ game, field, value }: SaveScoreInput) => {
      await GameLayout.update({
        fieldData: { [SCORE_FIELD_NAMES[field]]: value ?? "" },
        recordId: game.recordId,
      });
    },
    onError: (_error, _input, context) => {
      if (context?.previous) {
        queryClient.setQueryData(key, context.previous);
      }
    },
    onMutate: async ({ game, field, value }: SaveScoreInput) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<PoolData>(key);
      if (previous) {
        queryClient.setQueryData<PoolData>(key, {
          ...previous,
          games: previous.games.map((item) =>
            item.id === game.id ? { ...item, [field]: value } : item
          ),
        });
      }
      return { previous };
    },
  });
};
