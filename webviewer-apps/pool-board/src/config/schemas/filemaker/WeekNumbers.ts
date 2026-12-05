/**
 * Put your custom overrides or transformations here.
 * Changes to this file will NOT be overwritten.
 */
import { z } from "zod/v4";

import { ZWeekNumbers as ZWeekNumbers_generated } from "./generated/WeekNumbers";

export const ZWeekNumbers = ZWeekNumbers_generated;

export type TWeekNumbers = z.infer<typeof ZWeekNumbers>;
