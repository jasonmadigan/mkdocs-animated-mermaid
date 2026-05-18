---
title: Tools/Call Flow
---

# Tools/Call

How a client invokes a tool on a specific MCP server. The flow includes the lazy-init hairpin: the first call to a server triggers an internal initialize through Envoy so policies on the server's HTTPRoute are enforced. The session is then cached for subsequent calls.

This is the most complex flow. Note the hairpin re-entry through Envoy at step 4.

```mermaid
flowchart LR
%% flow:
%%   id: tools-call
%%   title: Tools/Call
%%   description: Client calls a tool on a specific MCP server, including lazy-init hairpin.
%%   defaultStepMs: 1500
%%   steps:
%%     - id: 1
%%       edge: e1
%%       kind: request
%%       title: Client calls tools/call
%%       summary: Client calls a specific tool using its prefixed name.
%%     - id: 2
%%       edge: e2
%%       kind: request
%%       title: Envoy calls Router via ext_proc
%%       summary: Router parses the JSON-RPC body and extracts the server prefix to determine the target backend.
%%     - id: 3
%%       edge: e3
%%       kind: internal
%%       title: Router checks session cache
%%       summary: Router looks up the cache for an existing backend session. Miss on first call.
%%     - id: 4
%%       edge: e4
%%       kind: request
%%       title: Router hairpins an initialize through Envoy
%%       summary: With no cached backend session, Router sends an internal initialize back through Envoy to enforce HTTPRoute policies.
%%     - id: 5
%%       edge: e5
%%       kind: request
%%       title: Envoy routes initialize to Server 1
%%       summary: Router processes the hairpinned request and sets :authority to the target server.
%%     - id: 6
%%       edge: e6
%%       kind: response
%%       title: Server 1 returns init OK
%%       summary: Server 1 responds with capabilities and a backend session id.
%%     - id: 7
%%       edge: e7
%%       kind: internal
%%       title: Router stores backend session
%%       summary: Router caches the backend session id keyed by gateway session and server name.
%%     - id: 8
%%       edge: e8
%%       kind: response
%%       title: Router sets authority and headers
%%       summary: Router returns the ext_proc response for the original tools/call. Broker is bypassed entirely.
%%     - id: 9
%%       edge: e9
%%       kind: request
%%       title: Envoy routes tools/call to Server 1
%%       summary: Envoy routes directly to Server 1 based on :authority. Broker is not involved.
%%     - id: 10
%%       edge: e10
%%       kind: response
%%       title: Server 1 returns tool result
%%       summary: Server 1 executes the tool and returns the result via Envoy.
    client[Client]
    envoy[Envoy]
    router[Router]
    cache[Cache]
    server1[Server 1]

    client e1@--> envoy
    envoy e2@--> router
    router e3@-.-> cache
    router e4@--> envoy
    envoy e5@--> server1
    server1 e6@-.-> router
    router e7@-.-> cache
    router e8@-.-> envoy
    envoy e9@--> server1
    server1 e10@-.-> client
```

### Step 1: Client calls tools/call { #step-1 }

```http
POST /mcp
mcp-session-id: <gateway-session-id>

{
  "jsonrpc": "2.0",
  "method": "tools/call",
  "params": {
    "name": "server1_greet",
    "arguments": { "name": "world" }
  },
  "id": 3
}
```

### Step 2: Envoy calls Router via ext_proc { #step-2 }

```
Router parses JSON-RPC body:
  method: tools/call
  tool: server1_greet

Extracts server prefix "server1"
to determine target backend.
```

### Step 3: Router checks session cache { #step-3 }

```
Cache key:
  gateway-session-id + server-name

Lookup: GET session for
  (gateway-sid, "server1")

Result: MISS (no backend session yet)
```

### Step 4: Router hairpins an initialize through Envoy { #step-4 }

```
Router calls InitForClient() which
creates an HTTP client targeting:
  http://MCPGatewayInternalHostname/mcp

Headers set:
  mcp-init-host: server1.<host>
  x-api-key: <router-api-key>

This request re-enters Envoy and
goes through ext_proc again.
```

### Step 5: Envoy routes initialize to Server 1 { #step-5 }

```
Hairpin ext_proc processing:
  Router sees mcp-init-host header
  Unsets mcp-init-host
  Sets :authority to server1.<host>

Envoy routes to Server 1 via
its HTTPRoute.

POST /mcp
  {"jsonrpc":"2.0","method":"initialize",...}
```

### Step 6: Server 1 returns init OK { #step-6 }

```
HTTP 200
mcp-session-id: <backend-session-id>

Response received by the internal
HTTP client in the Router.

Backend confirms protocol version
and capabilities.
```

### Step 7: Router stores backend session { #step-7 }

```
Cache STORE:
  key: (gateway-sid, "server1")
  value: <backend-session-id>

Future tools/call requests to server1
will find this session and skip
the hairpin initialize.
```

### Step 8: Router sets authority and headers { #step-8 }

```
ext_proc response sets:
  :authority: server1.<host>
  :path: /mcp
  mcp-session-id: <backend-session-id>
  x-mcp-tool: greet
  x-mcp-method: tools/call

Body modified:
  "server1_greet" -> "greet"
  (prefix stripped)

Broker is NOT involved in tools/call.
```

### Step 9: Envoy routes tools/call to Server 1 { #step-9 }

```
Envoy routing decision:
  :authority = server1.<host>
  Routes to Server 1 HTTPRoute

POST /mcp
mcp-session-id: <backend-session-id>

{
  "jsonrpc": "2.0",
  "method": "tools/call",
  "params": {
    "name": "greet",
    "arguments": { "name": "world" }
  },
  "id": 3
}
```

### Step 10: Server 1 returns tool result { #step-10 }

```json
{
  "jsonrpc": "2.0",
  "result": {
    "content": [
      {
        "type": "text",
        "text": "Hello, world!"
      }
    ]
  },
  "id": 3
}
```
