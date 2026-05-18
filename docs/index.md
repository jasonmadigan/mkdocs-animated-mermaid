# mkdocs-animated-mermaid

An mkdocs plugin that turns mermaid flowcharts into step-through animated diagrams. Step metadata lives inside the mermaid block as comments, so the source still renders as a normal mermaid diagram on GitHub and anywhere else.

> **Status**: design only. No implementation yet. See [Design](design.md).

## Try it

See the [Initialize example](examples/initialize.md) for a full flow with five steps. Once the plugin is implemented, that page will play the flow step-by-step with animated edges and a step-by-step detail panel. For now, it renders as a normal mermaid diagram with the step detail listed below.

## Why

Mermaid is the de facto standard for diagrams in markdown. It renders on GitHub, in IDEs, on docs sites. It does not support step-through animation.

You could build a bespoke SPA to animate a flow, but then your diagram source is React code, not mermaid. You lose static rendering everywhere except your custom app.

This plugin keeps the diagram as a normal mermaid block. Step metadata for the interactive layer lives inside the block as comments (which mermaid strips before rendering). On a docs site that has the plugin, you get the interactive view. Anywhere else, you get the static diagram.

## How it looks

The source:

````markdown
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
````

Renders as:

```mermaid
flowchart LR
    client[Client]
    server[Server]
    client e1@--> server
    server e2@-.-> client
```

(With the plugin installed, the same source would be wrapped in a host element with a playback sidebar.)
