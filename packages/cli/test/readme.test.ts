import { describe, expect, it } from "vitest";
import { END, planReadmeSync, START } from "../src/readme";

describe("planReadmeSync", () => {
  it("appends to a README without markers, preserving it", () => {
    const r = planReadmeSync("# A\ntext", "![x](./x.svg)", "");
    expect(r.ok && r.content).toBe(
      `# A\ntext\n\n${START}\n<!-- Managed by \`devblocks sync\`. Edits between these markers are replaced. -->\n![x](./x.svg)\n${END}\n`,
    );
  });
  it("is unchanged when the section already matches", () => {
    const first = planReadmeSync("x\n", "body", "H");
    const second = planReadmeSync(first.ok ? first.content : "", "body", "H");
    expect(second.ok && second.changed).toBe(false);
  });
  it("rejects duplicate or reversed markers", () => {
    expect(planReadmeSync(`${START}${START}${END}`, "b", "").ok).toBe(false);
    expect(planReadmeSync(`${END}\n${START}`, "b", "").ok).toBe(false);
  });
});
