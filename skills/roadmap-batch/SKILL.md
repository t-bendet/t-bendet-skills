---
name: roadmap-batch
description: "Interview the user, turn the approved roadmap items into specced issues, and hand the issue numbers to batch-tickets to ship."
disable-model-invocation: true
---

# Roadmap batch

Take roadmap items from intent to reviewed or merged PRs in one invocation. The **interview** fixes the batch,
each approved item becomes a specced issue, and [batch-tickets](../batch-tickets/SKILL.md) ships the
queue. The order is fixed: filing depends on the interview, shipping depends on filing.

## Before you start

Resolve bundled links from `${CLAUDE_SKILL_DIR}` and [guide paths](../../CONTRACT.md) from
the consuming repo. A missing guide or required name stops the skill. Before filing, check
the entire workflow, including the shipping guides,
with `"${CLAUDE_SKILL_DIR}/../../scripts/check-contract.sh" <repo> roadmap-batch`. Direct the
user to `setup-t-bendet-skills` to fill gaps.

- The issue-tracker guide (`docs/agents/issue-tracker.md`) holds every tracker operation; read its
  **Cloud sessions** section first when `CLAUDE_CODE_REMOTE=true`.
- Resolve the group guide's label roles to their actual names in `docs/agents/triage-labels.md`.
- The roadmap group guide (`docs/agents/roadmap-group.md`) names the **roadmap file** candidates
  come from, and holds the parent, slice and closing re-triage templates.
- The spec template lives in `mattpocock-skills:to-spec`; the issue template and blocking-edge
  rules live in `mattpocock-skills:to-tickets`. Both are user-invoked, so read their `SKILL.md`
  files rather than invoking them: `skills/*/<name>/SKILL.md` under the plugin's `installPath` in
  `~/.claude/plugins/installed_plugins.json`.

## 1. Interview

Ask all five in one message, each with a recommended answer, and wait. Each answer is the user's
call: ask again for any left blank. A user who **delegates** the choices gets the recommendations,
printed back as the answers before step 2.

1. **Count**: how many roadmap items this batch takes. Show the parent and any closing issue separately.
2. **Selection criteria**: independence (no shared files), blast radius, one codebase area, or the
   user's own picks.
3. **Spec depth** per issue: the full `mattpocock-skills:to-spec` template, or acceptance criteria
   only (the `mattpocock-skills:to-tickets` issue template).
4. **Approval**: show each drafted issue body for approval before filing, or file directly.
5. **Merge policy** for the batch: merge on green, or stop at PR open.

Done when all five have an answer the user gave or delegated.

## 2. Propose candidates

Read the roadmap and explore the codebase enough to name the files each candidate would touch.
Then present, as numbered lists:

- **Candidates** matching the criteria, drawn from the lowest-numbered group with no open
  `Human first:` line, one line each saying why it fits.
- **Routed to a decision skill**: every item in a group whose `Human first:` line is open, and
  everything under "Parked". The roadmap's "How the roadmap is worked" section names the skill for
  that group; tell the user to run it, and keep those items out of this batch.
- **Shared files**: propose a blocking edge for each pair that touches the same file.
  Exempt the roadmap file because every slice edits it.

Identify the first slice introducing a new seam, if any, and flag it for review per the group
guide. Include any parent and closing issue in the proposal. Iterate until the user approves
the items, order and associated issues. That approval is the permission to file.

## 3. Spec and file

Follow **Filing order** in the group guide. Reuse the parent of a partial group and file
closing re-triage only with the group's last items.

- Use **List issues** across all pages and states before creating an issue. Reuse matches,
  updating them only with the user's agreement. Report closed matches and keep them out of the
  shipping queue.
- Draft at the agreed depth using the matching **Parent issue**, **Slice issue** or
  **Closing re-triage issue** template. Use domain vocabulary and the area's ADRs, with no
  file paths or code snippets. Apply the standing criteria and the approved review decisions.
  When approval was requested, wait for a yes on each draft before **Create an issue**.
- Use **Make an issue a sub-issue of a parent** for membership. Once all numbers are known,
  apply **Blocking** for the approved dependencies, including shared files and closing
  re-triage. Confirm edges with **List a ticket's blockers**, update the parent's list
  and verify the labels.

## 4. Hand off

Print the mapping of roadmap items to issues. Pass the open slices and any closing issue in
approved order with the chosen policy to [batch-tickets](../batch-tickets/SKILL.md).
Invoke `t-bendet-skills:batch-tickets` in the plugin or `batch-tickets` for a standalone symlink.
Exclude the parent and human decision tickets.

Under `open`, the reviewer must land each blocker before its dependents can branch. Hand off
only the currently unblocked issues. List the rest as deferred with their blockers and the
numbers to run once those land. Skip invocation when the queue is empty.

## Do not

- file an unapproved issue or take more roadmap items than the agreed count
- fill in an interview answer the user neither gave nor delegated; ask again instead
- remove roadmap lines at filing time; the ticket's PR does that
- change the roadmap, other skills, or the guides this skill points at
