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

Use the [guide contract](../../CONTRACT.md) to find the needed sections under `docs/agents/`.
`issue-tracker.md` supplies operations and **Branching** (base branch `<base>`, branch names,
commit subjects and closing keyword). `verification.md` supplies **Local checks** and **CI coverage**.
A missing required guide or name stops the batch. Point the user to `setup-t-bendet-skills`.
Use the named operations throughout, including **Cloud sessions** overrides when
`CLAUDE_CODE_REMOTE=true`. Commands here are GitHub defaults.

### Select the queue

Resolve `$ARGUMENTS` using **List issues** across every page. For a label, take only open issues with that label.
For a range, keep only open issues in range and report the dropped numbers. For a parent, take
**List a parent's sub-issues** (open children only). Use explicit issue numbers as given.
Preserve a supplied order, otherwise sort ascending. For a parent, order blockers first with
ascending ties. Use **List a ticket's blockers** to resolve dependencies for every queue type.

The policy defaults to `merge`. With `open` or "stop at PR open", leave every PR for review.
Abort an `open` batch with an edge inside the queue before branching. Report the dependent
tickets and their blockers. Under either policy, a ticket carrying
`Merge policy: stop at PR open` follows the open path in Land.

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
and record the implementer's correction.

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

**On failure**: spawn one fresh fixer subagent with the failing command and the tail of its output
pasted in, under the same brief rules as the implementer, and re-run the check on its report. Do
not read source files or full test output yourself; a fix attempt is where the orchestrator's
context balloons. If it still fails, this ticket is a **miss** — go to _Handling a miss_ below and
move on to the next ticket. Never merge red.

### 5. Land

Use the `mattpocock-skills:pr` skill when preparing the PR body, written from the implementer's
report and `git diff --stat`, not from the diff. Follow attribution rules only when supplied by the session or repository.

Stage only paths the implementer and fixer reported. Commit per **Branching**, including the
closing keyword and `N`. Push with `git push -u origin <branch>`. **Open a PR** with
`gh pr create --base <base> --title "<commit subject>" --body-file <prepared-body-file>`.
Record the pushed head SHA. For an existing PR skip submission and start at **Read PR state**.

**Read PR state** with `gh pr view <pr> --json state,mergeStateStatus,headRefOid,mergeCommit`.
If already merged, go to shipped cleanup. A PR closed without merging is a miss. If the head
differs from the recorded SHA, defer for fresh verification. For an open PR follow the table
below, skipping any merge request already pending.

Use **Watch CI** on the PR head and check every required job in **CI coverage**. If checks
have yet to register, look up runs for that SHA and retry discovery once. Defer if the required
runs are still missing. A failed check is a miss under every policy. Before enabling any merge,
confirm the previous base run passed.

| Policy and guide form | Order |
| --- | --- |
| Open or ticket marked for review | Watch CI. On green, keep the PR and branch, record **open** in step 6 and end this ticket. |
| Merge, direct | Watch CI. Only after green, use **Merge a PR**. |
| Merge, auto | Enable **Merge a PR** before the watch only when protection gates every required job. Watch CI. |

If auto-merge cannot enforce every required job, wait for green before requesting the merge.
For merge requests, pin the head SHA and **Read PR state** again after the watch and merge
request. Watch an active run to completion. A conflict is a miss.
If review, branch updates or a merge queue still stand between the PR and `MERGED`, defer with
that condition. Never poll indefinitely. Disable any pending auto-merge before leaving a red or
unverified PR unattended.

**Shipped cleanup** applies only to `MERGED`. Refresh base, then **Delete a branch** per the
guide. If the remote branch remains, use `git push origin --delete <branch>` where permitted.
Remove the ticket's local branch with `git branch -D <branch>` if still present and run
`git fetch --prune`. Never delete an open PR's branch. When base pushes run CI, start **Watch CI**
for the merged commit in the background. A red base run stops the batch.

### 6. Record

Record one row per ticket in the running report with number, title, outcome (**shipped**,
**open**, **failed** or **deferred**), branch, head SHA, PR link, change summary and any resume condition.
Update that row on retry. Return to a clean base before starting another ticket.

## Handling a miss

Preserve changed work on the ticket branch. For unsubmitted work, commit and push only the ticket
files and **Open a PR** as a draft (`--draft`) using `Part of #N` in place of a closing keyword.
Convert an existing open PR to draft. Give drafts a `[WIP]` title and remove closing language
from the PR body. Leave closed PRs closed. Skip creation if there is no change to preserve.
**Comment on an issue** with the failure and verification tail. Record **failed** and continue.
Three consecutive verification failures stop the batch.

## Handling a deferred ticket

Preserve any edits on the ticket branch with a commit and push. Record **deferred** with the
resume condition, such as an open blocker, release window, review or upstream run. Keep the
implementer's report for unfinished work.

After the queue, revisit deferred tickets **once**, in order. Leave unmet conditions deferred.
For an existing PR, resume Land at **Read PR state**.
For a ticket that never branched, start at Read. For unfinished implementation, refresh base,
switch to the recorded branch and rebase it onto `<base>`. On conflict, abort the rebase and
report a miss. Otherwise delegate with the prior report, verify and land, pushing rebased work
with `--force-with-lease`. If blocked again, keep the new condition in the final report.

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
