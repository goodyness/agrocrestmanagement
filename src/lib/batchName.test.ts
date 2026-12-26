import { describe, expect, test } from "bun:test";
import { fallbackBatchName, getBatchDisplayName, isValidBatchName, normalizeBatchName } from "./batchName";

describe("Livestock batch names", () => {
  test("new intakes require a non-empty name of at most 120 characters", () => {
    expect(isValidBatchName("")).toBe(false);
    expect(isValidBatchName("   ")).toBe(false);
    expect(isValidBatchName("January Layers")).toBe(true);
    expect(isValidBatchName("x".repeat(121))).toBe(false);
  });

  test("names are trimmed before saving", () => {
    expect(normalizeBatchName("  North Pen Broilers  ")).toBe("North Pen Broilers");
  });

  test("old batches receive an animal-type and acquisition-date fallback", () => {
    expect(fallbackBatchName({ species: "chicken", species_type: "layer", date_acquired: "2026-01-14" })).toBe("Layer Batch • 2026-01-14");
    expect(getBatchDisplayName({ species: "chicken", species_type: "layer", date_acquired: "2026-01-14" })).toBe("Layer Batch • 2026-01-14");
  });

  test("a custom batch name takes precedence", () => {
    expect(getBatchDisplayName({ batch_name: "North Pen Layers", species: "chicken", species_type: "layer" })).toBe("North Pen Layers");
  });
});
