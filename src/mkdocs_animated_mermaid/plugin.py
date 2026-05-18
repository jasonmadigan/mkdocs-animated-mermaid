"""The mkdocs plugin entry point.

Phase 1 implements ``on_page_markdown`` only. It locates mermaid fences,
extracts ``%%`` metadata, validates the schema and cross-references against
the diagram, and stores parsed flows on ``page.meta``. The markdown is
returned unchanged.

Later phases will implement ``on_page_content`` to wrap rendered diagrams,
and ``on_config`` / ``on_files`` to ship the client bundle.
"""

from __future__ import annotations

from typing import Any

import yaml
from mkdocs.exceptions import PluginError
from mkdocs.plugins import BasePlugin
from pydantic import ValidationError as PydanticValidationError

from mkdocs_animated_mermaid.parser import MermaidBlock, find_mermaid_blocks
from mkdocs_animated_mermaid.schema import Document, Flow
from mkdocs_animated_mermaid.validator import (
    ValidationError,
    validate_page_flows,
)

META_KEY = "animated_mermaid"


class AnimatedMermaidPlugin(BasePlugin):  # type: ignore[type-arg]
    """Discover, parse, and validate animated mermaid flows."""

    def on_page_markdown(
        self,
        markdown: str,
        *,
        page: Any,
        config: Any,
        files: Any,
    ) -> str:
        src_path = _src_path(page)

        blocks = find_mermaid_blocks(markdown)
        animated = [b for b in blocks if b.is_animated]
        if not animated:
            return markdown

        parsed: list[tuple[MermaidBlock, Flow]] = []
        errors: list[ValidationError] = []

        for block in animated:
            try:
                data = yaml.safe_load(block.meta_yaml)
            except yaml.YAMLError as exc:
                errors.append(
                    ValidationError(
                        src_path=src_path,
                        line=block.start_line,
                        detail=f"invalid yaml in mermaid block: {exc}",
                    )
                )
                continue

            if not isinstance(data, dict) or "flow" not in data:
                errors.append(
                    ValidationError(
                        src_path=src_path,
                        line=block.start_line,
                        detail='mermaid block has %% metadata but no top-level "flow:" key.',
                    )
                )
                continue

            try:
                doc = Document.model_validate(data)
            except PydanticValidationError as exc:
                for sub in _format_pydantic_errors(exc):
                    errors.append(
                        ValidationError(
                            src_path=src_path,
                            line=block.start_line,
                            detail=sub,
                        )
                    )
                continue

            parsed.append((block, doc.flow))

        errors.extend(validate_page_flows(parsed, src_path))

        if errors:
            raise PluginError("\n".join(e.format() for e in errors))

        # store flows for later phases; preserve document order.
        page.meta[META_KEY] = [
            {
                "block": _block_summary(block),
                "flow": flow.model_dump(by_alias=True),
            }
            for block, flow in parsed
        ]

        return markdown


def _src_path(page: Any) -> str:
    """Return a relative source path for diagnostics."""
    file_obj = getattr(page, "file", None)
    src = getattr(file_obj, "src_path", None) or getattr(page, "src_path", None)
    return src or "<unknown>"


def _block_summary(block: MermaidBlock) -> dict[str, Any]:
    return {
        "start_line": block.start_line,
        "end_line": block.end_line,
        "edge_ids": list(block.edge_ids),
        "node_ids": list(block.node_ids),
    }


def _format_pydantic_errors(exc: PydanticValidationError) -> list[str]:
    """Render pydantic errors using the project's terse house style."""
    out: list[str] = []
    for err in exc.errors():
        loc = ".".join(str(p) for p in err["loc"]) or "<root>"
        msg = err["msg"].lower().rstrip(".")
        out.append(f"schema error at {loc}: {msg}.")
    return out
