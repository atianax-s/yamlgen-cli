import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { parseArgv, run } from "../src/cli.ts";
import { resolveTemplate, scanPlaceholders } from "../src/template.ts";
import { needsQuotes, quoteScalar } from "../src/values.ts";

const BASE = { strict: false, allowEmpty: false, quote: true };

function fixture(body: string): string {
  const dir = mkdtempSync(join(tmpdir(), "yamlgen-"));
  const file = join(dir, "deploy.yml");
  writeFileSync(file, body);
  return file;
}

test("substitutes known variables", () => {
  const result = resolveTemplate("host: ${RPC_HOST}\n", { RPC_HOST: "rpc.internal" }, BASE);
  assert.equal(result.text, "host: rpc.internal\n");
  assert.deepEqual(result.missing, []);
});

test("records missing variables", () => {
  const result = resolveTemplate("port: ${RPC_PORT}\n", {}, BASE);
  assert.deepEqual(result.missing, ["RPC_PORT"]);
  assert.equal(result.text, "port: \n");
});

test("uses inline defaults", () => {
  const result = resolveTemplate("port: ${RPC_PORT:-8545}\n", {}, BASE);
  assert.equal(result.text, "port: 8545\n");
  assert.deepEqual(result.missing, []);
});

test("empty values count as missing", () => {
  const strictEmpty = resolveTemplate("token: ${TOKEN}\n", { TOKEN: "" }, BASE);
  assert.deepEqual(strictEmpty.empty, ["TOKEN"]);
  assert.deepEqual(strictEmpty.missing, ["TOKEN"]);
  const allowed = resolveTemplate("token: ${TOKEN}\n", { TOKEN: "" }, { ...BASE, allowEmpty: true });
  assert.deepEqual(allowed.missing, []);
});

test("quotes unsafe scalars", () => {
  assert.equal(quoteScalar("8545"), '"8545"');
  assert.equal(quoteScalar("true"), '"true"');
  assert.equal(quoteScalar("rpc.internal"), "rpc.internal");
  assert.equal(needsQuotes(""), true);
});

test("keeps escaped tokens literal", () => {
  const result = resolveTemplate("literal: $${RPC_HOST}\n", {}, BASE);
  assert.equal(result.text, "literal: ${RPC_HOST}\n");
});

test("scanner reports line numbers", () => {
  const found = scanPlaceholders("a: ${A}\nb: ${B:-x}\n");
  assert.deepEqual(found, [
    { key: "A", fallback: null, line: 1 },
    { key: "B", fallback: "x", line: 2 },
  ]);
});

test("parses flags and rejects unknown ones", () => {
  const options = parseArgv(["deploy.yml", "--strict", "--out", "build/deploy.yml"]);
  assert.equal(options.input, "deploy.yml");
  assert.equal(options.strict, true);
  assert.equal(options.out, "build/deploy.yml");
  assert.throws(() => parseArgv(["--nope", "deploy.yml"]));
});

test("strict mode exits 1 on missing keys", () => {
  const file = fixture("rpc: ${RPC_HOST}\n");
  const outcome = run([file, "--strict"], {});
  assert.equal(outcome.code, 1);
  assert.match(outcome.stderr, /RPC_HOST/);
});

test("check mode reports without rendering", () => {
  const file = fixture("rpc: ${RPC_HOST}\n");
  const outcome = run([file, "--check"], { RPC_HOST: "rpc.internal" });
  assert.equal(outcome.code, 0);
  assert.match(outcome.stdout, /missing=none/);
});

test("raw mode skips quoting", () => {
  const result = resolveTemplate("port: ${RPC_PORT}\n", { RPC_PORT: "8545" }, { ...BASE, quote: false });
  assert.equal(result.text, "port: 8545\n");
});

test("writes rendered output to a file", () => {
  const file = fixture("host: ${RPC_HOST}\n");
  const out = join(mkdtempSync(join(tmpdir(), "yamlgen-out-")), "rendered.yml");
  const outcome = run([file, "--out", out], { RPC_HOST: "rpc.internal" });
  assert.equal(outcome.code, 0);
  assert.equal(readFileSync(out, "utf8"), "host: rpc.internal\n");
});
