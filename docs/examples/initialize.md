---
title: Initialize Flow
---

# Initialize

How a client opens a session with the MCP Gateway. The client sends an `initialize` request, the gateway processes it through Envoy and the Router, and the Broker responds with capabilities and a session id.

```mermaid
flowchart LR
%% flow:
%%   id: initialize
%%   title: Initialize
%%   description: Client opens an MCP session with the gateway.
%%   defaultStepMs: 1500
%%   steps:
%%     - id: 1
%%       edge: e1
%%       kind: request
%%       title: Client sends POST /mcp init
%%       summary: Client sends an initialize request to the Envoy proxy.
%%     - id: 2
%%       edge: e2
%%       kind: request
%%       title: Envoy calls Router via ext_proc
%%       summary: Envoy invokes the Router over gRPC ext_proc to inspect the request and set routing headers.
%%     - id: 3
%%       edge: e3
%%       kind: response
%%       title: Router sets method header
%%       summary: Router identifies the method as initialize. No authority override is needed; Broker is the default backend for /mcp.
%%     - id: 4
%%       edge: e4
%%       kind: request
%%       title: Envoy routes to Broker
%%       summary: Envoy routes the request to the Broker, the default backend for /mcp.
%%     - id: 5
%%       edge: e5
%%       kind: response
%%       title: Broker returns capabilities and session id
%%       summary: Broker responds with capabilities and a gateway session id. The client must include this id in subsequent requests.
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

### Step 1: Client sends POST /mcp init { #step-1 }

```http
POST /mcp
Content-Type: application/json

{
  "jsonrpc": "2.0",
  "method": "initialize",
  "params": {
    "protocolVersion": "2025-03-26",
    "capabilities": {},
    "clientInfo": { "name": "my-client", "version": "1.0" }
  },
  "id": 1
}
```

### Step 2: Envoy calls Router via ext_proc { #step-2 }

```
Envoy ext_proc ProcessingRequest
Phase: request_headers + request_body

Router parses the JSON-RPC body to
determine method type (initialize).
```

### Step 3: Router sets method header { #step-3 }

```
ext_proc response sets:
  x-mcp-method: initialize

No :authority override.
Envoy routes to default backend (Broker).
```

### Step 4: Envoy routes to Broker { #step-4 }

```
Envoy routing decision:
  No :authority override from Router
  Default backend for /mcp = Broker

Broker receives the initialize request.
```

### Step 5: Broker returns capabilities and session id { #step-5 }

```http
HTTP 200
mcp-session-id: <gateway-session-id>

{
  "jsonrpc": "2.0",
  "result": {
    "protocolVersion": "2025-03-26",
    "capabilities": {
      "tools": { "listChanged": true }
    },
    "serverInfo": {
      "name": "mcp-gateway",
      "version": "0.6.0"
    }
  },
  "id": 1
}
```
