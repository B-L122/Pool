// Loading and saving pool data through the generated FileMaker layout clients.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  EntrantLayout,
  GameLayout,
  SquareLayout,
  WeekNumbersLayout,
} from "@/config/schemas/filemaker/client";

import type { Entrant, Game, ScoreField, Square, WeekNumbers } from "./pool";
import { toNumberOrNull } from "./pool";

// A season is 100 entrants x 18 games; these caps leave plenty of headroom.
const ENTRANT_LIMIT = 500;
const GAME_LIMIT = 100;
const SQUARE_LIMIT = 5000;
const WEEK_LIMIT = 100;
const DIGIT_POSITIONS = Array.from({ length: 10 }, (_, i) => i + 1);

const POOL_KEY = ["pool"] as const;

export interface PoolData {
  entrants: Entrant[];
  games: Game[];
  squares: Square[];
  weekNumbers: WeekNumbers[];
}

const loadPool = async (): Promise<PoolData> => {
  const [entrantRes, gameRes, squareRes, weekRes] = await Promise.all([
    EntrantLayout.list({ limit: ENTRANT_LIMIT }),
    GameLayout.list({
      limit: GAME_LIMIT,
      sort: [{ fieldName: "Week", sortOrder: "ascend" }],
    }),
    SquareLayout.list({ limit: SQUARE_LIMIT }),
    WeekNumbersLayout.list({ limit: WEEK_LIMIT }),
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

export const usePoolData = () =>
  useQuery({ queryFn: loadPool, queryKey: POOL_KEY });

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
export const useSaveScore = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ game, field, value }: SaveScoreInput) => {
      await GameLayout.update({
        fieldData: { [SCORE_FIELD_NAMES[field]]: value ?? "" },
        recordId: game.recordId,
      });
    },
    onError: (_error, _input, context) => {
      if (context?.previous) {
        queryClient.setQueryData(POOL_KEY, context.previous);
      }
    },
    onMutate: async ({ game, field, value }: SaveScoreInput) => {
      await queryClient.cancelQueries({ queryKey: POOL_KEY });
      const previous = queryClient.getQueryData<PoolData>(POOL_KEY);
      if (previous) {
        queryClient.setQueryData<PoolData>(POOL_KEY, {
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
