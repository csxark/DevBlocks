import { createBrowserRouter } from "react-router";
import { appRoutes } from "./application/routes";

export { appRoutes };

export function createAppRouter() {
  return createBrowserRouter(appRoutes);
}
