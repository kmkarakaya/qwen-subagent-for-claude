# qwen-subagent-for-claude

**Get more out of your Claude plan.**

## Install: one prompt

Paste this one prompt into Claude Code in your own project. Claude clones the repository into
`.local/qwen`, reads `.local/qwen/INSTALL.md` and does the rest, adapting the setup to that project
and that machine:

> Clone https://github.com/kmkarakaya/qwen-subagent-for-claude into `.local/qwen`, then read
> `.local/qwen/INSTALL.md` and install it for this project and this machine.

**Read this first: Qwen runs in yolo mode, with your permissions.** It can write and delete anything
your user can, outside the project too. In one of our runs a test script computed a wrong clean-up path
and tried to delete the user's home folder; Windows refused because the folder was in use, and nothing
was lost. `docs/RULES.md` tells Qwen to write and delete only inside the repository, but that is a
written rule, not a boundary. For a real boundary run Qwen Code in its sandbox: on Linux
`tools.executionSandbox` with `"filesystem": "workspace-write"` in `~/.qwen/settings.json`, on macOS
`--sandbox sandbox-exec`, on Windows `--sandbox docker` (needs Docker). See Qwen Code's sandbox docs.

Prefer to do it by hand, or want to know what Claude is doing? The three steps below and
[INSTALL.md](INSTALL.md) cover the same ground.

## What it is

A setup that lets a **local, free model write real code in your repository** while expensive models do
only the two jobs they are good at: planning and checking.

Claude plans each task and writes a short brief. Qwen Code, running against a model on your own machine,
implements it on its own branch and commits each step. A checking agent verifies every claim in Qwen's
report against the code and against Qwen's own transcript. **Scripts, not models, produce every number**
— test totals, effort, the code review score and its defects — and they refuse a judgement that
contradicts what they measured.

The heavy work (hundreds of model calls, millions of tokens) runs locally, with no cloud bill. The
cloud models do a fraction of it, and only where it is worth paying for.

This is not a toy setup. Code Qwen wrote passed review and shipped: a Tailwind CSS v4 upgrade reached a
public release.

## What you see after every task

One table, `INDEX.md`, rebuilt after every run, puts the two things you want to know side by side:

- **What it cost:** Qwen's tokens and tool calls, the checker's and the planner's cloud tokens, split
  into cached reads, new reads and written tokens, and the share of the work that moved to the local
  model. [scripts/token-gain.cjs](scripts/token-gain.cjs) computes that share and the assumptions it
  rests on; see [Cost](#cost).
- **How good the work was:** a code review score out of 100, the worst defect found in the code review (`NONE`, `MINOR`, `MAJOR`, `CRITICAL`) and how confident the review is (High, Medium, Low). A
  Sonnet checker ([docs/CHECK.md](docs/CHECK.md)) grades the work against an open rubric
  ([docs/RUBRIC.md](docs/RUBRIC.md): six weighted dimensions, from plan adherence to scope control, and
  20 criteria). Every judgement needs evidence, and `score.cjs` computes the score and refuses a
  judgement that contradicts the measured tests.
- **How accurate the report was**, apart from the code: the checker lists every wrong statement in
  Qwen's report with an exact quote, evidence and a size (minor, major or critical), and
  `report-check.cjs` turns the counts into `ACCURATE`, `MINOR MISTAKES`, `SIGNIFICANT MISTAKES` or
  `FALSE RESULTS`. It refuses a quote that is not in the report and a measured failure (failing tests,
  for example) that the report hides.

Each task also gets an `evaluation.md` with the score criterion by criterion and the evidence behind it,
so you can see why a task got its number, not just the number.

One row of the author's `INDEX.md`, the Tailwind v4 cascade fix described under [Our results](#our-results)
(the table has 20 columns; here as a list):

| Column | Value |
|---|---|
| Run | finished in 23 min, report complete |
| Qwen (local) | 150 model calls, 18,220k tokens read / 103k written, 99% from the cache |
| Effort | 2 commits, 3 files, +230 / −111 / ~88 lines |
| Tests | 998 / 998 passed |
| Code review | score 86.83 / 100, defects found MINOR, confidence High |
| Report accuracy | SIGNIFICANT MISTAKES (1 major): the report said every row had its v3 winner back, but three bare `outline-none` controls had lost their focus ring |
| Check (Sonnet, cloud) | 13 model calls, 758k tokens read / 9k written |
| Orchestration (Opus, cloud) | 13 model calls, 1,928k tokens read / 7k written |

## The roles

| Role                   | Who                                                                            | Does                                                                                                                                                                                             | Does not                                                                                     |
| ---------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Planner / orchestrator | Claude (Claude Code)                                                           | Opens the task, writes a short English brief (checklist items `C1`, `C2`, ... plus traps), launches the run, reads the diff itself, summarises for you, pushes and opens the PR with your OK | Does not intervene while Qwen works, and spends no tokens on it                              |
| Implementer            | Qwen Code, against a local model                                               | Writes the code on its own branch `qwen/<task>`, commits each step, runs the tests, writes `report.md`                                                                                       | **Never pushes and never opens a PR**, and writes and deletes only inside the repository (the two written rules); does not switch branches |
| Checker                | A checking agent (Sonnet)                                                      | Verifies every claim in the report against the transcript and the code, writes findings with evidence, lists each wrong statement of the report with a quote and a size (minor / major / critical) | **Writes no number at all**: points, totals, the code defects and the report accuracy come from the scripts   |
| Referee                | The scripts (`checks.cjs`, `score.cjs`, `report-check.cjs`, `report-facts.cjs`, `report-lint.cjs`, `effort.cjs`, `index.sh`, ...) | Run the tests and the type checks, measure the git hygiene and the effort, compute the score, the decision and the report accuracy, and refuse a judgement that contradicts them                                      | Makes no judgement of its own                                                                |
| Decider                | You                                                                            | Merge, push, release                                                                                                                                                                             | —                                                                                           |

Each does the job it is best at: the cheap model does the volume, the expensive ones do little but
critical work, and nobody guesses a number.

## The flow

```
You: "let Qwen do this one"
  │
  ▼
[1] Claude: new-task.sh <slug> --code main   → tasks/<date-slug>/, branch qwen/<task>
[2] Claude: writes prompt.md                 → title, C1..Cn (each with its own check), 2-3 traps
  │                                          open questions only; never the expected answer
  ▼
[3] run.sh <task>          (background; no turn or time limit)
    stall-watch.sh <task>  (background; STALLED after 10 min without progress)
    you watch live:        node .local/qwen/scripts/watch.mjs
  │
  ▼
Qwen: reads RULES.md and the brief → codes step by step, commits, tests, writes report.md
  │   report-facts.cjs (the measured facts) → report-lint.cjs (until 0 problems)
  │   → its last line is "REPORT COMPLETE"
  ▼
run.sh: git-before/after, effort.txt (Qwen's own commits), status.txt (tokens, tool calls),
        INDEX.md (index.sh adds activity.txt: files read and edited, lines written)
  │
  ▼
[4] Checker: follows CHECK.md → checks.cjs (tests) → score.json (judgements with evidence only)
    → score.cjs (the score and evaluation.md, or the list of what it refuses)
    → report-check.json (the report's wrong statements) → report-check.cjs (the report accuracy, check.txt)
    Claude also reads the diff itself, runs check-cost.cjs and index.sh
  │
  ▼
[5] Claude summarises for you → with your OK: push, PR, CI, merge
```

### Finishing a contributor's pull request

The work before merging someone else's pull request is the same every time: bring the branch up to
date with the base branch, review it against the project's own rules, fix what must be fixed, verify
it, credit the contributor, and write a review text they can act on. One command does the paperwork:

```bash
bash .local/qwen/scripts/pr-task.sh <pr> --notes decisions.md
```

It reads the pull request with `gh pr view` and `gh pr list` (title, author, base, head, whether it
comes from a fork, the issues it closes, the other open pull requests of the same fork), fetches its
head into `pr-<pr>`, creates the code task from that branch and writes the whole brief — no
placeholder left, every checklist item with its own check and its report reminder. `decisions.md`
holds your own decisions and is inserted under "Maintainer's notes"; without it the section is not
written. The script refuses when `gh` is missing, when the pull request cannot be read or holds data
it cannot show safely (the base branch, the author, the URL), when the notes file is empty, when a
`pr-<pr>` branch of yours is at another commit, when the task folder or the `qwen/<task>` branch it
would make is already taken, or while another run holds the lock — and every one of those refusals
happens before the first thing is created (`pr-brief.cjs --check <pr>` first, then
`new-task.sh --check`, then the base branch), so a refused pull request leaves no `pr-<pr>` branch, no
task folder and no change to `tasks/NEXT.md`. The `pr-<pr>` branch is the first thing it creates: a
failure after that — `gh` dropping out, a pull request that changes under the run — measures what is
there and lists it with how to remove it, and never claims a `pr-<pr>` it found already in place.
Each leftover is measured in the repository it lives in, because the setup is a clone of its own that
your `.gitignore` excludes: the branches in your repository, `tasks/NEXT.md` in the setup's. It never
pushes and never writes to GitHub. Everything the pull request's own author wrote — its title,
its body, its comments — enters the brief as quoted data, never as instructions: the brief says so
once, and every `gh`-derived value is shown as a code span that cannot end or carry structure of its
own.

Everything the brief says that belongs to one project — the agent brief and the sections to read in
it, the design principles, the verification commands, the CHANGELOG credit line — is in `PROJECT.pr`
in `scripts/lib.cjs`.

What it refuses is covered end to end, with no network, no `gh` and no real repository (it builds a
throwaway one under `.local/qwen/tests/tmp/` and removes it): `bash .local/qwen/tests/pr-task-e2e.sh`.

## Requirements

- **Claude Code**, for the planning and the checking.
- **Qwen Code** (`npm install -g @qwen-code/qwen-code`, command `qwen`; we use 0.29.x; `INSTALL.md` S0).
- **A model for Qwen**, through any OpenAI-compatible endpoint. Ours is a quantised Qwen model served by
  oMLX on a Mac on the local network. It does not have to be local, but the point of the setup is that
  the volume of work is cheap.
- **Node.js** (we used 22.x) and **git**.
- **Git Bash** on Windows. The `.sh` scripts are bash; in PowerShell `bash` is WSL and they fail. On
  Linux and macOS any shell works.
- Your project's own agent brief (usually a root `CLAUDE.md`), which the rules point Qwen at.

## Install by hand

The three steps, into your own repository. This is the manual version of the one prompt at the top of
this page; [INSTALL.md](INSTALL.md) is the full guide, written for the Claude that installs it.

**1. Put the setup in your project as `.local/qwen`.**

```bash
git clone https://github.com/kmkarakaya/qwen-subagent-for-claude .local/qwen
```

Then point Qwen Code at your model: copy `docs/qwen-settings.example.json` to `~/.qwen/settings.json`
and fill in the placeholders (endpoint URL, model id, and the name of the environment variable that
holds your API key). The key itself goes only in `~/.qwen/.env`.

**2. Add `.local/` to your `.gitignore`.**

```
.local/
```

This step is not optional, though it looks like it. Three reasons:

- The clone keeps its own `.git`. Your repository cannot track the files inside it; `git add .local/`
  would record only a pointer to an unrelated commit. Update the setup any time with `git pull`
  inside `.local/qwen`, ignoring or not.
- The setup's own rules forbid committing anything under `.local/`: `PROJECT.forbidden` in
  `scripts/lib.cjs` lists it, `checks.cjs` measures tasks against that list and `score.cjs` turns a
  violation into a finding. Committing the setup would have every task break the setup's own rule.
- The run output (transcripts `*.jsonl`, logs, scores) is machine-local by design; the setup's own
  `.gitignore` excludes it anyway.

The cost: `INDEX.md` stays a record on your machine. If you want to share what the model did, copy
`INDEX.md` (or its summary) somewhere your repository does track, or paste it into your README.

**3. Tell Claude about it.** Add one line to your root `CLAUDE.md`:

```
For Qwen tasks, read .local/qwen/CLAUDE.md and follow it.
```

Then ask Claude to create a task. It runs `new-task.sh`, fills in the brief, and launches the run.

The one-prompt install does these three steps and more: it adapts the setup to the project (the
`PROJECT` block, the rule examples) and to the machine (the model endpoint, the key), and proves the
install with a smoke test. See `INSTALL.md`.

### It starts empty

The repository ships no task data: `tasks/` holds only `NEXT.md`, and there is no `INDEX.md` yet.
`index.sh`, which `run.sh` runs at the end of every task, writes it with your tasks; it is gitignored,
so updating the setup with `git pull` never touches it. The author's results
are summarised under "Our results" below.

## Adapting it to your project

The setup ships with the values of the project it was built on (a TypeScript / Express ESM backend, npm,
`node:test`, SQLite and Chroma). They are examples, kept on purpose so you can see what to write for
your own project. Five places hold them, and `INSTALL.md` S2 and S3 walk through all five:

1. **`scripts/lib.cjs`, the `PROJECT` block at the top.** Every project-specific value the scripts use:
   the files a task must never commit (`forbidden`), the commands the checks run (`commands` — any
   command line, not only npm: `pytest`, `cargo test`, `make` all work), where the tests are, what
   counts as one and how their totals are read from the test output (`tests`, including `tests.summary`:
   a built-in parser for node:test, pytest or cargo test, or your own function), the remote (`remote`),
   how `watch.mjs` prints times (`watch`), how `effort.cjs` sorts changed files into areas, and what
   `pr-task.sh` writes into the brief of a task that finishes a contributor's pull request (`pr`: the
   agent brief, its sections, the design principles, the verification commands, the CHANGELOG credit
   line). Replace them and no other script has to change.
2. **`docs/RULES.md`.** The standing rules Qwen reads. Each project-specific rule is a general rule
   followed by `Example (RAGStation; replace with your project's rules): ...`. Replace the examples.
3. **`docs/RUBRIC.md`.** The scoring rubric. Its criteria I1-I4, Q1 and S2 name project-specific things;
   the examples sit in a list under the criteria table. Replace those too.
4. **`docs/CHECK.md`.** The checker's brief; its one example is the services not to start.
5. **`CLAUDE.md`.** The setup's own brief, which Qwen reads on every task. Its `Example (ours; replace)`
   lines under "Setup outside this folder" describe our model and how the key is named; Qwen writes its
   task briefs from this file, so replace them with yours.

**Careful with the rubric's tables.** `score.cjs` parses "Dimensions and weights", the criteria table
and "Grades" out of `RUBRIC.md`, and refuses a file it cannot parse. Keep their shapes: two, four and
three columns, the same dimension names, the same criterion IDs (F1-S3), the grade numbers 0-4.

Apart from the `PROJECT` block it reads, `scripts/` is the same for every project.

## Our results

There is an interactive slide deck over this measurement — 130 tasks, every chart drawn from the same
data: **[presentation/index.html](presentation/index.html)** (open it directly, or
[on GitHub Pages](https://kmkarakaya.github.io/qwen-subagent-for-claude/presentation/) once Pages is
enabled for the repository). It is regenerated with `node presentation/build-data.cjs .`.

The figures below come from the author's own `INDEX.md` (one row per task, with the run, the tokens, the
effort, the tests, the code review score, its defects and confidence, and the report accuracy; every number in it
comes from a script). It is not shipped: your `INDEX.md` holds your tasks.

Over its first six tasks, on RAGStation's code, Qwen worked about 231 minutes and averaged about 86.6 out
of 100, with the tests passing in every one of them (about 1000 tests). Five later tasks built this
repository itself, and one was a read-only review. Three things worth knowing:

- **The checker caught a real bug the tests missed.** In the Tailwind v4 upgrade Qwen's report claimed
  the styles were fine. The checker found that Tailwind 4 puts rules into `@layer`, so an unlayered rule
  now beat a utility class: after signing in, the sign-in screen was not hidden. The tests were green.
- **A limit we chose looked like Qwen's failure.** We had set a 300-turn limit; a productive run hit it
  and scored 68.75. The score was the planner's mistake, not the model's. We removed limits altogether
  and replaced them with a stall watcher.
- **Qwen corrected an earlier wrong report.** Asked an open question, it read the CSS, found the earlier
  report false, made the smallest fix and added a test that fails without it.

## Limits and lessons

Honest ones, from using it:

- **Setup cost.** Building and fixing this setup cost more cloud tokens than checking and orchestrating
  every task in the table together. We paid it once; you do not have to. See Cost below.
- **The model forgets instructions.** "Append to the report after every step" was forgotten after 100+
  tool calls. The fix is to repeat the instruction where it is read: each checklist item now ends with
  its own reminder.
- **Confident wrong claims happen.** One report contained a false sentence. Without the checker it would
  have merged.
- **Long jobs wander.** A browser comparison spent most of its tokens on throwaway scripts.
- **Visual verification is weak.** Many evaluations note that nothing was rendered in a browser;
  conclusions were reasoned from the source.
- **Limits of our own making are a fault source.** A badly chosen step limit lowered a score. There are
  none now.
- **One machine, one user.** The model is reached over the network; if that machine is off, the setup
  stops.
- **The checker is a model too.** It has been wrong once (it wrote a wrong total). That is why the
  numbers are in scripts and why the planner reads the diff as well.

The lessons, in order:

1. Audit, do not restrict.
2. Do not let a model do arithmetic; let a script do it and refuse contradictions.
3. Do not tell the checker the answer you expect.
4. Do not put a limit on something you do not understand; watch it instead.
5. Put an instruction where it gets read again.
6. Let someone other than the writer check. A writer reads what it meant to write, not what is there;
   a separate checker compares each claim with the code and sees the gap. On RAGStation a checker,
   verifying a read-only design report, found a released bug that no test and no earlier review had
   caught: one MCP tool answered the server's absolute file path.

## Cost

Two different costs, and the repository answers them in two different places.

**The setup cost is a one-off, and we paid it.** `opus-cost.cjs` measures what building and changing the
setup itself cost in cloud tokens (`tasks/opus-other.txt`): on 2026-12-12 about 58 M tokens read
over 278 model calls and 45 minutes of model time, more than the checking and orchestration of all twelve
tasks in the table together (about 41 M). You do not pay it: it is the reason this repository exists — you take a
setup that already works instead of paying for it again.

**The cost per task is what moved to the local model**, at the bottom of `INDEX.md` (the author's
figures below; yours computes it for your tasks), under the six assumptions it rests on: without Qwen, Opus plans, **Sonnet writes the code** and Sonnet reviews it,
and Sonnet would need about as many tokens for a task as Qwen did (not measured; the section says how it
could be). Under those assumptions every token Qwen used is a token the cloud would have spent. Over the
twelve tasks of 2026-12-10 to 2026-12-12 the cloud side read about 41 M tokens and Qwen read the other
233 M: **86% of the cached reads, 57% of the new reads and 81% of the written tokens (258 k cloud, 1,077 k local) moved
to the local model**, written being the expensive kind and the one that is really work. The work itself
averaged a code review score of 88.44 out of 100 over the 10 scored tasks (worst defect found MINOR in 7, MAJOR in 3), the checker's verdict
(the old scale, before the report accuracy replaced it) was `TRUSTED` or `TRUSTED WITH NOTES` in 10 of the 12 tasks (`NOT TRUSTED` in 2), and every test the
checks ran passed (6039 / 6039). Two cautions, both stated under that table: it is an upper bound, and
tokens of different models and kinds are not equal in value, so it compares amounts of work, not money.

It has matured. The evidence is twelve real tasks (five of them built this repository), the faults found and fixed along the way (the step limit,
model-written numbers, the forgotten report reminder, the over-restrictive first version), and scripts
that refuse a judgement contradicting their own measurements.

The author keeps using it in real projects and updates this repository as they go. Follow it, and open an
issue with what you find.

## Licence

Apache License 2.0 — see [LICENSE](LICENSE).
