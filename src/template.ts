import { readFileSync } from "node:fs";

import { quoteScalar } from "./values.ts";

export type Env = Record<string, string | undefined>;

export interface Placeholder {
  key: string;
  fallback: string | null;
  line: number;
}

export interface ResolveOptions {
  strict: boolean;
  allowEmpty: boolean;
  quote: boolean;
}

export interface ResolveResult {
  text: string;
  missing: string[];
  empty: string[];
}

const TOKEN = /\$\{([A-Za-z_][A-Za-z0-9_]*)(?::-([^}]*))?\}/g;
const ESCAPE = "\u0000";

function dedupe(values: string[]): string[] {
  return [...new Set(values)];
}

export function loadTemplate(path: string): string {
  return readFileSync(path, "utf8");
}

export function scanPlaceholders(source: string): Placeholder[] {
  const placeholders: Placeholder[] = [];
  const lines = source.split("\n");
  for (let index = 0; index < lines.length; index += 1) {
    TOKEN.lastIndex = 0;
    let match = TOKEN.exec(lines[index]);
    while (match !== null) {
      placeholders.push({ key: match[1], fallback: match[2] ?? null, line: index + 1 });
      match = TOKEN.exec(lines[index]);
    }
  }
  return placeholders;
}

export function resolveTemplate(source: string, env: Env, options: ResolveOptions): ResolveResult {
  const missing: string[] = [];
  const empty: string[] = [];
  const escaped = source.split("$${").join(`${ESCAPE}{`);
  const text = escaped.replace(TOKEN, (_raw: string, key: string, fallback: string | undefined) => {
    const value = env[key];
    if (value === undefined) {
      if (fallback !== undefined) return fallback;
      missing.push(key);
      return "";
    }
    if (value === "") {
      empty.push(key);
      if (!options.allowEmpty) missing.push(key);
      return fallback ?? "";
    }
    return options.quote ? quoteScalar(value) : value;
  });
  return { text: text.split(ESCAPE).join("$"), missing: dedupe(missing), empty: dedupe(empty) };
}
