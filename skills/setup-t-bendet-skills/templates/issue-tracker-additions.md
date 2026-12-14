<!-- Merge into docs/agents/issue-tracker.md. Add each operation as its own bullet under
"## Conventions" unless a bullet outside Cloud sessions already starts with that name (the
mattpocock-skills setup puts **Blocking** under "Wayfinding operations": that one stays and this
one is skipped). Add the Branching section whole, as the guide's last section. GitHub form; rewrite
the commands for another tracker and keep the names. Every `<FILL: ...>` is replaced with the repo's
fact, or deleted with its sentence when the repo has no such fact; other `<...>` stay. -->

- **List a parent's sub-issues**: `gh api --paginate repos/<owner>/<repo>/issues/<parent>/sub_issues --jq '[.[] | select(.state == "open") | .number]'`. An issue is a parent when `gh api repos/<owner>/<repo>/issues/<n> --jq .sub_issues_summary.total` is above 0.
- **Blocking**: GitHub's native issue dependencies. Add an edge with `gh issue create --blocked-by <n>,<n> ...` or `gh issue edit <child> --add-blocked-by <blocker>` (`gh` 2.94+). Older `gh`: `gh api --method POST repos/<owner>/<repo>/issues/<child>/dependencies/blocked_by -F issue_id=<blocker-db-id>`, where `<blocker-db-id>` is `gh api repos/<owner>/<repo>/issues/<n> --jq .id`. Where dependencies are unavailable, put a `Blocked by: #<n>, #<n>` line at the top of the child body. A ticket is unblocked when every blocker is closed.
- **List a ticket's blockers**: `gh api --paginate repos/<owner>/<repo>/issues/<n>/dependencies/blocked_by --jq '[.[] | {number, state}]'` (open and closed). With body-based dependencies, read the listed issues for their states.
- **Count open blockers**: `gh api repos/<owner>/<repo>/issues/<n> --jq .issue_dependencies_summary.blocked_by` (use the list for body-based dependencies). The summary lags a new edge by a few seconds: straight after filing, count the open entries of **List a ticket's blockers** instead.
- **Watch CI**: `gh run list --branch <branch> --commit <sha> --json databaseId,workflowName` finds the runs for the exact commit. Watch each required run with `gh run watch <run-id> --exit-status`. For a PR: `gh pr checks <pr> --watch`.
- **Merge a PR**: <FILL: keep one form and delete the other. Auto-merge, when the repo allows auto-merge and protection enforces every required job in the verification guide: `gh pr merge <pr> --auto --squash --match-head-commit <sha>`, issued before the checks finish. Direct, otherwise: `gh pr merge <pr> --squash --match-head-commit <sha>`, issued only once the checks are green. Use a merge method the repo allows.>

## Branching

Every ticket is implemented on its own branch, off an up-to-date `<FILL: base branch>`, with a PR
against it.

Branch name: <FILL: the repo's form in backticks and what each part is. Without a convention of
its own: type/issue#-slug, the conventional-commit type matching the bulk of the change, the bare
issue number, and 2-5 kebab-case words from the title.> Work with no ticket drops the number.

Commit subjects and PR titles use <FILL: the repo's form in backticks, with its prefixes listed.
Without a convention of its own: type: summary, conventional commits.> The commit body and the PR
body reference the issue with `<FILL: the tracker's closing keyword, on GitHub Closes #issue>` so
the tracker closes it on merge; work that leaves the issue open uses `Part of #<issue#>`, because
closing keywords ignore negation.

<FILL: whether the tracker deletes head branches on merge.> <FILL: any branch protection that
forces one PR at a time, such as "must be up to date with the base branch"; delete when the base
branch is unprotected.>
