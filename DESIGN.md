# mkdocs-animated-mermaid

Design for an mkdocs plugin that turns mermaid flowcharts into step-through animated diagrams, with metadata embedded in the diagram source.

## Status

v0.1.0 shipped (2026-05-18). All five phases under "Implementation plan" complete. Outstanding work is captured under "Deferred from v0.1.0".

## Problem

Mermaid renders static diagrams. Authoring an animated step-through flow today means either:

- Building a bespoke SPA (e.g. React Flow + custom code), which breaks static rendering everywhere mermaid is supported, or
- Pre-rendering a GIF or video, which is opaque and not maintainable as the system changes.

Neither preserves the property that the source is a readable text artefact that GitHub, IDEs, and other mermaid renderers can display.

## Goals

- The diagram source is a standard mermaid block. It renders correctly on GitHub, in IDEs, and anywhere else mermaid is supported.
- Step-by-step animation metadata is embedded in the same mermaid block as comments, so the source is a single artefact with no sidecar files.
- An mkdocs plugin discovers decorated diagrams at build time, validates them, and ships a client-side bundle that adds the interactive layer at runtime.
- The interactive UI provides playback (play/pause, speed, restart, loop), step navigation, and a detail panel.
- Multiple animated diagrams can live on a single page.
- The plugin is generic. It does not know about any specific domain.

## Non-goals

- Animating sequence diagrams in v1. Flowcharts only.
- Authoring tools. Authors write markdown.
- Replacing mermaid's rendering. We decorate the SVG mermaid produces; we never re-render.
- Hooks for arbitrary mermaid block extension. We only handle blocks that declare `%% flow:` metadata.

## Constraints

- The diagram source must be a valid mermaid block. Anywhere mermaid renders, the static diagram renders.
- The plugin must work alongside mkdocs-material's existing mermaid pipeline (`pymdownx.superfences` + mermaid.js).
- Mermaid version pinned at >= 11.6 so user-assigned edge IDs (`e1@-->` syntax) are available.
- No replacement of mermaid.js rendering. The plugin emits sidecar JSON and ships a JS bundle. mermaid.js still owns rendering.

## Architecture

Three layers.

### Layer 1: source (markdown + mermaid)

A flow lives in a markdown page. The page contains:

1. A mermaid flowchart with user-assigned edge IDs and a comment-embedded YAML block describing the step sequence.
2. Per-step markdown sections below the diagram that hold the technical detail. The plugin links steps to their detail sections by anchor id.

The mermaid source is byte-identical to what GitHub renders. Mermaid strips `%%` lines before rendering; they are our metadata channel.

### Layer 2: mkdocs plugin (Python, build time)

The plugin runs during the markdown and HTML phases. For each page:

1. Walk the markdown looking for ` ```mermaid ` fences.
2. For each fence, scan for `%% flow:` lines. If absent, leave the fence untouched.
3. Parse metadata as YAML and validate the schema.
4. Validate that every `step.edge` matches an edge ID in the diagram and every `step.highlightNodes[]` matches a node ID.
5. After mkdocs renders the markdown, inject a `<script type="application/json" data-animated-mermaid-flow="<id>">` next to the rendered diagram. Wrap the diagram in a `<div class="animated-mermaid-host" data-flow-id="<id>">`.
6. Ship the client JS and CSS via `extra_javascript` / `extra_css`.

The plugin does not modify mermaid source. It does not render the diagram. It only emits sidecar JSON, a wrapper element, and bundles assets.

### Layer 3: client (TypeScript, runtime)

A small TypeScript bundle (built with esbuild, no framework) runs in the browser. On `DOMContentLoaded`:

1. Wait for mermaid to finish rendering each host. Use a `MutationObserver` watching `.animated-mermaid-host` for SVG insertion.
2. For each rendered diagram, read the sidecar JSON via the `data-animated-mermaid-flow` attribute.
3. Build the playback UI around the diagram: sidebar with step list, controls, detail panel.
4. Attach the playback state machine. On step changes, update SVG element state via CSS classes targeted at `path[id]` (edges) and `g[data-id]` (nodes).

The client is responsible for all interactivity. The plugin is build-time only.

## Source format

### Diagram body

A flow is authored as a `flowchart LR` or `flowchart TD`. All edges that appear in any step must carry user-assigned IDs using the mermaid v11.6 syntax: `A e1@--> B`.

Node IDs serve as `data-id` attributes in the rendered SVG. Edge IDs become `path` element IDs. Both are the targeting surface for the client.

### Comment metadata grammar

Lines inside a mermaid block that start with `%%` are mermaid comments. The mermaid parser strips them before render.

The plugin extracts these lines using this grammar:

- Lines matching `^%%(?: ?)(.*)$` are metadata.
- The leading `%%` and one optional space are stripped.
- The remainder is collected verbatim into a YAML document.
- A `%%` with nothing after becomes a blank line in the YAML.

This grammar means authors can write indented YAML naturally:

```
%% flow:
%%   id: example
%%   steps:
%%     - id: 1
%%       edge: e1
%%       title: ...
```

After stripping the prefix this becomes:

```yaml
flow:
  id: example
  steps:
    - id: 1
      edge: e1
      title: ...
```

### Flow schema

The metadata document has a single top-level key `flow`.

| Field          | Type    | Required | Description                                                                  |
|-|-|-|-|
| `id`           | string  | yes      | Unique within the page. URL-safe slug.                                       |
| `title`        | string  | yes      | Shown in sidebar header.                                                     |
| `description`  | string  | no       | One-line description.                                                        |
| `defaultStepMs`| integer | no       | Default per-step duration in ms. Default 1500.                               |
| `steps`        | list    | yes      | Ordered list of step objects.                                                |

Each step:

| Field            | Type       | Required | Description                                                                 |
|-|-|-|-|
| `id`             | integer    | yes      | 1-based. Sequential.                                                        |
| `edge`           | string     | yes      | Matches an edge ID in the diagram.                                          |
| `title`          | string     | yes      | Shown in step list.                                                         |
| `summary`        | string     | yes      | One or two sentences. Plain text.                                           |
| `detailRef`      | string     | no       | Anchor id of the detail section. Defaults to `step-{id}`.                   |
| `highlightNodes` | list[string] | no    | Node IDs to highlight in addition to the edge endpoints.                    |
| `stepMs`         | integer    | no       | Overrides `defaultStepMs` for this step.                                    |
| `kind`           | enum       | no       | One of `request`, `response`, `internal`, `reject`. Defaults to `request`.  |

### Per-step detail sections

The plugin looks up each step's technical detail from the markdown body. By convention each step has a heading section with anchor id `step-{id}`:

```markdown
### Step 1: Client sends initial request { #step-1 }

Headers:

\`\`\`http
POST /api
Authorization: Bearer ...
\`\`\`
```

The rendered HTML of the section (excluding the heading itself) becomes the detail panel content when that step is active.

This keeps technical content as ordinary markdown. It renders on GitHub as readable text below the diagram. The mermaid metadata stays lean.

### Full example

See `docs/examples/example-flow.md` for a complete page.

## Plugin (`mkdocs_animated_mermaid`)

### Layout

```
mkdocs-animated-mermaid/
  pyproject.toml
  README.md
  DESIGN.md
  src/
    mkdocs_animated_mermaid/
      __init__.py
      plugin.py       # mkdocs Plugin subclass
      parser.py       # mermaid block discovery + metadata extraction
      schema.py       # pydantic models for flow + step
      validator.py    # cross-reference checks
      assets/
        animated-mermaid.css
        animated-mermaid.js   # built bundle
  client/
    package.json
    tsconfig.json
    esbuild.config.mjs
    src/
      index.ts
      controller.ts
      ui/
        sidebar.ts
        controls.ts
        stepList.ts
        detailPanel.ts
      svg/
        decorate.ts
      types.ts
      styles.css
  docs/                    # mkdocs demo site
    index.md
    examples/
      example-flow.md
  mkdocs.yml               # demo site config
  tests/
    fixtures/
    test_parser.py
    test_validator.py
    test_plugin.py
```

### Entry point

```toml
[project.entry-points."mkdocs.plugins"]
animated_mermaid = "mkdocs_animated_mermaid.plugin:AnimatedMermaidPlugin"
```

Consumers register it in `mkdocs.yml`:

```yaml
plugins:
  - animated_mermaid
```

### Lifecycle

The plugin implements:

1. `on_config(config)`: append the asset paths to `extra_css` and `extra_javascript`.
2. `on_files(files, config)`: copy bundled CSS and JS into the build output.
3. `on_page_markdown(markdown, page, config, files)`: parse mermaid blocks, extract `%%` metadata, validate the schema, store the parsed flows on `page.meta["animated_mermaid"]`. Return the markdown unchanged.
4. `on_page_content(html, page, config, files)`: for each parsed flow, wrap the corresponding rendered `.mermaid` div in an `.animated-mermaid-host` wrapper and inject the sidecar `<script type="application/json">`.

### Diagram-to-flow binding

A page can have multiple flows. The plugin pairs each mermaid block with its metadata in document order. After rendering, the plugin walks the HTML, finds `.mermaid` divs in order, and attaches the matching wrapper and script tag.

### Validation

Build fails when:

- A step's `edge` does not match any edge ID in the diagram.
- A step's `highlightNodes` contains a node ID not present in the diagram.
- Step `id` values are not strictly increasing positive integers.
- Two flows on the same page share an `id`.
- Required schema fields are missing.

Error messages include the source file path and the line number of the offending mermaid block:

```
ERROR: animated_mermaid: docs/examples/example-flow.md:18
  flow "example" step 3: edge "e3" not found in diagram.
  Available edges: e1, e2, e4.
```

### Asset bundling

The TypeScript client is built externally (during plugin development) and shipped as a pre-built bundle in `src/mkdocs_animated_mermaid/assets/`. The plugin does not run a JS build at mkdocs build time.

Asset filenames include a content hash so cache invalidation is automatic when the plugin version changes.

## Client (`mkdocs-animated-mermaid` client)

### Source layout

See plugin layout above. Source under `client/src/`, output to `src/mkdocs_animated_mermaid/assets/animated-mermaid.{js,css}`.

### Bootstrap

```
1. DOMContentLoaded.
2. Locate all .animated-mermaid-host elements.
3. For each, wait for the inner SVG to exist (mermaid render).
4. Read the sibling script[type="application/json"] payload.
5. Instantiate a Controller(host, svg, payload).
```

Waiting for the SVG uses a `MutationObserver` on each host. If the SVG already exists when the script runs, the observer fires immediately on initial query.

### Controller responsibilities

Per flow:

- Owns playback state: `currentStepIndex`, `isPlaying`, `speed`, `isLooping`.
- Owns sidebar DOM.
- Listens to UI events: play, pause, jump, restart, speed cycle, loop toggle.
- Applies step state to the SVG by toggling CSS classes:
  - `g[data-id="<node>"].is-active` for highlighted nodes.
  - `g[data-id="<node>"].is-dimmed` for inactive nodes.
  - `path[id="<edge>"].is-active` for the current edge.
- Resets state on flow restart.

### Step animation

For the current step's edge:

- Read `pathElement.getTotalLength()`.
- Set `stroke-dasharray` and `stroke-dashoffset` to the length.
- Animate `stroke-dashoffset` to 0 over `stepMs` (default 1500ms / speed).
- After completion, switch `stroke-dasharray` based on `kind`: solid for request, dashed for response, dotted for internal, solid for reject.

Non-active edges have opacity 0. Only the current step's edge is visible at any given moment. This matches the SPA approach: one edge at a time, clean visual.

(Alternative considered: keep all edges visible always, only highlight the current one. Rejected because for complex flows the diagram becomes hard to read. The one-edge-at-a-time approach is clearer.)

Static GitHub render shows all edges; busy but informative. The interactive view stays clean by hiding inactive edges via CSS.

### Edge kind styling

| Kind     | Static (after animation)    | Stroke colour rule                                  |
|-|-|-|
| request  | solid                       | Source node accent colour from CSS custom property. |
| response | dashed                      | Neutral grey.                                       |
| internal | dotted                      | Source node accent colour.                          |
| reject   | solid                       | Reject red (`--am-reject`).                         |

CSS custom properties are defined in `animated-mermaid.css` with sensible defaults. Consumers override per project (see Theming).

### Controls

- Play / Pause toggle.
- Restart.
- Cycle speed: 1x / 2x / 3x.
- Loop toggle.
- Clickable step list. Click jumps and pauses.

### Keyboard shortcuts

- Space: toggle play.
- ArrowRight: next step.
- ArrowLeft: previous step.
- R: restart.

Bound only when the host or its descendants have focus.

### Detail panel

Shows the active step's:

- Title (heading).
- Summary (from metadata).
- Technical detail (HTML lifted from the matching `#step-{id}` section in the page body).

On controller init: query the page for `#step-{id}` elements, clone inner HTML, store keyed by step id. Hide the original sections in the live view via a CSS class added by the controller. Sections remain in the static HTML so GitHub readers still see the full content if the controller fails.

### Responsive behaviour

- Desktop (>= 1024px): diagram and sidebar side-by-side.
- Tablet (768 to 1024px): diagram on top, sidebar below.
- Mobile (< 768px): diagram on top, step list only, detail panel becomes a sheet.

### Theming

The controller adds no inline colours. All values come from CSS custom properties on `.animated-mermaid-host`. Consumers can override them per host or globally.

Default properties:

```css
.animated-mermaid-host {
  --am-bg: var(--md-default-bg-color, #fff);
  --am-fg: var(--md-default-fg-color, #111);
  --am-edge-default: #888;
  --am-edge-response: #78909c;
  --am-reject: #ef5350;
  --am-active-glow: rgba(102, 187, 106, 0.6);
  --am-dimmed-opacity: 0.4;
}
```

Inside `[data-md-color-scheme="slate"]` (mkdocs-material's dark scheme), these inherit from the dark theme automatically. Dark/light follows the host theme with no controller work.

## Validation (recap)

Build-time (plugin): all step refs exist, sequential ids, required fields present, unique flow ids per page.

Runtime (client): if the SVG fails to render, the host shows a fallback message and the page's `#step-{id}` sections remain visible as static content. Missing edge IDs at runtime log a console warning and skip.

## Performance

- One MutationObserver per flow host. Disconnects after the SVG attaches.
- Step state changes touch O(N) elements where N is the diagram size. Negligible for typical flows.
- Edge animation uses the Web Animations API. No `requestAnimationFrame` loops.
- Sidebar DOM built once per flow; subsequent step changes only mutate text and classes.
- No re-render of mermaid at any point.

## Demo site

The plugin repo contains a working mkdocs demo site under `docs/` that exercises the plugin with real flows. The demo serves three purposes:

1. Visual smoke test. Run `mkdocs serve` to see flows working.
2. Documentation. The site is the plugin's published docs (eventually at e.g. `jasonmadigan.github.io/mkdocs-animated-mermaid`).
3. Dogfood content. The initial flows come from MCP Gateway and live in `docs/examples/`. They are real, non-trivial diagrams, not Hello World.

## Implementation plan

Five phases, each testable in isolation.

### Phase 1: plugin skeleton + metadata parsing

- Plugin scaffolding (pyproject, entry point).
- `parser.py`: walk markdown, find mermaid fences, extract `%%` lines.
- `schema.py`: pydantic models for `Flow` and `Step`.
- `validator.py`: cross-reference checks.
- Tests: parser unit tests, schema unit tests, validator unit tests with golden fixtures.
- `on_page_markdown` integrates parsing into the mkdocs lifecycle.

Acceptance: `pytest` green. A test page with one valid and one invalid flow: valid passes, invalid fails with the expected error message.

### Phase 2: HTML injection + asset bundling

- `on_page_content` wraps mermaid divs in `.animated-mermaid-host` and injects sidecar `<script>` tags.
- `on_files` ships placeholder CSS/JS into the build output.
- `on_config` registers them in `extra_css` / `extra_javascript`.
- Placeholder JS logs `[animated-mermaid] flow loaded: <id>` per flow.

Acceptance: `mkdocs serve` shows mermaid diagrams as normal; console logs flow IDs.

### Phase 3: client bootstrap + basic playback

- Client locates hosts, reads JSON, waits for SVG.
- Builds basic sidebar with step list and play/pause.
- Implements playback state machine.
- Highlights current edge by toggling a CSS class on `path[id]`.

Acceptance: clicking play on a demo page steps through the diagram with one edge visible at a time.

### Phase 4: full UI parity

- Speed cycling, loop toggle, restart, keyboard shortcuts.
- Detail panel sourced from `#step-{id}` sections.
- Node dim and active states.
- Edge draw-in animation via Web Animations API.
- Edge kind styling.
- Responsive layout.
- Theming via CSS custom properties; verify dark/light works under mkdocs-material.

Acceptance: side-by-side comparison against the existing React Flow SPA. All interactions and visuals match closely (does not need to be pixel-identical).

### Phase 5: polish + release prep

- README with install instructions, quickstart, schema reference.
- CI: ruff, pytest, esbuild check, mkdocs build of the demo site.
- Versioning and changelog.
- First tag (e.g. v0.1.0).
- Decide on PyPI publishing (probably yes once it's working; for now consumers install via git ref).

Acceptance: another mkdocs project can install the plugin from a git ref, register it, and use it on their own diagrams.

## Deferred from v0.1.0

Things that shipped unfinished and are deliberately punted. Pick up in a follow-up.

### Live browser smoke test

Client behaviour is covered by jsdom unit tests (16 playback, 7 controller). The emitted HTML (host wrapper, sidecar JSON, asset paths) is verified by the plugin tests. The bit that has not run is a real browser loading a real `mkdocs serve` and exercising the playback UI.

Blocker: this machine's Chromium binaries are missing system libs (`libatk-1.0.so.0` and friends), so Playwright and Chrome DevTools MCP cannot drive a real browser without a full Chrome install at `/opt/google/chrome/chrome`.

Action: run `mkdocs serve` manually on a host with a working browser before announcing the release widely.

### PyPI publishing

`release.yml` builds wheels and sdists on tag push but does not publish. One `pypa/gh-action-pypi-publish` step away once trusted publisher is configured on the PyPI side.

### GitHub Release object

Tagging is git-only. Add `softprops/action-gh-release` (or a `gh release create` step) to `release.yml` to automate the Release object. Worth doing once release notes per version settle into a shape.

### Dependabot backlog

`.github/dependabot.yml` opened nine PRs straight away. Major-version bumps untriaged: esbuild 0.28, vitest 4, jsdom 29, types/node 25, others. `vitest@4.1.6` fails CI as expected for a major. Triage manually.

### Mypy type-ignore on `mkdocs.plugins.BasePlugin`

The installed `mkdocs` package's plugin base class is untyped, so `plugin.py` carries `# type: ignore[type-arg,no-untyped-call]`. Remove once upstream `mkdocs` types its plugin base.

## Risks and open questions

### Risk: mermaid SVG ID stability across versions

Plugin and client assume mermaid v11.6+ behaviour: nodes get `data-id`, edges get `id="<userEdgeId>"`. A mermaid major bump may break this. Mitigations:

- Pin a tested mermaid version in the demo `mkdocs.yml`.
- Snapshot-test the rendered SVG for one representative flow in CI.
- Document the supported mermaid version range in README.

### Risk: mkdocs-material's mermaid setup may interfere

`pymdownx.superfences` writes mermaid source into a `.mermaid` div and lets mermaid.js render it. Our injection happens server-side, so it runs before mermaid renders. The client coordinates with mermaid via MutationObserver. Tested approach but worth validating early in phase 2.

### Risk: comments inside mermaid blocks break some renderers

mermaid v10+ and GitHub's renderer strip `%%` comments cleanly. Pre-v10 had bugs with inline comments. We require >= v11.6 anyway for edge IDs, so this is a non-issue for supported versions.

### Open: multiple edges between the same pair of nodes

In flows with bidirectional ext_proc-style exchanges, the same two nodes can have many edges in both directions. Mermaid renders these as separate curved paths, but they may visually overlap on the static render. Options if it looks bad:

a. Insert dummy intermediate nodes per round-trip.
b. Use `elk` renderer for better edge routing.
c. Accept overlap on the static GH render, since the interactive view shows one edge at a time.

Lean towards (c). Confirm during phase 5.

### Open: sequence diagram support

Deferred. Once flowcharts are working, evaluate. Targeting per-message animation in sequenceDiagram is harder because mermaid does not expose per-message IDs.

### Open: snapshot or visual regression testing for the client

The interactive layer is the kind of thing that breaks subtly. Worth investing in a playwright test that loads one flow page, steps through it, and asserts visual snapshots. Defer to phase 4 or 5.

## What this does not change

- mermaid.js. We do not patch or fork it.
- mkdocs-material. We add CSS and JS that live alongside the theme, scoped under `.animated-mermaid-host`.
- Existing static mermaid diagrams. The plugin only activates when `%% flow:` metadata is present.

## References

- mermaid usage docs: <https://mermaid.js.org/config/usage.html>
- mermaid edge IDs (v11.6 PR): <https://github.com/mermaid-js/mermaid/pull/6136>
- mermaid syntax reference: <https://mermaid.js.org/intro/syntax-reference.html>
- mkdocs-material diagrams reference: <https://squidfunk.github.io/mkdocs-material/reference/diagrams/>
- Original SPA (the system this replaces): `github.com/Kuadrant/mcp-gateway` branch `docs/flow-visualiser`, path `docs/flow-visualiser/`.
- Original SPA spec: `docs/superpowers/specs/2026-05-15-flow-visualiser-design.md` in the same branch.
