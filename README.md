# qwen-subagent-for-claude

## Install: one prompt

Paste this one prompt into Claude Code in your own project. Claude clones the repository into
`.local/qwen`, reads `.local/qwen/INSTALL.md` and does the rest, adapting the setup to that project
and that machine:

> Clone https://github.com/kmkarakaya/qwen-subagent-for-claude into `.local/qwen`, then read
> `.local/qwen/INSTALL.md` and install it for this project and this machine.

Prefer to do it by hand, or want to know what Claude is doing? The three steps below and
[INSTALL.md](INSTALL.md) cover the same ground.

## What it is

A setup that lets a **local, free model write real code in your repository** while expensive models do
only the two jobs they are good at: planning and checking.

Claude plans each task and writes a short brief. Qwen Code, running against a model on your own machine,
implements it on its own branch and commits each step. A checking agent verifies every claim in Qwen's
report against the code and against Qwen's own transcript. **Scripts, not models, produce every number**
— test totals, effort, the score and the acceptance decision — and they refuse a judgement that
contradicts what they measured.

The heavy work (hundreds of model calls, millions of tokens) runs locally, with no cloud bill. The
cloud models do a fraction of it, and only where it is worth paying for.

This is not a toy setup. Code Qwen wrote passed review and shipped: a Tailwind CSS v4 upgrade reached a
public release.

## The roles

| Role | Who | Does | Does not |
|---|---|---|---|
| Planner / orchestrator | Claude (Claude Code) | Opens the task, writes a short English brief (checklist items `C1`, `C2`, ... plus traps), launches the run, reads the diff itself, summarises for you, pushes and opens the PR with your OK | Does not intervene while Qwen works, and spends no tokens on it |
| Implementer | Qwen Code, against a local model | Writes the code on its own branch `qwen/<task>`, commits each step, runs the tests, writes `report.md` | **Never pushes and never opens a PR** (the one written rule); does not switch branches |
| Checker | A checking agent (Sonnet) | Verifies every claim in the report against the transcript and the code, writes findings with evidence, gives a verdict: `TRUSTED` / `TRUSTED WITH NOTES` / `NOT TRUSTED` | **Writes no number at all**: points, totals and the acceptance come from the scripts |
| Referee | The scripts (`checks.cjs`, `score.cjs`, `effort.cjs`, `index.sh`, ...) | Run the tests and the type checks, measure the git hygiene and the effort, compute the score and the decision, and refuse a judgement that contradicts them | Makes no judgement of its own |
| Decider | You | Merge, push, release | — |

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
  │   its last line is "REPORT COMPLETE"
  ▼
run.sh: git-before/after, effort.txt, status.txt (tokens, tool calls), INDEX.md
  │
  ▼
[4] Checker: follows CHECK.md → checks.cjs (tests) → score.json (judgements with evidence only)
    → score.cjs (the score and evaluation.md, or the list of what it refuses)
    Claude also reads the diff itself, writes check.txt, runs check-cost.cjs and index.sh
  │
  ▼
[5] Claude summarises for you → with your OK: push, PR, CI, merge
```

## Requirements

- **Claude Code**, for the planning and the checking.
- **Qwen Code** (`npm install -g @qwen-code/qwen-code`, command `qwen`; we used 0.29.8).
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

### What this repository carries from our project

Beside the machinery, the repository carries the author's results: `INDEX.md` (one row per task) and one
folder per task under `tasks/` — the full example task `2026-12-11-tailwind4-focus` and the
`evaluation.md` of the others, which `INDEX.md` links to. They are a record of what the setup did on the author's
project, not part of how it works.

In your setup they behave like this: `index.sh`, which `run.sh` runs at the end of every task,
rebuilds `INDEX.md` from the folders in your `tasks/`. Your first run adds your task's row and keeps
rows for these folders: the evaluation-only ones become empty rows, and the example task
shows "⚠ not accepted", because its findings point at files of the author's repository that do not
exist in yours — and rebuilding overwrites the shipped `evaluation.md` with that error list.

To get rid of them: delete the `tasks/2026-12-*` folders (`INSTALL.md` step S8 lists them with git). `INDEX.md` then comes back with only
your tasks on the next run. If you want to keep the example for reading, move it somewhere outside
`tasks/` (for example into `docs/`); `index.sh` only looks at `tasks/`. `INSTALL.md` makes this
deletion a step of the install, so a reader who follows it never sees the stale rows.

## Adapting it to your project

The setup ships with the values of the project it was built on (a TypeScript / Express ESM backend, npm,
`node:test`, SQLite and Chroma). They are examples, kept on purpose so you can see what to write for
your own project. Five places hold them, and `INSTALL.md` S3 walks through all five:

1. **`scripts/lib.cjs`, the `PROJECT` block at the top.** Every project-specific value the scripts use:
   the files a task must never commit (`forbidden`), the commands the checks run (`commands` — any
   command line, not only npm: `pytest`, `cargo test`, `make` all work), where the tests are, what
   counts as one and how their totals are read from the test output (`tests`, including `tests.summary`:
   a built-in parser for node:test, pytest or cargo test, or your own function), the remote (`remote`),
   how `watch.mjs` prints times (`watch`) and how `effort.cjs` sorts changed files into areas. Replace
   them and no other script has to change.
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

The full table is in [INDEX.md](INDEX.md): one row per task, with the run, the tokens, the effort, the
tests, the score, the decision, the confidence and the checker's verdict. Every number in it comes from a
script.

A complete example is the task
[`tasks/2026-12-11-tailwind4-focus`](tasks/2026-12-11-tailwind4-focus): the brief
([`prompt.md`](tasks/2026-12-11-tailwind4-focus/prompt.md)), Qwen's
[`report.md`](tasks/2026-12-11-tailwind4-focus/report.md), the generated
[`evaluation.md`](tasks/2026-12-11-tailwind4-focus/evaluation.md) (97.5 / 100, accepted with minor
fixes), and the raw measurements behind it (`score.json`, `checks.txt`, `effort.txt`, `status.txt`).
That task asked Qwen to settle a disagreement between two earlier reports about a CSS cascade change and
to fix it with a test that fails without the fix.

Over its first six tasks, on RAGStation's code, Qwen worked about 231 minutes and averaged about 86.6 out
of 100, with the tests passing in every one of them (about 1000 tests). The three later tasks built this
repository itself; [INDEX.md](INDEX.md) has every row. Three things worth knowing:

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

## Cost

Two different costs, and the repository answers them in two different places.

**The setup cost is a one-off, and we paid it.** The infrastructure row of [INDEX.md](INDEX.md) counts
what building and changing the setup itself cost in cloud tokens: on 2026-12-12 about 57 M tokens read
over 276 model calls and 45 minutes of model time, more than the checking and orchestration of all ten
tasks in the table together (about 34 M). You do not pay it: it is the reason this repository exists — you take a
setup that already works instead of paying for it again.

**The cost per task is what moved to the local model**, at the bottom of [INDEX.md](INDEX.md), under the
six assumptions it rests on: without Qwen, Opus plans, **Sonnet writes the code** and Sonnet reviews it,
and Sonnet would need about as many tokens for a task as Qwen did (not measured; the section says how it
could be). Under those assumptions every token Qwen used is a token the cloud would have spent. Over the
ten tasks of 2026-12-10 to 2026-12-12 the cloud side read about 34 M tokens and Qwen read the other
211 M: **87% of the cached reads, 59% of the new reads and 81% of the written tokens (217 k cloud, 935 k local) moved
to the local model**, written being the expensive kind and the one that is really work. The work itself
averaged 88.44 out of 100 (7 accepted with minor fixes, 3 major revision required), the checker's verdict
was `TRUSTED` or `TRUSTED WITH NOTES` in 8 of the 10 tasks (`NOT TRUSTED` in 2), and every test the
checks ran passed (6039 / 6039). Two cautions, both stated under that table: it is an upper bound, and
tokens of different models and kinds are not equal in value, so it compares amounts of work, not money.

It has matured. The evidence is ten real tasks (the last four built this repository), the faults found and fixed along the way (the step limit,
model-written numbers, the forgotten report reminder, the over-restrictive first version), and scripts
that refuse a judgement contradicting their own measurements.

The author keeps using it in real projects and updates this repository as they go. Follow it, and open an
issue with what you find.

## Licence

Apache License 2.0 — see [LICENSE](LICENSE).
