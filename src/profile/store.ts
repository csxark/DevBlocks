import { useSyncExternalStore } from "react";
import type { DeveloperProfile } from "@devblocks/core";
import { defaultProfile } from "./defaults";
import { parseProfile } from "@devblocks/core";

export const PROFILE_KEY = "devblocks.profile.v1";

let current: DeveloperProfile | null = null;
const listeners = new Set<() => void>();

function load(): DeveloperProfile {
  if (current) return current;
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    const r = raw ? parseProfile(JSON.parse(raw), defaultProfile) : null;
    current = r?.ok ? r.profile : defaultProfile;
  } catch {
    current = defaultProfile;
  }
  return current;
}

export function setProfile(next: DeveloperProfile) {
  current = next;
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
  } catch {
    /* storage full or blocked */
  }
  listeners.forEach((l) => l());
}
export const resetProfile = () => setProfile(defaultProfile);

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === PROFILE_KEY) {
      current = null;
      l();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

/** Shared developer profile. Server render and hydration use the defaults, then the saved profile. */
export function useProfile(): DeveloperProfile {
  return useSyncExternalStore(subscribe, load, () => defaultProfile);
}
