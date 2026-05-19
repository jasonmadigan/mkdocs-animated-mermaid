# Implementation Handoff

Originally the kick-off doc for the first implementer. v0.1.0 has shipped (tag `v0.1.0`, 2026-05-18). Kept around as orientation for anyone picking the project up.

## What this repo is

An mkdocs plugin that turns mermaid flowcharts into step-through animated diagrams. The diagram source remains valid mermaid (so it renders statically on GitHub), and step metadata for animation lives in `%%` comments inside the mermaid block.

v0.1.0 covers all five phases in `DESIGN.md` "Implementation plan". Outstanding work is captured in `DESIGN.md` "Deferred from v0.1.0".

## Read first

In this order:

1. `README.md`. Overview and quickstart.
2. `DESIGN.md`. Architecture, source format, plugin lifecycle, client behaviour, validation, implementation plan, "Deferred from v0.1.0".
3. `CHANGELOG.md`. What landed in v0.1.0.
4. `docs/examples/initialize.md`. Simplest example. Five steps, four nodes. Good canary for any change.
5. `docs/examples/tools-call.md`. Most complex example. Ten steps, multiple edges between the same nodes. Stress test for validation and rendering.

## What's in place after v0.1.0

- Plugin (`src/mkdocs_animated_mermaid/`): parser, schema, validator, plugin lifecycle. Built assets shipped under `assets/`.
- Client (`client/src/`): TypeScript playback controller, sidebar, controls, detail panel, edge animation. Build with `npm install && npm run build` from `client/`.
- Demo site (`docs/`): index, design, and five `examples/*.md` flow pages.
- `Makefile`: `setup`, `dev` (hot reload), `test`, `build`, `clean`, `help`. Wraps the raw commands below.
- CI (`.github/workflows/ci.yml`): ruff, mypy, pytest, vitest, esbuild, mkdocs build.
- Release workflow (`.github/workflows/release.yml`): builds wheel and sdist on tag push. Does not publish (see `DESIGN.md` "Deferred from v0.1.0").
- Dependabot config (`.github/dependabot.yml`). Currently has an untriaged backlog of PRs.
- `LICENSE` (MIT), `CHANGELOG.md`, `README.md`.

## What's still outstanding

See `DESIGN.md` "Deferred from v0.1.0". In short: live browser smoke test, PyPI publishing, GitHub Release automation, Dependabot triage, and one mypy type-ignore waiting on upstream.

## How each phase was verified (historical)

| Phase | Verification                                                                                             |
|-|-|
| 1     | `pytest` green. A test page with a valid and an invalid flow: valid passes, invalid fails with a line-numbered error message. |
| 2     | `mkdocs serve` renders mermaid diagrams as normal; browser console logs `[animated-mermaid] flow loaded: <id>` for each flow. |
| 3     | Play button on `examples/initialize.md` steps through the diagram with one edge visible at a time.       |
| 4     | All five example flows play correctly. Speed cycling, loop, restart, keyboard shortcuts all work. Detail panel shows technical content. Dark mode follows the theme. |
| 5     | Tag v0.1.0. Smoke test by installing from git ref in a separate mkdocs project.                          |

Phase 4 visual parity and the phase 5 install smoke test still wait on a real browser. See `DESIGN.md` "Deferred from v0.1.0".

## Reference: visual styling from the source SPA

The plugin must be visually generic (consumer CSS overrides). For the demo site, match the original SPA's colour palette so the dogfood content looks the same.

Component colours (from the React Flow SPA):

| Component       | Hex     | Used in flows                               |
|-|-|-|
| Client          | #4fc3f7 | all                                         |
| Envoy           | #ab47bc | dataplane (initialize, tools-list, tools-call, auth) |
| Router          | #66bb6a | dataplane + registration                    |
| Broker          | #ffa726 | dataplane + registration                    |
| Auth WASM       | #ef5350 | auth                                        |
| Authorino       | #ef5350 | auth                                        |
| Auth Server     | #ffd54f | auth                                        |
| Cache           | #78909c | tools-call                                  |
| Controller      | #ffee58 | registration                                |
| K8s API         | #ffee58 | registration                                |
| Secret          | #78909c | registration                                |
| Server 1/2/3    | #26c6da | all                                         |

Edge stroke colour rule: edge inherits the source node's accent unless `kind: response` (grey #78909c) or `kind: reject` (red #ef5350).

The full original styles.css from the SPA is in `kuadrant/mcp-gateway` repo, branch `docs/flow-visualiser`, path `docs/flow-visualiser/src/styles.css`. Read it for animation timings, glow effects, dim states, and component node styling. Reproduce the look-and-feel in `client/src/styles.css`.

## Reference: source SPA implementation

The plugin replaces an existing React Flow SPA. Reading it is optional but helpful for matching behaviour:

```
~/Work/mcp-gateway (branch: docs/flow-visualiser)
  docs/flow-visualiser/
    src/
      App.tsx                          orchestration
      hooks/usePlayback.ts             playback state machine to port
      components/
        AnimatedEdge.tsx               edge draw-in animation to port
        ComponentNode.tsx              node states (active/dimmed)
        PlaybackControls.tsx           buttons
        StepList.tsx                   sidebar step list
        DetailPanel.tsx                detail content
      flows/
        types.ts                       schema and node positions
        initialize.ts                  source data for examples/initialize.md
        ...                            and the other four
      styles.css                       visual reference
```

`usePlayback.ts` is the cleanest single file to port to TypeScript controller logic. It already does play, pause, restart, speed, loop, jump.

`AnimatedEdge.tsx` is the reference for stroke-dasharray draw-in animation. The relevant block is lines 89 to 114.

## Conventions in this repo

Match the user's style. From `~/.claude/CLAUDE.md`:

- British English. No em-dashes. No emojis. No AI-style flourish.
- Code comments terse, lowercase, only when necessary.
- Documentation terse, only what's needed.
- Files end with a newline.
- Never `git push`; ask the user.
- Never `git commit` unless explicitly asked.

## Picking the project up after v0.1.0

Start with `DESIGN.md` "Deferred from v0.1.0". Each item there is independently actionable.

The originally-flagged open decisions from `DESIGN.md` "Risks and open questions" still apply for future work:

- Multi-edge layout in `tools-call`. If mermaid's static render is hard to read, decide between dummy nodes, elk renderer, or accepting the busy static view.
- Whether to pin a specific mermaid version in the demo `mkdocs.yml` superfences config.
- Visual regression testing (playwright) once a real browser is available.
