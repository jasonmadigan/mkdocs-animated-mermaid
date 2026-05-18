---
title: Valid Flow
---

# Valid Flow

A minimal flow used by parser, schema and plugin tests.

```mermaid
flowchart LR
%% flow:
%%   id: valid
%%   title: Valid Flow
%%   description: A minimal valid flow.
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

Detail body for step 1.

### Step 2: Server responds { #step-2 }

Detail body for step 2.
