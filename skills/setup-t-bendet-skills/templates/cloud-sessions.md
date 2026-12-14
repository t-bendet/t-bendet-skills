<!-- Optional. Merge into docs/agents/issue-tracker.md before "## Branching" when the repo's tickets
are worked from Claude Code cloud sessions. Keep a bullet only for an operation that fails there;
use the names in the guide contract so a skill finds its substitute by the same name.
GitHub form. Every `<FILL: ...>` is replaced or deleted with its sentence. -->

## Cloud sessions

A Claude Code cloud session (`CLAUDE_CODE_REMOTE=true`) cannot reach GitHub GraphQL, so
`gh issue ...`, `gh pr ...` and `gh pr checks` fail with 403. `gh api` (REST) and the `gh run ...`
commands work. Substitute as follows; everything else in this guide is unchanged.

- **Read an issue**: `gh api repos/<owner>/<repo>/issues/<n>`; its comments: `gh api --paginate repos/<owner>/<repo>/issues/<n>/comments`.
- **List issues**: `gh api --paginate "repos/<owner>/<repo>/issues?state=<state>&labels=<label>" --jq '[.[] | select(.pull_request | not)]'` (omit the labels parameter for an unfiltered list and use `state=all` for duplicate checks).
- **Create an issue**: `gh api --method POST repos/<owner>/<repo>/issues -f title="..." -F body=@<file> -f "labels[]=<label>"`. Sub-issues and blocking edges use the `gh api` forms under Conventions; `--parent` and `--blocked-by` are GraphQL.
- **Comment on an issue**: `gh api --method POST repos/<owner>/<repo>/issues/<n>/comments -f body="..."`.
- **Open a PR**: `gh api --method POST repos/<owner>/<repo>/pulls -f title="..." -f head=<branch> -f base=<FILL: base branch> -F body=@<file>`. Add `-F draft=true` for drafts.
- **Read PR state**: `gh api repos/<owner>/<repo>/pulls/<n> --jq '{state, merged, mergeable_state, head: .head.sha, merge_commit_sha}'`. A closed PR has landed only if `merged` is true.
- **Watch CI**: the `gh run` form under Conventions. Per-check results: `gh api --paginate repos/<owner>/<repo>/commits/<sha>/check-runs`.
- **Merge a PR**: <FILL: use the merge method from Conventions. Direct: `gh api --method PUT repos/<owner>/<repo>/pulls/<n>/merge -f merge_method=squash -f sha=<sha>`, once the checks are green. Use a supported auto-merge command only if it pins the head and protection enforces every required job. Otherwise use direct merge.>
- **Delete a branch**: refused from a cloud session. <FILL: whether the tracker deletes head branches on merge, so nothing is left to do, or who deletes them.>
