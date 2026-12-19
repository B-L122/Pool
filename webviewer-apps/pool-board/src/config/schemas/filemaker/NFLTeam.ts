/**
 * Put your custom overrides or transformations here.
 * Changes to this file will NOT be overwritten.
 */
import { z } from "zod/v4";

import { ZNFLTeam as ZNFLTeam_generated } from "./generated/NFLTeam";

export const ZNFLTeam = ZNFLTeam_generated;

export type TNFLTeam = z.infer<typeof ZNFLTeam>;
