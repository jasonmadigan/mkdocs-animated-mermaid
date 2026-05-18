"""Fence discovery and %% metadata extraction tests."""

from __future__ import annotations

import textwrap

from mkdocs_animated_mermaid.parser import find_mermaid_blocks


def test_finds_single_animated_block(valid_markdown: str) -> None:
    blocks = find_mermaid_blocks(valid_markdown)
    assert len(blocks) == 1
    block = blocks[0]
    assert block.info.lower().startswith("mermaid")
    assert block.is_animated
    assert block.meta_yaml.startswith("flow:")
    assert "id: valid" in block.meta_yaml


def test_extracts_edge_ids_in_declaration_order(valid_markdown: str) -> None:
    blocks = find_mermaid_blocks(valid_markdown)
    assert blocks[0].edge_ids == ["e1", "e2"]


def test_extracts_node_ids_in_declaration_order(valid_markdown: str) -> None:
    blocks = find_mermaid_blocks(valid_markdown)
    assert blocks[0].node_ids == ["client", "server"]


def test_records_one_based_line_numbers() -> None:
    md = textwrap.dedent(
        """\
        # Heading

        ```mermaid
        flowchart LR
        %% flow:
        %%   id: ex
        %%   title: X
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
    blocks = find_mermaid_blocks(md)
    assert len(blocks) == 1
    assert blocks[0].start_line == 3
    assert blocks[0].end_line == 16


def test_ignores_non_mermaid_fences() -> None:
    md = textwrap.dedent(
        """\
        ```python
        print("hi")
        ```

        ```mermaid
        flowchart LR
            a --> b
        ```
        """
    )
    blocks = find_mermaid_blocks(md)
    assert len(blocks) == 1
    assert not blocks[0].is_animated


def test_block_without_metadata_is_not_animated() -> None:
    md = textwrap.dedent(
        """\
        ```mermaid
        flowchart LR
            a --> b
        ```
        """
    )
    blocks = find_mermaid_blocks(md)
    assert len(blocks) == 1
    assert blocks[0].is_animated is False
    assert blocks[0].meta_yaml == ""


def test_finds_multiple_blocks_in_document_order() -> None:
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

        text between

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
    blocks = find_mermaid_blocks(md)
    assert len(blocks) == 2
    assert "id: first" in blocks[0].meta_yaml
    assert "id: second" in blocks[1].meta_yaml
    assert blocks[0].start_line < blocks[1].start_line


def test_metadata_preserves_indentation() -> None:
    md = textwrap.dedent(
        """\
        ```mermaid
        flowchart LR
        %% flow:
        %%   id: ex
        %%   title: X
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
    blocks = find_mermaid_blocks(md)
    body = blocks[0].meta_yaml
    assert "  id: ex" in body
    assert "    - id: 1" in body


def test_percent_with_no_space_after_is_still_metadata() -> None:
    md = textwrap.dedent(
        """\
        ```mermaid
        flowchart LR
        %%flow:
        %%  id: tight
        %%  title: T
        %%  steps:
        %%    - id: 1
        %%      edge: e1
        %%      title: T
        %%      summary: S
            a[A]
            b[B]
            a e1@--> b
        ```
        """
    )
    blocks = find_mermaid_blocks(md)
    assert blocks[0].meta_yaml.startswith("flow:")
    assert "id: tight" in blocks[0].meta_yaml


def test_realistic_initialize_example_extracts_five_edges() -> None:
    md = textwrap.dedent(
        """\
        ```mermaid
        flowchart LR
        %% flow:
        %%   id: initialize
        %%   title: Initialize
        %%   steps:
        %%     - id: 1
        %%       edge: e1
        %%       title: T
        %%       summary: S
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
    blocks = find_mermaid_blocks(md)
    assert blocks[0].edge_ids == ["e1", "e2", "e3", "e4", "e5"]
    assert blocks[0].node_ids == ["client", "envoy", "router", "broker"]


def test_extracts_edge_endpoints_per_edge() -> None:
    md = textwrap.dedent(
        """\
        ```mermaid
        flowchart LR
        %% flow:
        %%   id: ex
        %%   title: T
        %%   steps:
        %%     - id: 1
        %%       edge: e1
        %%       title: T
        %%       summary: S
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
    blocks = find_mermaid_blocks(md)
    ep = blocks[0].edge_endpoints
    assert ep["e1"] == ("client", "envoy")
    assert ep["e2"] == ("envoy", "router")
    assert ep["e3"] == ("router", "envoy")
    assert ep["e4"] == ("envoy", "broker")
    assert ep["e5"] == ("broker", "client")


def test_tilde_fence_marker_supported() -> None:
    md = textwrap.dedent(
        """\
        ~~~mermaid
        flowchart LR
        %% flow:
        %%   id: ex
        %%   title: T
        %%   steps:
        %%     - id: 1
        %%       edge: e1
        %%       title: T
        %%       summary: S
            a[A]
            b[B]
            a e1@--> b
        ~~~
        """
    )
    blocks = find_mermaid_blocks(md)
    assert len(blocks) == 1
    assert blocks[0].edge_ids == ["e1"]
