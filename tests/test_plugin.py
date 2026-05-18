"""End-to-end tests through the plugin's on_page_markdown hook."""

from __future__ import annotations

import textwrap
from dataclasses import dataclass, field
from typing import Any

import pytest
from mkdocs.exceptions import PluginError

from mkdocs_animated_mermaid.plugin import META_KEY, AnimatedMermaidPlugin


@dataclass
class _File:
    src_path: str


@dataclass
class _Page:
    """Minimal stand-in for a real mkdocs Page object."""

    file: _File
    meta: dict[str, Any] = field(default_factory=dict)


def _page(src_path: str = "docs/test.md") -> _Page:
    return _Page(file=_File(src_path=src_path))


def test_returns_markdown_unchanged_on_valid_flow(valid_markdown: str) -> None:
    plugin = AnimatedMermaidPlugin()
    page = _page("docs/examples/valid_flow.md")
    out = plugin.on_page_markdown(valid_markdown, page=page, config={}, files=None)
    assert out == valid_markdown


def test_stores_parsed_flow_on_page_meta(valid_markdown: str) -> None:
    plugin = AnimatedMermaidPlugin()
    page = _page("docs/examples/valid_flow.md")
    plugin.on_page_markdown(valid_markdown, page=page, config={}, files=None)
    flows = page.meta[META_KEY]
    assert len(flows) == 1
    flow_payload = flows[0]["flow"]
    assert flow_payload["id"] == "valid"
    assert flow_payload["title"] == "Valid Flow"
    assert len(flow_payload["steps"]) == 2
    assert flow_payload["steps"][0]["edge"] == "e1"
    block_payload = flows[0]["block"]
    assert block_payload["edge_ids"] == ["e1", "e2"]
    assert block_payload["node_ids"] == ["client", "server"]


def test_pages_without_animated_blocks_are_passthrough() -> None:
    md = textwrap.dedent(
        """\
        # Heading

        ```mermaid
        flowchart LR
            a --> b
        ```
        """
    )
    plugin = AnimatedMermaidPlugin()
    page = _page()
    out = plugin.on_page_markdown(md, page=page, config={}, files=None)
    assert out == md
    assert META_KEY not in page.meta


def test_invalid_flow_raises_plugin_error(invalid_missing_edge_markdown: str) -> None:
    plugin = AnimatedMermaidPlugin()
    page = _page("docs/examples/invalid_missing_edge.md")
    with pytest.raises(PluginError) as excinfo:
        plugin.on_page_markdown(invalid_missing_edge_markdown, page=page, config={}, files=None)
    text = str(excinfo.value)
    assert "docs/examples/invalid_missing_edge.md:" in text
    assert 'flow "missing-edge" step 2' in text
    assert 'edge "eX" not found in diagram' in text
    assert "Available edges: e1." in text


def test_invalid_yaml_inside_metadata_reports_error() -> None:
    md = textwrap.dedent(
        """\
        ```mermaid
        flowchart LR
        %% flow:
        %%   id: bad
        %%   title: [unclosed
        %%   steps:
        %%     - id: 1
        %%       edge: e1
        %%       title: T
        %%       summary: S
            a[A]
            b[B]
            a e1@--> b
        ```
        """
    )
    plugin = AnimatedMermaidPlugin()
    page = _page("p.md")
    with pytest.raises(PluginError) as excinfo:
        plugin.on_page_markdown(md, page=page, config={}, files=None)
    assert "invalid yaml" in str(excinfo.value)


def test_metadata_without_flow_top_level_key_reports_error() -> None:
    md = textwrap.dedent(
        """\
        ```mermaid
        flowchart LR
        %% notflow: hello
            a[A]
            b[B]
            a --> b
        ```
        """
    )
    plugin = AnimatedMermaidPlugin()
    page = _page("p.md")
    with pytest.raises(PluginError) as excinfo:
        plugin.on_page_markdown(md, page=page, config={}, files=None)
    assert 'no top-level "flow:" key' in str(excinfo.value)


def test_multiple_flows_on_one_page_stored_in_order() -> None:
    md = textwrap.dedent(
        """\
        ```mermaid
        flowchart LR
        %% flow:
        %%   id: first
        %%   title: First
        %%   steps:
        %%     - id: 1
        %%       edge: e1
        %%       title: T
        %%       summary: S
            a[A]
            b[B]
            a e1@--> b
        ```

        between

        ```mermaid
        flowchart LR
        %% flow:
        %%   id: second
        %%   title: Second
        %%   steps:
        %%     - id: 1
        %%       edge: e1
        %%       title: T
        %%       summary: S
            x[X]
            y[Y]
            x e1@--> y
        ```
        """
    )
    plugin = AnimatedMermaidPlugin()
    page = _page()
    plugin.on_page_markdown(md, page=page, config={}, files=None)
    ids = [item["flow"]["id"] for item in page.meta[META_KEY]]
    assert ids == ["first", "second"]


def test_realistic_initialize_example_passes_validation() -> None:
    md = textwrap.dedent(
        """\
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
        %%       summary: Client sends an initialize request.
        %%     - id: 2
        %%       edge: e2
        %%       kind: request
        %%       title: Envoy calls Router via ext_proc
        %%       summary: Envoy invokes the Router over gRPC ext_proc.
        %%     - id: 3
        %%       edge: e3
        %%       kind: response
        %%       title: Router sets method header
        %%       summary: Router identifies the method.
        %%     - id: 4
        %%       edge: e4
        %%       kind: request
        %%       title: Envoy routes to Broker
        %%       summary: Envoy routes to the Broker.
        %%     - id: 5
        %%       edge: e5
        %%       kind: response
        %%       title: Broker returns capabilities
        %%       summary: Broker responds with capabilities.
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
        """
    )
    plugin = AnimatedMermaidPlugin()
    page = _page("docs/examples/initialize.md")
    plugin.on_page_markdown(md, page=page, config={}, files=None)
    flow = page.meta[META_KEY][0]["flow"]
    assert flow["id"] == "initialize"
    assert [s["edge"] for s in flow["steps"]] == ["e1", "e2", "e3", "e4", "e5"]
