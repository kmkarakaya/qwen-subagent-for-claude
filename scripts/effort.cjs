// Coding effort of a Qwen task, measured by git (not by any model): the commits between the HEAD
// recorded before the run (git-before.txt) and after it (git-after.txt).
// Usage: node .local/qwen/scripts/effort.cjs <task>   -> writes tasks/<task>/effort.txt (run.sh calls it)
//
// - Lines come from `git diff -U0` hunks. In each change block, min(removed, added) lines count as
//   modified, the rest of the added lines as added and the rest of the removed lines as deleted.
//   insertions/deletions are git's own +/- counts (modified lines appear in both).
// - This is the net change: work that was rewritten or reverted within the run does not show here.
//   The gross amount Qwen wrote is in status.txt (qwen_lines_added / qwen_lines_removed).
// - Binary files count as files with 0 lines. A pure rename is 1 file with 0 lines. Merge commits are not counted.
// - Uncommitted work is not counted (checks.cjs reports it).
const fs = require("fs"), path = require("path");
const { PROJECT, git, runHeads, writeKv, taskDir } = require("./lib.cjs");

// Which area a changed file counts towards (the src / test / docs / other counters): the first
// matching rule of PROJECT.areas, else PROJECT.defaultArea.
const area = (f) => (PROJECT.areas.find((r) => (r.prefix && f.startsWith(r.prefix)) || (r.suffix && f.endsWith(r.suffix))) || { area: PROJECT.defaultArea }).area;

function measure(before, after) {
  const files = {};
  let file = null;
  for (const line of git("diff", "-U0", "--no-color", "--find-renames", `${before}..${after}`).split("\n")) {
    const d = line.match(/^diff --git "?a\/.*?"? "?b\/(.*?)"?$/);
    if (d) { file = files[d[1]] = { added: 0, deleted: 0, modified: 0 }; continue; }
    const h = line.match(/^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@/);
    if (h && file) {
      const del = h[1] === undefined ? 1 : Number(h[1]), add = h[2] === undefined ? 1 : Number(h[2]);
      const mod = Math.min(del, add);
      file.modified += mod; file.added += add - mod; file.deleted += del - mod;
    }
  }
  const sum = { added: 0, deleted: 0, modified: 0 }, byArea = { src: 0, test: 0, docs: 0, other: 0 };
  for (const [f, x] of Object.entries(files)) {
    for (const k in sum) sum[k] += x[k];
    byArea[area(f)] += x.added + x.deleted + x.modified;
  }
  const commits = Number(git("rev-list", "--count", "--no-merges", `${before}..${after}`).trim());
  return {
    before, after, commits, files: Object.keys(files).length,
    insertions: sum.added + sum.modified, deletions: sum.deleted + sum.modified,
    lines_added: sum.added, lines_deleted: sum.deleted, lines_modified: sum.modified,
    lines_changed: sum.added + sum.deleted + sum.modified,
    src_lines: byArea.src, test_lines: byArea.test, docs_lines: byArea.docs, other_lines: byArea.other,
  };
}

function write(dir) {
  const { before, after } = runHeads(dir);
  if (!before || !after) throw new Error("git-before.txt or git-after.txt has no head=");
  const e = measure(before, after);
  writeKv(path.join(dir, "effort.txt"), e);
  return e;
}

module.exports = { measure, write };

if (require.main === module) {
  try { console.log(write(taskDir(process.argv[2]))); }
  catch (e) { console.error(e.message); process.exit(1); }
}
