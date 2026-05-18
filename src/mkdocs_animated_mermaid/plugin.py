"""mkdocs plugin entry point for animated mermaid flowcharts.

Lifecycle:

* ``on_config`` registers the bundled CSS/JS in ``extra_css`` / ``extra_javascript``.
* ``on_files`` adds those bundles to the mkdocs file collection so they are
  copied into the build output (or served by ``mkdocs serve``).
* ``on_page_markdown`` discovers mermaid fences carrying ``%% flow:`` metadata,
  validates them, and stashes the parsed flows on ``page.meta``.
* ``on_page_content`` wraps each rendered mermaid node in a host ``<div>`` and
  emits a sidecar ``<script type="application/json">`` carrying the flow.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

import yaml
from mkdocs.exceptions import PluginError
from mkdocs.plugins import BasePlugin
from mkdocs.structure.files import File
from pydantic import ValidationError as PydanticValidationError

from mkdocs_animated_mermaid.injector import inject_hosts
from mkdocs_animated_mermaid.parser import MermaidBlock, find_mermaid_blocks
from mkdocs_animated_mermaid.schema import Document, Flow
from mkdocs_animated_mermaid.validator import (
    ValidationError,
    validate_page_flows,
)

META_KEY = "animated_mermaid"

ASSETS_DIR = Path(__file__).parent / "assets"
CSS_NAME = "animated-mermaid.css"
JS_NAME = "animated-mermaid.js"


class AnimatedMermaidPlugin(BasePlugin):  # type: ignore[type-arg,no-untyped-call]
    """Discover, parse, validate, and decorate animated mermaid flows."""

    def on_config(self, config: Any) -> Any:
        extra_css = list(config.get("extra_css") or [])
        extra_js = list(config.get("extra_javascript") or [])

        css_rel = f"assets/animated_mermaid/{CSS_NAME}"
        js_rel = f"assets/animated_mermaid/{JS_NAME}"

        if css_rel not in extra_css:
            extra_css.append(css_rel)
        if js_rel not in extra_js:
            extra_js.append(js_rel)

        config["extra_css"] = extra_css
        config["extra_javascript"] = extra_js
        return config

    def on_files(self, files: Any, *, config: Any) -> Any:
        for name in (CSS_NAME, JS_NAME):
            src = ASSETS_DIR / name
            if not src.exists():
                continue
            file_obj = File(
                path=name,
                src_dir=str(ASSETS_DIR),
                dest_dir=config["site_dir"],
                use_directory_urls=False,
                dest_uri=f"assets/animated_mermaid/{name}",
            )
            files.append(file_obj)
        return files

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

        page.meta[META_KEY] = [
            {
                "block": _block_summary(block),
                "flow": flow.model_dump(by_alias=True),
            }
            for block, flow in parsed
        ]

        return markdown

    def on_page_content(
        self,
        html: str,
        *,
        page: Any,
        config: Any,
        files: Any,
    ) -> str:
        flows = page.meta.get(META_KEY) if hasattr(page, "meta") else None
        if not flows:
            return html
        return inject_hosts(html, flows)


def _src_path(page: Any) -> str:
    file_obj = getattr(page, "file", None)
    src = getattr(file_obj, "src_path", None) or getattr(page, "src_path", None)
    return src or "<unknown>"


def _block_summary(block: MermaidBlock) -> dict[str, Any]:
    return {
        "start_line": block.start_line,
        "end_line": block.end_line,
        "edge_ids": list(block.edge_ids),
        "node_ids": list(block.node_ids),
        "edge_endpoints": {
            eid: {"src": src, "dst": dst}
            for eid, (src, dst) in block.edge_endpoints.items()
        },
    }


def _format_pydantic_errors(exc: PydanticValidationError) -> list[str]:
    out: list[str] = []
    for err in exc.errors():
        loc = ".".join(str(p) for p in err["loc"]) or "<root>"
        msg = err["msg"].lower().rstrip(".")
        out.append(f"schema error at {loc}: {msg}.")
    return out
