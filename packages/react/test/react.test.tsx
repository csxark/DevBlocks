import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  ContributionTimeline,
  DeveloperStats,
  MaintainerCard,
  ProfileHero,
  ProjectShowcase,
  SkillMatrix,
  TechnologyStack,
  TerminalIntroduction,
  DevBlock,
  getTheme,
} from "@devblocks/react";

const ALL = [
  ProfileHero,
  DeveloperStats,
  SkillMatrix,
  ProjectShowcase,
  ContributionTimeline,
  TerminalIntroduction,
  MaintainerCard,
  TechnologyStack,
];

describe("@devblocks/react", () => {
  it("renders all eight components during server-side rendering", () => {
    for (const C of ALL) {
      const html = renderToString(<C theme="dracula" />);
      expect(html).toContain('class="db-block');
      expect(html).toContain('data-theme="dracula"');
    }
  });

  it("uses props, then profile values, for bound properties", () => {
    render(
      <ProfileHero
        name="Ada Lovelace"
        username="ada"
        tagline="First programmer"
        profile={{ bio: "From profile" }}
      />,
    );
    expect(screen.getByText("Ada Lovelace")).toBeTruthy();
    expect(screen.getByText("@ada")).toBeTruthy();
    expect(screen.getByText("From profile")).toBeTruthy();
    expect(screen.getByRole("region", { name: "Ada Lovelace — @ada" })).toBeTruthy();
  });

  it("accepts a custom ThemeDefinition and exposes tokens as CSS variables", () => {
    const theme = {
      ...getTheme("nord"),
      id: "mine",
      tokens: { ...getTheme("nord").tokens, accent: "#ff0000" },
    };
    const { container } = render(<SkillMatrix skills={["Rust"]} theme={theme} className="extra" />);
    const root = container.querySelector(".db-block") as HTMLElement;
    expect(root.className).toContain("extra");
    expect(root.style.getPropertyValue("--db-accent")).toBe("#ff0000");
  });

  it("renders a sponsor link only for a valid http(s) URL", () => {
    const { rerender } = render(
      <MaintainerCard name="A" sponsorsUrl="https://github.com/sponsors/a" />,
    );
    expect(screen.getByRole("link", { name: /Sponsor this work/ }).getAttribute("href")).toBe(
      "https://github.com/sponsors/a",
    );
    rerender(<MaintainerCard name="A" sponsorsUrl="javascript:alert(1)" />);
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("ignores props that are not in the component schema", () => {
    const html = renderToString(
      <DevBlock slug="skill-matrix" config={{ skills: ["Go"], onclick: "x" } as never} />,
    );
    expect(html).not.toContain("onclick");
    expect(renderToString(<DevBlock slug="nope" />)).toBe("");
  });
});
