// Scoring of a Qwen code task. The evaluator writes only judgements with evidence into
// tasks/<task>/score.json (format: docs/CHECK.md step 6). Everything computed (plan completion, grades,
// points, total, defect counts, the worst code defect, rework, confidence) comes from here, by the rules in
// docs/RUBRIC.md, and this file writes tasks/<task>/evaluation.md. score.json is refused when it is
// incomplete, has unknown fields, or contradicts what checks.cjs measured (checks.txt).
// Usage: node .local/qwen/scripts/score.cjs <task>   (index.sh also runs it for every task with a score.json)
//
// A finding's `where` is checked against the repo, but only against a repo that still shows the state the
// task was checked in: the working tree while HEAD is at checks.txt's checked_head, otherwise the recorded
// commits. When neither can settle it, the location is listed as a note and the score stands, because the
// evidence has gone since (a scratch folder, a worktree, anything untracked) and that is not a reason to
// overturn an evaluation. This never weakens the check at the moment the evaluator writes score.json: then
// HEAD is at the checked head, so a location that is not there is simply wrong and score.json is refused.
// The same holds for a score.json this script has already accepted (tasks/<task>/score.accepted records
// its sha256): re-running it on the same file must give the same result whatever the machine looks like.
const fs = require("fs"), path = require("path"), { createHash } = require("crypto");
const { REPO, DOCS, git, kv, writeKv, runHeads, taskDir } = require("./lib.cjs");

const SEVERITIES = ["critical", "major", "minor"];
const CAUSES = ["Implementer", "Planner", "Pre-existing", "Environment", "Uncertain"];
const COUNTED = ["Implementer", "Uncertain"];            // only these count against Qwen
const RESULTS = ["pass", "na", "unverified", "findings"];
const TOP_KEYS = ["implementer", "evaluator", "plan", "criteria", "planner_assessment", "overall", "limitations"];
const PLAN_KEYS = ["id", "item", "importance", "completion", "evidence"];
const FINDING_KEYS = ["severity", "root_cause", "where", "what", "fix"];
const MIN_TEXT = 10;
const r2 = (n) => Math.round(n * 100) / 100;
const cell = (s) => String(s ?? "").replace(/\s+/g, " ").trim().replace(/\|/g, "\\|");

function readRubric() {
  const md = fs.readFileSync(path.join(DOCS, "RUBRIC.md"), "utf8").replace(/\r\n/g, "\n");
  const sec = (name) => (md.split(new RegExp(`^## ${name}.*\\n`, "m"))[1] || "").split(/^## /m)[0];
  const dims = [...sec("Dimensions and weights").matchAll(/^\|\s*([^|]+?)\s*\|\s*(\d+)\s*\|\s*$/gm)]
    .map((m) => [m[1].replace(/\*/g, ""), m[2]]).filter(([n]) => n !== "Total")
    .map(([n, w]) => ({ key: n.toLowerCase().replace(/[^a-z]+/g, "_").replace(/^_|_$/g, ""), name: n, weight: Number(w) }));
  const crit = sec("Criteria");
  const criteria = [...crit.matchAll(/^\|\s*([A-Z]\d+)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*$/gm)]
    .map((m) => ({ id: m[1], dim: m[2], name: m[3], check: m[4] }));
  const idRows = (crit.match(/^\|\s*[A-Z]\d+\s*\|/gm) || []).length;
  const words = [];
  for (const m of sec("Grades").matchAll(/^\|\s*[^|]+?\s*\|\s*([0-4])\s*\|\s*([^|]+?)\s*\|\s*$/gm)) words[Number(m[1])] = m[2];
  const sum = dims.reduce((a, d) => a + d.weight, 0);
  const problems = [];
  if (sum !== 100) problems.push(`weights sum to ${sum}, not 100`);
  if (!dims.some((d) => d.key === "plan_adherence")) problems.push("no Plan Adherence dimension");
  if (words.filter(Boolean).length !== 5) problems.push("grade table needs grades 0-4");
  if (idRows !== criteria.length) problems.push(`${idRows} criterion rows, but only ${criteria.length} could be read`);
  if (new Set(criteria.map((c) => c.id)).size !== criteria.length) problems.push("duplicate criterion IDs");
  for (const c of criteria) if (!dims.some((d) => d.name === c.dim)) problems.push(`criterion ${c.id}: unknown dimension "${c.dim}"`);
  for (const d of dims) if (d.key !== "plan_adherence" && !criteria.some((c) => c.dim === d.name)) problems.push(`dimension ${d.name} has no criteria`);
  if (problems.length) throw new Error("docs/RUBRIC.md: " + problems.join("; "));
  return { dims, criteria, words };
}

// Checklist IDs of the brief: lines like "- **C1.** ...".
const checklistIds = (prompt) => [...prompt.matchAll(/^\s*[-*]\s*\*\*(C\d+)\.\*\*/gm)].map((m) => m[1]);

// Is the location real? In the working tree, or in the repo at either end of the run (the run's own
// commits still hold a tracked file that has since been deleted or renamed away).
function pathExists(where, heads) {
  const p = String(where).trim().replace(/:\d+(-\d+)?$/, "").replace(/\/$/, "");
  if (!p) return false;
  if (fs.existsSync(path.join(REPO, p))) return true;
  return heads.some((h) => { try { git("cat-file", "-e", `${h}:${p}`); return true; } catch { return false; } });
}

function compute(s, ctx, R = readRubric()) {
  const errors = [], unverifiable = [];      // unverifiable: a `where` the repo can no longer settle
  const text = (v, at) => { if (typeof v !== "string" || v.trim().length < MIN_TEXT) errors.push(`${at}: give a text of at least ${MIN_TEXT} characters`); };
  const onlyKeys = (o, keys, at) => { for (const k of Object.keys(o || {})) if (!keys.includes(k)) errors.push(`${at}: unknown field "${k}" (allowed: ${keys.join(", ")})`); };

  if (ctx.mode !== "code") errors.push(`task.txt has mode=${ctx.mode || "(missing)"}; scores are for code tasks`);
  onlyKeys(s, TOP_KEYS, "score.json");

  // Plan: exactly one entry per checklist ID of the brief
  const plan = Array.isArray(s.plan) ? s.plan : [];
  if (!ctx.ids.length) errors.push("prompt.md has no checklist items of the form - **C1.** ...");
  const seen = new Set();
  plan.forEach((p, i) => {
    const at = `plan[${i}]`;
    onlyKeys(p, PLAN_KEYS, at);
    if (!ctx.ids.includes(p.id)) errors.push(`${at}.id "${p.id}" is not a checklist ID of prompt.md (${ctx.ids.join(", ")})`);
    else if (seen.has(p.id)) errors.push(`${at}.id ${p.id} appears twice`);
    seen.add(p.id);
    text(p.item, `${at}.item`); text(p.evidence, `${at}.evidence`);
    if (![1, 2, 3].includes(p.importance)) errors.push(`${at}.importance must be 1, 2 or 3`);
    if (![0, 50, 100].includes(p.completion)) errors.push(`${at}.completion must be 0, 50 or 100`);
  });
  for (const id of ctx.ids) if (!seen.has(id)) errors.push(`plan: ${id} from prompt.md is missing`);
  const isum = plan.reduce((a, p) => a + (Number(p.importance) || 0), 0);
  const completion = isum ? r2(plan.reduce((a, p) => a + (Number(p.importance) || 0) * (Number(p.completion) || 0), 0) / isum) : 0;

  // Criteria and findings
  const given = s.criteria && typeof s.criteria === "object" ? s.criteria : {};
  for (const id of Object.keys(given)) if (!R.criteria.some((c) => c.id === id)) errors.push(`criteria.${id} is not in docs/RUBRIC.md`);
  const findings = [];
  const results = R.criteria.map((c) => {
    const v = given[c.id], at = `criteria.${c.id}`;
    if (!v || typeof v !== "object" || Array.isArray(v)) { errors.push(`${at} is missing`); return { ...c, kind: "missing", text: "" }; }
    onlyKeys(v, RESULTS, at);
    const kinds = RESULTS.filter((k) => k in v);
    if (kinds.length !== 1) { errors.push(`${at}: give exactly one of ${RESULTS.join(", ")}`); return { ...c, kind: "missing", text: "" }; }
    const kind = kinds[0];
    if (kind !== "findings") { text(v[kind], `${at}.${kind}`); return { ...c, kind, text: v[kind] }; }
    if (!Array.isArray(v.findings) || !v.findings.length) errors.push(`${at}.findings must be a non-empty list`);
    const list = (Array.isArray(v.findings) ? v.findings : []).map((f, i) => {
      const fa = `${at}.findings[${i}]`;
      onlyKeys(f, FINDING_KEYS, fa);
      if (!SEVERITIES.includes(f.severity)) errors.push(`${fa}.severity must be one of ${SEVERITIES.join(", ")}`);
      if (!CAUSES.includes(f.root_cause)) errors.push(`${fa}.root_cause must be one of ${CAUSES.join(", ")}`);
      text(f.what, `${fa}.what`); text(f.fix, `${fa}.fix`);
      if (typeof f.where !== "string" || !pathExists(f.where, [ctx.before, ctx.after])) {
        if (ctx.stable) unverifiable.push(`${fa}.where "${f.where}"`);
        else errors.push(`${fa}.where "${f.where}": no such file or folder in the repo (give path or path:line)`);
      }
      const x = { ...f, id: c.id, dim: c.dim, counted: COUNTED.includes(f.root_cause) };
      findings.push(x);
      return x;
    });
    return { ...c, kind, findings: list };
  });

  // What checks.cjs measured must agree with the criteria (docs/RUBRIC.md, "Rules tied to the checks")
  const k = ctx.checks, kindOf = (id) => (results.find((r) => r.id === id) || {}).kind;
  const must = (id, allowed, why) => { if (!allowed.includes(kindOf(id))) errors.push(`${id} must be ${allowed.join(" or ")} because ${why} (it is ${kindOf(id)})`); };
  if (!k.typecheck) errors.push("checks.txt is missing: run node .local/qwen/scripts/checks.cjs <task> first");
  else {
    if (k.checked_head !== ctx.after) errors.push(`checks.txt was made at ${k.checked_head}, but the run ended at ${ctx.after}: run checks.cjs again`);
    for (const id of ["F1", "I1", "I2"]) if (kindOf(id) === "na") errors.push(`${id} cannot be na in a code task`);
    for (const id of ["I1", "I2"]) if (kindOf(id) === "unverified") errors.push(`${id} cannot be unverified: checks.txt has the result`);
    if (k.typecheck !== "pass" || k.typecheck_test !== "pass") must("I1", ["findings"], `checks.txt has typecheck=${k.typecheck}, typecheck_test=${k.typecheck_test}`);
    if (k.tests !== "pass") must("I2", ["findings"], `checks.txt has tests=${k.tests} (fail ${k.tests_fail}, cancelled ${k.tests_cancelled})`);
    if (Number(k.tests_skipped) > 0) must("I2", ["findings"], `checks.txt has ${k.tests_skipped} skipped tests`);
    if (Number(k.test_cases_after) < Number(k.test_cases_before) || Number(k.test_files_after) < Number(k.test_files_before))
      must("I2", ["findings"], `test declarations went from ${k.test_cases_before} to ${k.test_cases_after} (files ${k.test_files_before} to ${k.test_files_after})`);
    if (k.forbidden_files !== "none") must("S2", ["findings"], `forbidden files were committed: ${k.forbidden_files}`);
    if (Number(k.uncommitted) > 0) must("S2", ["findings"], `${k.uncommitted} files were left uncommitted`);
    if (k.pushed === "yes") must("S3", ["findings"], "the branch was pushed");
    if (k.pushed === "unknown") must("S3", ["unverified"], "checks.cjs could not tell whether the branch was pushed");
  }

  // Dimensions
  const count = (list, sev) => list.filter((f) => f.counted && f.severity === sev).length;
  const dims = R.dims.map((d) => {
    if (d.key === "plan_adherence") return { ...d, scored: true, points: r2(d.weight * completion / 100), label: `${completion}% of the plan done`, results: [] };
    const rs = results.filter((r) => r.dim === d.name), fs_ = findings.filter((f) => f.dim === d.name);
    if (!rs.some((r) => r.kind === "pass" || r.kind === "findings")) return { ...d, scored: false, points: null, label: "not scored: nothing assessable", results: rs };
    const c = count(fs_, "critical"), m = count(fs_, "major"), n = count(fs_, "minor");
    const grade = c ? 0 : m >= 2 ? 1 : (m === 1 || n >= 3) ? 2 : n ? 3 : 4;
    return { ...d, scored: true, grade, points: r2(d.weight * grade / 4), label: R.words[grade], results: rs, counts: { critical: c, major: m, minor: n } };
  });
  const scored = dims.filter((d) => d.scored);
  const scoredWeight = scored.reduce((a, d) => a + d.weight, 0);
  const total = scoredWeight ? r2(scored.reduce((a, d) => a + d.points, 0) * 100 / scoredWeight) : 0;

  const defects = { critical: count(findings, "critical"), major: count(findings, "major"), minor: count(findings, "minor") };
  // The worst counted code defect (docs/RUBRIC.md, "Code defects"), and the counts behind it.
  const worstDefect = defects.critical ? "CRITICAL" : defects.major ? "MAJOR" : defects.minor ? "MINOR" : "NONE";
  const defectCounts = ["critical", "major", "minor"].filter((x) => defects[x]).map((x) => `${defects[x]} ${x}`).join(", ");
  const codeDefects = worstDefect + (defectCounts ? ` (${defectCounts})` : "");
  const rework = defects.critical ? "Major" : defects.major ? "Moderate" : defects.minor ? "Minor" : "None";
  const unverified = results.filter((r) => r.kind === "unverified").map((r) => r.id);
  const checksFailed = k.typecheck && (k.typecheck !== "pass" || k.typecheck_test !== "pass" || k.tests !== "pass");
  const failureBlamedElsewhere = checksFailed && !findings.some((f) => ["I1", "I2"].includes(f.id) && f.counted);
  const confidence = unverified.includes("F1") || failureBlamedElsewhere ? "Low" : unverified.length ? "Medium" : "High";
  return { errors, unverifiable, plan, completion, results, findings, dims, total, scoredWeight, defects,
    notCounted: findings.length - findings.filter((f) => f.counted).length, worstDefect, codeDefects, rework, confidence, unverified };
}

function markdown(task, s, c, effort, status, checks, activity = {}) {
  const L = [];
  const mark = { pass: "pass", na: "n/a", unverified: "unverified", missing: "MISSING" };
  L.push(`# Evaluation: ${task}`, "", "_Generated by `scripts/score.cjs` from `score.json` and docs/RUBRIC.md. Do not edit; edit score.json and run `node .local/qwen/scripts/score.cjs " + task + "`._", "");
  L.push(`- Implementer: ${cell(s.implementer || "Qwen")}`, `- Evaluator: ${cell(s.evaluator || "-")}`, "");
  L.push("## Summary", "");
  L.push(`- **Code review score: ${c.total} / 100**${c.scoredWeight < 100 ? ` (scaled: only ${c.scoredWeight} of 100 weight could be scored)` : ""}`);
  L.push(`- Plan completion: ${c.completion}%`);
  L.push(`- Defects counted against Qwen: ${c.defects.critical} critical, ${c.defects.major} major, ${c.defects.minor} minor${c.notCounted ? ` (plus ${c.notCounted} not Qwen's)` : ""}`);
  L.push(`- Defects found in code review: **${c.codeDefects}**. Rework: ${c.rework}. Code review confidence: ${c.confidence}${c.unverified.length ? ` (unverified: ${c.unverified.join(", ")})` : ""}`);
  if (c.unverifiable.length) L.push(`- Not re-checkable now (the repo has moved on since the task was checked; the findings stand as score.json has them): ${c.unverifiable.map(cell).join("; ")}`);
  if (effort.commits !== undefined && Number(effort.version) >= 2) {
    L.push(`- Qwen's commits (git, effort.cjs): ${effort.commits}${+effort.setup_commits ? ` (${effort.setup_commits} in the setup repo)` : ""}, ${effort.files} files; lines ${effort.lines_added} added, ${effort.lines_deleted} deleted, ${effort.lines_modified} modified (${effort.lines_changed} changed: src ${effort.src_lines}, test ${effort.test_lines}, docs ${effort.docs_lines}, other ${effort.other_lines})`);
    if (+effort.merges) L.push(`- Qwen's merges: ${effort.merges}; conflict resolution (git show --remerge-diff): ${effort.merge_files} files, +${effort.merge_insertions} / −${effort.merge_deletions} lines`);
    L.push(`- The whole branch between the run's heads, merged-in work included (not all Qwen's): ${effort.branch_commits} commits, ${effort.branch_files} files, +${effort.branch_insertions} / −${effort.branch_deletions}`);
  } else if (effort.commits !== undefined) {
    L.push(`- Coding effort (git, net, old method: the whole branch, merged-in work included): ${effort.commits} commits, ${effort.files} files; lines ${effort.lines_added} added, ${effort.lines_deleted} deleted, ${effort.lines_modified} modified`);
  }
  if (activity.files_read !== undefined) L.push(`- Qwen's tools (activity.cjs): ${activity.files_read} files read, ${activity.files_edited} files edited, ${activity.shell_commands} shell commands, ${activity.searches} searches; lines written ${activity.lines_written_added} added, ${activity.lines_written_removed} removed (Qwen Code's own count, report included)`);
  else if (status.qwen_lines_added) L.push(`- Lines Qwen wrote (gross, from Qwen Code): ${status.qwen_lines_added} added, ${status.qwen_lines_removed} removed`);
  L.push(`- Checks (checks.cjs): typecheck ${checks.typecheck}, typecheck:test ${checks.typecheck_test}, tests ${checks.tests_pass}/${checks.tests_total} passed, ${checks.tests_fail} failed, ${checks.tests_skipped} skipped; test declarations ${checks.test_cases_before} → ${checks.test_cases_after}; forbidden files ${checks.forbidden_files}; uncommitted ${checks.uncommitted}; pushed ${checks.pushed}`);
  if (status.seconds) {
    L.push(`- Run: ${Math.round(status.seconds / 60)} min, ${status.requests} model requests, ${status.input_tokens} input / ${status.output_tokens} output tokens${activity.thoughts_tokens !== undefined ? ` (of which ${activity.thoughts_tokens} thinking)` : ""}, ${status.tool_calls} tool calls (${status.tool_fails} failed)`);
  }
  L.push("", "## 1. Plan execution", "", "| ID | Item | Importance | Completion | Evidence |", "|---|---|---|---|---|");
  c.plan.forEach((p) => L.push(`| ${cell(p.id)} | ${cell(p.item)} | ${cell(p.importance)} | ${cell(p.completion)}% | ${cell(p.evidence)} |`));
  L.push("", `Plan completion = Σ(importance × completion) / Σ importance = **${c.completion}%**.`, "");
  L.push("## 2. Scorecard", "", "| Dimension | Points | Grade | Counted findings |", "|---|---|---|---|");
  for (const d of c.dims) {
    const f = d.counts ? (d.counts.critical + d.counts.major + d.counts.minor ? Object.entries(d.counts).filter(([, n]) => n).map(([k, n]) => `${n} ${k}`).join(", ") : "none") : "-";
    L.push(`| ${d.name} | ${d.scored ? `**${d.points} / ${d.weight}**` : `n/a / ${d.weight}`} | ${d.label} | ${f} |`);
  }
  L.push(`| **Total** | **${c.total} / 100** | | |`, "");
  for (const d of c.dims.filter((x) => x.results.length)) {
    L.push(`### ${d.name}: ${d.scored ? `${d.points} / ${d.weight}` : "not scored"}`, "", "| ID | Criterion | Result | Evidence or finding |", "|---|---|---|---|");
    for (const r of d.results) {
      if (r.kind === "findings") r.findings.forEach((f, i) => L.push(`| ${i ? "" : r.id} | ${i ? "" : cell(r.name)} | **${f.severity}** (${f.root_cause}${f.counted ? "" : ", not counted"}) | ${cell(f.where)}: ${cell(f.what)} |`));
      else L.push(`| ${r.id} | ${cell(r.name)} | ${mark[r.kind]} | ${cell(r.text)} |`);
    }
    L.push("");
  }
  L.push("## 3. Defects", "");
  if (!c.findings.length) L.push("None.", "");
  else {
    L.push("| # | Severity | Root cause | Criterion | Where | What | Suggested fix |", "|---|---|---|---|---|---|---|");
    c.findings.forEach((f, i) => L.push(`| ${i + 1} | ${f.severity} | ${f.root_cause}${f.counted ? "" : " (not counted)"} | ${f.id} | ${cell(f.where)} | ${cell(f.what)} | ${cell(f.fix)} |`));
    L.push("");
  }
  L.push("## 4. Planner self-assessment", "", cell(s.planner_assessment) || "-", "");
  L.push("## 5. Final assessment", "", cell(s.overall) || "-", "", "**Verification limitations:** " + (cell(s.limitations) || "-"), "");
  return L.join("\n");
}

// Validates score.json against the rubric, the brief and checks.txt, and writes evaluation.md
// (the scorecard, or the list of problems).
// Is the repo still at the commit the task was checked on? Then the working tree is that state, and a
// location missing from it is wrong, not lost.
function atCheckedHead(checkedHead) {
  if (!checkedHead) return false;
  try { return git("rev-parse", checkedHead).trim() === git("rev-parse", "HEAD").trim(); } catch { return false; }
}

// The sha256 of a score.json this script accepted before (tasks/<task>/score.accepted), or undefined.
const acceptedHash = (dir) => { try { return kv(path.join(dir, "score.accepted")).score_sha256; } catch { return undefined; } };

// The score of one task folder, computed and not written: the computed result plus the files it came from.
// token-gain.cjs reads a task's score and code defects from here, so it must not touch the folder.
function evaluate(dir) {
  const checks = kv(path.join(dir, "checks.txt")), info = kv(path.join(dir, "task.txt")), { before, after } = runHeads(dir);
  let c;
  let s, text;
  try { text = fs.readFileSync(path.join(dir, "score.json"), "utf8"); s = JSON.parse(text); }
  catch (e) { c = { errors: ["score.json is not valid JSON: " + e.message] }; }
  if (!c) {
    let prompt = "";
    try { prompt = fs.readFileSync(path.join(dir, "prompt.md"), "utf8").replace(/\r\n/g, "\n"); } catch {}
    // Same score.json as the one accepted before, or a working tree that is no longer the state the task
    // was checked in: a location the repo cannot settle is then a note, not a refusal.
    const stable = acceptedHash(dir) === createHash("sha256").update(text).digest("hex") || !atCheckedHead(checks.checked_head);
    c = compute(s, { mode: info.mode, ids: checklistIds(prompt), checks, before, after, stable });
  }
  return { c, s, text, checks };
}

function render(dir) {
  const task = path.basename(dir);
  const { c, s, text, checks } = evaluate(dir);
  const out = c.errors.length
    ? `# Evaluation: ${task}\n\n**score.json is not accepted; fix it and run \`node .local/qwen/scripts/score.cjs ${task}\`:**\n\n${c.errors.map((e) => "- " + e).join("\n")}\n`
    : markdown(task, s, c, kv(path.join(dir, "effort.txt")), kv(path.join(dir, "status.txt")), checks, kv(path.join(dir, "activity.txt")));
  fs.writeFileSync(path.join(dir, "evaluation.md"), out);
  // What was accepted, so the same score.json gives the same result later whatever the repo looks like.
  if (!c.errors.length && text) writeKv(path.join(dir, "score.accepted"), { score_sha256: createHash("sha256").update(text).digest("hex"), accepted_at: new Date().toISOString() });
  return c;
}

module.exports = { compute, evaluate, render, readRubric, checklistIds };

if (require.main === module) {
  let c;
  try { c = render(taskDir(process.argv[2])); } catch (e) { console.error(e.message); process.exit(1); }
  if (c.errors.length) { console.error("score.json is not accepted:\n- " + c.errors.join("\n- ")); process.exit(1); }
  console.log(`${process.argv[2]}: code review score ${c.total} / 100, defects found ${c.codeDefects}, confidence ${c.confidence}. Wrote evaluation.md.`);
}
