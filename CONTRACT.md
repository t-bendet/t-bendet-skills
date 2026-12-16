# Guide contract

The skills in this repo carry process; the repo that uses them carries its own facts in **guides**.
A skill cites a guide by its path and a section or operation by its exact name, so these names are
the interface: rename one in a guide and the skill that cites it stops finding it.

`setup-t-bendet-skills` scaffolds the guides a repo lacks from the templates in
[its folder](skills/setup-t-bendet-skills/). `scripts/check-contract.sh <repo>` reports every
required name a repo is missing and every `<FILL: ...>` marker a template left unfilled. It reads
files only: `setup-t-bendet-skills` checks that the labels exist in the tracker.

## Guides

All paths are relative to the consuming repo's root.

| Guide                              | Scaffolded by                        | Read by                      |
| ---------------------------------- | ------------------------------------ | ---------------------------- |
| `docs/agents/issue-tracker.md`     | `mattpocock-skills` setup, then ours | batch-tickets, roadmap-batch |
| `docs/agents/triage-labels.md`     | `mattpocock-skills` setup            | roadmap-batch                |
| `docs/agents/verification.md`      | `setup-t-bendet-skills`              | batch-tickets                |
| `docs/agents/roadmap-group.md`     | `setup-t-bendet-skills`              | roadmap-batch, batch-tickets |
| the roadmap file                   | `setup-t-bendet-skills`              | roadmap-batch                |
| `docs/agents/prototype-harness.md` | `setup-t-bendet-skills`              | prototype-harness            |

`prototype-harness` stands alone. `batch-tickets` needs the tracker and verification guides, plus
the group guide for tickets quoting a roadmap line. `roadmap-batch` hands its issues to
`batch-tickets`, so requesting it includes the shipping guides and operations.

Run `scripts/check-contract.sh <repo> [skill...]` from the plugin root. With no skills it checks
all three. Exit 0 means satisfied, 1 means gaps and 2 means invalid arguments. Keep the checker
beside the [Markdown reader](scripts/guides.awk) and [guide rules](scripts/check-contract.awk).
Sections and operations are read outside
fenced examples. Issue templates and `<FILL:` markers count inside fences too.

## Required names

An operation is a bullet that starts with its bold name (`- **Read an issue**: ...`); a mention
in a sentence, or a bullet under `## Cloud sessions`, does not count. Sections are headings.

### `docs/agents/issue-tracker.md`

| Use | Operations |
| --- | --- |
| Shipping | **Read an issue**, **List issues**, **Comment on an issue**, **List a parent's sub-issues**, **List a ticket's blockers**, **Count open blockers**, **Watch CI**, **Merge a PR** |
| Additional for roadmap filing | **Create an issue**, **Make an issue a sub-issue of a parent**, **Blocking** |
| Optional overrides for GitHub defaults in `batch-tickets` | **Open a PR**, **Read PR state**, **Delete a branch** |

List operations cover every page. The blocker list is authoritative when a summary count
has yet to catch up. Choose one merge form. Auto-merge may be requested before green only
when protection enforces every required job. Direct merge waits for green.

Sections

- `## Branching`, the guide's last section: the base branch, a `Branch name:` paragraph, a
  `Commit subjects` paragraph, and the keyword that closes an issue from a PR. All four are the
  repo's own; the skills assume no form.
- `## Cloud sessions` (optional): substitutes for operations that fail in a cloud session, each
  under the operation's own name.

### `docs/agents/triage-labels.md`

The label strings for the `ready-for-agent` and `ready-for-human` roles. A repo with type labels
lists them here too, one of which marks a feature. Every label named exists in the tracker.

### `docs/agents/verification.md`

- `## Local checks`: the commands, and which apply to which kind of change.
- `## CI coverage`: the **required CI jobs** (those a PR must pass before **Merge a PR**, whether
  branch protection enforces them or only the guide does), what local checks leave uncovered, and
  whether a push to the base branch runs CI.
- `## After a merge` (optional): one check that the merged change is live, such as a health URL.

### `docs/agents/roadmap-group.md`

- `## Roadmap file`: the repo-relative `.md` path of the roadmap in backticks.
- `## Parent issue`, `## Slice issue`, `## Closing re-triage issue`: the issue templates.
- `## Filing order`

Two phrases are fixed, because `batch-tickets` matches them literally: a slice's last acceptance
criterion quotes the item as `The roadmap's group <N> line "<quoted item line>"`, and a ticket
to be reviewed by hand starts a line or bullet with `Merge policy: stop at PR open`.
An explanation may follow a semicolon on the same line.

### The roadmap file

- `## How the roadmap is worked`, naming for each kind of open decision the skill that settles it,
  and holding the **Closing re-triage** checklist. Start a line with `**Closing re-triage.**`
  and any introduction. The introduction can wrap within one paragraph. Follow it
  directly with checkboxes or numbered items, optionally separated by blank lines.
- Numbered groups, lowest first. A group with an open decision carries a line starting
  `Human first:`; the line is removed or marked resolved when the decision lands.
- `## Parked`: items no batch may take.

### `docs/agents/prototype-harness.md`

- `## Install sites` has a table with a backticked path for each of `Prototype folder`,
  `Root layout`, `API client`, `Router` and `Query client`.
- `## Query keys` maps a backticked route pattern in the first column to its query keys.
  A qualifier such as a search parameter may follow the pattern in that cell.
- `## Screenshot run`: bullets starting `Dev origin:`, `Playwright resolves from:`, `Sign-in:` and
  `Output folder:`. A repo without Playwright or a sign-in says so, and what a prototype branch adds.
- `## Lessons`: what earlier prototypes in this repo taught; empty until the first one closes.

## The entrypoint

The repo's agent entrypoint (`AGENTS.md`, or `CLAUDE.md` where that is the only one) links every
guide above that the repo has. A skill hands an implementer the entrypoint and the task guides it
routes to; beyond those links, their shape is the repo's own.

`mattpocock-skills` is required: `batch-tickets` uses its `pr` skill, `roadmap-batch` reads its
`to-spec` and `to-tickets` templates, and its setup skill scaffolds the first two guides above.
