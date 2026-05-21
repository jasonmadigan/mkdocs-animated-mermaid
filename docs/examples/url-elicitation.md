---
title: URL Token Elicitation
hide:
  - navigation
  - toc
---

```mermaid
flowchart LR
%% flow:
%%   id: url-elicitation
%%   title: URL Token Elicitation
%%   description: Per-user token collection via URL elicitation when a tool call requires authentication.
%%   steps:
%%     - id: 1
%%       edge: e1
%%       kind: request
%%       title: Client calls tools/call
%%       summary: Client sends a tool call with no auth token.
%%     - id: 2
%%       edge: e2
%%       kind: request
%%       title: Envoy calls Router via ext_proc
%%       summary: Envoy invokes the Router as an external processor to evaluate the request.
%%     - id: 3
%%       edge: e3
%%       kind: internal
%%       title: Router detects no token
%%       summary: Router parses the request, finds no auth header, and checks the session cache. No token cached.
%%     - id: 4
%%       edge: e4
%%       kind: request
%%       title: Router routes to Broker elicitation endpoint
%%       summary: Router sets authority override to the Broker's elicitation endpoint. Envoy routes accordingly.
%%     - id: 5
%%       edge: e5
%%       kind: reject
%%       title: Broker returns elicitation error
%%       summary: Broker builds a token page URL and returns a JSON-RPC -32042 error with the URL for token collection.
%%     - id: 6
%%       edge: e6
%%       kind: request
%%       title: Client shows URL to user
%%       summary: Client presents the token URL and asks for consent. User opens the link in a browser.
%%     - id: 7
%%       edge: e7
%%       kind: request
%%       title: Browser loads token page via Envoy
%%       summary: Browser request hits Envoy, which routes to the Broker's token page endpoint.
%%     - id: 8
%%       edge: e8
%%       kind: response
%%       title: Broker serves token form
%%       summary: Broker renders an HTML form showing which server needs a token.
%%     - id: 9
%%       edge: e9
%%       kind: request
%%       title: User submits token
%%       summary: User enters their PAT and submits the form. Request goes through Envoy to the Broker.
%%     - id: 10
%%       edge: e10
%%       kind: internal
%%       title: Broker stores token in cache
%%       summary: Broker validates the submission, encrypts the token, and stores it in the session cache.
%%     - id: 11
%%       edge: e11
%%       kind: response
%%       title: Broker confirms success
%%       summary: Broker returns a success page. User closes the browser.
%%     - id: 12
%%       edge: e12
%%       kind: request
%%       title: Client retries tools/call
%%       summary: Client sends the same tool call again.
%%     - id: 13
%%       edge: e13
%%       kind: internal
%%       title: Router finds cached token
%%       summary: Router checks the session cache, finds the token, and injects it into the Authorization header.
%%     - id: 14
%%       edge: e14
%%       kind: response
%%       title: Upstream returns tool result
%%       summary: Request routed through Envoy to the upstream MCP server. Token validates, result returned.
    subgraph client-side [Client]
        client[MCP Client]
        user[User/Browser]
    end

    subgraph gateway [MCP Gateway]
        envoy[Envoy]
        router[Router]
        broker[Broker]
        cache[Session Cache]
    end

    subgraph backend [Backend]
        upstream[Upstream MCP Server]
    end

    client e1@--> envoy
    envoy e2@--> router
    router e3@-.-> cache
    router e4@--> broker
    broker e5@-.-> client
    client e6@--> user
    user e7@--> envoy
    broker e8@-.-> user
    user e9@--> envoy
    broker e10@-.-> cache
    broker e11@-.-> user
    client e12@--> envoy
    router e13@-.-> cache
    router e14@--> upstream
```

### Step 1: Client calls tools/call { #step-1 }

```http
POST /mcp
mcp-session-id: <session-id>

{
  "jsonrpc": "2.0",
  "method": "tools/call",
  "params": { "name": "github_get_me" },
  "id": 1
}
```

### Step 2: Envoy calls Router via ext_proc { #step-2 }

```
Envoy HTTP filter chain invokes
Router as external processor.
Router identifies method: tools/call
```

### Step 3: Router detects no token { #step-3 }

```
No Authorization header present.
Session cache lookup: MISS
Token URL elicitation configured -- trigger it.
```

### Step 4: Router routes to Broker elicitation endpoint { #step-4 }

```
Router sets :authority override to
Broker's elicitation endpoint.
Envoy routes the request accordingly.
```

### Step 5: Broker returns elicitation error { #step-5 }

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "error": {
    "code": -32042,
    "message": "URL elicitation required",
    "data": {
      "elicitations": [{
        "mode": "url",
        "url": "https://<host>/tokens?elicitation_id=<uuid>"
      }]
    }
  }
}
```

### Step 6: Client shows URL to user { #step-6 }

```
Client presents the URL and asks for consent.
User opens the link in a browser.
```

### Step 7: Browser loads token page via Envoy { #step-7 }

```
GET /tokens?elicitation_id=<uuid>

Browser request hits Envoy,
routed to Broker's token endpoint.
```

### Step 8: Broker serves token form { #step-8 }

```
Broker renders an HTML form.
User sees which server needs a token.
```

### Step 9: User submits token { #step-9 }

```http
POST /tokens

elicitation_id=<uuid>
token=ghp_xxxxxxxxxxxxx
```

### Step 10: Broker stores token in cache { #step-10 }

```
Broker validates the submission.
Token encrypted and stored in session cache.
Elicitation ID invalidated.
```

### Step 11: Broker confirms success { #step-11 }

```
HTTP 200 -- success page rendered.
User closes the browser.
```

### Step 12: Client retries tools/call { #step-12 }

```http
POST /mcp
mcp-session-id: <session-id>

{
  "jsonrpc": "2.0",
  "method": "tools/call",
  "params": { "name": "github_get_me" },
  "id": 2
}
```

### Step 13: Router finds cached token { #step-13 }

```
Cache lookup: HIT
Token injected into Authorization header.
Request routed to upstream server.
```

### Step 14: Upstream returns tool result { #step-14 }

```json
{
  "jsonrpc": "2.0",
  "result": {
    "content": [{
      "type": "text",
      "text": "{ \"login\": \"octocat\" }"
    }]
  },
  "id": 2
}
```
