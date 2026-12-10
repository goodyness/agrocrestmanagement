const FORMULA_PREFIX = /^[\s]*[=+\-@\t\r]/;

/** Escape a CSV cell and neutralize spreadsheet formulas in user-controlled text. */
export const escapeCsvCell = (value: unknown): string => {
  if (value === null || value === undefined) return "";

  let text = String(value);
  if (typeof value === "string" && FORMULA_PREFIX.test(text)) {
    text = `'${text}`;
  }

  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};
