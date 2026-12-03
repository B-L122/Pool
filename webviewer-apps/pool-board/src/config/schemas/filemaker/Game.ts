/**
 * Put your custom overrides or transformations here.
 * Changes to this file will NOT be overwritten.
 */
import { z } from "zod/v4";

import { ZGame as ZGame_generated } from "./generated/Game";

export const ZGame = ZGame_generated;

export type TGame = z.infer<typeof ZGame>;
