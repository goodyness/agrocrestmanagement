import { describe, expect, test } from "bun:test";
import { escapeCsvCell } from "./csv";

describe("CSV spreadsheet safety", () => {
  test("neutralizes mortality reasons that begin with a formula", () => {
    expect(escapeCsvCell("=HYPERLINK(\"https://example.invalid\")")).toBe("\"'=HYPERLINK(\"\"https://example.invalid\"\")\"");
    expect(escapeCsvCell("+1+1")).toBe("'+1+1");
    expect(escapeCsvCell("-2+3")).toBe("'-2+3");
    expect(escapeCsvCell("@SUM(1,2)")).toBe("\"'@SUM(1,2)\"");
  });

  test("neutralizes formulas hidden behind whitespace or control characters", () => {
    expect(escapeCsvCell("  =1+1")).toBe("'  =1+1");
    expect(escapeCsvCell("\t=1+1")).toBe("'\t=1+1");
    expect(escapeCsvCell("\r=1+1")).toBe("\"'\r=1+1\"");
  });

  test("preserves ordinary text and escapes CSV structure", () => {
    expect(escapeCsvCell("Heat stress")).toBe("Heat stress");
    expect(escapeCsvCell(" Injury, trampling ")).toBe("\" Injury, trampling \"");
    expect(escapeCsvCell(' said "hello" ')).toBe("\" said \"\"hello\"\" \"");
    expect(escapeCsvCell(42)).toBe("42");
    expect(escapeCsvCell(null)).toBe("");
  });
});
