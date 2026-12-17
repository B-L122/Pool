/**
 * Put your custom overrides or transformations here.
 * Changes to this file will NOT be overwritten.
 */
import { z } from "zod/v4";
import { ZNFLSchedule as ZNFLSchedule_generated } from "./generated/NFLSchedule";

export const ZNFLSchedule = ZNFLSchedule_generated;

export type TNFLSchedule = z.infer<typeof ZNFLSchedule>;
