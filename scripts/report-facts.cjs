// The facts of a task's report, measured from git and from the project's own commands, so that Qwen
// quotes the numbers instead of writing them from memory. Qwen runs it at the end of a task, before
// report-lint.cjs and before the report's last line; it can run again at any time and replaces its output.
// Usage: node .local/qwen/scripts/report-facts.cjs <task> [--no-commands]
// Writes tasks/<task>/facts.md (for the report), tasks/<task>/facts.txt (key=value, for report-lint.cjs)
// and the command outputs to tasks/<task>/facts/*.txt.
//
// What it measures
// - The project repository, from the head before the run (git-before.txt) to HEAD: the commits on the
//   first-parent line (yours, and your merges), which ones carry Qwen's trailer, the files your non-merge
//   commits changed, the files the branch changed since the run started (merges included), uncommitted
//   files, forbidden files in your commits, and whether the remote's default branch is an ancestor of HEAD.
// - A code task: the three PROJECT.commands, once each (checks.cjs runs the same ones the same way), the
//   test totals read by PROJECT.tests.summary, and the test declarations before and now. `--no-commands`
//   skips them, for a quick look while working; facts.txt then says commands=skipped.
// - The setup's own repository, when it is one: the commits authored since the run started on any local
//   branch, which of them are not signed by Qwen, and any that touch tasks/NEXT.md, which a task must
//   never commit.
// - "attention": every fact the report has to state in its own words (a failing command, an unsigned or
//   forbidden commit, an uncommitted file, a commit of tasks/NEXT.md). report-lint.cjs refuses a report
//   that does not name each one.
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const { PROJECT, summaries, QWEN, REPO, git, kv, writeKv, runHeads, forbidden, taskDir, QWEN_TRAILER, samePath, patchId } = require("./lib.cjs");
const { run, testCount } = require("./checks.cjs");

const gitIn = (cwd, ...a) => execFileSync("git", ["-c", "core.quotepath=false", ...a], { cwd, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] });
const lines = (s) => s.split("\n").map((l) => l.trim()).filter(Boolean);

function commits(cwd, args) {
  return lines(gitIn(cwd, "log", "--format=%H", ...args)).map((sha) => {
    const [parents, authorTime, email, subject, ...body] = gitIn(cwd, "log", "-1", "--format=%P%n%at%n%ae%n%s%n%B", sha).split("\n");
    return { sha, short: sha.slice(0, 7), merge: parents.trim().split(/\s+/).length > 1, authorTime: Number(authorTime), email, subject, signed: QWEN_TRAILER.test(body.join("\n")) };
  });
}

function measure(task, { commands = true } = {}) {
  const dir = taskDir(task), info = kv(path.join(dir, "task.txt"));
  const { before } = runHeads(dir);
  if (!before) throw new Error("git-before.txt has no head=: was the task started with run.sh?");
  const started = Math.floor(fs.statSync(path.join(dir, "git-before.txt")).mtimeMs / 1000);
  const head = git("rev-parse", "HEAD").trim(), branch = git("rev-parse", "--abbrev-ref", "HEAD").trim();
  const f = { task, mode: info.mode || "?", branch, task_branch: info.branch || "", before, head: head.slice(0, 7), measured: new Date().toISOString() };
  const attention = [];

  // The project repository.
  const own = before === head ? [] : commits(REPO, ["--first-parent", `${before}..${head}`]);
  f.commits = own.length;
  f.commits_merges = own.filter((c) => c.merge).length;
  f.commits_unsigned = own.filter((c) => !c.merge && !c.signed).length;
  for (const c of own.filter((c) => !c.merge && !c.signed)) attention.push(`unsigned commit ${c.short} ("${c.subject}") on your branch`);
  const ownFiles = new Set();
  for (const c of own.filter((c) => !c.merge)) for (const x of lines(git("diff-tree", "--no-commit-id", "--name-only", "-r", "--root", c.sha))) ownFiles.add(x);
  f.files_own = ownFiles.size;
  f.files_branch = before === head ? 0 : lines(git("diff", "--name-only", `${before}..${head}`)).length;
  const bad = [...ownFiles].filter(forbidden);
  f.forbidden = bad.join(",") || "none";
  for (const x of bad) attention.push(`forbidden file ${x} committed`);
  const dirty = lines(git("status", "--porcelain"));
  f.uncommitted = dirty.length;
  for (const x of dirty) attention.push(`uncommitted: ${x}`);
  let upstream = "";
  try { upstream = git("rev-parse", "--abbrev-ref", `${PROJECT.remote}/HEAD`).trim(); } catch { upstream = `${PROJECT.remote}/main`; }
  try { execFileSync("git", ["merge-base", "--is-ancestor", upstream, head], { cwd: REPO, stdio: "ignore" }); f.upstream_ancestor = "yes"; }
  catch { f.upstream_ancestor = "no"; }
  f.upstream = upstream;
  try { f.upstream_ahead = Number(git("rev-list", "--count", `${upstream}..${head}`).trim()); f.upstream_behind = Number(git("rev-list", "--count", `${head}..${upstream}`).trim()); } catch {}

  // The project's own commands, for a code task.
  const out = path.join(dir, "facts");
  if (info.mode === "code" && commands) {
    fs.mkdirSync(out, { recursive: true });
    const c = PROJECT.commands;
    const tc = run(c.typecheck, path.join(out, "typecheck.txt")), tt = run(c.typecheckTest, path.join(out, "typecheck_test.txt"));
    f.typecheck = tc.status === 0 ? "pass" : "fail";
    f.typecheck_test = tt.status === 0 ? "pass" : "fail";
    const t = run(c.test, path.join(out, "test.txt"));
    const parser = typeof PROJECT.tests.summary === "function" ? PROJECT.tests.summary : summaries[PROJECT.tests.summary];
    const totals = parser ? parser(t.text) : {};
    for (const k of ["tests_total", "tests_pass", "tests_fail", "tests_cancelled", "tests_skipped"]) f[k] = Number(totals[k]) || 0;
    f.test_exit = t.status;
    f.tests = t.status === 0 && f.tests_fail === 0 && f.tests_cancelled === 0 && f.tests_total > 0 ? "pass" : "fail";
    const tb = testCount(before), ta = testCount(head);
    f.test_cases_before = tb.cases; f.test_cases_now = ta.cases;
    for (const k of ["typecheck", "typecheck_test", "tests"]) if (f[k] !== "pass") attention.push(`${k} fail`);
    f.commands = "run";
  } else f.commands = info.mode === "code" ? "skipped" : "not a code task";

  // The setup's own repository, when it is one.
  let setupRepo = false;
  try { setupRepo = samePath(gitIn(QWEN, "rev-parse", "--show-toplevel").trim(), QWEN) && !samePath(QWEN, REPO); } catch {}
  if (setupRepo) {
    const seen = new Set();
    const mine = commits(QWEN, ["--branches", "--no-merges", `--since=@${started - 60}`])
      .filter((c) => c.authorTime >= started - 60)
      .filter((c) => { const id = patchId(QWEN, c.sha) || c.sha; return !seen.has(id) && seen.add(id); });   // a rebased copy once
    f.setup_commits = mine.length;
    for (const c of mine) {
      c.next = lines(gitIn(QWEN, "diff-tree", "--no-commit-id", "--name-only", "-r", "--root", c.sha)).includes("tasks/NEXT.md");
      if (!c.signed) attention.push(`setup commit ${c.short} ("${c.subject}", ${c.email}) is not signed by Qwen`);
      if (c.next) attention.push(`setup commit ${c.short} commits tasks/NEXT.md`);
    }
    const dirtySetup = lines(gitIn(QWEN, "status", "--porcelain")).filter((l) => !/tasks\/NEXT\.md$/.test(l));
    f.setup_uncommitted = dirtySetup.length;
    for (const x of dirtySetup) attention.push(`uncommitted in the setup: ${x}`);
    f._setup = mine;
  }
  f._own = own; f._ownFiles = [...ownFiles].sort(); f._attention = attention;
  return f;
}

function markdown(f) {
  const L = [`# Facts for ${f.task}`, "", `Measured by \`report-facts.cjs\` at ${f.measured}. Quote these numbers in the report; do not retype them, and run the script again after any change.`, ""];
  L.push("## Project repository", "");
  L.push(`- Branch: \`${f.branch}\`${f.task_branch && f.task_branch !== f.branch ? ` (task.txt names \`${f.task_branch}\`)` : ""}; HEAD \`${f.head}\`; the run started at \`${f.before.slice(0, 7)}\`.`);
  L.push(`- Commits since the run started (first-parent line): ${f.commits}, of them ${f.commits_merges} merges and ${f.commits_unsigned} without Qwen's trailer.`);
  for (const c of f._own) L.push(`  - \`${c.short}\` ${c.subject}${c.merge ? " (merge)" : ""}${!c.merge && !c.signed ? " (not signed by Qwen)" : ""}`);
  L.push(`- Files changed by those commits (merges apart): ${f.files_own}${f.files_own ? ":" : ""}`);
  for (const x of f._ownFiles.slice(0, 80)) L.push(`  - \`${x}\``);
  if (f._ownFiles.length > 80) L.push(`  - … and ${f._ownFiles.length - 80} more`);
  L.push(`- Files the branch changed since the run started, merges included: ${f.files_branch}.`);
  L.push(`- Uncommitted files: ${f.uncommitted}. Forbidden files in your commits: ${f.forbidden}.`);
  L.push(`- \`${f.upstream}\` is an ancestor of HEAD: ${f.upstream_ancestor} (HEAD is ${f.upstream_ahead ?? "?"} commits ahead of it and ${f.upstream_behind ?? "?"} behind, as of the last fetch).`);
  L.push("", "## Project commands", "");
  if (f.commands === "run") {
    L.push(`- typecheck: ${f.typecheck}; typecheck:test: ${f.typecheck_test} (outputs in \`facts/\`).`);
    L.push(`- tests: ${f.tests} — ${f.tests_total} total, ${f.tests_pass} pass, ${f.tests_fail} fail, ${f.tests_cancelled} cancelled, ${f.tests_skipped} skipped (exit ${f.test_exit}).`);
    L.push(`- Test declarations: ${f.test_cases_before} when the run started, ${f.test_cases_now} now.`);
  } else L.push(`- ${f.commands}.`);
  if (f._setup) {
    L.push("", "## The setup's own repository", "");
    L.push(`- Commits authored since the run started: ${f.setup_commits}.`);
    for (const c of f._setup) L.push(`  - \`${c.short}\` ${c.subject}${c.signed ? "" : ` (not signed by Qwen, author ${c.email})`}${c.next ? " (commits tasks/NEXT.md)" : ""}`);
    L.push(`- Uncommitted besides tasks/NEXT.md: ${f.setup_uncommitted}.`);
  }
  L.push("", "## Attention", "");
  if (f._attention.length) {
    L.push("The report must state each of these in its own words (report-lint.cjs checks that it names them):", "");
    for (const a of f._attention) L.push(`- ${a}`);
  } else L.push("Nothing.");
  return L.join("\n") + "\n";
}

function write(task, opts) {
  const f = measure(task, opts), dir = taskDir(task);
  fs.writeFileSync(path.join(dir, "facts.md"), markdown(f));
  const flat = Object.fromEntries(Object.entries(f).filter(([k]) => !k.startsWith("_")));
  flat.attention = f._attention.length;
  flat.attention_items = f._attention.map((a) => a.replace(/[\r\n|]/g, " ")).join(" | ");
  flat.own_commits = f._own.map((c) => c.short).join(",");
  flat.setup_commit_list = (f._setup || []).map((c) => c.short).join(",");
  writeKv(path.join(dir, "facts.txt"), flat);
  return f;
}

module.exports = { measure, write };

if (require.main === module) {
  try {
    const f = write(process.argv[2], { commands: !process.argv.includes("--no-commands") });
    console.log(`facts written: tasks/${f.task}/facts.md (commits ${f.commits}${f.tests_total !== undefined ? `, tests ${f.tests_pass}/${f.tests_total}` : ""}, attention ${f._attention.length})`);
  } catch (e) { console.error(e.message); process.exit(1); }
}
