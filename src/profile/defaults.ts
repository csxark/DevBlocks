import { emptyProfile, type DeveloperProfile } from "@devblocks/core";

/** Initial developer profile. Starts empty so each visitor supplies their own identity. */
export const defaultProfile: DeveloperProfile = { ...emptyProfile };
