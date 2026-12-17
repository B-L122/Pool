/**
 * Put your custom overrides or transformations here.
 * Changes to this file will NOT be overwritten.
 */
import { z } from "zod/v4";

import { ZNFLTeam as ZNFLTeam_generated } from "./generated/NFLTeam";

// Team Logo shows two repetitions on the layout, so the Data API returns it as
// "Team Logo(1)" and "Team Logo(2)", never as "Team Logo". Nothing reads the
// logos yet, so the field is left out rather than failing every read.
export const ZNFLTeam = ZNFLTeam_generated.omit({ "Team Logo": true });

export type TNFLTeam = z.infer<typeof ZNFLTeam>;
