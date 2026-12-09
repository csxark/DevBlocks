import type { RouteObject } from "react-router";
import { NotFoundPage, RootErrorBoundary, RootLayout } from "./RootLayout";
import { LandingPage } from "@/routes/index";
import { RegistryPage } from "@/routes/components.index";
import { ComponentDetailPage } from "@/routes/components.$slug";
import { CommunityGalleryPage } from "@/routes/community.index";
import { CommunitySubmitPage } from "@/routes/community.submit";
import { CommunityDetailPage } from "@/routes/community.$artifactId";
import { PlaygroundPage } from "@/routes/playground";
import { ProfilePage } from "@/routes/profile";
import { ReactPage } from "@/routes/react";
import { ThemesPage } from "@/routes/themes";
import { DocsPage } from "@/routes/docs";

/** Declarative React Router v7 route definitions for DevBlocks. */
export const appRoutes: RouteObject[] = [
  {
    path: "/",
    Component: RootLayout,
    ErrorBoundary: RootErrorBoundary,
    children: [
      { index: true, Component: LandingPage },
      { path: "components", Component: RegistryPage },
      { path: "components/:slug", Component: ComponentDetailPage },
      { path: "community", Component: CommunityGalleryPage },
      { path: "community/submit", Component: CommunitySubmitPage },
      { path: "community/:artifactId", Component: CommunityDetailPage },
      { path: "playground", Component: PlaygroundPage },
      { path: "profile", Component: ProfilePage },
      { path: "react", Component: ReactPage },
      { path: "themes", Component: ThemesPage },
      { path: "docs", Component: DocsPage },
      { path: "*", Component: NotFoundPage },
    ],
  },
];
