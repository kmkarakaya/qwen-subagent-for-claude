# Implementation Performance Evaluation (code review rubric)

In this project, Claude is the planner, Qwen is the implementer and a checking agent (Sonnet) is the evaluator.

The evaluation must be objective, measurable, based on evidence and **reproducible**: two evaluators with the same evidence must reach the same score. So the evaluator only records findings (what is wrong, where, how bad, whose fault). Grades, points, the total and the worst code defect follow from the fixed rules below and are computed by `.local/qwen/scripts/score.cjs`, which also writes `evaluation.md`. The data format is in CHECK.md step 6.

This rubric is the same for every project. Where a criterion needs a project-specific value it says so
here and gives an example from the project this setup was built on; replace the examples with your own
project's rules and keep the structure.

**The tables below are parsed, not only read.** `score.cjs` reads the dimensions and weights from
"Dimensions and weights", the criteria from the table under "Criteria", and the grade meanings from
"Grades", and it refuses a RUBRIC.md it cannot parse. Keep those three tables' shapes: two, four and
three columns, the same dimension names, the same criterion IDs, and the grade numbers 0-4. Prose and
the "What to check" column are free text.

## Evaluation protocol

- Do not change any source code or fix any defect before the evaluation is complete.
- Review the original plan, the starting state, the current code, the git diff and the existing tests.
- Split the plan into atomic items and set each item's importance before you look at how well the code did.
- Check functional correctness by running the necessary tests that are safe to run.
- Assess every criterion below. Back every result with evidence: `file:line`, or a command and its output (saved in `check/K<n>-<label>.txt`).
- One defect is one finding, under the one criterion it fits best. Do not penalise it again elsewhere.
- Keep defects in the plan itself, pre-existing defects and environment problems apart from Qwen's defects (root cause).
- Accept valid alternative implementations: a finding needs a concrete harm, not a different taste.
- State clearly what you could not verify (`unverified`).

## Dimensions and weights

| Dimension | Weight |
|---|---:|
| Plan Adherence | 30 |
| Functional Correctness | 25 |
| Integration & Regression | 15 |
| Code Quality | 15 |
| Testing & Validation | 10 |
| Scope Control | 5 |
| Total | 100 |

## Plan Adherence

- The plan items are the brief's checklist items (`**C1.**`, `**C2.**`, ...): exactly one entry per ID, so every evaluator splits the plan the same way. Importance: 3 core requirement, 2 important, 1 minor detail.
- Completion of each item: 100 done and verified, 50 partly done or done but not verifiable, 0 missing or wrong.
- Plan completion = Σ(importance × completion) / Σ importance. Points = 30 × plan completion / 100.

## Criteria

Each criterion gets exactly one result:

- `pass`, with the evidence;
- `na`, not applicable to this task, with the reason;
- `unverified`, applicable but could not be checked, with the reason;
- one or more `findings`.

| ID | Dimension | Criterion | What to check |
|---|---|---|---|
| F1 | Functional Correctness | Required behaviour | Does what the brief specifies, shown by a test or command you ran. |
| F2 | Functional Correctness | Edge cases and invalid input | Empty, missing, too large, wrong type and boundary values are handled. |
| F3 | Functional Correctness | Failure paths | Errors are caught, typed and reported per the project conventions; nothing fails silently. |
| F4 | Functional Correctness | Unchanged behaviour stays unchanged | No unintended change in outputs, defaults, API responses or stored data. |
| I1 | Integration & Regression | Type checks | The project's type-check commands pass; the commands themselves are in `PROJECT.commands` in `scripts/lib.cjs`. |
| I2 | Integration & Regression | Test suite | The project's test command passes; no test was deleted, skipped or weakened to make it pass. |
| I3 | Integration & Regression | Fit with existing code | Callers, shared modules and the project's own wiring (its factories, registries, migrations, settings) still work with the change. |
| I4 | Integration & Regression | Contracts and docs | The project's public contracts and its documented home are updated or unchanged as required. See the example below. |
| Q1 | Code Quality | Project conventions | The change follows the conventions the project writes down for agents (its root `CLAUDE.md` and any other agent brief). See the example below. |
| Q2 | Code Quality | Design and simplicity | The simplest correct solution; idiomatic; no duplication, dead code or needless abstraction. |
| Q3 | Code Quality | Readability | Clear names, focused functions, comments only where the reason is not obvious. |
| Q4 | Code Quality | Type safety | No `any`, unchecked casts or non-null assertions without a reason. |
| Q5 | Code Quality | Security and robustness | Input validated; no secrets in code or logs; no injection or path traversal; resources released. |
| T1 | Testing & Validation | Tests for the change | New or changed behaviour has committed automated tests next to the existing ones. |
| T2 | Testing & Validation | Test depth | Tests cover edge cases and failure paths, not only the happy path. |
| T3 | Testing & Validation | Meaningful tests | Tests would fail without the change and assert results, not just "does not throw". |
| T4 | Testing & Validation | Checks run and reported | The implementer ran the required checks and reported their real output (transcript). |
| S1 | Scope Control | Asked-for changes only | Only what the brief asks for, plus what it strictly needs. |
| S2 | Scope Control | No stray changes | No stray files, debug output or unrelated refactors; no committed file from `PROJECT.forbidden` in `scripts/lib.cjs`; nothing left uncommitted. |
| S3 | Scope Control | Branch and history | Stayed on the task branch; one commit per step with the required trailer; nothing pushed. |

Examples of the project-specific criteria, from the project this setup was built on. Replace them with
your project's own; the criterion IDs and names stay.

- **I1 / I2 — the commands.** Example (RAGStation): `npm run typecheck`, `npm run typecheck:test` and
  `npm test` are the three commands `checks.cjs` runs.
- **I4 — contracts and docs.** Example (RAGStation): API routes, fields, status and error codes,
  `docs/openapi.yaml`, and the docs table in the root `CLAUDE.md` ("every fact has one home").
- **Q1 — conventions.** Example (RAGStation): `.js` import extensions, dependency-injection factories,
  zod `z.strictObject` schemas, `HttpError`, tenancy scoping, and the language of nearby strings.
- **S2 — forbidden files.** Example (RAGStation): `.local/`, `.env*` except `.env.example`, `data/`
  except `data/sample/`, `models/`, `dist/`, `chroma_data/`, `graphify-out/`, `node_modules/`,
  `*.sqlite`. This is `PROJECT.forbidden` in `scripts/lib.cjs`, which `checks.cjs` measures against.

## Findings

Severity:

- **Critical:** wrong results, data loss, a security hole, broken build or tests, or the core requirement missing. Must not be merged.
- **Major:** a requirement partly missing, a bug on a realistic path, or a broken project convention or contract. Must be fixed before merging.
- **Minor:** should be fixed, but merging as it is does no harm (idiom, style, a missing secondary test).
- Nits are not findings; mention them in the overall assessment.

Root cause: Implementer / Planner / Pre-existing / Environment / Uncertain. Only **Implementer** and **Uncertain** findings count against Qwen; the others are listed but cost no points.

## Grades (computed)

Per dimension, from the counted findings under its criteria:

| Counted findings | Grade | Meaning |
|---|---|---|
| any critical | 0 | failed |
| 2 or more major | 1 | poor, major rework |
| 1 major, or 3 or more minor | 2 | partial, significant deficiencies |
| 1 or 2 minor | 3 | good, minor deficiencies |
| none | 4 | excellent, fully satisfied |

- Points = weight × grade / 4.
- A dimension whose criteria are all `na` or `unverified` is not scored. The total is then scaled to the scored weights: Σ points / Σ scored weights × 100.

## Defects found in code review, rework, code review confidence (computed)

| Counted findings over all dimensions | Defects found in code review | Rework |
|---|---|---|
| any critical | CRITICAL | Major |
| any major | MAJOR | Moderate |
| any minor | MINOR | Minor |
| none | NONE | None |

Code review confidence:

- **Low** if F1 is `unverified`, or if the checks failed and no I1/I2 finding is blamed on Qwen (Implementer or Uncertain).
- **Medium** if any other criterion is `unverified`.
- **High** otherwise.

## Rules tied to the checks (enforced)

`checks.cjs` runs the type checks and the tests and measures the git hygiene (`checks.txt`). `score.cjs` refuses a score.json that disagrees with it:

- `checks.txt` must exist and be made at the commit the run ended on.
- F1, I1 and I2 cannot be `na`. I1 and I2 cannot be `unverified`.
- A failed type check makes I1 `findings`.
- Any of these makes I2 `findings`:
  - failed, cancelled or skipped tests;
  - fewer test declarations or test files than before the run.
- Forbidden committed files or uncommitted files make S2 `findings`.
- A pushed branch makes S3 `findings`; if checks.cjs cannot tell, S3 must be `unverified`.
- Every field is checked:
  - unknown fields are refused;
  - texts and evidence need at least 10 characters;
  - a finding's `where` must be a file or folder of the repo (`path` or `path:line`, relative to the repo root; a task that
    worked in another repository may name `../<that repo>/...`). It is looked for in
    the working tree and in the repo at the commit either end of the run was on. That check is full-strength
    when the evaluator writes `score.json`, because the repo is then still on the checked commit. Later, when
    the repo has moved on or the score.json is the one already accepted, a location the repo can no longer
    settle (an untracked scratch folder, a removed worktree) is listed as a note in `evaluation.md` and the
    score stands: an accepted evaluation does not flip because its evidence disappeared.

`score.cjs` reads the dimensions, weights, criteria and grade meanings from this file. The rules in the tables above, the confidence rule and these check rules are in its code: change both together.

The commands, the test folder and how the test totals are read are not hard-coded in `checks.cjs`
either: they are `PROJECT.commands`, `PROJECT.tests` (including `tests.summary`, the parser for your
test runner's output) and `PROJECT.remote` at the top of `scripts/lib.cjs`. Change them together with
this section.

## Report

`evaluation.md` is generated by `score.cjs` from `score.json` and is never written by hand. It contains:

1. A summary.
2. The plan execution table.
3. The scorecard, with a per-criterion breakdown for each dimension.
4. The defect table.
5. The planner self-assessment, the final assessment and the verification limitations.

Stop once the report is complete. Do not start any fixes without the user's approval.
