# t-bendet-skills

Agent skills for shipping tickets unattended and prototyping UI variants, written to work in any
repo that provides a small set of guides.

| Skill                                                          | What it does                                                                                   | Invoked by  |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ----------- |
| [batch-tickets](skills/batch-tickets/SKILL.md)                 | Works a queue of issues one at a time: branch, delegate, verify, PR, merge, report.            | agent, user |
| [roadmap-batch](skills/roadmap-batch/SKILL.md)                 | Interviews you, turns approved roadmap items into specced issues, hands them to batch-tickets. | user        |
| [prototype-harness](skills/prototype-harness/SKILL.md)         | A copyable variant switcher, loading probes and screenshot matrix for a React client.          | agent, user |
| [setup-t-bendet-skills](skills/setup-t-bendet-skills/SKILL.md) | Scaffolds the guides the other three read from a repo.                                         | user        |

## How it works

The skills hold process; each repo holds its own facts (base branch, check commands, labels,
roadmap path, client file paths) in guides under `docs/agents/`. [CONTRACT.md](CONTRACT.md) lists
the guides and the exact section and operation names the skills cite.

## Requirements

- The [`mattpocock-skills`](https://github.com/mattpocock/skills) plugin, set up in the repo with
  its own setup skill. These skills use its `pr`, `to-spec` and `to-tickets` skills and its
  issue-tracker and triage-label guides.
- `gh` for GitHub-tracked repos, and a CI workflow that runs on pull requests.
- `prototype-harness` needs React, Vite, TanStack Query, axios, Tailwind and React Router
  middleware, plus Playwright for screenshots. The stable probe APIs start at 7.9.0.
  Use Data Mode on 7.9.3 or later within v7 for the recommended setup.
  See [router compatibility](skills/prototype-harness/SKILL.md#router-compatibility)
  for other modes. Repos without this stack can set up the other skills alone.

## Install

```bash
claude plugin marketplace add t-bendet/t-bendet-skills
```

```bash
claude plugin install t-bendet-skills@t-bendet --scope project
```

The install also installs and enables `mattpocock-skills` from the `claude-plugins-official`
marketplace at the same scope. Installed skills are named `t-bendet-skills:<name>`.

### If Claude can't find `mattpocock-skills`

Run `claude plugin marketplace list`. If `claude-plugins-official` is missing, run
`claude plugin marketplace add anthropics/claude-plugins-official`. If it's listed but stale,
run `claude plugin marketplace update claude-plugins-official`.

Retry the project install above, then run `claude plugin list` in the repo. Check that both
`t-bendet-skills@t-bendet` and `mattpocock-skills@claude-plugins-official` are enabled.

## Using it in a repo

1. Run `setup-t-bendet-skills` in the repo. It writes the missing guides from templates and the
   repo's own evidence.
2. Check the result with the script in this repo (in an install, under the plugin's `installPath`
   in `~/.claude/plugins/installed_plugins.json`):

   ```bash
   scripts/check-contract.sh /path/to/repo batch-tickets
   ```

   Name the skills the repo uses after the path, as in
   `scripts/check-contract.sh /path/to/repo roadmap-batch`. Roadmap work includes the
   `batch-tickets` prerequisites. With none named it checks all three. The checker uses Bash and
   awk and runs from any working directory when called by path.

Without the plugin system, clone the repo and symlink each skill folder into the repo's skills
directory:

```bash
ln -s /path/to/t-bendet-skills/skills/batch-tickets .claude/skills/batch-tickets
```

Use `/t-bendet-skills:batch-tickets` in the plugin install or `/batch-tickets` with the symlink.
Symlink each skill you use, including `batch-tickets` for a roadmap handoff. Bundled links resolve
from the skill directory (`${CLAUDE_SKILL_DIR}`). The contract and checker live two levels up,
so copying just a skill folder breaks those links. Guide paths resolve from the consuming repo.

## Development

Run `node --test tests/*.test.mjs` with Node 22.18 or newer. The tests build temporary
consumer repos from the setup templates and run the checker. They also exercise prototype URL
choices and screenshot planning. With `gh` installed, the pagination test runs the tracker
command against a local HTTP server with dummy credentials. It skips locally without `gh`.
CI requires `gh`. The Node suite needs no tracker access, browser or package installation.

Pull requests also run the [switcher keyboard tests](tests/browser/README.md) in Chromium.
The [skill evaluations](evals/README.md) use Claude quota and run only on explicit request.

## License

[MIT](LICENSE)
