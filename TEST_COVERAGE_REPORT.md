# Test Coverage Report

## Summary

The test suite now passes, but the repository-wide coverage target is not met.
Coverage collection was expanded from selected business-logic modules to
production runtime code across `src/`, so the final percentage is not directly
comparable to the earlier narrower baseline.

| Metric | Initial baseline* | Earlier scoped run* | Latest repository run |
| --- | ---: | ---: | ---: |
| Jest suites | 158 passed | 172 passed | 201 passed |
| Jest tests | 977 passed | 1,075 passed | 1,211 passed |
| Statements | 86.98% | 90.13% | 84.13% |
| Branches | 71.40% | 72.19% | 75.23% |
| Functions | 91.40% | 95.21% | 81.84% |
| Lines | 86.98% | 90.13% | 84.13% |

`*` The first two runs used the former, narrower collection scope (112 files).
The final run instruments 279 runtime source files. It excludes only test files,
declaration files, type-only contracts, fixtures, mocks, and test utilities.
No application routes or components are excluded. The 90% statement, function,
and line thresholds remain unchanged; Jest exits with a coverage-threshold
failure despite all 201 test suites and 1,211 tests passing. The latest run
improved from 83.27% statements / lines, 75.01% branches, and 80.82% functions
to the figures above, but has not reached 90%.

## Module Coverage

Percentages below are from the final Jest coverage run.

| Source area | Statements | Branches | Functions | Priority / notes |
| --- | ---: | ---: | ---: | --- |
| `src/app` | 32.39% | 69.63% | 25.71% | High: page and layout entry points need route-level coverage. |
| `src/components` | 80.64% | 77.80% | 68.92% | Critical: reusable UI and forms are the largest remaining gap. |
| `src/contexts` | 84.02% | 75.00% | 60.00% | High: auth/context lifecycle and failure paths remain. |
| `src/lib` | 90.23% | 73.20% | 95.85% | Medium: branch gaps remain in API clients and normalizers. |
| `src/utils` | 88.12% | 71.82% | 96.67% | Medium: improve conditional and invalid-input coverage. |
| `src/data` | 99.12% | 79.07% | 95.24% | Low: mostly data-driven branches and static configuration. |
| `src/constants` | 97.88% | 67.74% | 100.00% | Low: remaining branch-only cases. |
| `src/hooks` | 100.00% | 100.00% | 100.00% | Covered in the current Jest collection. |
| `src/services` | 100.00% | 100.00% | 100.00% | Covered in the current Jest collection. |

## Work Completed

- The suite currently contains 201 Jest test files. Eight focused suites were
  added since the previous 193-suite coverage run, and existing moderation
  popup tests were expanded.
- Added focused coverage for route handlers, API clients, upload validation,
  authentication gates, management filters/table behavior, moderation filters,
  sanitized HTML, form helpers/state, engagement hooks, and URL/data
  normalization.
- Kept tests deterministic and API-independent; the existing MSW setup now
  fails on unhandled requests. The Next Link Jest shim also filters Next-only
  props rather than forwarding invalid DOM attributes.
- Expanded `jest.config.ts` collection to include runtime source files while
  preserving the existing thresholds.
- No production application behavior was changed.

## Remaining Gaps

The inventory contains 295 non-test TypeScript/TSX source files and 201 Jest
test files. 120 source files do not have a same-directory, same-name adjacent
test. This is a filename-based count, not a claim that every such file is
untested: some are exercised by sibling integration tests or are Next.js
wrappers. The 120 are grouped as follows:

| Area | Files without an adjacent test | Reason / next step |
| --- | ---: | --- |
| `src/app` | 26 | Add route/page-level verification. Async Server Components should be exercised through E2E where Jest cannot render them reliably. |
| `src/components` | 64 | Prioritize interaction-heavy forms, detail bridges, accessibility, and loading/error states; do not add render-only tests for presentational primitives. |
| `src/data` | 13 | Review data-driven branches; many modules are static configuration and already have high aggregate coverage. |
| `src/lib` | 1 | `src/lib/id-crypto/index.ts` is a re-export barrel; test the underlying implementation instead. |
| Test-support/type-only files | 16 | No behavior tests warranted: 9 type contracts, 3 fixtures, 2 MSW files, and 2 test utilities. These are excluded from runtime coverage for that reason. |

Highest-priority runtime gaps include app route/page entry points, form and
moderation components, rich-text editors, landing components, context lifecycle
branches, and API failure/normalization branches. The latest Jest console table
is authoritative for the reported repository-wide metrics; the generated
`coverage/lcov-report/index.html` contains per-file details.

## Validation Results

| Command | Result |
| --- | --- |
| `npm test -- --coverage` | 201 suites and 1,211 tests passed; coverage gate failed at 84.13% statements, 75.23% branches, 81.84% functions, and 84.13% lines. |
| `npm run typecheck` | Passed. |
| Targeted ESLint on added tests | Passed. |
| `npm run lint` | Failed on existing repository-wide lint findings, including React Hooks/compiler errors and warnings. |
| `npm run build` | Passed. Next.js warned that a parent-directory `package-lock.json` is outside the repository root. |
| `npm run test:e2e` | Blocked: all 62 Chromium/mobile tests failed to launch because the Playwright Chromium headless-shell executable is not installed. No browser was downloaded. |
| Standalone runtime validation | 4 of 5 assertions passed: typecheck, Jest test-result parsing, production build, and homepage HTTP probe. Lint failed on repository-wide findings above. All 1,211 tests passed; the Jest process reports failure because the unchanged coverage thresholds are unmet. |

## Recommended Next Steps

1. Add page and route coverage for the 26 app entry points, using E2E for
   server-rendered flows.
2. Expand tests for interaction-heavy components and forms (especially rich
   editors, written-story forms, management and moderation views), targeting
   uncovered branches rather than adding shallow render assertions.
3. Address context/authentication failure and lifecycle paths.
4. Install the project-matched Playwright browser in an approved environment
   and rerun the 62 E2E cases.
5. Resolve the repository-wide lint findings, then rerun the unchanged 90%
   coverage gate as coverage improves.
