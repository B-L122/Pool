/**
 * Put your custom overrides or transformations here.
 * Changes to this file will NOT be overwritten.
 */
import { z } from "zod/v4";

import { ZEntrant as ZEntrant_generated } from "./generated/Entrant";

export const ZEntrant = ZEntrant_generated;

export type TEntrant = z.infer<typeof ZEntrant>;
