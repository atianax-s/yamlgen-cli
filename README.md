# yamlgen-cli

Substitutes environment variables into YAML deployment templates and reports
missing keys before anything reaches a cluster. Pure Node 22 standard library:
no YAML package, no template engine, no build step.

## Quick start

```
export RPC_HOST=rpc.internal
export RPC_PORT=8545
node --experimental-strip-types src/cli.ts deploy.yml --strict
```

Given this template:

```
endpoints:
  - host: ${RPC_HOST}
    port: ${RPC_PORT:-8545}
    chain: ${CHAIN_ID}
```

the renderer prints:

```
endpoints:
  - host: rpc.internal
    port: "8545"
    chain: mainnet
```

Injected values are quoted when they would otherwise read as numbers,
booleans, or null, so the document keeps its original types.

## How it works

The template is treated as text. One pass over each line collects `${NAME}`
and `${NAME:-default}` tokens, looks each name up in the environment, and
rewrites the line in place, so comments and indentation survive untouched.

## Options

| Flag | Effect |
| --- | --- |
| `--strict` | exit 1 when a token has no value and no inline default |
| `--allow-empty` | accept empty values instead of treating them as missing |
| `--raw` | inject values without YAML quoting |
| `--check` | print a placeholder report and skip rendering |
| `--out FILE` | write the rendered document instead of stdout |

## Exit codes

| Code | Meaning |
| --- | --- |
| 0 | rendered, or check report produced |
| 1 | `--strict` and at least one variable missing |
| 2 | usage error or unreadable template |

## Project layout

```
src/template.ts   token scanning and substitution
src/values.ts     YAML scalar quoting rules
src/cli.ts        flag parsing, exit codes, file output
tests/            node:test coverage for resolver and CLI
```

## Development

```
node --experimental-strip-types --test tests/
```

The suite covers defaults, empty values, escaped `$${...}` tokens, quoting,
and the strict exit path.

## Limitations

Single-pass text substitution: no loops, no conditionals, no anchors. Tokens
inside folded scalars are reported at the line where the token starts.
Released under the MIT license.
