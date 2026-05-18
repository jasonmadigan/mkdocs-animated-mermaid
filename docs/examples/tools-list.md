---
title: Tools/List Flow
---

# Tools/List

How a client retrieves the aggregated tool list from all registered MCP servers. The request reaches the Broker, which assembles tools from all upstream servers and returns them prefixed by server name.

```mermaid
flowchart LR
%% flow:
%%   id: tools-list
%%   title: Tools/List
%%   description: Client retrieves the aggregated tool list from all registered MCP servers.
%%   defaultStepMs: 1500
%%   steps:
%%     - id: 1
%%       edge: e1
%%       kind: request
%%       title: Client requests tools/list
%%       summary: Client requests the aggregated list of tools from all registered MCP servers.
%%     - id: 2
%%       edge: e2
%%       kind: request
%%       title: Envoy calls Router via ext_proc
%%       summary: Envoy invokes the Router to inspect the request.
%%     - id: 3
%%       edge: e3
%%       kind: response
%%       title: Router sets method header
%%       summary: Router sets x-mcp-method. No authority override; the Broker is the default backend.
%%     - id: 4
%%       edge: e4
%%       kind: request
%%       title: Envoy routes to Broker
%%       summary: Broker assembles the aggregated tool list from all connected upstream MCP servers.
%%     - id: 5
%%       edge: e5
%%       kind: response
%%       title: Broker returns aggregated tools
%%       summary: Client receives the combined tool list, with each tool prefixed by its server name.
    client[Client]
    envoy[Envoy]
    router[Router]
    broker[Broker]

    client e1@--> envoy
    envoy e2@--> router
    router e3@-.-> envoy
    envoy e4@--> broker
    broker e5@-.-> client
```

### Step 1: Client requests tools/list { #step-1 }

```http
POST /mcp
mcp-session-id: <gateway-session-id>

{
  "jsonrpc": "2.0",
  "method": "tools/list",
  "id": 2
}
```

### Step 2: Envoy calls Router via ext_proc { #step-2 }

```
Router parses JSON-RPC body.
method: tools/list

Sets x-mcp-method header for
downstream policy evaluation.
```

### Step 3: Router sets method header { #step-3 }

```
ext_proc response sets:
  x-mcp-method: tools/list

No :authority override.
Envoy routes to default backend (Broker).
```

### Step 4: Envoy routes to Broker { #step-4 }

```
Broker aggregates tools from all
registered upstream MCP servers.

Each tool is prefixed with the
server name: server1_greet, server2_hello

Filtering applied via:
  - x-authorised-tools header (signed)
  - x-mcp-virtualserver header (client)
```

### Step 5: Broker returns aggregated tools { #step-5 }

```http
HTTP 200

{
  "jsonrpc": "2.0",
  "result": {
    "tools": [
      { "name": "server1_greet", ... },
      { "name": "server1_time", ... },
      { "name": "server2_hello_world", ... }
    ]
  },
  "id": 2
}
```
