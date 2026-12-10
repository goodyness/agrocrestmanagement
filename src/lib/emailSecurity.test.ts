import { describe, expect, test } from "bun:test";
import { escapeHtml } from "../../supabase/functions/_shared/html";

describe("Email HTML safety", () => {
  test("escapes markup in user-controlled farm record text", () => {
    expect(escapeHtml('<img src=x onerror="alert(1)">')).toBe("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
    expect(escapeHtml("Tom & 'Layer'")).toBe("Tom &amp; &#39;Layer&#39;");
  });

  test("preserves ordinary report text", () => {
    expect(escapeHtml("Heat stress")).toBe("Heat stress");
    expect(escapeHtml(null)).toBe("");
  });
});
