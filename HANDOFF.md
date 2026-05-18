# Implementation Handoff

This document is the single entry point for the agent (or human) implementing this plugin. Read top to bottom before writing any code.

## What this repo is

An mkdocs plugin that turns mermaid flowcharts into step-through animated diagrams. The diagram source remains valid mermaid (so it renders statically on GitHub), and step metadata for animation lives in `%%` comments inside the mermaid block.

There is no implementation yet. This is greenfield.

## Read first

In this order:

1. `README.md` (2 minutes). Overview and quickstart.
2. `DESIGN.md` (15 minutes). The complete design. Architecture, source format, plugin lifecycle, client behaviour, validation, implementation plan. Refer back to this throughout.
3. `docs/examples/initialize.md` (1 minute). The simplest example of the source format. Five steps, four nodes. Use it as the canary during development.
4. `docs/examples/tools-call.md` (3 minutes). The most complex example. Ten steps, multiple edges between the same nodes. Use it to stress-test validation and rendering.

## What's already in place

- `pyproject.toml` with declared dependencies, ruff and mypy config, and the mkdocs entry point declared at `mkdocs_animated_mermaid.plugin:AnimatedMermaidPlugin`. The class does not exist yet; phase 1 creates it.
- `client/package.json`, `tsconfig.json`, `esbuild.config.mjs`. Run `npm install` and `npm run build` once `client/src/index.ts` exists.
- `mkdocs.yml` for the demo site. The plugin is commented out (`# - animated_mermaid`). Uncomment it once the plugin loads cleanly.
- `docs/` demo site content: `index.md`, `design.md`, and five `examples/*.md` flow pages.
- `LICENSE` (MIT). Change if needed before publishing.
- `.gitignore`. Built client assets are gitignored; rebuild from source.

## What's not in place

Everything in `src/mkdocs_animated_mermaid/` and `client/src/`. Both are empty. The implementation plan in `DESIGN.md` ("Implementation plan") walks the build order.

## How to verify each phase

| Phase | Verification                                                                                             |
|-|-|
| 1     | `pytest` green. A test page with a valid and an invalid flow: valid passes, invalid fails with a line-numbered error message. |
| 2     | `mkdocs serve` renders mermaid diagrams as normal; browser console logs `[animated-mermaid] flow loaded: <id>` for each flow. |
| 3     | Play button on `examples/initialize.md` steps through the diagram with one edge visible at a time.       |
| 4     | All five example flows play correctly. Speed cycling, loop, restart, keyboard shortcuts all work. Detail panel shows technical content. Dark mode follows the theme. |
| 5     | Tag v0.1.0. Smoke test by installing from git ref in a separate mkdocs project.                          |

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

## First action

Phase 1, step 1: create `src/mkdocs_animated_mermaid/__init__.py`, `parser.py`, `schema.py`, `validator.py`, `plugin.py`. Wire up the entry point. Get `python -c "from mkdocs_animated_mermaid.plugin import AnimatedMermaidPlugin"` to work.

Then write tests against `tests/fixtures/` containing one valid flow markdown and one invalid (missing edge ID, duplicate flow id, etc.). The tests drive parser, schema, and validator development.

Do not start the client until phase 1 and phase 2 are done.

## Open decisions to confirm with the user before they bite

These appear in `DESIGN.md` "Risks and open questions". Surface them if they come up during phase 4 or 5:

- Multi-edge layout in `tools-call`. If mermaid's static render is hard to read, decide between dummy nodes, elk renderer, or accepting the busy static view.
- Whether to pin a specific mermaid version in the demo `mkdocs.yml` superfences config.
- Visual regression testing (playwright) - phase 4 or 5 decision.
