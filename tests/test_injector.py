"""HTML injector tests."""

from __future__ import annotations

import json

from bs4 import BeautifulSoup

from mkdocs_animated_mermaid.injector import (
    DATA_ATTR,
    HOST_CLASS,
    inject_hosts,
)


def _flow_entry(flow_id: str = "valid", edge: str = "e1") -> dict:
    return {
        "block": {"start_line": 1, "end_line": 5, "edge_ids": [edge], "node_ids": ["a", "b"]},
        "flow": {
            "id": flow_id,
            "title": "Title",
            "defaultStepMs": 1500,
            "steps": [
                {
                    "id": 1,
                    "edge": edge,
                    "title": "T",
                    "summary": "S",
                    "kind": "request",
                    "highlightNodes": [],
                }
            ],
        },
    }


def test_wraps_single_mermaid_div() -> None:
    html = '<pre class="mermaid">flowchart LR\n  a e1@--&gt; b</pre>'
    out = inject_hosts(html, [_flow_entry("flow-a")])
    soup = BeautifulSoup(out, "html.parser")
    host = soup.find("div", class_=HOST_CLASS)
    assert host is not None
    assert host.get("data-flow-id") == "flow-a"
    # original mermaid node is replaced by a placeholder
    placeholder = host.find("div", class_="mermaid-placeholder")
    assert placeholder is not None
    script = host.find("script", attrs={"type": "application/json"})
    assert script is not None
    assert script.get(DATA_ATTR) == "flow-a"
    payload = json.loads(script.string)
    assert payload["flow"]["id"] == "flow-a"
    # mermaid source is carried in the sidecar payload
    assert "flowchart LR" in payload["mermaidSource"]


def test_passthrough_when_no_flows() -> None:
    html = '<pre class="mermaid">flowchart LR\n  a --&gt; b</pre>'
    assert inject_hosts(html, []) == html


def test_passthrough_when_no_mermaid_nodes() -> None:
    html = "<p>no diagrams here</p>"
    out = inject_hosts(html, [_flow_entry()])
    assert "animated-mermaid-host" not in out


def test_multiple_flows_pair_positionally() -> None:
    html = (
        '<pre class="mermaid">first diagram</pre>'
        "<p>between</p>"
        '<pre class="mermaid">second diagram</pre>'
    )
    out = inject_hosts(
        html,
        [_flow_entry("first"), _flow_entry("second")],
    )
    soup = BeautifulSoup(out, "html.parser")
    hosts = soup.find_all("div", class_=HOST_CLASS)
    assert len(hosts) == 2
    assert hosts[0].get("data-flow-id") == "first"
    assert hosts[1].get("data-flow-id") == "second"
    payloads = [json.loads(h.find("script").string)["flow"]["id"] for h in hosts]
    assert payloads == ["first", "second"]


def test_div_with_mermaid_class_is_also_wrapped() -> None:
    html = '<div class="mermaid">flowchart LR\n  a --&gt; b</div>'
    out = inject_hosts(html, [_flow_entry("d")])
    soup = BeautifulSoup(out, "html.parser")
    host = soup.find("div", class_=HOST_CLASS)
    assert host is not None
    placeholder = host.find("div", class_="mermaid-placeholder")
    assert placeholder is not None
    payload = json.loads(host.find("script").string)
    assert "flowchart LR" in payload["mermaidSource"]


def test_extra_mermaid_nodes_without_flows_are_left_alone() -> None:
    html = (
        '<pre class="mermaid">flow with metadata</pre>'
        '<pre class="mermaid">plain static diagram</pre>'
    )
    out = inject_hosts(html, [_flow_entry("only-flow")])
    soup = BeautifulSoup(out, "html.parser")
    hosts = soup.find_all("div", class_=HOST_CLASS)
    assert len(hosts) == 1
    assert hosts[0].get("data-flow-id") == "only-flow"
    # the second static mermaid node is still in the document, untouched.
    remaining = soup.find_all("pre", class_="mermaid")
    assert len(remaining) == 1
    assert remaining[0].string == "plain static diagram"


def test_payload_preserves_aliased_keys() -> None:
    html = '<pre class="mermaid">flowchart LR</pre>'
    entry = _flow_entry("aliases")
    entry["flow"]["defaultStepMs"] = 2000
    entry["flow"]["steps"][0]["stepMs"] = 500
    out = inject_hosts(html, [entry])
    soup = BeautifulSoup(out, "html.parser")
    script = soup.find("script", attrs={"type": "application/json"})
    payload = json.loads(script.string)
    assert payload["flow"]["defaultStepMs"] == 2000
    assert payload["flow"]["steps"][0]["stepMs"] == 500
