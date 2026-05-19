"""Pydantic v2 models for the flow metadata schema."""

from __future__ import annotations

import re
from enum import Enum

from pydantic import BaseModel, ConfigDict, Field, field_validator

_SLUG = re.compile(r"^[a-z0-9][a-z0-9_-]*$")


class StepKind(str, Enum):
    request = "request"
    response = "response"
    internal = "internal"
    reject = "reject"


class Step(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    id: int = Field(..., ge=1)
    edge: str = Field(..., min_length=1)
    title: str = Field(..., min_length=1)
    summary: str = Field(..., min_length=1)
    detail_ref: str | None = Field(default=None, alias="detailRef")
    highlight_nodes: list[str] = Field(default_factory=list, alias="highlightNodes")
    step_ms: int | None = Field(default=None, ge=1, alias="stepMs")
    kind: StepKind = StepKind.request

    @field_validator("edge")
    @classmethod
    def _edge_not_blank(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("must not be blank")
        return v

    @property
    def resolved_detail_ref(self) -> str:
        return self.detail_ref or f"step-{self.id}"


class Flow(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    id: str = Field(..., min_length=1)
    title: str = Field(..., min_length=1)
    description: str | None = None
    default_step_ms: int = Field(default=2500, ge=1, alias="defaultStepMs")
    steps: list[Step] = Field(..., min_length=1)

    @field_validator("id")
    @classmethod
    def _id_is_slug(cls, v: str) -> str:
        if not _SLUG.fullmatch(v):
            raise ValueError("must be a url-safe slug: lowercase letters, digits, '-', '_'")
        return v


class Document(BaseModel):
    """Top-level document with a single ``flow`` key."""

    model_config = ConfigDict(extra="forbid")

    flow: Flow
