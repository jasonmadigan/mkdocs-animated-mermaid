"""Mermaid fence discovery and %% metadata extraction.

Minimal line-based state machine. Does not parse markdown beyond locating
``` ... ``` fenced blocks whose info string starts with "mermaid".
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field

# fence opener: optional leading whitespace, three or more backticks or tildes,
# then optional whitespace, then "mermaid" as the info string (case-insensitive),
# optionally followed by other tokens.
_FENCE_OPEN = re.compile(r"^(?P<indent>[ \t]*)(?P<marker>`{3,}|~{3,})[ \t]*(?P<info>[^\r\n]*)$")

# %% metadata line. preserves the original line's content after stripping the
# %% prefix and one optional space, so indentation inside the yaml is kept.
_META_LINE = re.compile(r"^[ \t]*%%(?: ?)(?P<body>.*)$")

# node id discovery: matches "id[Label]", "id(Label)", "id{Label}" and similar.
# matches a leading identifier on a line followed by one of [({ shapes,
# or alternatively a bare identifier participating in an edge.
_NODE_DECL = re.compile(r"(?P<id>[A-Za-z_][A-Za-z0-9_]*)\s*(?:\[|\(|\{|\>|\\)")

# edge id syntax: "src e1@--> dst" or with other arrow variants.
# captures the user-assigned id between the source token and the arrow.
_EDGE_ID = re.compile(r"(?<![A-Za-z0-9_])(?P<id>[A-Za-z_][A-Za-z0-9_]*)@(?=[-=.<>~xo])")


@dataclass
class MermaidBlock:
    """A discovered mermaid fenced block in a markdown document."""

    start_line: int  # 1-based line of the opening fence
    end_line: int  # 1-based line of the closing fence
    info: str  # text after the opening fence marker (e.g. "mermaid")
    body_lines: list[str]  # lines between fences, original order
    meta_yaml: str  # %%-stripped yaml document, "" if none present
    node_ids: list[str] = field(default_factory=list)
    edge_ids: list[str] = field(default_factory=list)
    edge_endpoints: dict[str, tuple[str, str]] = field(default_factory=dict)

    @property
    def is_animated(self) -> bool:
        return bool(self.meta_yaml)


def find_mermaid_blocks(markdown: str) -> list[MermaidBlock]:
    """Return all mermaid fenced blocks in document order.

    Tracks fence open/close pairs and ignores fences nested inside an outer
    fenced block. Only fences whose info string begins with "mermaid" are
    returned.
    """
    blocks: list[MermaidBlock] = []
    lines = markdown.splitlines()
    i = 0
    while i < len(lines):
        m = _FENCE_OPEN.match(lines[i])
        if not m:
            i += 1
            continue

        marker = m.group("marker")
        info = m.group("info").strip()
        open_line = i + 1
        body: list[str] = []
        closer = re.compile(r"^[ \t]*" + re.escape(marker[0]) + r"{" + str(len(marker)) + r",}\s*$")
        j = i + 1
        while j < len(lines):
            if closer.match(lines[j]):
                break
            body.append(lines[j])
            j += 1
        if j >= len(lines):
            # unterminated fence, stop
            break

        if info.lower().startswith("mermaid"):
            meta_yaml = _extract_metadata(body)
            block = MermaidBlock(
                start_line=open_line,
                end_line=j + 1,
                info=info,
                body_lines=body,
                meta_yaml=meta_yaml,
            )
            block.node_ids = _extract_node_ids(body)
            block.edge_ids = _extract_edge_ids(body)
            block.edge_endpoints = _extract_edge_endpoints(body)
            blocks.append(block)

        i = j + 1

    return blocks


def _extract_metadata(body_lines: list[str]) -> str:
    """Return the joined %%-stripped yaml document, or "" if no meta found."""
    out: list[str] = []
    saw_any = False
    for line in body_lines:
        m = _META_LINE.match(line)
        if m is None:
            continue
        saw_any = True
        out.append(m.group("body"))
    return "\n".join(out) if saw_any else ""


def _extract_node_ids(body_lines: list[str]) -> list[str]:
    """Return unique node ids declared in the diagram, in first-seen order."""
    seen: list[str] = []
    seen_set: set[str] = set()
    for raw in body_lines:
        if _META_LINE.match(raw):
            continue
        stripped = raw.strip()
        if not stripped or stripped.startswith("%"):
            continue
        # skip the flowchart direction declaration
        if stripped.lower().startswith(("flowchart", "graph")):
            continue
        for m in _NODE_DECL.finditer(stripped):
            nid = m.group("id")
            if nid not in seen_set:
                seen.append(nid)
                seen_set.add(nid)
    # also pick up plain ids used in edges that may not have shape syntax.
    # only useful for diagrams where a node is referenced before being declared
    # with a shape. we still need every referenced id in node_ids.
    for raw in body_lines:
        if _META_LINE.match(raw):
            continue
        stripped = raw.strip()
        if not stripped or stripped.startswith("%"):
            continue
        if stripped.lower().startswith(("flowchart", "graph")):
            continue
        for ident in _edge_endpoints(stripped):
            if ident not in seen_set:
                seen.append(ident)
                seen_set.add(ident)
    return seen


def _edge_endpoints(line: str) -> list[str]:
    """Pull bare identifier endpoints from an edge line.

    Splits the line on arrow markers; identifiers on either side are kept.
    """
    parts = re.split(r"[-=.~]+[->ox<]+", line)
    ids: list[str] = []
    for p in parts:
        p = p.strip()
        # drop trailing edge id and "@"
        p = re.sub(r"\s*[A-Za-z_][A-Za-z0-9_]*@\s*$", "", p)
        # drop label content [..], (..), {..}
        p = re.sub(r"[\[\(\{].*$", "", p).strip()
        if re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*", p):
            ids.append(p)
    return ids


def _extract_edge_ids(body_lines: list[str]) -> list[str]:
    """Return user-assigned edge ids declared in the diagram, in order."""
    seen: list[str] = []
    seen_set: set[str] = set()
    for raw in body_lines:
        if _META_LINE.match(raw):
            continue
        for m in _EDGE_ID.finditer(raw):
            eid = m.group("id")
            if eid not in seen_set:
                seen.append(eid)
                seen_set.add(eid)
    return seen


# matches a full single-edge declaration with a user-assigned id:
#   "<src> <eid>@<arrow> <dst>"
# src and dst are leading identifiers (optionally followed by shape syntax).
# arrow tokens include --> -.-> ==> --x --o <-- and variants.
_EDGE_DECL = re.compile(
    r"""
    (?P<src>[A-Za-z_][A-Za-z0-9_]*)            # source id
    (?:\s*[\[\(\{][^\]\)\}]*[\]\)\}])?         # optional shape on src
    \s+
    (?P<eid>[A-Za-z_][A-Za-z0-9_]*)@           # user-assigned edge id
    (?:[-=.~<>]|--?|==|\.-|x|o)+               # arrow body, very loose
    \s*
    (?:\|[^|]*\|\s*)?                          # optional |label|
    (?P<dst>[A-Za-z_][A-Za-z0-9_]*)            # destination id
    """,
    re.VERBOSE,
)


def _extract_edge_endpoints(body_lines: list[str]) -> dict[str, tuple[str, str]]:
    """Return ``{edge_id: (src, dst)}`` for every user-assigned edge.

    The match is conservative: it only registers edges that follow the
    ``src eid@<arrow> dst`` shape on a single line, which is the form mermaid
    v11.6 requires for user-assigned edge ids anyway.
    """
    out: dict[str, tuple[str, str]] = {}
    for raw in body_lines:
        if _META_LINE.match(raw):
            continue
        for m in _EDGE_DECL.finditer(raw):
            eid = m.group("eid")
            out.setdefault(eid, (m.group("src"), m.group("dst")))
    return out
