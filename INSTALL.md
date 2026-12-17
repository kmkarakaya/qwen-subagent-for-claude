# Installing this setup — brief for the Claude doing the install

You are the installer. A human pasted one prompt into Claude Code, in their own project:

> Clone https://github.com/kmkarakaya/qwen-subagent-for-claude into `.local/qwen`, then read
> `.local/qwen/INSTALL.md` and install it for this project and this machine.

This file is that prompt's second half. It tells you what to find out yourself, what to ask the
human, what to do, and how to check every step. The setup itself is explained in `README.md` (the
roles, the flow); this file is only about getting it running
here. Work in the project's repository root unless a step says otherwise.

**Your own rules while installing:**

- Never push anything, to any remote, in any repository. The setup's rule against pushing applies to you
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
| Qwen Code | `qwen --version`. Missing: do not install it yet; step S0 asks the human first. |
| The project's language and package manager | Look at the repo root: `package.json` (Node), `pyproject.toml` / `requirements.txt` / `setup.py` (Python), `Cargo.toml` (Rust), `go.mod` (Go), `Makefile`. |
| The test command | `package.json` → `scripts.test`; `Makefile` → `test` target; Python → `python -m pytest` (pytest is the common default); Rust → `cargo test`. Run it once if it is cheap, to see its output format (S2 uses it). |
| The type-check commands | `package.json` → `scripts` containing `typecheck`/`tsc`; Python → `mypy`/`pyright` if configured; Rust → `cargo check`. A project with no type checker: see S2. |
| The project's conventions file | The repo root's `CLAUDE.md`, `AGENTS.md` or `CONTRIBUTING.md` — the file the project writes down for agents. Qwen's rules point at it. |
| Forbidden files | The project's own `.gitignore` plus its generated and local folders (`node_modules/`, `dist/`, build output, local databases, `.env*`...). S2 turns this into the pattern list. |
| A git repository | `git rev-parse --is-inside-work-tree` prints `true`. If not, ask the human to `git init` the project first: the scripts run git in it (task branches, effort, checks), and S1 would still succeed without one. |
| The remote name | `git remote` (usually `origin`; a project with no remote: see S2). |

## What you must ask the human

1. **The model.** Any OpenAI-compatible endpoint works — a hosted API, a local server, another
   provider. Ask which one to use: the endpoint URL, the model id, and whether they have an API key
   for it. (Our example, in `docs/qwen-settings.example.json`, is a local server; yours need not be.)
2. **The key's variable name.** Ask which environment variable name should hold the key. Advice you
   can pass on: give it its own name rather than reusing a common one like `OPENAI_API_KEY` — if that
   name is already set for another service, Qwen Code authenticates against the wrong endpoint and
   fails with a 401 (a real lesson from building this setup).
3. **The risk, before anything else.** Tell the human that Qwen runs in yolo mode with their permissions
   and can write or delete outside the project; `docs/RULES.md` only asks it not to. Point them at the
   README's "Read this first" paragraph for the sandbox that enforces it on their OS, and let them decide.
4. **Anything the discovery above could not settle:** the test command, the type-check commands, the
   forbidden-files list. Present what you found and ask for confirmation.

## The steps

Each step ends with a check. Do not move on while a check fails.

### S0. Qwen Code

If `qwen --version` printed a version in discovery, skip to S1. Otherwise Qwen Code is missing. It is
a global npm package, so installing it changes the human's machine, not only the project: ask first.
With their OK:

```bash
npm install -g @qwen-code/qwen-code
```

The setup was built and tested with Qwen Code 0.29.x on Node 22.x. If the newest version misbehaves
with it, `npm install -g @qwen-code/qwen-code@0.29` installs that line.

**Check:** `qwen --version` prints a version. If the shell says the command is not found right after a
successful install, open a new terminal (the global npm folder was just added to PATH) and try again.
An `EACCES` error on macOS or Linux: see Troubleshooting.

### S1. The clone

If the prompt already had you clone it, skip to S2. Otherwise, in the project root:

```bash
git clone https://github.com/kmkarakaya/qwen-subagent-for-claude .local/qwen
```

The clone has its own `.git` — that is normal and stays that way; the outer repository must never
track the files inside it (S6 makes sure).

**Check:** `ls .local/qwen` shows `README.md`, `INSTALL.md`, `CLAUDE.md`, `LICENSE`, `docs/`,
`scripts/`, `tasks/`. (`INDEX.md` is not shipped; `index.sh` writes it, first in S11.)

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
- `pr` — what `scripts/pr-task.sh` writes into the brief of a task that finishes an outside
  contributor's pull request (README, "Finishing a contributor's pull request"). Fill it from the
  discovery above and ask where it is not settled:
  - `agentBrief` — the conventions file you found in discovery (`CLAUDE.md`, `AGENTS.md`, ...);
  - `briefSections` — the sections of that brief the review reads (its design principles, its
    conventions, its table of documents);
  - `principles` — the design principles that brief names; the review writes one line about each,
    with `file:line` evidence;
  - `verify` — the commands a merge must pass, in order, as full command lines: the three of
    `commands` above, plus a build or a lint if the project has one;
  - `credit` — the line a contributor's CHANGELOG entry must end with, with `{author}`, `{number}`
    and `{url}`. Ask the human what their project writes there; delete the field for a project that
    credits no one, and the brief then has no CHANGELOG step.

  The values in this field are the maintainer's own; what the pull request itself says (its title,
  body and comments) the script writes as the contributor's quoted data, never as instructions.

  Check it fills in before the first pull-request task:

  ```bash
  node .local/qwen/scripts/pr-brief.cjs --check
  ```

  `--check` runs every refusal `pr-task.sh` has of the pull request and of this block (the notes
  file, and the checks on the pull request's own data) and writes nothing; `pr-task.sh` runs it
  before it creates anything, and then runs `new-task.sh <slug> --check`, which refuses a task folder
  or a `qwen/<task>` branch that is already taken, so a refused pull request leaves no branch, no
  task folder and no change to `tasks/NEXT.md`.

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

(`README.md` and this file name the marker too; they are not adapted, so the grep leaves them out.
`docs/qwen-settings.example.json` carries the marker as well; S4 fills it in, so the grep leaves it out too.)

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
Windows `~` is `%USERPROFILE%`). Fill every `<...>` placeholder from the answers above:

| Field | Value |
|---|---|
| `modelProviders.openai[0].baseUrl` | The endpoint URL, usually ending in `/v1`. |
| `modelProviders.openai[0].id` | The model id, exactly as the endpoint names it. |
| `model.name` | **The same model id again.** This field picks which provider entry Qwen Code uses; when it differs from every `id`, the model is not found. |
| `modelProviders.openai[0].name` | Any label; Qwen Code shows it in its model list. |
| `modelProviders.openai[0].envKey` | The **name** of the key's environment variable (for example `MYMODEL_API_KEY`), never the key itself. |

**Finding the model id.** If the endpoint lists its models without a key (most local servers), read
the id from `curl -s <baseUrl>/models` (the `id` fields). If it needs a key, do not put the key in
your command: take the id from the provider's documentation or from the human.

**An endpoint without a key** (many local servers): still put a variable name in `envKey`. The
OpenAI-compatible client expects a non-empty key, so in S5 the human writes any placeholder value for
it, for example `none`.

If `~/.qwen/settings.json` already exists, merge those settings into it instead of overwriting — and
never overwrite a file you have not read. The file is the human's for **every** use of Qwen Code on
this machine, not only this setup. Besides the model, the example sets `permissions` (empty allow and
deny lists), `memory` (its features off) and `privacy.usageStatisticsEnabled` (off). Where the
existing file already has its own values for those, show them to the human and ask which to keep.
What keeping theirs means: deny rules may still stop some of Qwen's commands (run.sh passes yolo mode
on the command line, which approves without asking, but a deny rule is a different setting), and
memory features let one task's notes reach the next, so tasks are no longer measured independently. S4 and S5 always use the real `~/.qwen`; there is no setting
to point them elsewhere.

**Check** (valid JSON, no placeholder left, `model.name` matches a provider `id`, `envKey` is a
variable name):

```bash
node -e "
const s=JSON.parse(require('fs').readFileSync(require('path').join(require('os').homedir(),'.qwen','settings.json'),'utf8'));
const p=(s.modelProviders&&s.modelProviders.openai)||[], bad=[];
if(p.length===0) bad.push('no modelProviders.openai entry');
if(/<[^>]*>/.test(JSON.stringify({p,m:s.model}))) bad.push('a <...> placeholder is left');
const hit=p.find(e=>e.id===(s.model&&s.model.name));
if(hit===undefined) bad.push('model.name matches no provider id');
else { if(/^https?:[/][/]/.test(hit.baseUrl||'')===false) bad.push('baseUrl is not an http(s) URL');
       if(/^[A-Za-z_][A-Za-z0-9_]*$/.test(hit.envKey||'')===false) bad.push('envKey is not a variable name'); }
if(((s.security||{}).auth||{}).selectedType!=='openai') bad.push('security.auth.selectedType is not openai');
console.log(bad.length?'FAIL: '+bad.join('; '):'settings.json OK');process.exit(bad.length?1:0)"
```

### S5. The key — the human's hands, not yours

Tell the human, in these words (adapt the variable name):

> Open `~/.qwen/.env` in an editor (create it if it does not exist) and add one line:
> `YOUR_KEY_VARIABLE=the key`. Save it. Do not paste the key into this chat.

You may create `~/.qwen/.env` empty if it does not exist, but never write a value into it, and never
`cat` it afterwards. The proof that the key works is S10, which never shows it.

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

### S8. Commit the adaptation inside the clone

The `PROJECT` block, the three docs and the setup's brief now differ from the upstream repository.
Commit them **inside `.local/qwen`** (its own git, local only — never push), so the next `git pull`
merges cleanly instead of colliding with dirty files:

```bash
git -C .local/qwen add scripts/lib.cjs docs/RULES.md docs/RUBRIC.md docs/CHECK.md CLAUDE.md
git -C .local/qwen commit -m "chore(install): adapt the setup to this project"
```

Add anything else you changed.

**Check:** `git -C .local/qwen status --short` is empty, and `git -C .local/qwen remote -v` still
shows only `origin` pointing at the GitHub URL (no remote was added by you).

### S9. Smoke test the scripts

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
file the repository stores with LF, git then reports it as modified and S8's clean status fails.
`git checkout` restores the bytes git has.

The pull-request script has an end-to-end test of its own, which needs no network, no `gh` and no
real repository — it builds a throwaway one under `.local/qwen/tests/tmp/`:

```bash
bash .local/qwen/tests/pr-task-e2e.sh
```

**Check:** it ends with `failures: 0`. It exercises every refusal of `pr-task.sh` and of
`new-task.sh`'s arguments, what a failure after the first thing is created leaves behind in each of
the two repositories the sandbox holds, and one accepted pull request.

For a code task, `new-task.sh` needs a clean working tree and a base branch
(`bash .local/qwen/scripts/new-task.sh <slug> --code main`); review tasks need neither. Careful:
after the install the project's own tree is not clean — S6 and S7 changed `.gitignore` and the root
`CLAUDE.md`. Commit those changes in the project's repository (with the human's OK) before the first
code task, or `new-task.sh --code` refuses with "working tree not clean".

### S10. The model answers

```bash
qwen --approval-mode yolo "Reply with exactly: OK" < /dev/null
```

**Check:** the output contains `OK`. This proves the endpoint, the key and the model name all work;
it shows no secret. If it fails: a 401 means the `envKey` name or the key is wrong (re-check S4/S5
with the human — do not read the key yourself); a connection error means the `baseUrl` is wrong or
the server is down.

### S11. The whole chain, once

S10 proved that the model answers. Every real task goes through `run.sh` instead, which also needs the
run lock, a session id, the usage record Qwen Code writes for that session (the token columns come
from it), `status.txt` and `INDEX.md`. S11 runs one small read-only task through all of it; it takes
the model a few minutes.

```bash
bash .local/qwen/scripts/new-task.sh smoke-run
```

It prints the task name (`<date>-smoke-run`). Overwrite the `prompt.md` it created in
`.local/qwen/tasks/<name>/` with this, putting the printed name where it says `<name>`:

```markdown
# Smoke run of the setup

Task name: `<name>`. Read-only task. Change no tracked file.

## Goal

Prove that the setup runs end to end. Do nothing else.

## Steps / checklist

- **C1.** Run `git status --short` in the repository root and count the lines it prints. Check: the
  count is in the report. Then add the C1 row to `.local/qwen/tasks/<name>/report.md`.
```

Then run it (in the background if your shell tool has a time limit; it ends by itself):

```bash
bash .local/qwen/scripts/run.sh <name>
cat .local/qwen/tasks/<name>/status.txt
```

**Check:** `status.txt` has `exit=0`, `report=complete`, `repo_changed=no` and `usage_records=` 1 or
more, and `.local/qwen/INDEX.md` now exists with a row for the task. Then remove the smoke task so the
setup starts empty (run.sh already reset `tasks/NEXT.md` to its committed form):

```bash
rm -rf .local/qwen/tasks/<name>
bash .local/qwen/scripts/index.sh
git -C .local/qwen status --short      # prints nothing
```

## After the install

- **First real task:** ask Claude (in the project's own session) for it. It follows
  `.local/qwen/CLAUDE.md`: `new-task.sh <slug> --code main`, a short brief (`prompt.md` with
  checklist items `C1`, `C2`, ...), `run.sh <task>` in the background, `stall-watch.sh` beside it,
  then a checking agent and the score scripts.
- **Watch a run live:** `node .local/qwen/scripts/watch.mjs`.
- **Update the setup later:** `git -C .local/qwen pull`. Your S2/S3 edits are committed (S8), so this
  is a merge; if upstream changed `lib.cjs` or the docs, resolve the conflict by hand.
- **What the numbers mean:** `INDEX.md` is rebuilt after every run; every number in it comes from a
  script, never from a model.

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `npm install -g` fails with `EACCES` (macOS, Linux) | The global npm folder belongs to root. Do not use `sudo`; let the human choose: a Node version manager (nvm, fnm), whose global folder is their own, or `npm config set prefix ~/.npm-global` with `~/.npm-global/bin` added to PATH. Then repeat S0. |
| `qwen` answers "model not found" or uses another model | `model.name` in `~/.qwen/settings.json` differs from the provider entry's `id`, or from the id the endpoint knows. Re-run the S4 check and compare with `<baseUrl>/models`. |
| S11: `usage_records=0` | Qwen Code wrote no usage record for the run's session in `~/.qwen/usage_record.jsonl`, so the token columns read `unknown`. Everything else works. Check `qwen --version` against the tested 0.29.x (S0): another version may write its records elsewhere. |
| `git pull` in `.local/qwen` refuses because of `INDEX.md` | The clone predates the commit that stopped shipping `INDEX.md`, and index.sh has rewritten it since. Move it aside (`mv .local/qwen/INDEX.md /tmp/`), pull, then `bash .local/qwen/scripts/index.sh` writes it again from your task folders. |
| `.sh` script fails with `\r` or "command not found" | Run it in Git Bash (Windows), not PowerShell's `bash` (WSL). |
| A file in the clone has CRLF endings and your multi-line edits do not match | The clone predates the `.gitattributes` that keeps every file at LF, it was cloned with `core.autocrlf=true` before that, or the folder was copied in rather than cloned. Check with `git -C .local/qwen ls-files --eol`; the fix is to clone again (S1) into a fresh `.local/qwen`. |
| `tasks/NEXT.md` shows as modified after the smoke test | It was rewritten with `printf` instead of `git -C .local/qwen checkout -- tasks/NEXT.md` (S9). |
| `new-task.sh` says "working tree not clean" | For a code task, commit or stash the project's changes first. |
| `pr-task.sh` says "branch qwen/<today>-pr<pr> already exists" or "task exists" | `new-task.sh --check` refused the name before anything was created: a task of that name is already there today. Remove its branch and folder, or give `pr-task.sh` another `--slug`. |
| Qwen answers with 401 | The `envKey` name in `~/.qwen/settings.json` and the variable name in `~/.qwen/.env` differ, or the key is wrong. Ask the human to re-check; never read the key. |
| `checks.cjs` reports `tests=0` totals | `PROJECT.tests.summary` does not match the test runner's output; feed the parser the real output (S2). |
| `score.cjs` refuses `RUBRIC.md` | A parsed table lost its shape in S3; restore two/four/three columns, the same IDs, grades 0-4. |
