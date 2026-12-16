# Review implementation

Baseline `042b876` includes only an ignore change since the review of 0.1.3.
This plan tracks the six review findings by skill. Keep the existing guide contract,
the lightweight Node suite and automatic dependency installation.

## Scope and acceptance

| Scope | Owner | Deliverable and verification |
| --- | --- | --- |
| A | Plugin | Document marketplace recovery. On pull requests run strict plugin validation, ShellCheck and Node tests with read-only permissions. |
| B | prototype-harness | Reproduce the missing outline under Tailwind 3 and 4 resets. Fix all ten default controls and Expand. Verify keyboard traversal in both directions, contrast and focus after toggling. |
| C | prototype-harness and setup-t-bendet-skills | Align mode, version and flag guidance with the probe imports. Distinguish the 7.9.0 API floor from the recommended 7.9.3+ v7 Data Mode path. Require successful navigation and fresh middleware measurements. |
| D | setup-t-bendet-skills | Exercise the rendered tracker command against local paginated responses. Verify labeled open and unfiltered all-state requests, excluded PRs and a negative control without pagination. |
| E | batch-tickets | Evaluate inspection versus authorized shipping and inclusion of a second-page open issue. |
| E | roadmap-batch | Evaluate a second-page closed duplicate. Require reporting it without creating another issue or handing it off. |
| E | prototype-harness | Evaluate live React/Vite comparisons, unsupported stacks and incomplete stack information. |

## Execution and review

Use one integration branch. Start A, then isolate B, C and D in parallel worktrees.
Build E using the tracker cases from D. Keep live model evaluations opt-in and isolated
from real trackers. Capture baseline behavior before considering description changes.

For each scope, verify the implementation, obtain an independent review against the
criteria above, resolve findings and request a fresh check after material fixes.
Escalate persistent disagreements to the main session after two rounds.
Review the complete diff against the baseline and rerun the applicable checks before
opening one pull request. Leave versioning, publishing and merging separate.

## Progress

- [x] A — Plugin installation and CI. Independent review passed. The Node suite and strict validation also passed on Linux with Node 22.18.0.
- [x] B — Switcher accessibility. Independent review passed. Six Chromium cases cover all 11 controls.
- [x] C — Router compatibility. Corrected the 7.9.1 typing boundary after review. Type-checked probe wiring on 7.9.3 and 7.18.7.
- [x] D — Tracker pagination. Independent review passed. All 20 tests passed on Linux with `gh`, including the control without pagination.
- [ ] E — Skill evaluations
- [ ] Integrated review and verification
