/**
 * Put your custom overrides or transformations here.
 * Changes to this file will NOT be overwritten.
 */
import { z } from "zod/v4";

import { ZPoolName as ZPoolName_generated } from "./generated/PoolName";

export const ZPoolName = ZPoolName_generated;

export type TPoolName = z.infer<typeof ZPoolName>;
