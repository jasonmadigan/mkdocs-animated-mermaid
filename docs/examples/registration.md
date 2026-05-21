---
title: Server Registration Flow
hide:
  - navigation
  - toc
---

```mermaid
flowchart LR
%% flow:
%%   id: registration
%%   title: Server Registration
%%   description: Control-plane flow for registering a new MCP server via MCPServerRegistration CRD.
%%   steps:
%%     - id: 1
%%       edge: e1
%%       kind: request
%%       title: MCPServerRegistration created
%%       summary: A user creates an MCPServerRegistration resource. The Controller is watching for these events.
%%     - id: 2
%%       edge: e2
%%       kind: request
%%       title: Controller resolves HTTPRoute
%%       summary: Controller looks up the referenced HTTPRoute to discover the backend service.
%%     - id: 3
%%       edge: e3
%%       kind: response
%%       title: K8s API returns HTTPRoute details
%%       summary: K8s API returns the HTTPRoute with backend references resolved.
%%     - id: 4
%%       edge: e4
%%       kind: request
%%       title: Controller writes config Secret
%%       summary: Controller assembles the gateway configuration (URLs, prefixes, resolved credentials) and writes it to a Kubernetes Secret.
%%     - id: 5
%%       edge: e5
%%       kind: internal
%%       title: Secret update reaches Broker
%%       summary: Broker detects the config Secret change and connects to the newly registered server.
%%     - id: 6
%%       edge: e6
%%       kind: internal
%%       title: Secret update reaches Router
%%       summary: Router picks up the config change to learn about the new server routing details.
%%     - id: 7
%%       edge: e7
%%       kind: request
%%       title: Broker connects to Server 1
%%       summary: Broker initialises a session and fetches the new server's tool list.
%%     - id: 8
%%       edge: e8
%%       kind: response
%%       title: Controller updates status
%%       summary: Controller updates the MCPServerRegistration status to Ready.
    subgraph k8s [Kubernetes]
        k8sapi[K8s API]
    end
    subgraph control-plane [Control Plane]
        controller[Controller]
        secret[Config Secret]
    end
    subgraph data-plane [Data Plane]
        broker[Broker]
        router[Router]
    end
    subgraph upstream [Upstream]
        server1[Server 1]
    end

    k8sapi e1@--> controller
    controller e2@--> k8sapi
    k8sapi e3@-.-> controller
    controller e4@--> secret
    secret e5@-.-> broker
    secret e6@-.-> router
    broker e7@--> server1
    controller e8@-.-> k8sapi
```

### Step 1: MCPServerRegistration created { #step-1 }

```yaml
apiVersion: mcp.kuadrant.io/v1alpha1
kind: MCPServerRegistration
metadata:
  name: my-server
spec:
  serverRef:
    kind: HTTPRoute
    name: my-server-route
```

### Step 2: Controller resolves HTTPRoute { #step-2 }

```
GET HTTPRoute "my-server-route"

Controller checks backendRef:
  kind: Service -> internal
    URL: name.ns.svc.cluster.local
  kind: Hostname -> external
    URL: built from hostname directly
```

### Step 3: K8s API returns HTTPRoute details { #step-3 }

```yaml
HTTPRoute resolved:
  backendRef:
    kind: Service
    name: my-mcp-server
    namespace: default
    port: 8080

Resolved URL:
  http://my-mcp-server.default.svc.cluster.local:8080/mcp
```

### Step 4: Controller writes config Secret { #step-4 }

```
Secret contains:
  - List of all registered servers
  - Backend URLs and hostnames
  - Server prefixes for tool naming
  - Resolved credential values
    (read from each credentialRef secret)

Secret has label:
  mcp.kuadrant.io/secret: "true"
```

### Step 5: Secret update reaches Broker { #step-5 }

```
Broker watches the config Secret.
On change:
  1. Parse new server list
  2. Connect to new servers
  3. Send initialize to each
  4. Fetch tools/list from each
  5. Build aggregated tool list
```

### Step 6: Secret update reaches Router { #step-6 }

```
Router watches the config Secret.
On change:
  1. Parse new server list
  2. Update routing table
  3. Map server prefixes to
     authority headers
```

### Step 7: Broker connects to Server 1 { #step-7 }

```
Broker acts as MCP client:
  1. POST /mcp initialize
  2. Verify protocolVersion
  3. Check capabilities
  4. POST /mcp tools/list
  5. Prefix tools with server name
  6. Add to aggregated list
```

### Step 8: Controller updates status { #step-8 }

```yaml
status:
  conditions:
    - type: Accepted
      status: "True"
    - type: Ready
      status: "True"
  serverAddress:
    http://my-mcp-server.default...
```
