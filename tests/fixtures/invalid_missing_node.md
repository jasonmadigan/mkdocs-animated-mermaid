---
title: Invalid - Missing Highlight Node
---

# Invalid: Missing Highlight Node

```mermaid
flowchart LR
%% flow:
%%   id: missing-node
%%   title: Missing Node
%%   steps:
%%     - id: 1
%%       edge: e1
%%       title: First
%%       summary: References a node that is not in the diagram.
%%       highlightNodes:
%%         - ghost
    a[A]
    b[B]
    a e1@--> b
```
