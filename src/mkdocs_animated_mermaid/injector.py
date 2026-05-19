"""HTML transform that wraps rendered mermaid divs and injects flow JSON.

The mkdocs-material pipeline turns a mermaid fence into a ``<pre>`` or ``<div>``
that carries the ``mermaid`` class. We locate those nodes in document order and,
for each flow parsed in ``on_page_markdown``, wrap the matching node in
``<div class="animated-mermaid-host" data-flow-id="...">`` and add a sibling
``<script type="application/json">`` carrying the flow payload.

Pairing is positional: the ``n``-th animated flow on the page binds to the
``n``-th mermaid block in the rendered HTML. The plugin keeps source order in
both steps, so this lines up.
"""

from __future__ import annotations

import json
from typing import Any

from bs4 import BeautifulSoup, Tag

DATA_ATTR = "data-animated-mermaid-flow"
HOST_CLASS = "animated-mermaid-host"


def inject_hosts(html: str, flows: list[dict[str, Any]]) -> str:
    """Wrap rendered mermaid nodes for each flow and inject sidecar JSON.

    ``flows`` is the per-page payload assembled by the plugin. Each entry has at
    least ``flow`` (the serialised flow document) and ``block`` (source-line
    metadata, currently unused at HTML time).
    """
    if not flows:
        return html

    soup = BeautifulSoup(html, "html.parser")
    nodes = _find_mermaid_nodes(soup)

    if not nodes:
        return html

    # pair flows with rendered nodes in document order.
    for flow_entry, node in zip(flows, nodes, strict=False):
        flow = flow_entry["flow"]
        flow_id = str(flow["id"])
        _wrap_node(soup, node, flow_id, flow_entry)

    return str(soup)


def _find_mermaid_nodes(soup: BeautifulSoup) -> list[Tag]:
    """Return rendered mermaid nodes in document order.

    mkdocs-material emits ``<pre class="mermaid">`` (via superfences) or
    sometimes a ``<div class="mermaid">`` wrapper. We accept any element with
    a ``mermaid`` class, including ``code`` children of a ``<pre>`` for safety.
    """
    seen: list[Tag] = []
    for tag in soup.find_all(True):
        if not isinstance(tag, Tag):
            continue
        classes = tag.get("class") or []
        if "mermaid" not in classes:
            continue
        # skip nodes that are themselves inside another mermaid container.
        if any(_ancestor_has_mermaid(parent) for parent in tag.parents):
            continue
        seen.append(tag)
    return seen


def _ancestor_has_mermaid(tag: Any) -> bool:
    if not isinstance(tag, Tag):
        return False
    classes = tag.get("class") or []
    return "mermaid" in classes


def _wrap_node(
    soup: BeautifulSoup,
    node: Tag,
    flow_id: str,
    flow_entry: dict[str, Any],
) -> None:
    """Wrap a single mermaid node with a host div + sidecar JSON script.

    The mermaid source is extracted from the rendered node and included in the
    sidecar payload.  The original node is neutralised (class stripped, content
    cleared) so that mkdocs-material's own mermaid integration ignores it and
    the client bundle can render mermaid itself with full access to the SVG.
    """
    # pull the raw mermaid source before we modify the node.
    mermaid_source = _extract_mermaid_source(node)

    host = soup.new_tag("div")
    host["class"] = [HOST_CLASS]
    host["data-flow-id"] = flow_id

    # neutralise the node so material skips it.  replace it with an empty
    # placeholder div; the client will render mermaid into this.
    placeholder = soup.new_tag("div")
    placeholder["class"] = ["mermaid-placeholder"]
    node.insert_before(host)
    host.append(placeholder)
    node.extract()

    script = soup.new_tag("script")
    script["type"] = "application/json"
    script[DATA_ATTR] = flow_id
    payload = {
        "flow": flow_entry["flow"],
        "block": flow_entry.get("block", {}),
        "mermaidSource": mermaid_source,
    }
    script.string = json.dumps(payload, separators=(",", ":"), ensure_ascii=False)
    host.append(script)


def _extract_mermaid_source(node: Tag) -> str:
    """Return the mermaid graph definition from a rendered mermaid node.

    superfences ``fence_code_format`` produces ``<pre class="mermaid"><code>
    ...</code></pre>``.  We want the text inside ``<code>`` (or the ``<pre>``
    itself if there is no ``<code>`` child).
    """
    code = node.find("code")
    target = code if code else node
    return target.get_text()
