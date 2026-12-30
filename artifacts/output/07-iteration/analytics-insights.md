# Analytics Insights: Inklink post-launch baseline (v0.2.6)

**Analysis Date:** 2026-12-30
**Analysis Period:** repository evidence through 2026-12-30
**Analyst:** @product-manager, from repository evidence (no event-level product analytics exist yet)

**Terms used:** UX means user experience. A PRD is a product requirements document. SVG, PNG, and HTML are the three export formats (vector image, raster image, web page). DOM means the browser's element tree. GA4 is Google Analytics 4. AI means artificial intelligence. VS Code is the Microsoft code editor.

---

## 1. Executive Summary

Inklink is live at v0.2.6 on the web and as a VS Code extension, but there is no event-level
product data to analyze. The web app loads Google Analytics pageviews only
(`src/app/layout.tsx` configures `gtag('config')` and has no `gtag('event')` calls anywhere in
`src/`). The VS Code extension has no telemetry. Every finding below comes from repository
evidence and an active bug-review round, so reach, conversion, and retention are unknown.

The highest-value next step is a short trust and instrumentation pass: finish the in-flight bug
fixes, add regression guards, and start recording the funnel before ranking UX work by guesswork.

---

## 2. Success Metrics vs. Targets

No PRD success criteria exist (the pre-pipeline phases were never tracked), so there is no
baseline to compare against.

| Metric | Target | Actual | Status |
|---|---|---|---|
| Event-level funnel coverage | Track first-run and core loop | 0 events; pageviews only | ❌ |
| Data-loss / regression rate | 0 per release | Regression history below; active bug round open | 🟡 |
| Automated test coverage | Core + component + one e2e smoke | 29 core unit tests only; no component/e2e tests | 🟡 |
| Performance on large maps | Measured on both fixtures | Fixtures exist; no recorded baseline | ❌ |

---

## 3. User Behavior Analysis

### 3.1 Funnel Analysis

Not measured. The intended funnel to instrument:

`app_open → example_opened / file_opened → markdown_edited → node_clicked → export_started → export_finished`

### 3.2 User Segments

Unknown. Two surfaces exist (web browser and VS Code webview); there is no data splitting
behavior between them.

### 3.3 Feature Usage Patterns

Unknown. Shipped surfaces include layouts, exports (PNG/SVG/HTML), images, tables, note blocks,
citations, minimap, search, recovery, and mobile drawer.

---

## 4. Error and Performance Data

### 4.1 Open defects under active repair

The review round (`@code-reviewer` + `@qa-engineer`, transcript:
`artifacts/output/roundtable/review-implementation-bugs_native_1.md`, 2026-12-30) has confirmed
defects in the current working tree. That round is fixing them now; this backlog does not
duplicate the fixes.

- Viewport culling hides links to off-screen parents while children stay visible
  (`src/platform/web/d3-renderer.ts`); left-side culling uses the wrong box
  (`src/platform/web/viewport-culler.ts`).
- SVG export restores hidden nodes but not hidden links, so exports can miss connectors.
- Render cache key uses text length, so a same-length edit can keep stale node text.
- Markdown link labels can be misparsed as citation tokens.
- VS Code `#L5-L7` link parsing leaves a stray suffix and line numbers are off by one.
- Standalone export omits `MAX_NODE_WIDTH`, giving non-root nodes a `NaN` wrap width.
- Footnote extraction shifts source-line mapping and ignores code fences / multi-line definitions.
- Whitespace-only lines become node content in a 106-node fixture (27 nodes affected).

Regression history in `vscode-extension/CHANGELOG.md` shows repeated fixes across 0.2.1–0.2.6:
collapsed state lost while typing, reveal-on-double-click broken, saved citations wiped on
restart, file links not opening.

### 4.2 Performance Data

No recorded end-to-end benchmark. Measured from the active review round:

- A 106-node fixture parses in about 4.8 ms and lays out all-expanded in about 7.2 ms.
- The cost is dominated by renderer DOM/transition churn, unmemoized layout measurement,
  full parse + layout on every 50 ms edit debounce, minimap redraws on every transform frame,
  and hide-only culling.
- The Canvas migration plan in `.artifacts/renderer-performance-plan.md` (~51 hours) was never
  built; no user complaint about 1,000-node maps has been recorded.

### 4.3 Test baseline

At the last clean check, `npm test` ran 29 tests over core parser/state/command logic and one
suite failed because `generators.ts` is collected as a test. No component or end-to-end tests
exist despite `playwright` being installed. Test results are mid-flight while the bug round edits
source files; re-check after it lands.

---

## 5. A/B Test Results

Not applicable. No experiments have been run.

---

## 6. Qualitative Feedback

- Owner request (2026-12-30): improve Inklink across bad UX, new features, and performance.
- Owner-reported bugs are being reproduced and fixed right now by a separate agent round.
- No user interviews, reviews, or support tickets have been collected in this repository.

---

## 7. Iteration Hypotheses

### Hypothesis 1: Reliability first
- **If we** add round-trip regression tests and an end-to-end smoke check after the active bug
  round lands, **then** data-loss and rendering regressions stop reaching releases,
  **because** the changelog and active review show defects recurring in paths with no test guard.
- **Priority:** Must-have. **Effort:** Medium.

### Hypothesis 2: Instrument the funnel
- **If we** emit GA4 events for open, edit, node click, export, recovery, and error, **then**
  the next UX priorities can be chosen from observed drop-off instead of opinion,
  **because** zero events exist today.
- **Priority:** Must-have. **Effort:** Small.

### Hypothesis 3: Fix first-run contradictions
- **If we** make the empty state offer a visible file-open action, match mobile copy, and stop
  blocking page zoom, **then** new visitors can start without knowing a keyboard shortcut,
  **because** the current empty state says "start typing on the left" while phones hide the
  editor and `layout.tsx` sets `userScalable: false`.
- **Priority:** Must-have. **Effort:** Small.

### Hypothesis 4: Fix measured performance hotspots before rewriting the renderer
- **If we** memoize layout measurement, key the cache by content, throttle minimap redraw, and
  record timings on the two fixtures, **then** large-map smoothness improves at a fraction of the
  Canvas rewrite cost, **because** measured cost is DOM/layout churn, not parsing.
- **Priority:** Should-have. **Effort:** Small–Medium, after the active bug round lands.

---

## 8. Recommendations

### The "So What?" map

- **Observation:** The changelog lists repeated regression fixes across 0.2.1–0.2.6, and the
  active review round found new export, culling, cache, citation, and line-mapping defects; tests
  cover core logic only.
- **Insight:** Changes ship without a regression net on a tool that edits user documents, so each
  visible fix carries risk of a new trust-breaking bug.
- **Action:** @product-manager adds guard tests once the bug round lands; the bug round keeps
  ownership of its fixes. Track next release against zero data-loss/rendering regressions.

- **Observation:** The only analytics call is `gtag('config')`; no events fire.
- **Insight:** UX priorities cannot be ranked from evidence until the funnel is recorded.
- **Action:** @product-manager files the event list (IB-003); @developer implements it.

### Quick Wins (High impact, Low effort)
1. Add GA4 funnel events.
2. Fix first-run empty-state contradictions.
3. Add citations to the showcase example so "Try Example" shows the wedge feature.

### Strategic Bets (High impact, Higher effort)
1. Guard-test suite and one Playwright smoke covering open/edit/reveal/export.
2. Performance hotspot fixes (layout memoization, cache key, minimap throttle) from the review
   findings.

### Deprioritize
1. Canvas renderer rewrite — hold until measured hotspots and real documents show it is needed.
2. AI features — no user evidence; adds cost and error risk to a product that promises accurate structure.
3. Multi-file workspace map — largest new capability; wait for signal that users want it.

---

## 9. Next Steps

- [x] Load the `/iterate` skill to act on these insights
- [x] @product-manager to prioritize the iteration backlog (`artifacts/output/07-iteration/iteration-backlog.md`)
- [ ] @product-design/@developer for the Now items, after the active bug round lands
- [ ] Schedule the next analytics review 7–14 days after events start firing

---

**Document info:**
- Version: 1.0
- Author: @product-manager
- Date: 2026-12-30
