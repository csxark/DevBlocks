import { Component, type ReactNode } from "react";
import { resolveConfig } from "@devblocks/core";
import { DevBlock } from "@devblocks/react";
import { useProfile } from "@/profile/store";
import type { ComponentConfiguration, RegistryComponent, ThemeDefinition } from "@devblocks/core";

class PreviewBoundary extends Component<
  { name: string; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    if (this.state.failed)
      return (
        <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          {this.props.name} couldn't render with these settings.
        </div>
      );
    return this.props.children;
  }
}

/** Resolves a block config against the shared profile. */
export function useResolvedConfig(component: RegistryComponent, config: ComponentConfiguration) {
  const profile = useProfile();
  return resolveConfig(component, config, profile);
}

/** Live React preview: the real @devblocks/react component, with bound properties following the shared profile. */
export function ComponentPreview({
  component,
  config,
  theme,
}: {
  component: RegistryComponent;
  config: ComponentConfiguration;
  theme: ThemeDefinition;
}) {
  const resolved = useResolvedConfig(component, config);
  return (
    <PreviewBoundary name={component.meta.name}>
      <DevBlock
        slug={component.meta.slug}
        config={resolved}
        theme={theme}
        style={{ maxWidth: "none" }}
        landmark={false}
      />
    </PreviewBoundary>
  );
}

export function PreviewStage({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`relative rounded-xl border bg-muted/30 bg-[radial-gradient(var(--border)_1px,transparent_1px)] [background-size:16px_16px] ${className}`}
    >
      {children}
    </div>
  );
}
