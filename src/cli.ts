import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

import { resolveTemplate } from "./template.ts";
import { summarize } from "./values.ts";

export interface CliOptions {
  input: string;
  out: string | null;
  strict: boolean;
  allowEmpty: boolean;
  quote: boolean;
  check: boolean;
  help: boolean;
}

export interface CliOutcome {
  code: number;
  stdout: string;
  stderr: string;
}

export const USAGE = [
  "usage: yamlgen <template.yml> [options]",
  "",
  "options:",
  "  --strict        exit 1 when a variable is missing",
  "  --allow-empty   treat empty values as present",
  "  --raw           inject values without yaml quoting",
  "  --check         report placeholders without rendering",
  "  --out <file>    write the rendered document to a file",
].join("\n");

export function parseArgv(argv: string[]): CliOptions {
  const options: CliOptions = {
    input: "",
    out: null,
    strict: false,
    allowEmpty: false,
    quote: true,
    check: false,
    help: false,
  };
  const positional: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--strict") options.strict = true;
    else if (arg === "--allow-empty") options.allowEmpty = true;
    else if (arg === "--raw") options.quote = false;
    else if (arg === "--check") options.check = true;
    else if (arg === "--help" || arg === "-h") options.help = true;
    else if (arg === "--out") {
      const next = argv[index + 1];
      if (next === undefined) throw new Error("--out requires a path");
      options.out = next;
      index += 1;
    } else if (arg.startsWith("-")) {
      throw new Error(`unknown flag: ${arg}`);
    } else {
      positional.push(arg);
    }
  }
  if (positional.length > 1) throw new Error("expected a single template path");
  options.input = positional[0] ?? "";
  if (!options.help && options.input === "") throw new Error("template path is required");
  return options;
}

export function run(argv: string[], env: Record<string, string | undefined>): CliOutcome {
  let options: CliOptions;
  try {
    options = parseArgv(argv);
  } catch (error) {
    return { code: 2, stdout: "", stderr: `${(error as Error).message}\n${USAGE}\n` };
  }
  if (options.help) return { code: 0, stdout: `${USAGE}\n`, stderr: "" };
  let source: string;
  try {
    source = readFileSync(options.input, "utf8");
  } catch {
    return { code: 2, stdout: "", stderr: `cannot read ${options.input}\n` };
  }
  const result = resolveTemplate(source, env, {
    strict: options.strict,
    allowEmpty: options.allowEmpty,
    quote: options.quote,
  });
  if (options.strict && result.missing.length > 0) {
    return { code: 1, stdout: "", stderr: `missing variables: ${summarize(result.missing)}\n` };
  }
  if (options.check) {
    return { code: 0, stdout: `missing=${summarize(result.missing)} empty=${summarize(result.empty)}\n`, stderr: "" };
  }
  if (options.out !== null) {
    writeFileSync(options.out, result.text);
    return { code: 0, stdout: `wrote ${options.out}\n`, stderr: "" };
  }
  return { code: 0, stdout: result.text, stderr: "" };
}

const entry = process.argv[1];
if (entry !== undefined && import.meta.url === pathToFileURL(entry).href) {
  const outcome = run(process.argv.slice(2), process.env);
  if (outcome.stdout !== "") process.stdout.write(outcome.stdout);
  if (outcome.stderr !== "") process.stderr.write(outcome.stderr);
  process.exitCode = outcome.code;
}
