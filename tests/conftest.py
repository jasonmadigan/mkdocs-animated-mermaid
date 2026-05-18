"""Shared test fixtures."""

from __future__ import annotations

from pathlib import Path

import pytest

FIXTURES = Path(__file__).parent / "fixtures"


@pytest.fixture
def fixtures_dir() -> Path:
    return FIXTURES


@pytest.fixture
def valid_markdown() -> str:
    return (FIXTURES / "valid_flow.md").read_text(encoding="utf-8")


@pytest.fixture
def invalid_missing_edge_markdown() -> str:
    return (FIXTURES / "invalid_missing_edge.md").read_text(encoding="utf-8")


@pytest.fixture
def invalid_missing_node_markdown() -> str:
    return (FIXTURES / "invalid_missing_node.md").read_text(encoding="utf-8")
