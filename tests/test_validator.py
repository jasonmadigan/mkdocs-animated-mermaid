"""Cross-reference validator tests."""

from __future__ import annotations

import textwrap

import yaml

from mkdocs_animated_mermaid.parser import find_mermaid_blocks
from mkdocs_animated_mermaid.schema import Document
from mkdocs_animated_mermaid.validator import (
    validate_flow,
    validate_page_flows,
)


def _parse_single(markdown: str) -> tuple[object, object]:
    blocks = find_mermaid_blocks(markdown)
    assert len(blocks) == 1
    block = blocks[0]
    data = yaml.safe_load(block.meta_yaml)
    doc = Document.model_validate(data)
    return block, doc.flow


def test_valid_flow_has_no_errors(valid_markdown: str) -> None:
    block, flow = _parse_single(valid_markdown)
    assert validate_flow(flow, block, "tests/fixtures/valid_flow.md") == []  # type: ignore[arg-type]


def test_missing_edge_produces_descriptive_error(
    invalid_missing_edge_markdown: str,
) -> None:
    block, flow = _parse_single(invalid_missing_edge_markdown)
    errors = validate_flow(flow, block, "tests/fixtures/invalid_missing_edge.md")  # type: ignore[arg-type]
    assert len(errors) == 1
    formatted = errors[0].format()
    assert "tests/fixtures/invalid_missing_edge.md:" in formatted
    assert 'flow "missing-edge" step 2' in formatted
    assert 'edge "eX" not found in diagram' in formatted
    assert "Available edges: e1." in formatted


def test_missing_highlight_node_produces_descriptive_error(
    invalid_missing_node_markdown: str,
) -> None:
    block, flow = _parse_single(invalid_missing_node_markdown)
    errors = validate_flow(flow, block, "tests/fixtures/invalid_missing_node.md")  # type: ignore[arg-type]
    assert len(errors) == 1
    formatted = errors[0].format()
    assert 'highlight node "ghost" not found in diagram' in formatted
    assert "Available nodes: a, b." in formatted


def test_step_ids_must_be_sequential() -> None:
    md = textwrap.dedent(
        """\
        ```mermaid
        flowchart LR
        %% flow:
        %%   id: bad-seq
        %%   title: Bad Seq
        %%   steps:
        %%     - id: 1
        %%       edge: e1
        %%       title: A
        %%       summary: First.
        %%     - id: 3
        %%       edge: e2
        %%       title: B
        %%       summary: Skipped 2.
            a[A]
            b[B]
            a e1@--> b
            a e2@--> b
        ```
        """
    )
    block, flow = _parse_single(md)
    errors = validate_flow(flow, block, "x.md")  # type: ignore[arg-type]
    assert any("id must be 2" in e.format() for e in errors)


def test_duplicate_flow_ids_on_same_page() -> None:
    md = textwrap.dedent(
        """\
        ```mermaid
        flowchart LR
        %% flow:
        %%   id: dup
        %%   title: First
        %%   steps:
        %%     - id: 1
        %%       edge: e1
        %%       title: A
        %%       summary: A.
            a[A]
            b[B]
            a e1@--> b
        ```

        text

        ```mermaid
        flowchart LR
        %% flow:
        %%   id: dup
        %%   title: Second
        %%   steps:
        %%     - id: 1
        %%       edge: e1
        %%       title: B
        %%       summary: B.
            x[X]
            y[Y]
            x e1@--> y
        ```
        """
    )
    blocks = find_mermaid_blocks(md)
    pairs: list[tuple[object, object]] = []
    for block in blocks:
        data = yaml.safe_load(block.meta_yaml)
        doc = Document.model_validate(data)
        pairs.append((block, doc.flow))
    errors = validate_page_flows(pairs, "page.md")  # type: ignore[arg-type]
    assert any('duplicate flow id "dup"' in e.format() for e in errors)


def test_error_format_matches_spec(invalid_missing_edge_markdown: str) -> None:
    block, flow = _parse_single(invalid_missing_edge_markdown)
    errors = validate_flow(flow, block, "docs/examples/foo.md")  # type: ignore[arg-type]
    line = errors[0].line
    expected = (
        f"ERROR: animated_mermaid: docs/examples/foo.md:{line}\n"
        '  flow "missing-edge" step 2: edge "eX" not found in diagram.\n'
        "  Available edges: e1."
    )
    assert errors[0].format() == expected


def test_no_errors_when_diagram_has_no_edges_and_no_steps_reference_any() -> None:
    md = textwrap.dedent(
        """\
        ```mermaid
        flowchart LR
        %% flow:
        %%   id: tiny
        %%   title: Tiny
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
    block, flow = _parse_single(md)
    assert validate_flow(flow, block, "x.md") == []  # type: ignore[arg-type]
