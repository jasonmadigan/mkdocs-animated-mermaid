# Changelog

## Unreleased

### Changed

- Three-zone layout (diagram area, right panel, bottom bar) replaces the original sidebar layout.
- Client now owns mermaid rendering directly instead of observing via MutationObserver.
- Playback controls restyled with visual hierarchy: primary (play/pause), ghost (navigation), toggle (speed/loop) button variants.
- Diagram centred in its visual space and scaled proportionally.
- Sidebar header vertical space reduced.
- Playback speed cycle updated; default step duration tuned.

### Added

- Horizontal timeline rail with progress dots in the bottom bar.
- Progress dot row in the detail panel header.
- Kind-coloured step badges (response, internal, reject get distinct colours).
- Edge type legend in the bottom bar.
- Edge draw-in animation on all interactions (not just autoplay).
- Floating edge annotations with collision detection.
- Keyboard shortcut hints on playback control tooltips.
- `L` keyboard shortcut for loop toggle.
- Visual distinction for visited steps (left border accent).
- Scroll affordance (fade gradient) on overflowing step lists.
- Dark mode: overrides for mermaid inline node fills and label colours.
- Mobile layout: stacked zones with 44px touch targets.
- Standalone flow pages hide mkdocs footer.

### Removed

- Progress bar component (replaced by timeline rail and detail dot row).
- MutationObserver-based mermaid detection (client renders mermaid directly).
- `HANDOFF.md` (content covered by README and DESIGN.md).
- `mockups.html` (design exploration artefact).

## 0.1.0 - 2026-05-18

Initial release.

- mkdocs plugin discovers mermaid fences with `%% flow:` metadata.
- Pydantic schema, cross-reference validation, line-numbered errors.
- HTML injection wraps each animated diagram in a host `<div>` with sidecar JSON.
- TypeScript client provides playback (play, pause, prev, next, restart, speed, loop), step list, detail panel, keyboard shortcuts.
- Edge draw-in animation via the Web Animations API. Edge kind styling.
- CSS custom properties for theming. Inherits mkdocs-material's dark scheme.
- Five worked example flows under `docs/examples/`.
