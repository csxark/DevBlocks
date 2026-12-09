import type { ComponentConfiguration, DeveloperProfile, RegistryComponent } from "../types.ts";
import { readProfileField } from "./fields.ts";

/** Fills every bound property the config does not override with the profile value. */
export function resolveConfig(
  component: RegistryComponent,
  config: ComponentConfiguration,
  profile: DeveloperProfile,
): ComponentConfiguration {
  const out: ComponentConfiguration = { ...component.defaults, ...config };
  for (const p of component.properties) {
    if (p.bind && config[p.key] === undefined) out[p.key] = readProfileField(profile, p.bind.field);
  }
  return out;
}

export const isOverridden = (config: ComponentConfiguration, key: string) =>
  config[key] !== undefined;
