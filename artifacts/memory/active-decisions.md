# Active Decisions


### [PRODUCT] Inklink improvement cycle starts with trust and instrumentation [date: 2026-12-30] [agent: product-manager]
Pipeline state repaired 2026-12-30: untracked pre-pipeline phases marked skipped, current phase set to iteration. Cycle 1 order: land the in-flight bug-fix round first, then regression guards + Playwright smoke, GA4 funnel events, first-run fixes; perf hotspots and example showcase next. Canvas rewrite, AI features, multi-file map are on hold until evidence. Owner-reported bug fixes stay owned by the active review round.
**Status:** active
**Session:** w-2f3c5f15303b

### [CODE] Roundtable review fixes: citations, VS Code links, culling, performance [date: 2026-12-30] [agent: round-table]
Reviewed current Inklink implementation with @code-reviewer and @qa-engineer. Confirmed and fixed: Markdown links misparsed as citations; VS Code #L5-L7 range links and 1-based line offsets; missing large-map connectors from viewport culling and SVG export; left-side culling boxes; export MAX_NODE_WIDTH NaN wrap; stale measurement cache on same-length edits; source-line drift after footnote extraction; fenced/multiline footnotes; blank lines appended to node content; hanging-indent width; layout measurement memoization; hidden-node render work; adaptive editor debounce for large documents; citation tooltip timer races. Verification: 48 Jest tests pass, tsc --noEmit clean, Next.js and VS Code extension builds pass. Transcript: artifacts/output/roundtable/review-implementation-bugs_native_1.md.
**Status:** active
**Session:** w-b31ca7594b68
