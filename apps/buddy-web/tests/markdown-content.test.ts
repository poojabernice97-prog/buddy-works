import assert from "node:assert/strict";
import { describe, it } from "node:test";

/** Lightweight mirror of heading detection used in MarkdownContent. */
function isMarkdownHeading(line: string): { level: number; text: string } | null {
  const heading = /^(#{1,3})\s+(.+)$/.exec(line.trim());
  if (!heading) return null;
  return { level: heading[1].length, text: heading[2] };
}

describe("markdown heading lines", () => {
  it("parses level-3 headings", () => {
    const h = isMarkdownHeading("### Claims:");
    assert.ok(h);
    assert.equal(h!.level, 3);
    assert.equal(h!.text, "Claims:");
  });

  it("ignores plain paragraphs", () => {
    assert.equal(isMarkdownHeading("Claims without hash"), null);
  });
});