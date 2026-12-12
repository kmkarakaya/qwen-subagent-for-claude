# Installing this setup — brief for the Claude doing the install

You are the installer. A human pasted one prompt into Claude Code, in their own project:

> Clone https://github.com/kmkarakaya/qwen-subagent-for-claude into `.local/qwen`, then read
> `.local/qwen/INSTALL.md` and install it for this project and this machine.

This file is that prompt's second half. It tells you what to find out yourself, what to ask the
human, what to do, and how to check every step. The setup itself is explained in `README.md` (the
roles, the flow, what ships from the author's project); this file is only about getting it running
here. Work in the project's repository root unless a step says otherwise.

**Your own rules while installing:**

- Never push anything, to any remote, in any repository. The setup's one written rule applies to you
  from the first minute.
- **Never let an API key pass through the chat or your tools.** You write configuration files that
  name a key; the human writes the key's value, with their own hands, into `~/.qwen/.env`. You do not
  read that file, do not create it with a value in it, and do not ask the human to paste the key to
  you. (Step S5 has the exact words to give them.)
- Ask the human when a discovery below is ambiguous, instead of guessing.
- The `.sh` scripts are bash. On Windows run them in Git Bash; in PowerShell `bash` is WSL and they
  fail. On macOS and Linux any shell works.

## What you can find out yourself

Run these and read the results; nothing here needs the human.

| Find out | How |
|---|---|
| OS and shell | On Windows, confirm Git Bash exists (`bash --version`); PowerShell's `bash` is WSL. |
| Node.js | `node --version` (the scripts need Node; the author used 22.x). |
| git | `git --version`. |
| Qwen Code | `qwen --version`. Missing: `npm install -g @qwen-code/qwen-code` (command `qwen`). |
| The project's language and package manager | Look at the repo root: `package.json` (Node), `pyproject.toml` / `requirements.txt` / `setup.py` (Python), `Cargo.toml` (Rust), `go.mod` (Go), `Makefile`. |
| The test command | `package.json` → `scripts.test`; `Makefile` → `test` target; Python → `python -m pytest` (pytest is the common default); Rust → `cargo test`. Run it once if it is cheap, to see its output format (S2 uses it). |
| The type-check commands | `package.json` → `scripts` containing `typecheck`/`tsc`; Python → `mypy`/`pyright` if configured; Rust → `cargo check`. A project with no type checker: see S2. |
| The project's conventions file | The repo root's `CLAUDE.md`, `AGENTS.md` or `CONTRIBUTING.md` — the file the project writes down for agents. Qwen's rules point at it. |
| Forbidden files | The project's own `.gitignore` plus its generated and local folders (`node_modules/`, `dist/`, build output, local databases, `.env*`...). S2 turns this into the pattern list. |
| The remote name | `git remote` (usually `origin`; a project with no remote: see S2). |

## What you must ask the human

1. **The model.** Any OpenAI-compatible endpoint works — a hosted API, a local server, another
   provider. Ask which one to use: the endpoint URL, the model id, and whether they have an API key
   for it. (Our example, in `docs/qwen-settings.example.json`, is a local server; yours need not be.)
2. **The key's variable name.** Ask which environment variable name should hold the key. Advice you
   can pass on: give it its own name rather than reusing a common one like `OPENAI_API_KEY` — if that
   name is already set for another service, Qwen Code authenticates against the wrong endpoint and
   fails with a 401 (a real lesson from building this setup).
3. **Anything the discovery above could not settle:** the test command, the type-check commands, the
   forbidden-files list. Present what you found and ask for confirmation.

## The steps

Each step ends with a check. Do not move on while a check fails.

### S1. The clone

If the prompt already had you clone it, skip to S2. Otherwise, in the project root:

```bash
git clone https://github.com/kmkarakaya/qwen-subagent-for-claude .local/qwen
```

The clone has its own `.git` — that is normal and stays that way; the outer repository must never
track the files inside it (S6 makes sure).

**Check:** `ls .local/qwen` shows `README.md`, `INSTALL.md`, `CLAUDE.md`, `INDEX.md`, `LICENSE`,
`docs/`, `scripts/`, `tasks/`.

### S2. Adapt the `PROJECT` block

Open `scripts/lib.cjs`. The commented `PROJECT` block at the top holds **every** project-specific
value the scripts use. Replace the author's example values (RAGStation: a TypeScript/Express backend,
npm, node:test) with this project's, keeping the shape of the block. What each field does:

- `forbidden` — the files a task must never commit, as regular expressions over repo-relative paths.
  Build it from the discovery above: the generated and local folders, the environment files (except
  the example one), local databases. The setup's own `.local/` is already in the example; keep it.
- `commands` — the three commands `checks.cjs` runs, as full command lines (the keys `typecheck`,
  `typecheckTest`, `test` are the names `checks.txt` uses; they stay). Examples:
  - npm project: `"npm run typecheck"`, `"npm run test"`;
  - Python: `"python -m mypy src"`, `"python -m pytest"`;
  - Rust: `"cargo check"`, `"cargo test"`;
  - a project with no type checker: set both type-check commands to the closest thing it has, or to
    the no-op `"echo skip"` — `echo` is a built-in of every shell `checks.cjs` runs commands through
    (cmd.exe on Windows, sh on macOS/Linux) and always exits 0; `"true"` is not: it is missing from
    cmd.exe unless Git's `usr\bin` happens to be on PATH. Tell the human that `checks.txt` will then
    report `typecheck=pass` without checking types.
- `tests` — where the tests are and what counts as one:
  - `dir` — the folder the test files live in (`test/`, `tests/`, `src/`...);
  - `file` — a regular expression matching a test file by name (`\.test\.ts$`,
    `(^|/)test_.*\.py$`, `_test\.rs$`...);
  - `declaration` — a regular expression for `git grep -E` that matches one test case
    (`"^\s*(it|test)(\.(only|skip|todo))?\("` for node:test; `"^\s*def test_"` for pytest;
    `"^\s*fn .*test"`... Rust's own tooling makes this approximate — see the note below);
  - `summary` — how the totals are read from the test command's output: the name of a built-in
    parser (`"node-test"`, `"pytest"`, `"cargo-test"`, all in `lib.cjs`) or your own function
    `(text) => ({ tests_total, tests_pass, tests_fail, tests_cancelled, tests_skipped, tests_todo })`.
    If you run the test command once in discovery, you have the output to write it against.
- `remote` — the remote name from the discovery. A project with no remote: keep `"origin"`;
  `checks.cjs` then reports `pushed=unknown`, and the rubric treats that as `unverified`, which is
  honest.
- `areas` — how `effort.cjs` sorts changed files (src/test/docs). Adjust the prefixes to the
  project's layout.
- `watch.locale` — how `watch.mjs` prints times: a locale string, or `null` for the machine default.

Also update the comment above the block: it should say what the values describe now, not RAGStation.

**Check:**

```bash
node --check .local/qwen/scripts/lib.cjs && node --check .local/qwen/scripts/checks.cjs
node -e "const {PROJECT,summaries}=require('./.local/qwen/scripts/lib.cjs');console.log(PROJECT.commands, PROJECT.tests.summary)"
```

The last line must print your commands and your parser name. If you wrote a custom summary function,
feed it a few lines of your test runner's real output (from discovery) and check the numbers by eye.

### S3. Adapt the example docs and the setup's own brief

Four files carry the author's project as a marked example. Replace each example with this project's
equivalent; keep the general rules and the structure.

| File | What to replace |
|---|---|
| `docs/RULES.md` | the standing rules Qwen reads: the conventions to follow, the verification commands, the forbidden-file list, the "do not start services" rule. |
| `docs/RUBRIC.md` | the project-specific criteria examples I1/I2, I4, Q1 and S2 under the criteria table. |
| `docs/CHECK.md` | the checker's brief; its one example is the services not to start. |
| `CLAUDE.md` | the setup's own brief, which Qwen reads on every task: the `Example (ours; replace)` lines under "Setup outside this folder" — the model and how it is served, and the key's variable name. Qwen follows this file, so a wrong model description here is a wrong task brief. |

Grep for the marker to find them all:

```bash
grep -rn "Example (RAGStation\|Example (ours" .local/qwen/CLAUDE.md .local/qwen/docs --include='*.md'
```

(`README.md` and this file name the marker too; they are not adapted, so the grep leaves them out.)

**Careful with RUBRIC.md's tables:** `score.cjs` parses "Dimensions and weights", the criteria table
and "Grades" out of it and refuses a file it cannot parse. Keep their shapes (two, four and three
columns, the same dimension names, the same criterion IDs F1-S3, the grade numbers 0-4).

**Check:**

```bash
node -e "require('./.local/qwen/scripts/score.cjs').readRubric();console.log('rubric parses')"
grep -rn "Example (RAGStation\|Example (ours" .local/qwen/CLAUDE.md .local/qwen/docs --include='*.md'   # prints nothing
```

### S4. Point Qwen Code at the model

Copy `docs/qwen-settings.example.json` to `~/.qwen/settings.json` (create `~/.qwen/` if needed; on
Windows `~` is `%USERPROFILE%`). Fill the placeholders from the answers above: the endpoint URL
(`baseUrl`), the model id (`model.name`) and the key's variable name (`envKey`). If
`~/.qwen/settings.json` already exists, merge those settings into it instead of overwriting — and
never overwrite a file you have not read.

**Check:**

```bash
node -e "JSON.parse(require('fs').readFileSync(require('path').join(require('os').homedir(),'.qwen','settings.json'),'utf8'));console.log('settings.json is valid JSON')"
```

### S5. The key — the human's hands, not yours

Tell the human, in these words (adapt the variable name):

> Open `~/.qwen/.env` in an editor (create it if it does not exist) and add one line:
> `YOUR_KEY_VARIABLE=the key`. Save it. Do not paste the key into this chat.

You may create `~/.qwen/.env` empty if it does not exist, but never write a value into it, and never
`cat` it afterwards. The proof that the key works is S11, which never shows it.

### S6. Ignore `.local/` in the project

Add `.local/` to the project's root `.gitignore` (create the file if it does not exist; if one
exists, append the line and keep the rest). This is not optional: the clone has its own `.git`, and
the setup's own rules (`PROJECT.forbidden`) treat `.local/` as a folder a task must never commit.

**Check:** `git check-ignore -v .local/qwen/README.md` prints a rule matching `.local/`.

### S7. Tell the project's Claude about it

Add one line to the project's root conventions file (the `CLAUDE.md` found in discovery; if the
project has none, create one — or ask the human where agent instructions belong):

```
For Qwen tasks, read .local/qwen/CLAUDE.md and follow it.
```

**Check:** `grep -F "qwen/CLAUDE.md" CLAUDE.md` (or wherever you put it) finds the line.

### S8. Remove the author's example tasks

The repository ships the author's results: every folder under `tasks/` except `NEXT.md`, plus the
`INDEX.md` table of their rows. Which folders those are changes when upstream adds one, so do not work
from a list — ask git, and delete what it names:

```bash
git -C .local/qwen ls-files -- 'tasks/*' | grep -v '^tasks/NEXT\.md$' | cut -d/ -f2 | sort -u
```

That prints the folder names (`2026-12-10-tailwind4`, …). Read them, then delete them:

```bash
git -C .local/qwen ls-files -- 'tasks/*' | grep -v '^tasks/NEXT\.md$' | cut -d/ -f2 | sort -u |
  while read -r d; do rm -rf ".local/qwen/tasks/$d"; done
```

Why: `index.sh` — which `run.sh` runs at the end of every task — rebuilds `INDEX.md` from whatever is
in `tasks/`. Left in place, these folders would keep producing rows forever: the evaluation-only
ones as empty rows, and the example task as "⚠ not accepted" (its findings point at files of the
author's repository), overwriting its own `evaluation.md` with the error list. `INDEX.md` itself needs
no action: it is rebuilt with only your tasks on the first run. If the human wants to keep the example
for reading, move it somewhere outside `tasks/` (for example `.local/qwen/docs/example-task/`) instead
of deleting — `index.sh` only looks at `tasks/`.

**Check:** `ls .local/qwen/tasks` shows only `NEXT.md`.

### S9. Commit the adaptation inside the clone

The `PROJECT` block, the three docs and the setup's brief now differ from the upstream repository.
Commit them **inside `.local/qwen`** (its own git, local only — never push), so the next `git pull`
merges cleanly instead of colliding with dirty files:

```bash
git -C .local/qwen add scripts/lib.cjs docs/RULES.md docs/RUBRIC.md docs/CHECK.md CLAUDE.md
git -C .local/qwen commit -m "chore(install): adapt the setup to this project"
```

Add anything else you changed, and S8's deletions too if you deleted rather than moved
(`git -C .local/qwen add -A tasks`).

**Check:** `git -C .local/qwen status --short` is empty, and `git -C .local/qwen remote -v` still
shows only `origin` pointing at the GitHub URL (no remote was added by you).

### S10. Smoke test the scripts

```bash
bash .local/qwen/scripts/new-task.sh smoke
```

**Check:** it prints a task name like `2026-12-12-smoke`, `.local/qwen/tasks/<that name>/` holds
`prompt.md` and `task.txt`, and `.local/qwen/tasks/NEXT.md` points at it. Then clean up the smoke
task so the setup starts empty:

```bash
rm -rf .local/qwen/tasks/<the name it printed>
git -C .local/qwen checkout -- tasks/NEXT.md      # back to the committed "no task" form
```

Do not rewrite `NEXT.md` with `printf` or a here-doc: on a Windows checkout that writes CRLF into a
file the repository stores with LF, git then reports it as modified and S9's clean status fails.
`git checkout` restores the bytes git has.

For a code task, `new-task.sh` needs a clean working tree and a base branch
(`bash .local/qwen/scripts/new-task.sh <slug> --code main`); review tasks need neither. Careful:
after the install the project's own tree is not clean — S6 and S7 changed `.gitignore` and the root
`CLAUDE.md`. Commit those changes in the project's repository (with the human's OK) before the first
code task, or `new-task.sh --code` refuses with "working tree not clean".

### S11. The final proof — the model answers

```bash
qwen --approval-mode yolo "Reply with exactly: OK" < /dev/null
```

**Check:** the output contains `OK`. This proves the endpoint, the key and the model name all work;
it shows no secret. If it fails: a 401 means the `envKey` name or the key is wrong (re-check S4/S5
with the human — do not read the key yourself); a connection error means the `baseUrl` is wrong or
the server is down.

## After the install

- **First real task:** ask Claude (in the project's own session) for it. It follows
  `.local/qwen/CLAUDE.md`: `new-task.sh <slug> --code main`, a short brief (`prompt.md` with
  checklist items `C1`, `C2`, ...), `run.sh <task>` in the background, `stall-watch.sh` beside it,
  then a checking agent and the score scripts.
- **Watch a run live:** `node .local/qwen/scripts/watch.mjs`.
- **Update the setup later:** `git -C .local/qwen pull`. Your S2/S3 edits are committed (S9), so this
  is a merge; if upstream changed `lib.cjs` or the docs, resolve the conflict by hand.
- **What the numbers mean:** `INDEX.md` is rebuilt after every run; every number in it comes from a
  script, never from a model.

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `.sh` script fails with `\r` or "command not found" | Run it in Git Bash (Windows), not PowerShell's `bash` (WSL). |
| A file in the clone has CRLF endings and your multi-line edits do not match | The clone predates the `.gitattributes` that keeps every file at LF, or it was cloned with `core.autocrlf=true` before that. Check with `git -C .local/qwen ls-files --eol`; the fix is to clone again (S1) into a fresh `.local/qwen`. |
| `tasks/NEXT.md` shows as modified after the smoke test | It was rewritten with `printf` instead of `git -C .local/qwen checkout -- tasks/NEXT.md` (S10). |
| `new-task.sh` says "working tree not clean" | For a code task, commit or stash the project's changes first. |
| Qwen answers with 401 | The `envKey` name in `~/.qwen/settings.json` and the variable name in `~/.qwen/.env` differ, or the key is wrong. Ask the human to re-check; never read the key. |
| `checks.cjs` reports `tests=0` totals | `PROJECT.tests.summary` does not match the test runner's output; feed the parser the real output (S2). |
| `score.cjs` refuses `RUBRIC.md` | A parsed table lost its shape in S3; restore two/four/three columns, the same IDs, grades 0-4. |
| `INDEX.md` rows for the author's tasks | S8 was skipped; delete the folders the git command in S8 names. |
