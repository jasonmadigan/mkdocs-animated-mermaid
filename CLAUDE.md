# CLAUDE.md

Project-level notes for any future Claude session working in this repo.

## What this is

An mkdocs plugin that overlays animated, step-by-step flow playback on top of mermaid diagrams. Python plugin (build time) plus a TypeScript client bundle (runtime).

## Layout

- `src/mkdocs_animated_mermaid/` - Python plugin (parser, schema, validator, injector, plugin)
- `client/src/` - TypeScript client (playback state, SVG decoration, UI)
- `client/test/` - vitest unit tests (jsdom)
- `tests/` - pytest suite plus fixtures
- `docs/` - example mkdocs site with five MCP flows
- `DESIGN.md` - full spec
- `HANDOFF.md` - post-ship orientation, points at outstanding work

## Build and test

Make targets wrap the common operations. Raw commands kept as fallback.

| Task | Make | Raw |
|-|-|-|
| Bootstrap (venv, deps, client build) | `make setup` | `python3 -m venv .venv && .venv/bin/pip install -e ".[dev]" && cd client && npm install && npm run build` |
| Dev loop (esbuild watch + mkdocs serve, hot reload) | `make dev` | `cd client && npm run watch` plus `.venv/bin/mkdocs serve -a 0.0.0.0:8000 --watch src/mkdocs_animated_mermaid/assets` |
| All tests | `make test` | `.venv/bin/pytest && cd client && npm test` |
| Full build | `make build` | `cd client && npm run build && .venv/bin/mkdocs build --strict` |
| Reset | `make clean` | remove `.venv/`, `client/node_modules/`, `site/`, built assets, caches |

`make` requires bash (uses `SHELL := /bin/bash` for the dev recipe).

## Style rules

- British/Irish English throughout (`organise`, `behaviour`, `colour`, `licence`).
- No emojis. No em-dashes (`—`). Use hyphens or rephrase.
- Code comments: terse, lowercase, only when absolutely necessary. Same rule for TypeScript.
- Documentation: terse, only what's needed, never wordy.
- Files end with a trailing newline.
- No quick hacks. No AI tells (no "Let me", "I'll now", "This ensures that", etc.).
- Markdown tables: minimum separator (`|-|-|`), never padded.

## Git rules

- Do not run `git commit` or `git push`. The user does those manually.
- Exception: only when the user explicitly authorises a commit or push for a specific piece of work.
- Never add `Co-Authored-By` lines.
- Never `--force` push.

## Current state

- v0.1.0 shipped. Tag `v0.1.0` pushed. CI workflow `ci` runs on push/PR, `release` on tags. Both green.
- Known gaps are listed in `DESIGN.md` under "Deferred from v0.1.0". Do not duplicate them here.

## Pointers

- `DESIGN.md` for the spec and deferred items.
- `HANDOFF.md` for picking the project up later.
- `CHANGELOG.md` for version history.
