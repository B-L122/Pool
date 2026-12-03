/**
 * Put your custom overrides or transformations here.
 * Changes to this file will NOT be overwritten.
 */
import { z } from "zod/v4";

import { ZSquare as ZSquare_generated } from "./generated/Square";

export const ZSquare = ZSquare_generated;

export type TSquare = z.infer<typeof ZSquare>;
