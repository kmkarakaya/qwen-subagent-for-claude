// Checks a task's report against its brief and against the facts report-facts.cjs measured, before the
// report's last line is written. Qwen runs it after report-facts.cjs and fixes the report until it passes.
// Usage: node .local/qwen/scripts/report-lint.cjs <task>
// Exit 0: no problem (warnings may remain). Exit 1: problems, listed one per line. Exit 2: cannot check.
//
// Problems (each comes from a kind of mistake past reports made; .local/qwen/docs/CHECK.md lists them):
// - facts.txt is missing, or was measured at another HEAD than the current one (run report-facts.cjs again);
// - a `C<n>` of the brief has no `| C<n> |` row in the report, or the row's status or last (evidence) cell
//   is empty;
// - a `path:line` in backticks names a file found neither in the project, nor in the setup, nor in the task
//   folder (a bare file name is looked up among the tracked files), or a line beyond the file's end;
// - a line that names the project's test command (PROJECT.commands.test) gives a pass, fail or total count
//   that is not among the measured test totals;
// - an "attention" item of facts.txt that the report does not name (by its commit hash, its file or its
//   command);
// - text after a "REPORT COMPLETE" line (it must be the report's last line; run.sh reads the last line);
// - a counting git command quoted with its output (`git log ... | wc -l` then a number, or
//   `git rev-list --count ...` then a number) that prints another number when run again now (a count
//   copied before the last commit, 2026-12-18).
// Warnings (printed, never refused):
// - "<n> commits" where n is neither the project's nor the setup's measured commit count;
// - a `path:line` whose lines, give or take 3, contain none of the identifier-like code spans of its table
//   cell or line;
// - a bare file name (`x.js:12`) that more than one tracked file has.
// - a sentence (not a heading) with every / all / always / never / none / nowhere that shows no command,
//   count or code span. ("only" and "each" were tried and flagged mostly harmless sentences.)
//
// A problem you are sure is wrong: copy its line, exactly as printed, into the report (under "Skipped or
// unsure", with why). A problem whose exact text is in report.md is listed as disputed and does not fail.
const fs = require("fs"), path = require("path");
const { execFileSync } = require("child_process");
const { PROJECT, QWEN, REPO, git, kv, taskDir } = require("./lib.cjs");
const gitIn = (cwd, ...a) => execFileSync("git", ["-c", "core.quotepath=false", ...a], { cwd, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] });

function lint(task) {
  const dir = taskDir(task), problems = [], warnings = [];
  const read = (f) => { try { return fs.readFileSync(path.join(dir, f), "utf8").replace(/\r\n/g, "\n"); } catch { return null; } };
  const report = read("report.md"), prompt = read("prompt.md");
  if (report === null) throw new Error(`tasks/${task}/report.md is missing`);
  if (prompt === null) throw new Error(`tasks/${task}/prompt.md is missing`);
  const facts = fs.existsSync(path.join(dir, "facts.txt")) ? kv(path.join(dir, "facts.txt")) : null;
  if (!facts) problems.push("facts.txt is missing: run report-facts.cjs first");
  else {
    const head = git("rev-parse", "--short=7", "HEAD").trim();
    if (facts.head && facts.head !== head) problems.push(`facts.txt was measured at ${facts.head}, HEAD is now ${head}: run report-facts.cjs again`);
  }
  const lines = report.split("\n");

  // 0. Nothing after REPORT COMPLETE: run.sh reads the last non-empty line, so a section written after the marker
  //    turns a finished report into "partial" (two tasks on 2026-12-18 appended their checklist after it).
  const done = lines.findIndex((l) => l.trim() === "REPORT COMPLETE");
  if (done >= 0) {
    const after = lines.slice(done + 1).findIndex((l) => l.trim());
    if (after >= 0) problems.push(`report line ${done + 1}: text follows "REPORT COMPLETE" (line ${done + 2 + after}); it must be the last line — move it to the end`);
  }

  // 1. A row for every checklist item, with a status and evidence.
  const ids = [...new Set([...prompt.matchAll(/^\s*-\s*\*\*(C\d+)\.\*\*/gm)].map((m) => m[1]))];
  for (const id of ids) {
    const row = lines.find((l) => new RegExp(`^\\s*\\|\\s*\\**${id}\\**\\s*\\|`).test(l));
    if (!row) { problems.push(`${id}: no "| ${id} |" row in the checklist table`); continue; }
    const cells = row.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => c.trim());
    if (!cells[1]) problems.push(`${id}: the status cell is empty`);
    if (cells.length < 3 || !cells[cells.length - 1] || /^[-–—]$/.test(cells[cells.length - 1])) problems.push(`${id}: the last (evidence) cell is empty`);
  }

  // 2. Every path:line exists.
  const roots = [REPO, QWEN, dir];
  const fileLines = new Map();
  // A bare file name (`documents.js:420`) is found by name among the tracked files, when only one has it.
  let tracked = null;
  const byName = (name) => {
    if (!tracked) {
      tracked = [];
      for (const r of [REPO, QWEN]) try { tracked.push(...gitIn(r, "ls-files").split("\n").filter(Boolean).map((f) => path.resolve(r, f))); } catch {}
    }
    return [...new Set(tracked.filter((f) => path.basename(f) === name))];
  };
  const load = (rel) => {
    const isFile = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };
    let p = roots.map((r) => path.resolve(r, rel)).find(isFile);
    if (!p && !rel.includes("/")) {
      const hits = byName(rel);
      if (hits.length > 1) return { ambiguous: hits.length };
      p = hits[0];
    }
    if (!p) return null;
    if (!fileLines.has(p)) fileLines.set(p, fs.readFileSync(p, "utf8").split(/\r?\n/));
    return fileLines.get(p);
  };
  lines.forEach((line, i) => {
    for (const m of line.matchAll(/`([^`\s]+)`/g)) {
      const ref = m[1].match(/^((?:[\w@.-]+\/)*[\w@.-]+\.[A-Za-z0-9]+):(\d+(?:-\d+)?(?:,\d+(?:-\d+)?)*)$/);
      if (!ref || /^\w+:\/\//.test(m[1])) continue;
      const [, rel, spans] = ref, where = `report line ${i + 1}`;
      const text = load(rel);
      if (!text) { problems.push(`${where}: \`${m[1]}\` — no file ${rel} in the project, the setup or the task folder`); continue; }
      if (text.ambiguous) { warnings.push(`${where}: \`${m[1]}\` — ${text.ambiguous} tracked files are called ${rel}; give the path`); continue; }
      const n = text.length - (text[text.length - 1] === "" ? 1 : 0);
      const nums = spans.split(",").flatMap((s) => s.split("-").map(Number));
      const over = nums.filter((x) => x < 1 || x > n);
      if (over.length) { problems.push(`${where}: \`${m[1]}\` — ${rel} has ${n} lines`); continue; }
      // Warning: none of the code spans that go with this location near the cited lines. "Go with" = the text
      // from the previous location (or the table cell's start) to the next one, as in "`formatBytes`
      // (`admin/js/serverInfo.js:34`)".
      const at = m.index, refs = [...line.matchAll(/`[^`\s]+:\d[\d,-]*`/g)].map((x) => [x.index, x.index + x[0].length]);
      const cellStart = line.lastIndexOf("|", at) + 1, cellEnd = (line.indexOf("|", at) + 1 || line.length + 1) - 1;
      const from = Math.max(cellStart, ...refs.filter(([, e]) => e <= at).map(([, e]) => e));
      const to = Math.min(cellEnd, ...refs.filter(([b]) => b > at).map(([b]) => b));
      const cell = line.slice(from, to);
      // Only spans that are one identifier-like word (a function, a variable, a key), not commands or hashes.
      const words = [...cell.matchAll(/`([^`\s]+)`/g)].map((x) => x[1]).filter((w) => w !== m[1] && !/:\d/.test(w) && !/^[0-9a-f]{7,40}$/.test(w))
        .flatMap((w) => w.match(/[A-Za-z_$][\w$]{3,}/g) || []);
      if (words.length) {
        const lo = Math.max(1, Math.min(...nums) - 3), hi = Math.min(n, Math.max(...nums) + 3);
        const near = text.slice(lo - 1, hi).join("\n");
        if (!words.some((w) => near.includes(w))) warnings.push(`${where}: \`${m[1]}\` — lines ${lo}-${hi} contain none of: ${[...new Set(words)].slice(0, 6).join(", ")}`);
      }
    }
  });

  if (facts) {
    // 3. Test totals next to the test command.
    if (facts.commands === "run") {
      const known = new Set(["tests_total", "tests_pass", "tests_fail", "tests_cancelled", "tests_skipped"].map((k) => String(facts[k])));
      const cmd = PROJECT.commands.test;
      lines.forEach((line, i) => {
        if (!line.includes(cmd)) return;
        const counts = [...line.matchAll(/(\d[\d,]*)\s*(?:\/\s*(\d[\d,]*)\s*)?(?:tests?\s+)?(pass(?:ed|ing)?|fail(?:ed|ing|ures?)?|total|tests)\b|\b(pass|fail|total|tests)\s*[:=]?\s*(\d[\d,]*)\b/gi)];
        for (const c of counts) for (const v of [c[1], c[2], c[5]]) {
          if (!v) continue;
          const x = v.replace(/,/g, "");
          if (!known.has(x)) problems.push(`report line ${i + 1}: "${(c[0]).trim()}" next to \`${cmd}\` — the measured totals are ${facts.tests_total} total, ${facts.tests_pass} pass, ${facts.tests_fail} fail, ${facts.tests_cancelled} cancelled, ${facts.tests_skipped} skipped`);
        }
      });
    }
    // 4. Every attention item is named.
    for (const item of (facts.attention_items || "").split(" | ").filter(Boolean)) {
      const sha = item.match(/\b[0-9a-f]{7}\b/);
      const file = item.match(/^(?:uncommitted(?: in the setup)?: \S+ |forbidden file )(\S+)/);
      const cmd = item.match(/^(typecheck_test|typecheck|tests) fail$/);
      const key = sha ? sha[0] : file ? file[1] : cmd ? { typecheck_test: "typecheck:test", typecheck: "typecheck", tests: "test" }[cmd[1]] : item;
      if (!report.toLowerCase().includes(key.toLowerCase())) problems.push(`not named in the report: ${item} (expected "${key}")`);
    }
    // Warning: commit counts.
    const counts = new Set([facts.commits, facts.setup_commits].filter((x) => x !== undefined).map(String));
    lines.forEach((line, i) => {
      for (const m of line.matchAll(/\b(\d+)\s+(?:new\s+|own\s+)?commits?\b/gi))
        if (counts.size && !counts.has(m[1])) warnings.push(`report line ${i + 1}: "${m[0]}" — measured: ${facts.commits} commits in the project${facts.setup_commits !== undefined ? `, ${facts.setup_commits} in the setup` : ""}`);
    });
  }

  // 5. A counting git command quoted with its output (`git log ... | wc -l  13`, `git rev-list --count A..B → 13`)
  //    is run again in the project; a different number now is a stale or wrong count. Only `git log` and
  //    `git rev-list` with plain arguments are run (read-only, no shell).
  if (!problems.some((p) => p.startsWith("facts.txt"))) {
    lines.forEach((line, i) => {
      for (const m of line.matchAll(/\bgit\s+(log|rev-list)\b([^`|\n]*?)\s*(\\?\|\s*wc\s+-l\b)?(?=`|\s{2,}|\s*\\?\||\s*$|\s+(?:→|->|=|prints|gives|returns|says)\b)/g)) {
        const args = m[2].trim().split(/\s+/).filter(Boolean);
        const counting = m[3] ? "lines" : m[1] === "rev-list" && args.includes("--count") ? "count" : null;
        if (!counting || args.some((a) => /[;&$<>()'"*!\\]/.test(a))) continue;
        const after = line.slice(m.index + m[0].length).replace(/`/g, " ");
        const shown = after.match(/^[\s|:=→>\-*]*(?:prints|gives|returns|says)?[\s:*]*(\d+)\b/);
        if (!shown) continue;
        let out;
        try { out = gitIn(REPO, m[1], ...args); } catch { warnings.push(`report line ${i + 1}: \`git ${m[1]} ${args.join(" ")}\` could not be run again`); continue; }
        const now = counting === "lines" ? out.split("\n").filter((l) => l.trim()).length : parseInt(out.trim(), 10);
        if (String(now) !== shown[1]) problems.push(`report line ${i + 1}: \`git ${m[1]} ${args.join(" ")}${m[3] ? " | wc -l" : ""}\` shows ${shown[1]}, it prints ${now} now`);
      }
    });
  }

  // Warning: every/all claims without evidence on the same line.
  let fence = false;
  lines.forEach((line, i) => {
    if (/^\s*```/.test(line)) { fence = !fence; return; }
    if (fence || /^\s*#/.test(line)) return;
    for (const s of line.split(/(?<=[.;!?])\s+/)) {
      if (!/\b(every|all|always|never|none|nowhere)\b/i.test(s.replace(/`[^`]*`/g, ""))) continue;
      if (/`[^`]+`|\b\d+\s+(of|out of)\s+\d+\b|→|exit \d/.test(s)) continue;
      warnings.push(`report line ${i + 1}: "${s.trim().slice(0, 100)}" — a claim over all of something, with no command, count or code span`);
    }
  });

  const disputed = problems.filter((p) => report.includes(p));
  return { problems: problems.filter((p) => !report.includes(p)), disputed, warnings, ids };
}

module.exports = { lint };

if (require.main === module) {
  let r;
  try { r = lint(process.argv[2]); } catch (e) { console.error(e.message); process.exit(2); }
  for (const p of r.problems) console.log(`PROBLEM  ${p}`);
  for (const p of r.disputed) console.log(`DISPUTED ${p}`);
  for (const w of r.warnings) console.log(`WARNING  ${w}`);
  console.log(`${r.problems.length} problems, ${r.disputed.length} disputed, ${r.warnings.length} warnings (${r.ids.length} checklist items)`);
  process.exit(r.problems.length ? 1 : 0);
}
