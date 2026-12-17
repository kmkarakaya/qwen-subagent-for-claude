// Shared helpers for the Qwen task scripts. Paths come from this file's location, not from a fixed drive path.
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");

// =============================================================================
// PROJECT VALUES — the one place where the values that belong to YOUR project live.
//
// The values below are the ones this setup was built with: RAGStation, a TypeScript /
// Express ESM backend run with npm, tests in a top-level `test/` folder, SQLite and
// Chroma. They are an EXAMPLE. Replace them with your project's values and no other
// file in scripts/ has to change: every script reads its project-specific values from
// this object. Everything else in the scripts (paths, git, the rubric arithmetic) is
// the same for every project.
// =============================================================================
const PROJECT = {
  // 1. Files a task must never commit (docs/RULES.md). Regular expressions over the
  //    repo-relative paths git prints (`git log --name-only`); used by forbidden().
  forbidden: {
    // Top-level folders of build output, local data and downloaded models.
    dirs: /^(\.local|models|dist|chroma_data|graphify-out|node_modules)\//,
    // A folder that is forbidden except under these sub-folders (tracked examples).
    dirsWithExceptions: [{ dir: /^data\//, except: /^data\/sample\// }],
    // Environment files hold the machine's secrets; the example file is public.
    env: { file: /(^|\/)\.env[^/]*$/, except: /(^|\/)\.env\.example$/ },
    // File-name patterns forbidden anywhere in the tree (databases).
    names: [/\.sqlite$/],
  },

  // 2. The commands checks.cjs runs, once each, through the shell. The key is the name
  //    checks.txt gives the result, not the command itself: any command line works — an
  //    npm script, make, pytest, cargo test, whatever your project uses.
  //    Example (RAGStation; replace): three npm scripts.
  commands: {
    typecheck: "npm run typecheck",
    typecheckTest: "npm run typecheck:test",
    test: "npm test",
  },

  // 3. Where the tests are and what counts as one (checks.cjs).
  tests: {
    dir: "test",                                          // the folder the test files live in
    file: /\.test\.ts$/,                                  // a test file, by name
    declaration: "^\\s*(it|test)(\\.(only|skip|todo))?\\(",   // one test case, for `git grep -E`
    // How checks.cjs reads the totals from the test command's output: the name of one of the
    // parsers in `summaries` below ("node-test", "pytest", "cargo-test"), or your own function
    // (text) => ({ tests_total, tests_pass, tests_fail, tests_cancelled, tests_skipped, tests_todo }).
    // Example (RAGStation; replace): "node-test".
    summary: "node-test",
  },

  // 4. The remote checks.cjs asks whether the task branch was pushed to.
  remote: "origin",

  // 5. How effort.cjs sorts changed files into areas (first matching rule wins).
  areas: [
    { prefix: "src/", area: "src" },
    { prefix: "test/", area: "test" },
    { prefix: "docs/", area: "docs" },
    { suffix: ".md", area: "docs" },
  ],
  defaultArea: "other",

  // 6. How watch.mjs prints its times: a locale for toLocaleTimeString (24 h format), or
  //    null for the machine's default. Example (ours; replace): "tr-TR".
  watch: { locale: "tr-TR" },

  // 7. What scripts/pr-task.sh writes into the brief of a task that finishes an outside contributor's
  //    pull request (README, "Finishing a contributor's pull request"). Only the values that are about
  //    YOUR project go here; the rest of that brief (what a review is, what "up to date with the base
  //    branch" means, the reminder on every checklist item) is the same for every project.
  //    Example (RAGStation; replace): the five fields below.
  pr: {
    // The project's agent brief: the file the standing rules point Qwen at for the conventions.
    agentBrief: "CLAUDE.md",
    // The sections of that brief the review step looks at, in the order the review reads them.
    briefSections: ["design principles", "conventions", "the docs table"],
    // The design principles, one line each in the review step, each needing file:line evidence.
    principles: ["Product", "API first", "LangChain first", "No provider lock-in", "Settings", "One command to run", "Security"],
    // The commands the verification step runs, in order, as full command lines (any command line:
    // npm, make, pytest, cargo). PROJECT.commands above are the three the checks run; list those here
    // as well, plus whatever else a merge needs (a build, a lint), because the brief names them.
    verify: ["npm run typecheck", "npm run typecheck:test", "npm test", "npm run build"],
    // The line the contributor's CHANGELOG entry must end with. Placeholders: {author} the
    // contributor's GitHub login, {number} the pull request number, {url} the pull request's URL.
    // Delete the field for a project that credits no one: the brief then has no CHANGELOG step and
    // no credit line.
    credit: "Contributed by [@{author}](https://github.com/{author}) in [#{number}]({url}).",
  },
};

// Test-summary parsers for checks.cjs: the test command's output text -> the totals checks.txt
// records. PROJECT.tests.summary picks one by name; a runner without a parser here gets one by
// giving PROJECT.tests.summary its own function (see the comment in the tests block above).
const summaries = {
  // node:test (`node --test`): the "# tests 999" style summary lines; sums every match.
  "node-test": (text) => {
    const sum = (k) => [...text.matchAll(new RegExp(`^# ${k} (\\d+)$`, "gm"))].reduce((a, m) => a + Number(m[1]), 0);
    return { tests_total: sum("tests"), tests_pass: sum("pass"), tests_fail: sum("fail"), tests_cancelled: sum("cancelled"), tests_skipped: sum("skipped"), tests_todo: sum("todo") };
  },
  // pytest: the final "===== 997 passed, 2 failed, 1 skipped in 12.3s =====" line (also the
  // shorter "-q" form "5 passed in 0.12s"); reads the counts off that one line, so progress
  // lines cannot double-count. "no tests ran" gives all zeros.
  pytest: (text) => {
    const line = [...text.matchAll(/^.*\bin \d+(?:\.\d+)?s\b.*$/gm)].pop()?.[0] || "";
    const n = (w) => { const m = line.match(new RegExp(`(\\d+) ${w}\\b`)); return m ? Number(m[1]) : 0; };
    const pass = n("passed") + n("xpassed"), fail = n("failed") + n("errors?"), skip = n("skipped") + n("xfailed");
    return { tests_total: pass + fail + skip, tests_pass: pass, tests_fail: fail, tests_cancelled: 0, tests_skipped: skip, tests_todo: 0 };
  },
  // cargo test: one "test result: ok. 10 passed; 0 failed; 2 ignored; ..." line per test
  // binary; sums them. Doc-test binaries count too; a crate without tests gives all zeros.
  "cargo-test": (text) => {
    let pass = 0, fail = 0, skip = 0;
    for (const m of text.matchAll(/^test result: \w+\. (\d+) passed; (\d+) failed; (\d+) ignored;/gm)) {
      pass += Number(m[1]); fail += Number(m[2]); skip += Number(m[3]);
    }
    return { tests_total: pass + fail + skip, tests_pass: pass, tests_fail: fail, tests_cancelled: 0, tests_skipped: skip, tests_todo: 0 };
  },
};

const QWEN = path.resolve(__dirname, "..");            // .local/qwen
const REPO = path.resolve(QWEN, "..", "..");           // the repo root
const TASKS = path.join(QWEN, "tasks");
const DOCS = path.join(QWEN, "docs");

// How accurate Qwen's report is (check.txt verdict=, computed by report-check.cjs), best first.
const REPORT_VERDICTS = ["ACCURATE", "MINOR MISTAKES", "SIGNIFICANT MISTAKES", "FALSE RESULTS"];
// The old scale, which the checker chose by itself before 2026-12-13; still shown for the tasks that have it.
const OLD_VERDICTS = ["TRUSTED", "TRUSTED WITH NOTES", "NOT TRUSTED"];

// core.quotepath=false: file names with non-ASCII characters are printed as they are, not quoted.
const git = (...a) => execFileSync("git", ["-c", "core.quotepath=false", ...a], { cwd: REPO, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] });

function kv(file) {
  try {
    return Object.fromEntries(fs.readFileSync(file, "utf8").split(/\r?\n/).filter((l) => l.includes("="))
      .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
  } catch { return {}; }
}
const writeKv = (file, obj) => fs.writeFileSync(file, Object.entries(obj).map(([k, v]) => `${k}=${v}`).join("\n") + "\n");

// Task folders in the order they first ran, oldest first: the earliest `started=` of the task's status.txt
// and of its previous-runs/*/status.txt; a task that has not run yet (or is running now) goes after every
// task of its folder's date that has run. Ties keep the folder-name order.
function taskFolders(tasksDir) {
  const first = (t) => {
    const p = path.join(tasksDir, t), prev = path.join(p, "previous-runs");
    const starts = [kv(path.join(p, "status.txt")).started,
      ...(fs.existsSync(prev) ? fs.readdirSync(prev).map((r) => kv(path.join(prev, r, "status.txt")).started) : [])]
      .filter((s) => /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(s || "")).sort();
    return starts[0] || `${t.slice(0, 10)} 99`;
  };
  return fs.readdirSync(tasksDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()
    .map((t) => [first(t), t]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).map(([, t]) => t);
}

// HEAD recorded by run.sh before / after the run (git-before.txt, git-after.txt: "branch=... head=<sha>").
function runHeads(taskDir) {
  const h = (f) => { try { return (fs.readFileSync(path.join(taskDir, f), "utf8").match(/head=(\w+)/) || [])[1]; } catch { return undefined; } };
  return { before: h("git-before.txt"), after: h("git-after.txt") };
}

// Qwen's signature on a commit (docs/RULES.md): effort.cjs and report-facts.cjs tell its commits by it.
const QWEN_TRAILER = /^Co-Authored-By:\s*Qwen\b/im;

// Windows paths compare without case: git prints "C:/...", while a working folder can be "c:\\...", and a
// case-sensitive compare made the setup's own repository look like someone else's.
const samePath = (a, b) => {
  const x = path.resolve(a), y = path.resolve(b);
  return process.platform === "win32" ? x.toLowerCase() === y.toLowerCase() : x === y;
};

// A commit's patch id: the same change has the same id under any hash, so a rebased copy is found.
function patchId(cwd, sha) {
  const patch = execFileSync("git", ["-c", "core.quotepath=false", "show", "--no-color", "--format=", sha], { cwd, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] });
  const out = execFileSync("git", ["patch-id", "--stable"], { cwd, input: patch, encoding: "utf8", maxBuffer: 1 << 28 });
  return out.trim().split(/\s+/)[0] || "";
}

// Files a task must never commit (RULES.md), from PROJECT.forbidden.
function forbidden(f) {
  const r = PROJECT.forbidden;
  if (r.dirs.test(f)) return true;
  if (r.dirsWithExceptions.some((x) => x.dir.test(f) && !x.except.test(f))) return true;
  if (r.env.file.test(f) && !r.env.except.test(f)) return true;
  return r.names.some((re) => re.test(f));
}

const taskDir = (task) => {
  if (!/^[A-Za-z0-9-]+$/.test(task || "")) throw new Error("bad task name: " + task);
  return path.join(TASKS, task);
};

module.exports = { PROJECT, summaries, QWEN, REPO, TASKS, DOCS, REPORT_VERDICTS, OLD_VERDICTS, git, kv, writeKv, taskFolders, runHeads, forbidden, taskDir, QWEN_TRAILER, samePath, patchId };
