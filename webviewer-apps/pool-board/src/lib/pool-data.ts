// Loading and saving pool data through the generated FileMaker layout clients.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  EntrantLayout,
  GameLayout,
  PoolNameLayout,
  SquareLayout,
  WeekNumbersLayout,
} from "@/config/schemas/filemaker/client";

import type {
  Entrant,
  Game,
  Pool,
  ScoreField,
  Square,
  WeekNumbers,
} from "./pool";
import { toNumberOrNull } from "./pool";

// A season is 100 entrants x 18 games; these caps leave plenty of headroom.
const ENTRANT_LIMIT = 500;
const GAME_LIMIT = 100;
const SQUARE_LIMIT = 5000;
const WEEK_LIMIT = 100;
const DIGIT_POSITIONS = Array.from({ length: 10 }, (_, i) => i + 1);

const POOL_LIMIT = 200;

const POOLS_KEY = ["pools"] as const;
const poolKey = (poolId: string) => ["pool", poolId] as const;

const toPool = (fieldData: Record<string, unknown>): Pool => ({
  costPerSquare: toNumberOrNull(fieldData["Cost per Square"]),
  id: String(fieldData.PrimaryKey ?? ""),
  name: String(fieldData.Name ?? ""),
  payoutFinal: toNumberOrNull(fieldData["Payout Final"]),
  payoutHalf: toNumberOrNull(fieldData["Payout Half"]),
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

export interface NewPoolInput {
  name: string;
  year: string;
  costPerSquare: number | null;
  payoutHalf: number | null;
  payoutFinal: number | null;
}

/** Creates a Pool Name record and resolves with the new pool's key. */
export const useCreatePool = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: NewPoolInput): Promise<string> => {
      const { recordId } = await PoolNameLayout.create({
        fieldData: {
          "Cost per Square": input.costPerSquare ?? "",
          Name: input.name,
          "Payout Final": input.payoutFinal ?? "",
          "Payout Half": input.payoutHalf ?? "",
          Year: input.year,
        },
      });
      const created = await PoolNameLayout.get({ recordId });
      const [record] = created.data;
      return String(record?.fieldData.PrimaryKey ?? "");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: POOLS_KEY }),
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
  }));

  const games = gameRes.data.map(({ fieldData, recordId }) => ({
    away: String(fieldData.Team_Away ?? ""),
    date: String(fieldData.GameDate ?? ""),
    finalAway: toNumberOrNull(fieldData.Score_FinalAway),
    finalHome: toNumberOrNull(fieldData.Score_FinalHome),
    halfAway: toNumberOrNull(fieldData.Score_HalfAway),
    halfHome: toNumberOrNull(fieldData.Score_HalfHome),
    home: String(fieldData.Team_Home ?? ""),
    id: Number(fieldData.ID),
    recordId: Number(recordId),
    week: Number(fieldData.Week),
  }));

  const squares = squareRes.data.map(({ fieldData, recordId }) => ({
    awayDigit: Number(fieldData.Digit_Away),
    entrantId: Number(fieldData.ID_Entrant),
    gameId: Number(fieldData.ID_Game),
    homeDigit: Number(fieldData.Digit_Home),
    id: Number(fieldData.ID),
    recordId: Number(recordId),
  }));

  const weekNumbers = weekRes.data.map(({ fieldData }) => {
    const fields = fieldData as Record<string, unknown>;
    return {
      away: DIGIT_POSITIONS.map((i) => Number(fields[`Away_${i}`])),
      home: DIGIT_POSITIONS.map((i) => Number(fields[`Home_${i}`])),
      week: Number(fieldData.Week),
    };
  });

  return { entrants, games, squares, weekNumbers };
};

export const usePoolData = (poolId: string | undefined) =>
  useQuery({
    enabled: Boolean(poolId),
    queryFn: () => loadPool(poolId ?? ""),
    queryKey: poolKey(poolId ?? ""),
  });

const SCORE_FIELD_NAMES = {
  finalAway: "Score_FinalAway",
  finalHome: "Score_FinalHome",
  halfAway: "Score_HalfAway",
  halfHome: "Score_HalfHome",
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
