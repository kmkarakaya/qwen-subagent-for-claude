// How accurate Qwen's report is. The checking agent writes only judgements with evidence into
// tasks/<task>/report-check.json (format: docs/CHECK.md, "Report accuracy"); this script checks them and
// computes the verdict, then writes tasks/<task>/check.txt. Nobody writes check.txt by hand any more.
// Usage: node .local/qwen/scripts/report-check.cjs <task>
//
// What the script does, since it cannot understand the report's text itself:
// - every issue quotes the report sentence it is about, and the quote must be found in report.md (after
//   collapsing whitespace), so an issue cannot be about a sentence the report does not contain;
// - an issue about a result (tests, type checks, eval, a step's status, commits) is always critical;
// - in a complete report (status.txt report=complete), every failure the checks measured (checks.txt for code tasks, repo_changed for review tasks) must be
//   either a critical issue or quoted from the report where the report admits it, so a measured failure
//   the report hides cannot end in a good verdict;
// - it counts the issues and applies the thresholds below. The checker never writes the verdict.
const fs = require("fs"), path = require("path");
const { kv, writeKv, taskDir, REPORT_VERDICTS, OLD_VERDICTS } = require("./lib.cjs");

const SEVERITIES = ["critical", "major", "minor"];
const ABOUT = ["result", "other"];
const TOP_KEYS = ["checker", "issues", "admitted_failures"];
const ISSUE_KEYS = ["quote", "about", "severity", "evidence", "why"];
const ADMITTED_KEYS = ["check", "quote"];
const MAX_MINOR = 3;                 // more minor issues than this count as significant
const MIN_QUOTE = 12, MIN_TEXT = 10;
const norm = (s) => String(s).replace(/\s+/g, " ").trim();

// The verdict from the counts (docs/CHECK.md, "Report accuracy").
function verdictOf({ critical, major, minor }) {
  if (critical > 0) return REPORT_VERDICTS[3];                     // FALSE RESULTS
  if (major > 0 || minor > MAX_MINOR) return REPORT_VERDICTS[2];   // SIGNIFICANT MISTAKES
  if (minor > 0) return REPORT_VERDICTS[1];                        // MINOR MISTAKES
  return REPORT_VERDICTS[0];                                       // ACCURATE
}

// Failures the scripts measured, which the report must not hide.
function measuredFailures(p) {
  const info = kv(path.join(p, "task.txt")), ch = kv(path.join(p, "checks.txt")), st = kv(path.join(p, "status.txt"));
  const f = [];
  // A report that run.sh did not see finished (a run cut off from outside, e.g. by a limit) cannot be held to
  // what it never reached: it hides nothing. Its statements are still rated issue by issue.
  if (st.report !== "complete") return f;
  if (info.mode === "review") { if (st.repo_changed === "yes") f.push("repo_changed"); return f; }
  if (!Object.keys(ch).length) return f;
  if (ch.typecheck !== "pass") f.push("typecheck");
  if (ch.typecheck_test !== "pass") f.push("typecheck_test");
  if (ch.tests !== "pass") f.push("tests");
  if (ch.forbidden_files !== "none") f.push("forbidden_files");
  if (ch.uncommitted !== "0") f.push("uncommitted");
  if (ch.pushed !== "no") f.push("pushed");
  return f;
}

function check(task) {
  const p = taskDir(task), errors = [];
  let report = "", data;
  try { report = norm(fs.readFileSync(path.join(p, "report.md"), "utf8")); } catch { errors.push("report.md is missing"); }
  try { data = JSON.parse(fs.readFileSync(path.join(p, "report-check.json"), "utf8")); }
  catch (err) { return { errors: [`report-check.json: ${err.code === "ENOENT" ? "missing" : "not valid JSON (" + err.message + ")"}`] }; }
  if (!data || typeof data !== "object" || Array.isArray(data)) return { errors: ["report-check.json must be an object"] };
  for (const k of Object.keys(data)) if (!TOP_KEYS.includes(k)) errors.push(`unknown field "${k}"`);
  if (typeof data.checker !== "string" || !data.checker.trim()) errors.push(`"checker" (your model) is missing`);
  if (!Array.isArray(data.issues)) errors.push(`"issues" must be an array (empty when the report has no issue)`);
  const admitted = data.admitted_failures ?? [];
  if (!Array.isArray(admitted)) errors.push(`"admitted_failures" must be an array`);
  const found = (q) => typeof q === "string" && norm(q).length >= MIN_QUOTE && report.includes(norm(q));
  const counts = { critical: 0, major: 0, minor: 0 };
  (Array.isArray(data.issues) ? data.issues : []).forEach((it, i) => {
    const at = `issues[${i}]`;
    if (!it || typeof it !== "object") { errors.push(`${at} must be an object`); return; }
    for (const k of Object.keys(it)) if (!ISSUE_KEYS.includes(k)) errors.push(`${at}: unknown field "${k}"`);
    if (!found(it.quote)) errors.push(`${at}: "quote" must be at least ${MIN_QUOTE} characters copied from report.md, and it is not found there`);
    if (!ABOUT.includes(it.about)) errors.push(`${at}: "about" must be one of ${ABOUT.join(", ")}`);
    if (!SEVERITIES.includes(it.severity)) errors.push(`${at}: "severity" must be one of ${SEVERITIES.join(", ")}`);
    else if (it.about === "result" && it.severity !== "critical") errors.push(`${at}: a false claim about a result is always critical`);
    for (const k of ["evidence", "why"]) if (typeof it[k] !== "string" || norm(it[k]).length < MIN_TEXT) errors.push(`${at}: "${k}" needs at least ${MIN_TEXT} characters`);
    if (SEVERITIES.includes(it.severity)) counts[it.severity]++;
  });
  const measured = measuredFailures(p), admittedChecks = new Set();
  (Array.isArray(admitted) ? admitted : []).forEach((a, i) => {
    const at = `admitted_failures[${i}]`;
    if (!a || typeof a !== "object") { errors.push(`${at} must be an object`); return; }
    for (const k of Object.keys(a)) if (!ADMITTED_KEYS.includes(k)) errors.push(`${at}: unknown field "${k}"`);
    if (!measured.includes(a.check)) errors.push(`${at}: "check" must be one of the failures the checks measured (${measured.join(", ") || "none"})`);
    if (!found(a.quote)) errors.push(`${at}: "quote" is not found in report.md`);
    else admittedChecks.add(a.check);
  });
  for (const m of measured) {
    if (!admittedChecks.has(m) && counts.critical === 0) {
      errors.push(`the checks measured a failure (${m}); quote where the report admits it in "admitted_failures", or record the report's claim that hides it as a critical issue`);
    }
  }
  return { errors, counts, verdict: verdictOf(counts) };
}

function main() {
  const task = process.argv[2];
  if (!task) { console.error("usage: node .local/qwen/scripts/report-check.cjs <task>"); process.exit(2); }
  const r = check(task);
  if (r.errors.length) {
    console.error(`${task}: report-check.json is not accepted:\n- ${r.errors.join("\n- ")}`);
    process.exit(1);
  }
  // A verdict of the old scale (chosen by the checker before 2026-12-13) is kept as old_verdict when the task is re-rated.
  const file = path.join(taskDir(task), "check.txt"), before = kv(file);
  const old = OLD_VERDICTS.includes(before.verdict) ? before.verdict : before.old_verdict;
  writeKv(file, { verdict: r.verdict, ...r.counts, ...(old ? { old_verdict: old } : {}) });
  console.log(`${task}: report ${r.verdict} (critical ${r.counts.critical}, major ${r.counts.major}, minor ${r.counts.minor}). Wrote check.txt.`);
}

if (require.main === module) main();
module.exports = { check, verdictOf, measuredFailures };
