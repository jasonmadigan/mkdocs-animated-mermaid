---
title: Auth (OAuth) Flow
hide:
  - navigation
  - toc
---

```mermaid
flowchart LR
%% flow:
%%   id: auth
%%   title: Auth (OAuth)
%%   description: Full OAuth flow including 401 challenge and authenticated retry.
%%   steps:
%%     - id: 1
%%       edge: e1
%%       kind: request
%%       title: Client sends init without auth
%%       summary: Client sends an initialize request without authentication credentials.
%%     - id: 2
%%       edge: e2
%%       kind: request
%%       title: Envoy calls Router via ext_proc
%%       summary: Router sets method headers. No authority override.
%%     - id: 3
%%       edge: e3
%%       kind: request
%%       title: WASM filter consults Authorino
%%       summary: Envoy invokes the WASM filter which calls Authorino to evaluate the AuthPolicy.
%%     - id: 4
%%       edge: e4
%%       kind: internal
%%       title: Authorino evaluates policy
%%       summary: Authorino checks JWT presence and validity. No token present.
%%     - id: 5
%%       edge: e5
%%       kind: reject
%%       title: Authorino returns 401 with resource_metadata
%%       summary: Authorino rejects the request with a 401 containing a resource_metadata URL pointing to OAuth configuration.
%%     - id: 6
%%       edge: e6
%%       kind: request
%%       title: Client follows .well-known
%%       summary: Client follows the resource_metadata URL to discover OAuth configuration.
%%     - id: 7
%%       edge: e7
%%       kind: request
%%       title: Envoy routes well-known to Broker
%%       summary: Envoy routes the .well-known request to the Broker, which serves the OAuth resource metadata.
%%     - id: 8
%%       edge: e8
%%       kind: response
%%       title: Broker returns auth metadata
%%       summary: Broker responds with OAuth server details so the client knows where to authenticate.
%%     - id: 9
%%       edge: e9
%%       kind: request
%%       title: Client registers and authenticates
%%       summary: Client performs dynamic client registration and authenticates with the OAuth server.
%%     - id: 10
%%       edge: e10
%%       kind: response
%%       title: Auth server issues access token
%%       summary: Auth server issues a JWT access token to the client.
%%     - id: 11
%%       edge: e11
%%       kind: request
%%       title: Client retries init with Bearer
%%       summary: Client retries the initialize request, this time with the Bearer token.
%%     - id: 12
%%       edge: e12
%%       kind: request
%%       title: Envoy calls Router via ext_proc
%%       summary: Router processes the retry request, sets method headers. No authority override.
%%     - id: 13
%%       edge: e13
%%       kind: request
%%       title: WASM filter consults Authorino again
%%       summary: WASM filter evaluates auth again. This time the JWT is present and valid.
%%     - id: 14
%%       edge: e14
%%       kind: request
%%       title: Envoy routes to Broker
%%       summary: Auth passes. Envoy routes to the Broker (default backend for /mcp).
%%     - id: 15
%%       edge: e15
%%       kind: response
%%       title: Broker returns init response
%%       summary: Broker responds with capabilities and session id. Auth is transparent to the MCP protocol.
    subgraph client-side [Client]
        client[Client]
    end

    subgraph gateway [MCP Gateway]
        envoy[Envoy]
        router[Router]
        broker[Broker]
    end

    subgraph auth [Auth]
        wasm[Auth WASM]
        authorino[Authorino]
    end

    subgraph external [External]
        authserver[Auth Server]
    end

    client e1@--> envoy
    envoy e2@--> router
    envoy e3@--> wasm
    wasm e4@-.-> authorino
    authorino e5@--> client
    client e6@--> envoy
    envoy e7@--> broker
    broker e8@-.-> client
    client e9@--> authserver
    authserver e10@-.-> client
    client e11@--> envoy
    envoy e12@--> router
    envoy e13@--> wasm
    envoy e14@--> broker
    broker e15@-.-> client
```

### Step 1: Client sends init without auth { #step-1 }

```http
POST /mcp
Content-Type: application/json
(no Authorization header)

{
  "jsonrpc": "2.0",
  "method": "initialize",
  ...
}
```

### Step 2: Envoy calls Router via ext_proc { #step-2 }

```
Router identifies method: initialize
Sets x-mcp-method header.
No :authority override.
```

### Step 3: WASM filter consults Authorino { #step-3 }

```
Envoy HTTP filter chain:
  ext_proc (Router) -> WASM filter

WASM filter consults Authorino with
the configured AuthPolicy rules.

Checking: JWT presence, validity,
claims-based access rules.
```

### Step 4: Authorino evaluates policy { #step-4 }

```
Authorino evaluates AuthPolicy:
  - Authentication: JWT required
  - No Bearer token found
  - Result: DENY
```

### Step 5: Authorino returns 401 with resource_metadata { #step-5 }

```http
HTTP 401 Unauthorized

WWW-Authenticate: Bearer
  resource_metadata=
  "<host>/.well-known/
  oauth-protected-resource/mcp"
```

### Step 6: Client follows .well-known { #step-6 }

```
GET /.well-known/oauth-protected-resource/mcp

MCP specification defines this
discovery endpoint for OAuth
protected resources.
```

### Step 7: Envoy routes well-known to Broker { #step-7 }

```
Broker handles .well-known requests.
No auth required for this endpoint
(it IS the auth discovery mechanism).
```

### Step 8: Broker returns auth metadata { #step-8 }

```json
{
  "resource": "<host>/mcp",
  "authorization_servers": [
    "https://auth.example.com/realms/mcp"
  ],
  "bearer_methods_supported": ["header"],
  "scopes_supported": ["openid"]
}
```

### Step 9: Client registers and authenticates { #step-9 }

```
OAuth 2.0 flow:
1. Dynamic client registration
   POST /realms/mcp/clients-registrations
2. Authorization request
3. Token exchange
4. Receive access_token (JWT)
```

### Step 10: Auth server issues access token { #step-10 }

```
Client now has:
  Authorization: Bearer <jwt>

JWT contains claims matching
the AuthPolicy requirements.
```

### Step 11: Client retries init with Bearer { #step-11 }

```http
POST /mcp
Authorization: Bearer <jwt>
Content-Type: application/json

{
  "jsonrpc": "2.0",
  "method": "initialize",
  ...
}
```

### Step 12: Envoy calls Router via ext_proc { #step-12 }

```
Router processes the retry request.
Identifies method: initialize
Sets x-mcp-method header.
No :authority override.
```

### Step 13: WASM filter consults Authorino again { #step-13 }

```
Authorino evaluates AuthPolicy:
  - Authentication: JWT present
  - JWT valid, not expired
  - Claims match policy rules
  - Result: ALLOW
```

### Step 14: Envoy routes to Broker { #step-14 }

```
Envoy routing decision:
  Auth passed, no :authority override
  Routes to default backend (Broker)

Auth context headers added by
Authorino (e.g. x-authorised-tools).
```

### Step 15: Broker returns init response { #step-15 }

```http
HTTP 200
mcp-session-id: <gateway-session-id>

Identical to the unauthenticated
initialize response. Auth is
transparent to the MCP protocol.
```
