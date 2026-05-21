# mkdocs-animated-mermaid

An mkdocs plugin that turns mermaid flowcharts into step-through animated diagrams.

Step metadata lives inside the mermaid block as `%%` comments, so the source still renders as a normal mermaid diagram on GitHub, in IDEs, and anywhere else mermaid is supported.

## What you get

- Step-by-step playback for flowcharts (play, pause, restart, prev, next, speed, loop).
- Three-zone layout: diagram area, right panel (detail + step list), bottom bar with horizontal timeline and playback controls.
- Progress dot row and kind-coloured step badges. Edge type legend in the bottom bar.
- Edge draw-in animation via the Web Animations API, with kind-based styling (dashed for response, dotted for internal, red for reject).
- One source of truth: a mermaid block with embedded YAML metadata.
- Detail panel per step, sourced from `#step-{id}` markdown sections on the same page.
- Theming via CSS custom properties. Works with mkdocs-material light and dark.
- Build-time validation: missing edge IDs, missing nodes, duplicate flow IDs, schema errors all fail the build with a line number.

## Installation

```bash
pip install git+https://github.com/jasonmadigan/mkdocs-animated-mermaid
```

Register the plugin in `mkdocs.yml`:

```yaml
plugins:
  - animated_mermaid

markdown_extensions:
  - attr_list
  - md_in_html
  - pymdownx.superfences:
      custom_fences:
        - name: mermaid
          class: mermaid
          format: !!python/name:pymdownx.superfences.fence_code_format
```

`attr_list` is required so per-step detail headings get `id="step-N"` anchors.

## Authoring a flow

A flow is a mermaid `flowchart` with user-assigned edge IDs (mermaid >= 11.6) and a `%% flow:` YAML block. Per-step detail lives in markdown sections below the diagram.

````markdown
```mermaid
flowchart LR
%% flow:
%%   id: example
%%   title: Example
%%   description: Client to server round trip.
%%   defaultStepMs: 1500
%%   steps:
%%     - id: 1
%%       edge: e1
%%       kind: request
%%       title: Client requests
%%       summary: Client sends a request.
%%     - id: 2
%%       edge: e2
%%       kind: response
%%       title: Server responds
%%       summary: Server returns a result.
    client[Client]
    server[Server]
    client e1@--> server
    server e2@-.-> client
```

### Step 1: Client requests { #step-1 }

```http
POST /api
Authorization: Bearer ...
```

### Step 2: Server responds { #step-2 }

```http
HTTP 200
Content-Type: application/json
```
````

On GitHub: a normal mermaid diagram with the detail rendered as headings beneath it.

On a site using this plugin: the diagram is wrapped in a host element with a three-zone layout (diagram, right panel, bottom bar) and playback controls. Step detail is populated from the `#step-{id}` sections.

## Schema reference

A flow block has one top-level key, `flow`. The plugin parses the YAML out of `%%` lines and validates it.

### Flow

| Field           | Type    | Required | Description                                    |
|-|-|-|-|
| `id`            | string  | yes      | URL-safe slug. Unique on the page.             |
| `title`         | string  | yes      | Sidebar header.                                |
| `description`   | string  | no       | One-line description.                          |
| `defaultStepMs` | integer | no       | Default per-step duration (ms). Default 1500. |
| `steps`         | list    | yes      | Ordered list of step objects.                  |

### Step

| Field            | Type         | Required | Description                                                            |
|-|-|-|-|
| `id`             | integer      | yes      | 1-based. Strictly sequential.                                          |
| `edge`           | string       | yes      | Matches an edge ID declared with `src eN@--> dst`.                     |
| `title`          | string       | yes      | Shown in the step list.                                                |
| `summary`        | string       | yes      | One or two sentences. Plain text.                                      |
| `detailRef`      | string       | no       | Anchor id of the detail section. Defaults to `step-{id}`.              |
| `highlightNodes` | list[string] | no       | Node IDs to light up alongside the edge endpoints.                     |
| `stepMs`         | integer      | no       | Overrides `defaultStepMs` for this step.                               |
| `kind`           | enum         | no       | One of `request`, `response`, `internal`, `reject`. Defaults `request`. |

`kind` drives edge styling: `response` is dashed, `internal` is dotted, `reject` paints the edge red.

## Theming

The plugin ships generic colours. Consumers override them with CSS custom properties on `.animated-mermaid-host`:

```css
.animated-mermaid-host {
  --am-bg: #ffffff;
  --am-fg: #1f2937;
  --am-muted: #6b7280;
  --am-border: #e5e7eb;
  --am-surface: #f3f4f6;
  --am-accent: #7c4dff;
  --am-edge-default: #9ca3af;
  --am-edge-response: #78909c;
  --am-edge-internal: #b39ddb;
  --am-edge-reject: #ef5350;
  --am-active-glow: rgba(102, 187, 106, 0.55);
  --am-dimmed-opacity: 0.25;
  --am-step-num-bg: var(--am-accent);
  --am-step-num-fg: #ffffff;
}
```

The light theme defaults inherit from mkdocs-material variables where available (e.g. `--md-default-bg-color`). Inside `[data-md-color-scheme="slate"]` the same properties can be overridden separately for dark mode. The demo site (`docs/stylesheets/animated-mermaid-demo.css`) shows the pattern.

## Keyboard shortcuts

Bound when the host or one of its descendants has focus:

- `Space`: toggle play.
- `ArrowRight`: next step.
- `ArrowLeft`: previous step.
- `R`: restart.
- `L`: toggle loop.

## How it works

Three layers.

1. **Source**: a mermaid block with `%%` metadata. mermaid strips the `%%` lines before rendering, so the static diagram is unchanged.
2. **Plugin** (Python, build time): parses the metadata, validates it, and wraps the rendered mermaid node in a host `<div>` with a sidecar `<script type="application/json">` payload containing the flow definition and mermaid source.
3. **Client** (TypeScript, runtime): owns mermaid rendering, then builds a three-zone layout (diagram area, right panel with detail and step list, bottom bar with timeline and controls) and animates edges through the Web Animations API.

The client renders the diagram via mermaid.js and decorates the resulting SVG.

For the full design see [DESIGN.md](./DESIGN.md).

## Development

If you have `make` (and bash), the canonical dev loop is:

```bash
make setup   # create .venv, install plugin (dev extras), install client deps, build client
make dev     # esbuild --watch + mkdocs serve, hot reload on both Python and client changes
make test    # pytest + vitest
make build   # full client + docs build
make help    # list targets
```

Raw commands (for environments without make):

Python:

```bash
python -m venv .venv
.venv/bin/pip install -e ".[dev]"
.venv/bin/pytest
.venv/bin/ruff check src tests
.venv/bin/mypy src
.venv/bin/mkdocs serve
```

Client (TypeScript bundle):

```bash
cd client
npm install
npm run typecheck
npm test
npm run build       # one-shot build
npm run watch       # rebuild on change
```

`npm run build` writes the bundled JS and CSS into `src/mkdocs_animated_mermaid/assets/`. Those files are gitignored; the wheel build re-runs the client build first (see the release workflow).

## Constraints

- Requires mermaid >= 11.6 for user-assigned edge IDs.
- Requires `pymdownx.superfences` with mermaid `custom_fences`.
- Tested with mkdocs-material >= 9.5.

## Licence

MIT. See [LICENSE](./LICENSE).
