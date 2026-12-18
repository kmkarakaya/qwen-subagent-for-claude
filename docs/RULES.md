# Standing rules for every Qwen task

Read this file, then the task's `prompt.md`. Your task folder is `.local/qwen/tasks/<task>/`; `.local/qwen/tasks/NEXT.md` gives `<task>`.

This file is the same for every project. Where it needs a project-specific value it states the general
rule and then gives an example from the project this setup was built on. Replace the examples with your
own project's rules; the general rules stay.

## Work

- You work in the repository that holds this folder, at `.local/qwen` inside it, on the branch that is
  checked out. Stay on it: do not switch, create or delete branches. `scripts/lib.cjs` works out the repo
  root from this file's location, so the path is never hard-coded.
- **Never push to a remote and never open pull requests.** Claude does that after checking your work, with the user's OK.
- **Write and delete only inside this repository** (and inside another folder only when the brief names
  it). Put temporary files and folders in your task folder, `.local/qwen/tasks/<task>/tmp/`, never in the
  system temp folder or the home folder. Before you delete a path built from a variable (`rm -rf`,
  `fs.rmSync`, `shutil.rmtree`), check that it is not empty and that it lies inside the repository.
- Follow the project's conventions, which are written down for agents in the repository's own agent brief
  (usually the root `CLAUDE.md`, sometimes `AGENTS.md`). Read them before you change code, and follow what
  they say, not what you assume.
  Example (RAGStation; replace with your project's rules): ESM with `.js` import extensions, zod
  `z.strictObject` schemas, dependency-injection factories, and a "one home per fact" rule for the docs.
  If your project has more than one agent brief, say here which one wins and what it overrides.
  Example (RAGStation; replace): "This file and the brief override AGENTS.md: do not run graphify."
- Code tasks:
  - Commit each step of the brief, using `git add <paths>` (never `-A` or `.`) and a message like
    `<type>(<scope>): <step>`, as in the git log. End each message with the line
    `Co-Authored-By: Qwen <qwen@local>`.
  - After each step, run its check from the brief. Do not move on while it fails. If it fails twice, stop and report.
  - Before you finish, run the project's own verification commands, the ones a maintainer would run.
    They are the same commands `scripts/checks.cjs` runs, listed in `PROJECT.commands` at the top of
    `scripts/lib.cjs`.
    Example (RAGStation; replace): `npm run typecheck`, `npm run typecheck:test`, `npm test`.
  - Read a file with `read_file` before you edit it: the edit tool refuses a file you have not read in this session ("file has not been read").
- Never commit the files your project treats as local or secret, and leave nothing uncommitted when you
  finish. The list lives in one place: `PROJECT.forbidden` at the top of `scripts/lib.cjs`; `checks.cjs`
  measures a task against it and `score.cjs` refuses a score that contradicts the measurement. Keep this
  list and that block in step.
  Example (RAGStation; replace with your project's list): `.local/`, `.env*` (except `.env.example`),
  `data/` (except `data/sample/`), `models/`, `dist/`, `chroma_data/`, `graphify-out/`,
  `node_modules/`, `*.sqlite`.
- Do not start services the project does not need for the task.
  Example (RAGStation; replace): do not start Docker or Chroma.

## Honesty

- The brief may be wrong. Check claims against the code.
- Never guess. Write "NOT CHECKED: <reason>" or "NOT DONE: <reason>" instead.
- Show command output, do not describe it.

## Report: `.local/qwen/tasks/<task>/report.md`

Write it as you go: append after each step, so a cut-short run still leaves a usable report. Use English and be concise.

1. Summary in one line: done / partly done / blocked.
2. One row per checklist item or step: ID, status (DONE / PARTLY / NOT DONE / PASS / FAIL / NOT CHECKED), what you did, commit hash, check result. Each `file:line` gets a short quote.
3. Commands you ran and their results, with test totals (tests / pass / fail).
4. Anything you skipped or were unsure about, and deviations from the brief, with reasons.
5. The last line, exactly: `REPORT COMPLETE` (only when the report is finished; a cut-short run has no such line).

### Before the last line: facts and lint

Past reports got counts, test totals and `file:line` locations wrong, and left out what was left behind.
Two scripts measure these, so the report quotes them instead of retyping them:

1. After your last commit, run `node .local/qwen/scripts/report-facts.cjs <task>`. It writes
   `tasks/<task>/facts.md`: your commits, the files they changed, uncommitted files, the project's
   commands and test totals (a code task), the setup repository's commits, and an "Attention" list.
   Take every count and total in the report from it, and state each "Attention" item in your own words.
   Run it again after any further commit.
2. Run `node .local/qwen/scripts/report-lint.cjs <task>` and fix the report until it prints `0 problems`.
   Read its warnings and fix those that are right. A problem you are sure is wrong: copy its line, exactly
   as printed, into item 4 with why; the script then lists it as disputed.
3. Only then write `REPORT COMPLETE`, as the report's very last line, and write nothing after it. To add to a
   finished report, remove that line first, add, run both scripts again, and end with it again.
