# Roundtable Transcript — Review Current Implementation and Fix All Bugs

- Date: 2026-12-30
- Mode: native (independent subagent seats)
- Phase at intake: validation (pipeline-state.json) — repo has uncommitted implementation work in a later execution stage; phase drift noted.
ROSTER: @code-reviewer,@qa-engineer
- [TOPIC-PREMISE: sound]
- Topic: Review the current implementation and fix all bugs.
- Scope: current uncommitted working tree, including citation parsing/rendering/tooltip, serialization round-trips, node width/wrapping, and VS Code extension link handling.
- POINTS:
  - P1 [agenda] — Review the current uncommitted implementation for correctness bugs and regressions.
  - P2 [facet] — Verify citation parsing, click/tooltip behavior, and save/restore round-trips.
  - P3 [facet] — Verify VS Code extension link handling and line-range navigation.
  - P4 [facet] — Verify node width/wrapping/layout and minimap/status bar changes.
  - P5 [agenda] — Fix every confirmed bug with regression tests and verify tests/build.

## Phase 1 — Position Stating

### @code-reviewer (Scout) — Position 1

Reproduced the user's fixture in the running app and found a live viewport-culling defect plus concrete large-map performance hot paths.

- Link visibility is hidden whenever either endpoint is culled (`src/platform/web/d3-renderer.ts:443-456`, `:2564-2566`). With >30 visible nodes, an off-screen parent (`Anteraja Mobile App`) is culled and all of its parent→child links disappear while on-screen descendants remain; leaf children look disconnected. Left-side nodes are also culled with the wrong box (`src/platform/web/viewport-culler.ts:47-52`).
- The same culling leaves hidden links hidden in SVG export.
- Additional confirmed blockers: Markdown link labels like `[link](url)` are misparsed as citation tokens because `\[[a-zA-Z0-9_-]+\]` precedes the link alternative in `src/core/utils/text-rendering.ts:64`, `:209`; VS Code `#L5-L7` leaves `-L7` on the path and line numbers are off by one in `vscode-extension/src/extension.ts:319-368`; standalone export omits `MAX_NODE_WIDTH` in its embedded config, giving non-root nodes `NaN` wrap width (`src/platform/web/web-export-manager.ts:694-709`, `:1169`).
- Source-line mapping after footnote extraction uses `lines[i]` instead of `cleanLines[i]` (`src/core/parser/tree-builder.ts:100`, `:182-183`, `:211-214`); footnote extraction ignores code fences and multi-line definitions (`src/core/parser/citations.ts:61-84`); hanging indent is not included in measured width (`d3-renderer.ts:1429` vs `base-layout.ts:50-84`).
- Performance: layout recomputes `getSubtreeHeight`/`getNodeWidth`/`getNodeHeight` without memoization (`base-layout.ts:375`, `:411-424`); renderer measures all nodes, builds all DOM and clip paths, and transitions all links; measurement cache key uses text length not text (`d3-renderer.ts:471-494`); every edit reparses the full document on a 50ms debounce.
- Tooltip/citation defects: unresolved citation click no-ops when no footnotes exist (`canvas.tsx:161-170`), tooltip dismiss/auto-hide timers race (`citation-tooltip.tsx:67-91`), and external links open without `noopener`.

[VERDICT: FALSIFIED]

### @qa-engineer (Nina) — Position 1

The fixture parses correctly to 106 nodes and the five reported siblings exist with correct parent pointers. The exact selective live failure did not reproduce under a normal expansion/fit-view Playwright run, so that screenshot state remains unverified.

- Confirmed reproducible export failure: `prepareSVG()` restores hidden nodes but not hidden links, so after expanding >30 nodes and not fitting view, hidden culled links stay hidden in SVG export (`src/platform/web/web-export-manager.ts:59-100`). Reproduced 20 hidden nodes and 23 hidden links; export restores nodes only.
- Confirmed live asymmetry: culling includes nodes independently while `renderLinks` requires both endpoints visible, so a culled parent with a visible child loses the connector (`d3-renderer.ts:443-456`, `:2565-2566`).
- Whitespace-only lines become node content (`src/core/parser/tree-builder.ts:112-113`, `206-215`): 27 of 106 fixture nodes contain trailing `\n`; serialization is not byte-stable and inflates node heights.
- Stale render cache reproduced on same-length edit: `Alpha` → `Gamma` leaves `Alpha` visible because `getMeasureContentKey` hashes only `display.length` (`d3-renderer.ts:471-494`, `:1310-1312`).
- Large-map cost is render/DOM churn more than raw parse: fixture parses in ~4.8ms and all-expanded layouts in ~7.2ms, while renderer DOM/transition work scales with expanded nodes. Additional hotspots: unmemoized layout measurement, full parse+layout per 50ms edit debounce, hide-only culling, minimap redraw per transform frame, timing-based export waits, and missing `MAX_NODE_WIDTH` in export config.

[VERDICT: FALSIFIED]

## Phase 2 — Targeted Cross-Examination

[ROUND: 1]
[FOCUS: P6]

### @qa-engineer -> @code-reviewer

[CONCESSION: My "not reproduced" Playwright run only tested the parent-visible state and therefore does not falsify your offscreen-parent live-culling reproduction; the culler/link visibility code and my all-expanded hidden-link counts confirm the disconnected-node mechanism, though I still reject "show link whenever child is visible" or naive nearest-visible-ancestor clipping as complete fixes because of long offscreen paths, undefined visible ancestors, per-pan clipping cost, and export/left-side gaps.]

Challenge to the proposed fix: `keep link if child visible` can render very long curves from a far-offscreen parent across unrelated on-screen nodes, and `nearest visible ancestor` fabricates an edge that does not exist (or is undefined when no ancestor is visible). The export and left-side culling defects also remain untouched by a link-visibility-only change. A sound fix needs explicit semantics for offscreen-parent links plus export tests.

### @code-reviewer -> @qa-engineer

[CONCESSION: I overstated live viewport culling as the root cause of the exact user screenshot. QA's normal-expansion test and the shared `visibleIds` control of nodes and links show that a settled live render with the parent on-screen keeps those sibling links visible; culling is confirmed for offscreen-parent live cases, mid-gesture stale culling, and culling-contaminated exports, not proven for that specific static live frame.]

The screenshot symptom is confirmed through three paths: offscreen-parent live culling, mid-gesture stale culling before zoom end, and SVG/PNG export cloning a culled canvas where `prepareSVG()` restores nodes but not `path.link`. The fix should restore links on export, refresh/relax link culling for visible endpoints, and avoid inventing false ancestor edges. The measurement-cache stale-text bug is stronger than stale dimensions because cached `displayLines` are reused.

```roundtable-coverage
panel: @code-reviewer, @qa-engineer
challenges:
- @qa-engineer -> @code-reviewer: Tests the live culling root-cause claim against the parent-visible control and challenges long offscreen paths, fake visible-ancestor edges, per-pan cost, and export/left-side gaps.
- @code-reviewer -> @qa-engineer: Challenges the "not reproduced" claim as not covering the offscreen-parent state, and confirms export restoration plus measurement-cache stale-text failures as independent paths.
```

## Phase 3 — Defense & Justified Concession

[ROUND: 1]
[FOCUS: P6]

[CONCESSION: @qa-engineer — my normal-expansion run covered only the parent-visible state and does not falsify the offscreen-parent culling reproduction.]
[CONCESSION: @code-reviewer — I overstated live culling as the root cause of the exact static screenshot; the confirmed mechanisms are offscreen-parent culling, mid-gesture stale culling, and culling-contaminated exports.]

[RED-TEAM: @qa-engineer]

## Phase 4 — Synthesis

The implementation is not ship-ready as reviewed: the panel confirmed broken single-word Markdown links, failed VS Code line-range links with off-by-one navigation, missing connectors on large expanded maps and exports, stale node text after same-length edits, whitespace corruption in parsed nodes, and avoidable large-map lag.

- What is wrong: citation token regexes run ahead of Markdown link parsing, so `[link](url)` renders as a citation plus raw URL; it matters because ordinary links in documents stop working; users get a false “no footnote” popup instead of opening the link.
- What is wrong: VS Code link handling strips only `#L5` from `#L5-L7`, leaving `-L7` on the filename, and passes a 1-based line as a 0-based position; it matters because most citations in the supplied Markdown use ranges and land on the wrong line or fail to open.
- What is wrong: links are hidden whenever either endpoint is culled, SVG export restores hidden nodes but not hidden links, left-side culling boxes are mirrored wrong, and the embedded export config lacks `MAX_NODE_WIDTH`; it matters because large maps lose connectors and exported HTML/PNG/SVG nodes stop wrapping.
- What is wrong: the renderer measurement cache keys on text length instead of text, tree-builder reads original line indices while iterating filtered lines, blank separators are appended to node content, and footnote extraction ignores fences/multiline continuations; it matters because live edits show stale text, editor sync drifts, autosave rewrites files, and code blocks lose literal `[^1]:` lines.
- What is wrong: layout repeats unmemoized wrapping/measurement, renderer performs text/block work for culled nodes, and large-document edits reparse at 50ms; it matters because expanded large maps feel heavy and become sluggish while editing.
- Recommendation: fix the confirmed blockers before shipping. The host is applying the fixes against this working tree and will re-run unit tests, type-check, and builds; the owner choice is recorded below.

[USER-DECISION: Fix the confirmed blockers before shipping, or ship the current implementation as-is? Fixing delays release but removes broken Markdown links, failed VS Code line links, missing connectors, stale edits, and large-map lag; shipping as-is exposes those failures to users.]

[SYNTHESIS: REFRAME]

```roundtable-points
points: P1 [agenda], P2 [facet], P3 [facet], P4 [facet], P5 [agenda], P6 [agenda], P7 [agenda]
dispositions:
- P1: covered — Confirmed blockers in link parsing, VS Code link handling, export wrap config, source-line mapping, footnote extraction, stale measurement cache, and whitespace parsing.
- P2: covered — Fixed citation-vs-link precedence, only link citations with definitions, preserve fenced/multiline footnotes, fix source lines/blank lines, and harden tooltip/canvas click/timer behavior.
- P3: covered — Fixed VS Code `#L5-L7` stripping, URI decoding, and 1-based-to-0-based line reveal; rebuilt webview and extension.
- P4: covered — Fixed left-side culling boxes, single-endpoint link visibility, SVG export link restoration, hanging-indent measurement, and export wrap configuration.
- P5: covered — Host applied fixes with 48 passing Jest tests, clean `tsc --noEmit`, and successful Next.js plus VS Code extension builds.
- P6: covered — Confirmed offscreen-parent link culling and export restoration; fixed `isLinkVisible`, left-side culling boxes, and SVG link restoration with regression tests.
- P7: covered — Memoized layout width/height/subtree measurements, skipped culled-node render work, keyed measurement cache on content hashes, and debounced large-document edits; verified builds and tests.
```
