// Coding effort of a Qwen task, measured by git (not by any model): the commits Qwen itself made during
// the run, and nothing that reached its branch from elsewhere.
// Usage: node .local/qwen/scripts/effort.cjs <task>   -> writes tasks/<task>/effort.txt
//        (run.sh calls it after the run; index.sh re-measures every task whose effort.txt is older than
//        VERSION, so an improved method also applies to the tasks that ran before it)
//
// Which commits are Qwen's
// - In the project repository: the commits on the first-parent line from the head after the run back to
//   the head before it (git-before.txt / git-after.txt), committed between the run's start and end
//   (status.txt) with a few minutes' slack. Qwen commits on its own branch, so its commits are that line.
//   A merge Qwen makes puts the merged branch on the second parent: the base branch's commits, or the
//   contributor's, are never counted as Qwen's. The time window drops commits a fast-forward brought in.
// - In the setup's own repository (this folder, when it is a git repository of its own): commits made
//   during the run that carry Qwen's trailer (`Co-Authored-By: Qwen`, docs/RULES.md), on any local
//   branch. A task that improves the setup works there, and the project repository does not move.
//
// What is counted
// - Qwen's commits (merges apart): files, and lines from `git diff -U0` against the commit's first parent.
//   In each change block, min(removed, added) lines count as modified, the rest of the added lines as
//   added and the rest of the removed lines as deleted; insertions/deletions are git's own +/- counts
//   (modified lines appear in both). The lines are summed over the commits: a line Qwen changed in two
//   commits counts twice, because it was written twice.
// - Qwen's merges: the conflict resolution, `git show --remerge-diff` (git 2.36 or newer): what Qwen's
//   merge commit holds that git's automatic merge would not have, i.e. the lines Qwen wrote or chose
//   while resolving conflicts. A merge git did by itself shows 0. Older git: "unknown".
// - For reference, branch_*: the whole net change of the branch between the two heads, merged-in work
//   included (the only number versions before 2 showed, which credited Qwen with every merged commit).
// - Not here: work Qwen did without committing it (checks.cjs reports uncommitted files), reading,
//   searching and running commands (activity.cjs), and the lines Qwen's edit tools wrote before they
//   were committed or rewritten (activity.cjs, from Qwen Code's own count).
// - Binary files count as files with 0 lines. A pure rename is 1 file with 0 lines.
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const { PROJECT, QWEN, REPO, git, kv, runHeads, writeKv, taskDir } = require("./lib.cjs");

const VERSION = 2;
const SLACK_S = 300;   // a commit's time and the run's start/end come from different clocks and steps
const QWEN_TRAILER = /^Co-Authored-By:\s*Qwen\b/im;

const gitIn = (cwd, ...a) => execFileSync("git", ["-c", "core.quotepath=false", ...a], { cwd, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] });

// Which area a changed file counts towards (the src / test / docs / other counters): the first
// matching rule of PROJECT.areas, else PROJECT.defaultArea.
const area = (f) => (PROJECT.areas.find((r) => (r.prefix && f.startsWith(r.prefix)) || (r.suffix && f.endsWith(r.suffix))) || { area: PROJECT.defaultArea }).area;

// Parses `git diff -U0` output into per-file { added, deleted, modified } (see the header).
function parseDiff(text, files = {}) {
  let file = null;
  for (const line of text.split("\n")) {
    const d = line.match(/^diff --git "?a\/.*?"? "?b\/(.*?)"?$/);
    if (d) { file = files[d[1]] = files[d[1]] || { added: 0, deleted: 0, modified: 0 }; continue; }
    const h = line.match(/^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@/);
    if (h && file) {
      const del = h[1] === undefined ? 1 : Number(h[1]), add = h[2] === undefined ? 1 : Number(h[2]);
      const mod = Math.min(del, add);
      file.modified += mod; file.added += add - mod; file.deleted += del - mod;
    }
  }
  return files;
}

function totals(files, prefix = "") {
  const sum = { added: 0, deleted: 0, modified: 0 }, byArea = { src: 0, test: 0, docs: 0, other: 0 };
  for (const [f, x] of Object.entries(files)) {
    for (const k in sum) sum[k] += x[k];
    byArea[area(f)] += x.added + x.deleted + x.modified;
  }
  return {
    [`${prefix}insertions`]: sum.added + sum.modified, [`${prefix}deletions`]: sum.deleted + sum.modified,
    [`${prefix}lines_added`]: sum.added, [`${prefix}lines_deleted`]: sum.deleted, [`${prefix}lines_modified`]: sum.modified,
    [`${prefix}lines_changed`]: sum.added + sum.deleted + sum.modified,
    ...(prefix ? {} : { src_lines: byArea.src, test_lines: byArea.test, docs_lines: byArea.docs, other_lines: byArea.other }),
  };
}

// One commit: its parents, committer time and message.
function commitInfo(cwd, sha) {
  const [parents, time, ...msg] = gitIn(cwd, "log", "-1", "--format=%P%n%ct%n%B", sha).split("\n");
  return { sha, parents: parents.trim().split(/\s+/).filter(Boolean), time: Number(time), message: msg.join("\n") };
}

// Adds a commit's own changes (against its first parent) to `files`, keyed so that the two repositories
// never share a key.
function addCommit(cwd, c, files, key) {
  const base = c.parents[0] || gitIn(cwd, "hash-object", "-t", "tree", "--stdin").trim();   // a root commit: against the empty tree
  const per = parseDiff(gitIn(cwd, "diff", "-U0", "--no-color", "--find-renames", base, c.sha));
  for (const [f, x] of Object.entries(per)) {
    const k = key(f), t = files[k] = files[k] || { added: 0, deleted: 0, modified: 0 };
    t.added += x.added; t.deleted += x.deleted; t.modified += x.modified;
  }
}

function measure(dir) {
  const { before, after } = runHeads(dir);
  if (!before || !after) throw new Error("git-before.txt or git-after.txt has no head=");
  const s = kv(path.join(dir, "status.txt"));
  const start = Date.parse(String(s.started || "").replace(" ", "T")) / 1000, end = Date.parse(String(s.ended || "").replace(" ", "T")) / 1000;
  if (!(start > 0 && end >= start)) throw new Error("status.txt has no valid started= / ended=");
  const inRun = (c) => c.time >= start - SLACK_S && c.time <= end + SLACK_S;

  const files = {}, mergeFiles = {};
  let commits = 0, merges = 0, mergeUnknown = false, setupCommits = 0;

  // The project repository: the first-parent line between the two heads.
  const line = before === after ? [] : git("rev-list", "--first-parent", `${before}..${after}`).split("\n").filter(Boolean);
  for (const sha of line) {
    const c = commitInfo(REPO, sha);
    if (!inRun(c)) continue;
    if (c.parents.length > 1) {
      merges++;
      try { parseDiff(git("show", "--remerge-diff", "--format=", "-U0", "--no-color", sha), mergeFiles); }
      catch { mergeUnknown = true; }
    } else { commits++; addCommit(REPO, c, files, (f) => f); }
  }

  // The setup's own repository, when it is one: commits with Qwen's trailer made during the run.
  let setupRepo = false;
  try { setupRepo = path.resolve(gitIn(QWEN, "rev-parse", "--show-toplevel").trim()) === path.resolve(QWEN); } catch {}
  if (setupRepo && path.resolve(QWEN) !== path.resolve(REPO)) {
    const since = `@${Math.floor(start - SLACK_S)}`, until = `@${Math.ceil(end + SLACK_S)}`;
    const shas = gitIn(QWEN, "log", "--branches", "--no-merges", "--format=%H", `--since=${since}`, `--until=${until}`).split("\n").filter(Boolean);
    for (const sha of shas) {
      const c = commitInfo(QWEN, sha);
      if (!inRun(c) || !QWEN_TRAILER.test(c.message)) continue;
      setupCommits++; addCommit(QWEN, c, files, (f) => `<setup>/${f}`);
    }
  }

  const branch = before === after ? {} : parseDiff(git("diff", "-U0", "--no-color", "--find-renames", `${before}..${after}`));
  const bt = totals(branch, "branch_");
  return {
    version: VERSION, method: "qwen-commits", before, after,
    commits: commits + setupCommits, setup_commits: setupCommits, files: Object.keys(files).length,
    ...totals(files),
    merges, merge_files: mergeUnknown ? "unknown" : Object.keys(mergeFiles).length,
    ...(mergeUnknown ? { merge_insertions: "unknown", merge_deletions: "unknown" }
      : (({ merge_insertions, merge_deletions }) => ({ merge_insertions, merge_deletions }))(totals(mergeFiles, "merge_"))),
    branch_commits: before === after ? 0 : Number(git("rev-list", "--count", "--no-merges", `${before}..${after}`).trim()),
    branch_files: Object.keys(branch).length, branch_insertions: bt.branch_insertions, branch_deletions: bt.branch_deletions,
  };
}

function write(dir) {
  const e = measure(dir);
  writeKv(path.join(dir, "effort.txt"), e);
  return e;
}

// For index.sh: re-measure when effort.txt is missing or older than VERSION and the run left its heads.
// A failure (the commits are gone: branch deleted and garbage-collected) keeps the old file, marked.
function refresh(dir) {
  const old = kv(path.join(dir, "effort.txt"));
  if (Number(old.version) === VERSION || !fs.existsSync(path.join(dir, "git-after.txt"))) return;
  try { write(dir); fs.rmSync(path.join(dir, "effort.err"), { force: true }); }
  catch (err) { fs.writeFileSync(path.join(dir, "effort.err"), `effort.cjs v${VERSION} could not re-measure: ${err.message}\n`); }
}

module.exports = { measure, write, refresh, VERSION };

if (require.main === module) {
  try { console.log(write(taskDir(process.argv[2]))); }
  catch (e) { console.error(e.message); process.exit(1); }
}
