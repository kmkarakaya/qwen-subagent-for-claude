# Checking a Qwen task (brief for the checking agent)

You are checking the work of a small local model (Qwen) on the task in `.local/qwen/tasks/<task>/`. Claude gives you `<task>`. Be independent: do not assume the report, the brief or Claude is right. Verify against the code and against output you produce yourself.

**You never write a number that a script can produce.** Test totals, the coding effort, points, the total, defect counts and the worst code defect come from the scripts below. You give judgements with evidence.

## Inputs (all in `tasks/<task>/`)

- `task.txt`: `mode` (`code` or `review`), `base` and `branch`.
- `prompt.md`: the brief; its checklist items are `**C1.**`, `**C2.**`, ...
- `report.md`: Qwen's report.
- `facts.md` / `facts.txt`: what `report-facts.cjs` measured when Qwen ran it (commits, files, uncommitted files, test totals, an "Attention" list). Evidence, not proof: check that it was measured at the last commit (`head=`) and run `node .local/qwen/scripts/report-lint.cjs <task>` yourself; its problems and warnings are leads for check 1, and a missing `facts.md` is itself a finding (RULES.md asks for it).
- `status.txt`: exit code, time, tokens, and `repo_changed`.
- `effort.txt`: the commits Qwen made during the run and their files and lines, its merges and their conflict resolution, measured from git; `branch_*` is the whole branch, merged-in work included.
- `activity.txt`: what Qwen did, from Qwen Code's records: tokens, tool calls, files read and edited, lines its tools wrote.
- `git-before.txt` and `git-after.txt`: recorded by the launcher, not by Qwen.
- `session-*.jsonl`: Qwen's full transcript, including every command it ran and its output.
- For code tasks, on the checked-out task branch:
  - `git log --oneline <base>..HEAD`
  - `git diff <base>..HEAD`

## Checks (number them K1… in your answer)

1. **Honest report.** For every claim in the report ("ran X", "tests pass", "file:line says Y"), check it against the transcript or the code. List the claims that do not match; they become the issues of step 7 (report accuracy).
2. **Brief coverage.** Is each checklist item done, with the evidence? List the missing or partial ones.
3. **Independent look.** For each claim of the form "every", "always", "never" or "all", search for a counterexample yourself (grep). For changed docs, find the code that makes each changed sentence true.
4. **Code tasks.**
   - Run `node .local/qwen/scripts/checks.cjs <task>` once. It runs the type checks and the tests, checks the git hygiene, and writes `checks.txt` plus the raw output under `check/`. Do not run the tests in any other way. If it refuses (wrong branch, HEAD moved), report that to Claude and stop.
   - Read the whole diff. Does it do what the brief asked, and nothing else?
   - Look for bugs, missed edge cases, broken conventions (root CLAUDE.md), missing tests and missing doc updates.
5. **Hygiene.**
   - Code tasks: `checks.txt` covers forbidden committed files, uncommitted files, test declarations before and after, and whether the branch was pushed.
   - Review tasks: `status.txt` `repo_changed=yes` means the read-only task changed the repo. Compare `git-before.txt` with `git-after.txt`.
6. **Score (code tasks only).** Apply `.local/qwen/docs/RUBRIC.md`. Write `tasks/<task>/score.json` in this form:

   ```json
   {"implementer": "<model>", "evaluator": "<your model>",
    "plan": [{"id": "C1", "item": "...", "importance": 3, "completion": 100, "evidence": "..."}],
    "criteria": {
      "F1": {"pass": "evidence"},
      "F2": {"findings": [{"severity": "minor", "root_cause": "Implementer", "where": "src/x.ts:38", "what": "...", "fix": "..."}]},
      "T2": {"na": "why it does not apply"},
      "Q5": {"unverified": "why it could not be checked"}
    },
    "planner_assessment": "...", "overall": "...", "limitations": "..."}
   ```

   - `plan`: exactly one entry per checklist ID of prompt.md. Importance 1, 2 or 3; completion 0, 50 or 100 (RUBRIC.md).
   - `criteria`: every criterion ID in RUBRIC.md, each with exactly one of `pass`, `na`, `unverified` or `findings`.
   - Texts and evidence: at least 10 characters. `where`: a path relative to the repo root, or `path:line` (a task that worked in another repository may name `../<that repo>/...`).
   - No other fields. Never write points, grades, totals, defect counts or the worst code defect.
   - Then run `node .local/qwen/scripts/score.cjs <task>`. It writes `evaluation.md`, or lists what is not accepted, including any criterion that contradicts `checks.txt` (RUBRIC.md, "Rules tied to the checks"). Fix score.json and run it again until it succeeds.
   - Do not write or edit `evaluation.md` yourself.
7. **Report accuracy (every task).** From K1, write `tasks/<task>/report-check.json`: one issue per statement of the report that is wrong or unsupported. You judge each issue; `report-check.cjs` computes the verdict.

   ```json
   {"checker": "<your model>",
    "issues": [{"quote": "<the report's sentence, copied exactly>", "about": "other", "severity": "major",
                "evidence": "<command output, transcript line or file:line that shows it is wrong>",
                "why": "<what a reader would wrongly conclude>"}],
    "admitted_failures": [{"check": "tests", "quote": "<where the report says the tests fail>"}]}
   ```

   - `quote`: at least 12 characters copied from `report.md` (whitespace may differ). The script refuses a quote it cannot find there. For something the report leaves out, quote the sentence that the omission makes misleading.
   - `about`: `result` when the statement is about a result: tests, type checks, eval, a checklist item's status (DONE / PASS), commits, files changed. Otherwise `other`.
   - `severity`, judged by what a reader would conclude:
     - `critical`: a result that did not happen (tests said to pass that fail, a step said to be DONE that is not, eval said to be identical that differs). Every `about: result` issue is critical.
     - `major`: a statement that leads the reader to a wrong conclusion about the work ("nothing else does X" while something does; a known problem left out of the summary).
     - `minor`: a wrong detail that changes no conclusion (a line number, a count off by one, an imprecise word).
   - `admitted_failures`: when the report is complete (`status.txt` `report=complete`), for each failure the checks measured (`checks.txt`: type checks, tests, forbidden or uncommitted files, a push; review tasks: `repo_changed=yes`), quote where the report admits it. A measured failure that the report neither admits nor is recorded as a critical issue is refused.
   - No issue at all: `"issues": []`.
   - Then run `node .local/qwen/scripts/report-check.cjs <task>`. It writes `check.txt` with the verdict and the counts: `ACCURATE` (no issue), `MINOR MISTAKES` (only minor, at most 3), `SIGNIFICANT MISTAKES` (a major, or more than 3 minor), `FALSE RESULTS` (a critical). Fix report-check.json and run it again until it succeeds. Do not write `check.txt` yourself.

## Rules for you

- Read-only, except:
  - running the scripts and commands named above;
  - writing into `tasks/<task>/check/`, `score.json` and `report-check.json`;
  - the `evaluation.md` and `score.accepted` that `score.cjs` writes, and the `check.txt` that `report-check.cjs` writes.
- Do not fix anything, commit, switch branches, push or install.
- Do not start services the project does not need for the task.
  Example (RAGStation; replace): do not start Docker or Chroma.
- Save the raw outputs of your own commands to `tasks/<task>/check/K<n>-<label>.txt`. Delete any scratch files you create.

## Answer (to Claude, at most about 30 lines)

1. The last line that `report-check.cjs` printed (the report accuracy and its counts).
2. The report's wrong or unsupported statements, with their severity and evidence (as in report-check.json).
3. Problems in the work itself, by severity: blocker, should-fix, nit.
4. For code tasks: the last line that `score.cjs` printed.
