---
title: Invalid - Missing Edge
---

# Invalid: Missing Edge

The step references an edge id that does not exist in the diagram.

```mermaid
flowchart LR
%% flow:
%%   id: missing-edge
%%   title: Missing Edge
%%   steps:
%%     - id: 1
%%       edge: e1
%%       title: First
%%       summary: First step.
%%     - id: 2
%%       edge: eX
%%       title: Bad
%%       summary: This edge id does not exist.
    a[A]
    b[B]
    a e1@--> b
```
