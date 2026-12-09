import type { DeveloperProfile } from "../types.ts";

/** A profile with every field empty. Packages never ship anyone's personal data as a default. */
export const emptyProfile: DeveloperProfile = {
  displayName: "",
  username: "",
  githubUrl: "",
  avatarUrl: "",
  tagline: "",
  bio: "",
  links: [],
  skills: [],
  projects: [],
  experience: [],
  contributions: [],
};
