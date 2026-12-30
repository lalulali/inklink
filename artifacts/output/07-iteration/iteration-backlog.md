# Iteration Backlog: Inklink — Cycle 1

**Created:** 2026-12-30
**Owner:** @product-manager
**Analytics Input:** `artifacts/output/07-iteration/analytics-insights.md`
**Previous PRD:** none (pre-pipeline phases were never tracked; pipeline repaired to `iteration` on 2026-12-30)

**Terms used:** UX means user experience. A PRD is a product requirements document. RICE is a ranking method: Reach × Impact × Confidence ÷ Effort. SVG, PNG, and HTML are the three export formats (vector image, raster image, web page). DOM means the browser's element tree. GA4 is Google Analytics 4. AI means artificial intelligence. VS Code is the Microsoft code editor.

---

> **In-flight work — do not duplicate.** A separate review round
> (`@code-reviewer` + `@qa-engineer`, transcript:
> `artifacts/output/roundtable/review-implementation-bugs_native_1.md`) is currently fixing the
> owner-reported bugs in viewport culling, SVG export links, render cache, citation/link parsing,
> VS Code line navigation, and footnote/line mapping. Those files are being edited right now;
> nobody on this backlog should touch them until that round lands.

---

## 1. Context

### 1.1 What we launched

Inklink v0.2.6 is live on the web and as a VS Code extension. Shipped surface: live
markdown-to-mindmap parsing, three layouts, minimap, search, images/tables/note blocks,
citations, exports (PNG/SVG/HTML), recovery, and a mobile drawer.

### 1.2 Key Findings

1. No event-level analytics exist; only pageviews are configured. "Bad UX" cannot be ranked until
   the funnel is recorded.
2. The changelog records repeated regressions across 0.2.1–0.2.6, and the active review round
   confirmed new rendering, export, cache, citation, and line-mapping defects.
3. Performance cost is DOM/layout churn (layout memoization, cache key, minimap redraw), not
   parsing; the 51-hour Canvas rewrite was never built and is not justified yet.

### 1.3 Success Assessment

No PRD or baseline exists to assess against. This cycle sets the baseline.

---

## 2. Prioritization

No reach data exists yet, so Reach is qualitative and RICE is not given a fake number.
Impact: 3 massive, 2 high, 1 medium. Confidence: 100/80/50%. Effort: S < 1 day, M 1–3 days, L 1–2 weeks.

| ID | Item | Reach | Impact | Confidence | Effort | Priority |
|----|------|-------|--------|------------|--------|----------|
| IB-001 | Land active bug-fix round (in flight, other agents) | all | 3 | 100% | — | In flight |
| IB-002 | Regression guard tests + web smoke | all | 3 | 80% | M | Must |
| IB-003 | GA4 funnel events | web visitors | 2 | 100% | S | Must |
| IB-004 | First-run fixes | new web visitors | 2 | 80% | S | Must |
| IB-005 | Performance hotspots from review findings | large-doc users | 2 | 80% | M | Should |
| IB-006 | Showcase wedge in Try Example | new visitors | 2 | 50% | S | Should |
| IB-007 | Verify mobile touch on a real device | mobile users | 1 | 80% | S | Should |
| IB-008 | Multi-file / workspace map | unknown | 3 | 50% | L | Later — needs demand |

---

## 3. Backlog Items

### IB-001: Land active bug-fix round

**Status:** In flight — owned by the active review round, not this backlog.
**Acceptance:** its confirmed defects are fixed with regression tests, `npm test` and build are
green, and its transcript records the outcome.

---

### IB-002: Regression guard tests + web smoke

**Priority:** Must-have
**Hypothesis:** If we add round-trip guards and one Playwright smoke flow, then data-loss and
rendering regressions stop reaching releases, because the defect classes in the changelog and
review have no test covering them.
**Effort:** Medium
**Starts:** after IB-001 lands; re-check the current test state first.

**Acceptance Criteria:**
- [ ] `npm test` passes consistently; `generators.ts` is no longer collected as a test.
- [ ] Automated checks cover: save → restore keeps `[^N]` footnote definitions; typing keeps
      collapsed state; markdown `[link](url)` labels are not treated as citations; culling and
      export keep connectors visible; VS Code `#L5-L7` file links open at the right line.
- [ ] One Playwright smoke: load app → open/enter markdown → map renders → click node reveals
      source → export completes.

**Links:**
- Evidence: `artifacts/output/07-iteration/analytics-insights.md` §4.1, §4.3
- Changelog: `vscode-extension/CHANGELOG.md`

---

### IB-003: GA4 funnel events

**Priority:** Must-have
**Hypothesis:** If we record the core funnel, then the next iteration can target the largest
observed drop-off instead of opinion.
**Effort:** Small

**Acceptance Criteria:**
- [ ] Events fire for: `app_open`, `example_opened`, `file_opened`, `markdown_edited`,
      `node_clicked`, `export_started`, `export_finished`, `recovery_shown`, `error_shown`.
- [ ] Verified in GA4 DebugView on the web app.
- [ ] No document content is sent in event parameters.

**Links:** `artifacts/output/07-iteration/analytics-insights.md` §3.1

---

### IB-004: First-run fixes

**Priority:** Must-have
**Hypothesis:** If the empty state offers a visible file-open action, uses copy that is true on
mobile, and stops blocking browser page zoom, then new visitors can start without knowing a
keyboard shortcut.
**Effort:** Small

**Acceptance Criteria:**
- [ ] Empty state includes a visible "Open file" action next to Try Example / Learn Basics.
- [ ] Empty-state copy no longer says "Start typing on the left" when the editor is hidden on
      mobile (`src/app/page.tsx` hides the editor below 768px).
- [ ] `src/app/layout.tsx` no longer sets `userScalable: false` / `maximumScale: 1`.

**Links:** `artifacts/output/07-iteration/analytics-insights.md` §7 Hypothesis 3

---

### IB-005: Performance hotspots

**Priority:** Should-have
**Hypothesis:** If we memoize layout measurement, key the render cache by content, throttle
minimap redraws, and record timings on the two fixtures, then large-map smoothness improves
without the Canvas rewrite.
**Effort:** Medium
**Starts:** after IB-001 lands — the renderer files are in that round's scope.

**Acceptance Criteria:**
- [ ] Recorded before/after: time to first map and pan/redraw timing on the 75-node rich doc and
      the 1000-node fixture (`performance_test_1000.md`, `large-test-map.md`).
- [ ] Repeated layout measurement is memoized per unchanged subtree.
- [ ] Measure-cache key includes text content, not length.
- [ ] Minimap redraw is throttled to animation frames, not every transform event.
- [ ] Keep or reject the Canvas rewrite based on the recorded numbers; do not start it here.

**Links:** `artifacts/output/07-iteration/analytics-insights.md` §4.2,
`.artifacts/renderer-performance-plan.md`

---

### IB-006: Showcase the wedge in Try Example

**Priority:** Should-have
**Hypothesis:** If the example document demonstrates what outline-only tools cannot (footnote
citations plus tables, images, code/quote blocks), then new users see the difference on first
click. `public/visualization-example.md` has tables, images, and code blocks but zero footnote
definitions.
**Effort:** Small

**Acceptance Criteria:**
- [ ] Example includes at least one working footnote reference + definition that opens the
      citation tooltip, plus a markdown link label and a VS Code file link with line range.
- [ ] The example renders cleanly in both web and VS Code.

---

### IB-007: Verify mobile touch on a real device

**Priority:** Should-have
**Hypothesis:** The mobile plan (`.artifacts/mobile_layout_plan.md`) still lists touch gestures
and selection feedback unchecked while the 0.2.0 changelog claims multi-touch pan/zoom shipped.
Confirm which is true on a phone before claiming either.
**Effort:** Small

**Acceptance Criteria:**
- [ ] Pinch-zoom, pan, node tap, and tap-to-reveal verified on a real phone; findings recorded
      and the stale plan checkboxes corrected.

---

### IB-008: Multi-file / workspace map

**Priority:** Could-have — Later; needs demand evidence.
**Hypothesis:** If users ask to navigate a folder of markdown files as one map, a workspace view
becomes the next big capability. No evidence exists yet.
**Effort:** Large — route to `/design` before any build if evidence appears.

---

## 4. Out of Scope

| Item | Reason | Revisit In |
|------|--------|------------|
| Canvas renderer rewrite | ~51 planned hours; measured cost is DOM/layout churn and no user complaint is recorded | After IB-005 numbers exist |
| AI features | No user evidence; cost/latency/error risk against a promise of accurate structure | After funnel data |
| Hosted sharing / accounts | New backend and auth surface; not needed for local-first value | Next cycle at the earliest |
| Collab / live multiplayer | No demand signal; large architectural change | Next cycle |

---

## 5. Success Criteria for This Iteration

| Metric | Current | Target | Measurement Method |
|--------|---------|--------|--------------------|
| Data-loss or rendering regressions | Repeated per changelog; active defects open | 0 in next release | IB-001/IB-002 tests + review |
| Test suite | Mid-flight; core unit tests only | Green + guards + 1 smoke | `npm test` + Playwright |
| Funnel events | 0 | 9 events verified | GA4 DebugView |
| First-run fixes | Not shipped | Shipped | Manual check on mobile + desktop |
| Perf baseline | Unrecorded | Time-to-map recorded on both fixtures | Timed runs |
| Activation (edit or open in first session) | Unmeasured | Baseline set after 7 days of events | GA4 |

**Open owner input:** next-quarter goal — VS Code installs/retention, web users, or revenue —
sets which activation metric becomes the north star.

---

## 6. Iteration Timeline

| Phase | Duration | Key Deliverables |
|-------|----------|-----------------|
| In flight | now | IB-001 bug fixes land; re-check tests and build |
| Week 1 | 3–5 days | IB-002 guards + smoke, IB-003 events, IB-004 first-run fixes |
| Week 2 | 3–5 days | IB-005 perf hotspots + measurements, IB-006 showcase, IB-007 mobile check |
| Measure | 7–14 days after events start | baseline activation; pick the next cycle from data |

**Total cycle:** about 2 weeks of work plus 1–2 weeks of measurement.

---

**Document info:**
- Version: 1.0
- Author: @product-manager
- Date: 2026-12-30
- Depends on: `artifacts/output/07-iteration/analytics-insights.md`
