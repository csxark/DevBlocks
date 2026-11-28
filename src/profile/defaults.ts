import type { DeveloperProfile } from "@devblocks/core";

/** Initial identity. Only facts the owner supplied; everything else starts empty. */
export const defaultProfile: DeveloperProfile = {
  displayName: "Ark Tandon",
  username: "csxark",
  githubUrl: "https://github.com/csxark",
  blogUrl: "",
  avatarUrl: "",
  tagline: "",
  bio: "",
  links: [{ label: "GitHub", url: "https://github.com/csxark" }],
  skills: [],
  projects: [],
  experience: [],
  contributions: [],
};
