// Mechanical checks of a Qwen code task, so that test totals and hygiene facts come from commands,
// not from a model's summary. Run once, on the task branch, at the commit the run ended on.
// Usage: node .local/qwen/scripts/checks.cjs <task>
// Writes tasks/<task>/checks.txt (key=value) and the raw outputs to tasks/<task>/check/{typecheck,typecheck_test,test}.txt.
// score.cjs refuses a score.json whose criteria contradict checks.txt.
// Every project-specific value it uses (the commands, where the tests are, how their totals are
// read, the remote) is in PROJECT at the top of lib.cjs; nothing here names your project.
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");
const { PROJECT, summaries, REPO, git, kv, writeKv, runHeads, forbidden, taskDir } = require("./lib.cjs");

function run(command, out) {
  const r = spawnSync(command, { cwd: REPO, shell: true, encoding: "utf8", maxBuffer: 1 << 28, timeout: 30 * 60 * 1000 });
  const text = (r.stdout || "") + (r.stderr || "");
  fs.writeFileSync(out, text + `\nexit ${r.status}${r.error ? " (" + r.error.message + ")" : ""}\n`);
  return { status: r.status, text };
}

// Static count of test declarations (it(/test() and test files at a commit, to see whether tests were removed.
function testCount(rev) {
  const dir = PROJECT.tests.dir;
  const files = git("ls-tree", "-r", "--name-only", rev, "--", dir).split("\n").filter((f) => PROJECT.tests.file.test(f)).length;
  let cases = 0;
  try { cases = git("grep", "-hcE", PROJECT.tests.declaration, rev, "--", dir).split("\n").filter(Boolean).reduce((a, n) => a + Number(n), 0); }
  catch { cases = 0; } // git grep exits 1 when nothing matches
  return { files, cases };
}

function pushed(branch) {
  const tracking = git("for-each-ref", "--format=%(refname:short)", "refs/remotes").split("\n").some((r) => r.endsWith("/" + branch));
  if (tracking) return "yes";
  const r = spawnSync("git", ["ls-remote", "--heads", PROJECT.remote, `refs/heads/${branch}`], { cwd: REPO, encoding: "utf8", timeout: 30000 });
  if (r.status !== 0) return "unknown";
  return r.stdout.trim() ? "yes" : "no";
}

function main(task) {
  const dir = taskDir(task), checkDir = path.join(dir, "check");
  const info = kv(path.join(dir, "task.txt"));
  if (info.mode !== "code") throw new Error(`checks.cjs is for code tasks; task.txt has mode=${info.mode || "(missing)"}`);
  const { before, after } = runHeads(dir);
  if (!before || !after) throw new Error("git-before.txt or git-after.txt is missing: was the task run with run.sh?");
  const branch = git("rev-parse", "--abbrev-ref", "HEAD").trim();
  if (branch !== info.branch) throw new Error(`check out ${info.branch} first (now on ${branch})`);
  const head = git("rev-parse", "HEAD").trim();
  if (!head.startsWith(after)) throw new Error(`HEAD is ${head.slice(0, 7)}, but the run ended at ${after}: checks must run on Qwen's result`);
  fs.mkdirSync(checkDir, { recursive: true });

  const r = { branch, checked_head: after, before };
  // Hygiene, from git (before the tests, which may create files)
  const touched = [...new Set(git("log", "--name-only", "--format=", `${before}..${after}`).split("\n").filter(Boolean))];
  r.forbidden_files = touched.filter(forbidden).join(",") || "none";
  r.uncommitted = git("status", "--porcelain").split("\n").filter(Boolean).length;
  r.pushed = pushed(branch);
  const tb = testCount(before), ta = testCount(after);
  r.test_files_before = tb.files; r.test_files_after = ta.files;
  r.test_cases_before = tb.cases; r.test_cases_after = ta.cases;

  // Type checks and tests, once each
  const c = PROJECT.commands;
  r.typecheck = run(c.typecheck, path.join(checkDir, "typecheck.txt")).status === 0 ? "pass" : "fail";
  r.typecheck_test = run(c.typecheckTest, path.join(checkDir, "typecheck_test.txt")).status === 0 ? "pass" : "fail";
  const t = run(c.test, path.join(checkDir, "test.txt"));
  const parser = typeof PROJECT.tests.summary === "function" ? PROJECT.tests.summary : summaries[PROJECT.tests.summary];
  if (!parser) throw new Error(`PROJECT.tests.summary "${PROJECT.tests.summary}" is not a parser; use one of ${Object.keys(summaries).join(", ")} or give your own function`);
  const totals = parser(t.text);
  r.test_exit = t.status;
  for (const k of ["tests_total", "tests_pass", "tests_fail", "tests_cancelled", "tests_skipped", "tests_todo"]) r[k] = Number(totals[k]) || 0;
  r.tests = t.status === 0 && r.tests_fail === 0 && r.tests_cancelled === 0 && r.tests_total > 0 ? "pass" : "fail";

  writeKv(path.join(dir, "checks.txt"), r);
  return r;
}

module.exports = { run, testCount, main };

if (require.main === module) {
  try { console.log(main(process.argv[2])); } catch (e) { console.error(e.message); process.exit(1); }
}
