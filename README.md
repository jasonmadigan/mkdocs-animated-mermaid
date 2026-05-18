# mkdocs-animated-mermaid

An mkdocs plugin that turns mermaid flowcharts into step-through animated diagrams. Step metadata lives inside the mermaid block as comments, so the source still renders as a normal mermaid diagram on GitHub and anywhere else.

Status: design only, no implementation yet. See [DESIGN.md](./DESIGN.md).

## What you get

- Animated step-through playback for mermaid flowcharts.
- Play / pause / restart / speed / loop, plus a clickable step list and detail panel.
- One source of truth: mermaid block with embedded YAML metadata in `%%` comments.
- Works inside mkdocs-material's existing mermaid pipeline. No fork, no replacement.
- The diagram source remains valid mermaid, so it renders statically on GitHub.

## How it works

```mermaid
flowchart LR
%% flow:
%%   id: example
%%   title: Example
%%   steps:
%%     - id: 1
%%       edge: e1
%%       title: Request
%%       summary: Client makes a request.
%%     - id: 2
%%       edge: e2
%%       kind: response
%%       title: Response
%%       summary: Server replies.
    client[Client]
    server[Server]
    client e1@--> server
    server e2@-.-> client
```

On GitHub: a normal mermaid flowchart.

On a docs site using this plugin: the same diagram, with playback controls, step navigation, and a detail panel. One edge animates at a time, in step order.

## Quickstart (when implemented)

```bash
pip install git+https://github.com/jasonmadigan/mkdocs-animated-mermaid
```

```yaml
# mkdocs.yml
plugins:
  - animated_mermaid
```

Then write flows as shown above. See `docs/examples/` for full examples.

## Design

The full design document is in [DESIGN.md](./DESIGN.md). It covers the source format, plugin lifecycle, client behaviour, validation rules, and implementation plan.

## Project layout

```
src/mkdocs_animated_mermaid/   # Python plugin source
client/                        # TypeScript client source
docs/                          # demo site (also serves as project docs)
tests/                         # pytest suite
DESIGN.md                      # comprehensive design
README.md                      # this file
```

## Development

Not started yet. Implementation plan is in [DESIGN.md](./DESIGN.md) under "Implementation plan".

## Licence

TBD.
