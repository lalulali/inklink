# Lessons Learned


### [LESSON] Culling must preserve visible children and export links [date: 2026-12-30] [agent: round-table]
Viewport culling that hides a link when either endpoint is offscreen disconnects on-screen children from an offscreen parent on large maps. Keep links when either endpoint is visible, restore path.link during SVG export, and use mirrored left-side node boxes. Measurement cache keys must hash actual text/block content, not length, or same-length edits reuse stale display lines. Performance on large maps comes from memoizing layout measurements and skipping render work for culled nodes.
**Status:** active
**Session:** w-b31ca7594b68
