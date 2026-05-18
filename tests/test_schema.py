"""Pydantic schema validation tests."""

from __future__ import annotations

import pytest
from pydantic import ValidationError

from mkdocs_animated_mermaid.schema import Document, Flow, Step, StepKind


def _step(**overrides: object) -> dict[str, object]:
    base: dict[str, object] = {
        "id": 1,
        "edge": "e1",
        "title": "Step",
        "summary": "Does a thing.",
    }
    base.update(overrides)
    return base


def _flow(**overrides: object) -> dict[str, object]:
    base: dict[str, object] = {
        "id": "example",
        "title": "Example",
        "steps": [_step()],
    }
    base.update(overrides)
    return base


def test_minimal_valid_flow() -> None:
    flow = Flow.model_validate(_flow())
    assert flow.id == "example"
    assert flow.default_step_ms == 1500
    assert flow.steps[0].kind is StepKind.request


def test_default_detail_ref_uses_step_id() -> None:
    step = Step.model_validate(_step(id=3))
    assert step.resolved_detail_ref == "step-3"


def test_custom_detail_ref_via_alias() -> None:
    step = Step.model_validate(_step(detailRef="custom-anchor"))
    assert step.resolved_detail_ref == "custom-anchor"


def test_step_kind_enum() -> None:
    step = Step.model_validate(_step(kind="response"))
    assert step.kind is StepKind.response


def test_invalid_step_kind_rejected() -> None:
    with pytest.raises(ValidationError):
        Step.model_validate(_step(kind="bogus"))


def test_step_id_must_be_positive() -> None:
    with pytest.raises(ValidationError):
        Step.model_validate(_step(id=0))


def test_step_edge_required() -> None:
    payload = _step()
    del payload["edge"]
    with pytest.raises(ValidationError):
        Step.model_validate(payload)


def test_step_title_required() -> None:
    payload = _step()
    del payload["title"]
    with pytest.raises(ValidationError):
        Step.model_validate(payload)


def test_step_summary_required() -> None:
    payload = _step()
    del payload["summary"]
    with pytest.raises(ValidationError):
        Step.model_validate(payload)


def test_step_rejects_unknown_fields() -> None:
    with pytest.raises(ValidationError):
        Step.model_validate(_step(unknown="x"))


def test_flow_id_must_be_slug() -> None:
    with pytest.raises(ValidationError):
        Flow.model_validate(_flow(id="Has Spaces"))
    with pytest.raises(ValidationError):
        Flow.model_validate(_flow(id="UPPER"))


def test_flow_id_accepts_dashes_and_underscores() -> None:
    Flow.model_validate(_flow(id="tools-call"))
    Flow.model_validate(_flow(id="tools_call"))
    Flow.model_validate(_flow(id="a1"))


def test_flow_steps_required() -> None:
    with pytest.raises(ValidationError):
        Flow.model_validate(_flow(steps=[]))


def test_default_step_ms_alias() -> None:
    flow = Flow.model_validate(_flow(defaultStepMs=2000))
    assert flow.default_step_ms == 2000


def test_step_ms_alias_override() -> None:
    step = Step.model_validate(_step(stepMs=500))
    assert step.step_ms == 500


def test_step_ms_must_be_positive() -> None:
    with pytest.raises(ValidationError):
        Step.model_validate(_step(stepMs=0))


def test_highlight_nodes_alias() -> None:
    step = Step.model_validate(_step(highlightNodes=["a", "b"]))
    assert step.highlight_nodes == ["a", "b"]


def test_document_must_have_flow() -> None:
    with pytest.raises(ValidationError):
        Document.model_validate({})


def test_document_rejects_extra_top_level_keys() -> None:
    with pytest.raises(ValidationError):
        Document.model_validate({"flow": _flow(), "other": 1})


def test_round_trips_with_aliases() -> None:
    raw = _flow(defaultStepMs=2500, steps=[_step(stepMs=200, highlightNodes=["x"])])
    flow = Flow.model_validate(raw)
    dumped = flow.model_dump(by_alias=True)
    assert dumped["defaultStepMs"] == 2500
    assert dumped["steps"][0]["stepMs"] == 200
    assert dumped["steps"][0]["highlightNodes"] == ["x"]
