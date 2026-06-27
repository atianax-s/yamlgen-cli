const PLAIN = /^[A-Za-z_][A-Za-z0-9_./-]*$/;
const RESERVED = new Set(["true", "false", "null", "yes", "no", "on", "off", "~"]);

export function needsQuotes(value: string): boolean {
  if (value.length === 0) return true;
  if (RESERVED.has(value.toLowerCase())) return true;
  if (/^[+-]?[0-9]/.test(value)) return true;
  return !PLAIN.test(value);
}

export function isPlainScalar(value: string): boolean {
  return !needsQuotes(value);
}

export function quoteScalar(value: string): string {
  if (isPlainScalar(value)) return value;
  const escaped = value
    .replace(/\\/g, "\\\\")
    .replace(/"/g, "\\\"")
    .replace(/\n/g, "\\n")
    .replace(/\t/g, "\\t");
  return `"${escaped}"`;
}

export function summarize(values: string[]): string {
  return values.length === 0 ? "none" : values.join(", ");
}
