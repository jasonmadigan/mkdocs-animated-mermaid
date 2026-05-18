"""Cross-reference validation for parsed flows against a mermaid diagram.

Produces structured errors with file path and line number, formatted to the
project's house style.
"""

from __future__ import annotations

from dataclasses import dataclass

from mkdocs_animated_mermaid.parser import MermaidBlock
from mkdocs_animated_mermaid.schema import Flow


@dataclass(frozen=True)
class ValidationError:
    """A single cross-reference failure with formatted message."""

    src_path: str
    line: int
    detail: str

    def format(self) -> str:
        # two-space indent on continuation lines per project style.
        indented = "\n  ".join(self.detail.splitlines())
        return f"ERROR: animated_mermaid: {self.src_path}:{self.line}\n  {indented}"


class FlowValidationError(Exception):
    """Raised when one or more validation errors are detected."""

    def __init__(self, errors: list[ValidationError]):
        self.errors = errors
        body = "\n".join(e.format() for e in errors)
        super().__init__(body)


def validate_flow(
    flow: Flow,
    block: MermaidBlock,
    src_path: str,
) -> list[ValidationError]:
    """Validate a single flow against the diagram defined by its block."""
    errors: list[ValidationError] = []
    line = block.start_line

    available_edges = list(block.edge_ids)
    available_nodes = list(block.node_ids)
    edge_set = set(available_edges)
    node_set = set(available_nodes)

    # sequential 1-based step ids.
    for idx, step in enumerate(flow.steps, start=1):
        if step.id != idx:
            errors.append(
                ValidationError(
                    src_path=src_path,
                    line=line,
                    detail=(
                        f'flow "{flow.id}" step at position {idx}: id must be {idx}, got {step.id}.'
                    ),
                )
            )

    # edge references must exist in the diagram.
    for step in flow.steps:
        if step.edge not in edge_set:
            errors.append(
                ValidationError(
                    src_path=src_path,
                    line=line,
                    detail=(
                        f'flow "{flow.id}" step {step.id}: '
                        f'edge "{step.edge}" not found in diagram.\n'
                        f"Available edges: {_join_or_none(available_edges)}."
                    ),
                )
            )

    # highlight node references must exist in the diagram.
    for step in flow.steps:
        for node in step.highlight_nodes:
            if node not in node_set:
                errors.append(
                    ValidationError(
                        src_path=src_path,
                        line=line,
                        detail=(
                            f'flow "{flow.id}" step {step.id}: '
                            f'highlight node "{node}" not found in diagram.\n'
                            f"Available nodes: {_join_or_none(available_nodes)}."
                        ),
                    )
                )

    return errors


def validate_page_flows(
    parsed: list[tuple[MermaidBlock, Flow]],
    src_path: str,
) -> list[ValidationError]:
    """Validate every flow on a page and detect duplicate flow ids."""
    errors: list[ValidationError] = []

    seen: dict[str, int] = {}
    for block, flow in parsed:
        prior = seen.get(flow.id)
        if prior is not None:
            errors.append(
                ValidationError(
                    src_path=src_path,
                    line=block.start_line,
                    detail=(f'duplicate flow id "{flow.id}": already declared at line {prior}.'),
                )
            )
        else:
            seen[flow.id] = block.start_line
        errors.extend(validate_flow(flow, block, src_path))

    return errors


def _join_or_none(items: list[str]) -> str:
    return ", ".join(items) if items else "(none)"
