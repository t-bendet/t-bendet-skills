---
name: batch-tickets
argument-hint: "<label | range | parent | issue numbers> [merge | open]"
description: Work a queue of tracker tickets end to end, one at a time — branch, delegate to a subagent, verify, commit, PR, merge, delete branches — then hand back a report. Use when the user wants a batch of issues shipped unattended, e.g. "/batch-tickets ready-for-agent" or "work tickets 105-130".
---

# Batch tickets

Ship a queue of issues unattended. **Strictly sequential**: each ticket lands, stays open for review,
is deferred or fails before the next one branches. Only one implementer uses the working tree at a time; concurrent
remote changes can still require conflict resolution.

**Keep your own context lean** so a long queue finishes in one session. Your reads are: each issue
when its turn comes, the implementer's and fixer's reports, `git diff --stat`, and the tails of
check output; never a diff, a source file or a full log. The task guides are the implementer's to
read; you pass their paths. Reach into the repo's guides by the section and operation names this
skill cites.

**Never wait out a clock**, in either role. Watching a run already in progress (a CI run, a deploy)
is fine; a blocker hours away (a package release-age window, a review, an upstream run) makes the
ticket **deferred**, and the queue moves on.

## Before you start

Start only when the user asked to ship a specific queue, directly or through an approved
roadmap handoff. A request to inspect issues does not authorize shipping.

Resolve the [guide contract](../../CONTRACT.md) from `${CLAUDE_SKILL_DIR}`. Run
`"${CLAUDE_SKILL_DIR}/../../scripts/check-contract.sh" <repo> batch-tickets` against the consuming repo.
Read the following sections under its `docs/agents/` directory.
`issue-tracker.md` supplies operations and **Branching** (base branch `<base>`, branch names,
commit subjects and closing keyword). `verification.md` supplies **Local checks** and **CI coverage**.
A missing required guide or name stops the batch. Point the user to `setup-t-bendet-skills`.
Use the named operations throughout, including **Cloud sessions** overrides when
`CLAUDE_CODE_REMOTE=true`. Commands here are GitHub defaults. Check tracker access first
(`gh auth status` for local GitHub, the guide's equivalent elsewhere). Report an access failure
separately from an empty queue.

### Select the queue

Resolve `$ARGUMENTS` using **List issues** across every page. For a label, take only open issues with that label.
For a range, keep only open issues in range and report the dropped numbers. For a parent, take
**List a parent's sub-issues** (open children only). Use explicit issue numbers as given.
Preserve a supplied order, otherwise sort ascending. For a parent, order blockers first with
ascending ties. Use **List a ticket's blockers** to resolve dependencies for every queue type.

The policy defaults to `merge`. With `open` or "stop at PR open", leave every PR for review.
Abort an `open` batch with an edge inside the queue before branching. Report the dependent
tickets and their blockers.

Print the numbers, titles, policy and verification gate without another approval round. Name
the local checks, required CI jobs and whether base pushes run CI. Stop on an empty queue.

### Prepare the workspace

Check `git status --porcelain` before switching. Abort on any uncommitted work, including
untracked files. **Refresh base** means `git switch <base> && git pull --ff-only`. Stop the
batch if this fails. Never push to base or bypass branch protection.

Create `/tmp/batch-<first ticket>.md` with the repo, queue and policy. On resume, read it first,
confirm it matches this batch and reconcile recorded outcomes with the tracker. Skip completed
tickets. Use a fresh file for a different run and report its path. Never overwrite a prior run.

## Per-ticket loop

### 1. Read

For each issue `N`, recheck open blockers before branching. Use **Count open blockers** for a
summary and **List a ticket's blockers** for the current states, including recently filed edges.
Defer if any blocker remains open, including a failed or review-only ticket.

Use **Read an issue** for the body and comments now. `gh issue view N --comments` alone can omit
the body off a TTY. Extract the ask, criteria and decisions. Flag a mistaken premise in the brief
and record the implementer's correction. Set the ticket's policy to `open` if its body contains
the literal phrase `Merge policy: stop at PR open`, including in older bulleted formats.
Otherwise inherit the batch policy.

### 2. Branch

Refresh base. Create the branch named by **Branching** with `git switch -c <branch>`. If it
already exists locally or remotely, defer for reconciliation unless resuming that ticket's
recorded work.

### 3. Delegate

Spawn **one** implementer as a fresh agent rather than a fork, and wait for its report before
advancing the queue. It plans, then edits. The harness's subagent default picks its model, so the
spawn names none. It is the ticket's only writer; it may spawn read-only
Explore agents for lookups. Its brief carries:

- the issue body and relevant comments, pasted in — it cannot see this conversation
- the branch it is already on, and that it must **not** commit, push, merge, or switch branches
- the repo's agent entrypoint (`AGENTS.md` or `CLAUDE.md`) and the task-guide paths it routes to
  for the ticket's area, with the sections that bear on the ticket named where you can tell
- **plan first, bounded**: plan from the issue and the named guide sections, then edit. Read guides
  by heading or grep rather than whole. Leave the full test suite until after the first edit. Keep the plan to file-level intent: no line-numbered quotes or drafts of files it will not
  edit.
- **lookups only for versions**: web and registry lookups only on a ticket that changes a version,
  only for the versions being changed. Registry first (the repo's package manager, e.g.
  `npm view <pkg>@<version>`, for versions, publish dates and peer ranges), then that target version's release notes. Fetch each page once;
  no paging through release lists.
- **report, never wait**: run commands in the foreground, and report a blocker with its resume
  condition rather than sleeping or starting a background timer for it
- **the report**: the paths it changed, what changed and why in two or three sentences a reviewer
  can read (this becomes the PR body, so you never open the diff), what it deliberately left out,
  the checks it ran with their result, and either _done_, _blocked_ (with the resume condition), or
  _unfinishable in one pass_

A subagent notification that carries no report gets resumed at once with a request for
the report. _Unfinishable in one pass_ makes the ticket a **miss**: its issue comment says the
ticket needs slicing, and the batch moves on. _Blocked_ makes it **deferred**.

### 4. Verify

Run the checks selected from the verification guide, reading `git diff --stat` and the tail of each
check's output. Record commands and results.

**Roadmap slice check.** When a criterion quotes a roadmap line, read **Roadmap file** in
`docs/agents/roadmap-group.md`. Require that path in the changed files. If absent, give the fixer
the quoted criterion as a failed check. Closing re-triage follows its own copied checklist.

On failure, send one fresh fixer the same brief with the failed check and the tail of its
output. Re-run the check on its report. If it still fails, record a **miss** in step 6.

### 5. Land

For an existing PR, start at **Read PR state**. For a new PR, use `mattpocock-skills:pr` to prepare the body from the implementer's report and
`git diff --stat`. Follow attribution rules only when supplied by the session or repository.

For every push, stage only paths the implementer and fixer reported. Commit per **Branching**,
push with `git push -u origin <branch>` and record the head SHA. Use the closing keyword and
`N` in the commit and PR body for verified work. **Open a PR** with
`gh pr create --base <base> --title "<commit subject>" --body-file <prepared-body-file>`.

**Read PR state** for new and existing PRs with
`gh pr view <pr> --json state,mergeStateStatus,headRefOid,mergeCommit,autoMergeRequest`.
On every read, a merged PR goes to shipped cleanup, a closed unmerged PR is a miss and a
changed head requires deferral for fresh verification.

For an open PR at the recorded SHA, follow the table once. Use the effective **Merge a PR**
operation after cloud overrides. Confirm the previous applicable base run passed before
requesting a merge, pin it to the verified head SHA and skip any request already pending.

| Ticket policy | Before CI | After green |
| --- | --- | --- |
| `open` | Keep auto-merge off | Keep the PR and branch for review. Record **open**. |
| `merge` with the auto form and protection enforcing every required job | Request the merge | Confirm the result. |
| All other `merge` tickets | Wait for green | Request the merge and confirm the result. |

For every row, **Watch CI** on the PR head for every required job in **CI coverage**.
Checks can register late. Look up runs for the SHA and retry discovery once if needed.
Defer if required runs are still missing. A failed check is a miss.

To confirm the result, watch active runs through completion and **Read PR state** again.
A conflict is a miss. If still open, defer with the remaining condition, such as review,
a branch update or a merge queue. Do not repeat the table or poll indefinitely.

**Shipped cleanup** applies only to `MERGED`. Refresh base, then **Delete a branch** per the
guide. If the remote branch remains, use `git push origin --delete <branch>` where permitted.
Remove the ticket's local branch with `git branch -D <branch>` if still present and run
`git fetch --prune`. When base pushes run CI, start **Watch CI**
for the merged commit in the background. A red base run stops the batch.

### 6. Finish the ticket

Before leaving a red or unverified PR unattended, disable pending auto-merge. For a miss or
deferral, preserve any unsubmitted edits on the ticket branch using the push rules in step 5.
Use `Part of #N` instead of closing language for unfinished work, including drafts.
Never delete an open PR's branch.

- **Miss** — Record **failed**. Convert an open PR to draft or **Open a PR** with `--draft`
  for unsubmitted changes. Use a `[WIP]` title and remove closing language from the PR body.
  Leave closed PRs closed. Skip creation when there is no change. **Comment on an issue**
  with the failure, verification tail and any need for slicing.
- **Deferred** — Keep the resume condition and the implementer's report for unfinished work.
  Leave open PRs available for review.

Record one row per ticket with number, title, outcome (**shipped**, **open**, **failed** or
**deferred**), ticket policy, branch, head SHA, PR link, change summary and any resume condition.
Update that row on retry. Three consecutive verification failures stop the batch. Otherwise
return to a clean base before starting another ticket.

## Retry deferred tickets

After the queue, revisit deferred tickets **once**, in order. Leave unmet conditions deferred.
Choose the starting step from the recorded work.

- Existing PR — Resume step 5 at **Read PR state**.
- No branch created — Start at step 1.
- Unfinished implementation — Refresh base, switch to the recorded branch and rebase onto
  `<base>`. On conflict, abort the rebase and report a miss. Otherwise resume step 3 with the
  prior report, verify and land. Push rebased work with `--force-with-lease`.

If blocked again, keep the new condition in the final report.

## Final report

If anything shipped, confirm the last applicable base run is green. Run **After a merge** once
if the verification guide defines it. Print the running report as a markdown table followed by:

- what landed on `<base>`, as a short list of commits, and any PRs waiting for review
- the after-merge check result, or that the repo defines none
- every failed ticket with its PR link if any and what a human needs to do
- every deferred ticket with its resume condition
- any ticket whose scope you narrowed, and what you left out
- **premise corrections**: any ticket that asked for something that already existed or could not
  exist as written, with what shipped instead

Then offer to publish the report as an Artifact if the batch was more than a handful of tickets.

## Do not

- run tickets in parallel, or in worktrees — this skill is sequential by design
- split one ticket across several implementers; a ticket too big for one is re-sliced in the tracker
- merge a ticket whose verification did not pass
- widen a ticket's scope because you noticed something adjacent; file a new issue instead
- touch tickets the user did not name
