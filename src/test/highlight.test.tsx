import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { highlight } from "@/components/editor/highlight";

describe("highlight lexical scanner", () => {
  it("highlights standard and HTML5 --!> comments safely without swallowing trailing markup", () => {
    const standard = render(<pre>{highlight("<!-- hello --><svg></svg>")}</pre>);
    const commentSpans = standard.container.querySelectorAll(".text-code-comment");
    expect(commentSpans).toHaveLength(1);
    expect(commentSpans[0]?.textContent).toBe("<!-- hello -->");

    const bang = render(
      <pre>{highlight('<!-- comment --!><svg width="10"><title>x</title></svg>')}</pre>,
    );
    const bangComments = bang.container.querySelectorAll(".text-code-comment");
    expect(bangComments).toHaveLength(1);
    expect(bangComments[0]?.textContent).toBe("<!-- comment --!>");
    expect(bang.container.querySelectorAll(".text-code-tag").length).toBeGreaterThanOrEqual(4);
    expect(bang.container.querySelector("svg")).toBeNull();
  });

  it("contains unclosed/malformed comments and script-like strings inside escaped React text nodes", () => {
    const unclosed = render(<pre>{highlight("<!-- unclosed <script>alert(1)</script>")}</pre>);
    expect(unclosed.container.querySelector("script")).toBeNull();
    const unclosedComments = unclosed.container.querySelectorAll(".text-code-comment");
    expect(unclosedComments).toHaveLength(1);
    expect(unclosedComments[0]?.textContent).toBe("<!-- unclosed <script>alert(1)</script>");

    const inString = render(
      <pre>{highlight('const x = "<script>alert(1)</script><!-- noop -->";')}</pre>,
    );
    expect(inString.container.querySelector("script")).toBeNull();
    expect(inString.container.querySelectorAll(".text-code-keyword")[0]?.textContent).toBe("const");
    const stringSpans = inString.container.querySelectorAll(".text-code-string");
    expect(stringSpans).toHaveLength(1);
    expect(stringSpans[0]?.textContent).toBe('"<script>alert(1)</script><!-- noop -->"');
    expect(inString.container.querySelectorAll(".text-code-comment")).toHaveLength(0);
    expect(inString.container.querySelectorAll(".text-code-tag")).toHaveLength(0);
  });

  it("handles quoted attributes, TSX, SVG, and Markdown snippets without treating attributes as tag closes", () => {
    const attrRes = render(<pre>{highlight('<img alt="a > b" title="x" />')}</pre>);
    const tags = [...attrRes.container.querySelectorAll(".text-code-tag")].map(
      (el) => el.textContent,
    );
    expect(tags).toEqual(["<img", "/>"]);

    const tsx = render(
      <pre>
        {highlight(
          'import { ProfileHero } from "@devblocks/react";\nexport function App() { return <ProfileHero />; }',
        )}
      </pre>,
    );
    const kws = [...tsx.container.querySelectorAll(".text-code-keyword")].map(
      (el) => el.textContent,
    );
    expect(kws).toEqual(["import", "from", "export", "function", "return"]);

    const md = render(<pre>{highlight("# Title\n![Hero](./hero.svg)\n<!-- note -->")}</pre>);
    expect(md.container.textContent).toContain("![Hero](./hero.svg)");
    expect(md.container.querySelectorAll(".text-code-comment")).toHaveLength(1);
  });

  it("processes adversarially long inputs in linear time", () => {
    const input = "<!-- nested ".repeat(4_000) + '--!><ProfileHero name="Ada" />';
    const started = performance.now();
    const view = render(<pre>{highlight(input)}</pre>);
    expect(performance.now() - started).toBeLessThan(1_000);
    expect(view.container.querySelectorAll(".text-code-comment")).toHaveLength(1);
    expect(view.container.querySelectorAll(".text-code-tag").length).toBeGreaterThanOrEqual(2);
  });
});
