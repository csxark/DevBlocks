import { Link } from "react-router";
import { LogoMark } from "./Logo";

export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-[1400px] flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <LogoMark className="size-5" /> DevBlocks · MIT licensed · Phase 1.1 preview
        </div>
        <nav
          className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground"
          aria-label="Footer"
        >
          <Link to="/components" className="hover:text-foreground">
            Components
          </Link>
          <Link to="/community" className="hover:text-foreground">
            Community
          </Link>
          <Link to="/playground" className="hover:text-foreground">
            Playground
          </Link>
          <Link to="/themes" className="hover:text-foreground">
            Themes
          </Link>
          <Link to="/docs" className="hover:text-foreground">
            Docs
          </Link>
          <Link to="/profile" className="hover:text-foreground">
            Profile
          </Link>
        </nav>
      </div>
    </footer>
  );
}
