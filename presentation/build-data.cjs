// Builds data.js for the presentation out of the repository itself:
//   - INDEX.md          -> the task table, the totals, the token gain, the assumptions
//   - scripts, docs, tests, docs/RUBRIC.md -> the infrastructure inventory
// Everything outside this folder is read, never written.
//
// Run from the repository root's presentation/ folder:  node presentation/build-data.cjs
// The repository root is the parent of this folder. Override it with a path argument
// (e.g. node build-data.cjs ../qwen) when the setup is installed somewhere else.
// INDEX.md is written by scripts/index.sh and is not tracked, so a fresh clone has to
// run the tasks (or copy an INDEX.md) before this script can work.
const fs = require("fs");
const path = require("path");

const qwenRoot = path.resolve(process.argv[2] || path.join(__dirname, ".."));
const indexMd = path.join(qwenRoot, "INDEX.md");
if (!fs.existsSync(indexMd)) {
  console.error(
    "No INDEX.md at " + indexMd + "\n" +
    "Run bash scripts/index.sh in the setup's repository first, or pass its folder:\n" +
    "  node build-data.cjs <path-to-the-qwen-setup>"
  );
  process.exit(1);
}
const md = fs.readFileSync(indexMd, "utf8");
const lines = md.split(/\r?\n/);

const loc = (rel) => {
  try {
    return fs.readFileSync(path.join(qwenRoot, rel), "utf8").split(/\r?\n/).length;
  } catch (e) {
    return 0;
  }
};

function splitRow(line) {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
}

function parseNum(s) {
  if (!s || s === "-" || s === "–") return null;
  const m = s.replace(/,/g, "").match(/-?\d+(\.\d+)?/);
  return m ? parseFloat(m[0]) : null;
}

/* ============ the main task table ============ */
const tasks = [];
let inMain = false;
for (const line of lines) {
  if (line.startsWith("| # | Task | Goal |")) { inMain = true; continue; }
  if (!inMain) continue;
  if (!line.startsWith("|")) { inMain = false; continue; }
  if (/^\|\s*-+/.test(line)) continue;
  const c = splitRow(line);
  if (c.length < 23) continue;
  const id = parseNum(c[0]);
  if (id === null) continue;

  const tm = c[8].match(/([\d.,]+)k\s*\/\s*([\d.,]+)k(?:\s*\(([\d.,]+)k\))?/);
  const toolM = c[10].match(/(\d+)\s*\/\s*(\d+)/);
  const filesM = c[11].match(/(\d+)\s*\/\s*(\d+)/);
  const linesM = c[12].match(/\+([\d,]+)\s*\/\s*[−\-]([\d,]+)/);
  const testsM = c[16].match(/([\d,]+)\s*\/\s*([\d,]+)/);
  const scoreM = c[17].match(/\[([\d.]+)/);
  const dm = c[18] ? c[18].match(/^(NONE|MINOR|MAJOR|CRITICAL)/) : null;
  const am = c[20] ? c[20].match(/^(ACCURATE|MINOR MISTAKES|SIGNIFICANT MISTAKES|FALSE RESULTS)/) : null;
  const durM = c[6].match(/(\d+)\s*min/);
  const cacheM = c[9].match(/(\d+)%/);
  const dateM = /^(\d{4}-\d{2}-\d{2})/.exec(c[1]);

  tasks.push({
    id,
    task: c[1],
    date: dateM ? dateM[1] : null,
    goal: c[2],
    type: c[3].replace(/⚠.*/, "").trim(),
    ended: c[4],
    report: c[5],
    durationMin: durM ? parseInt(durM[1], 10) : null,
    modelCalls: parseNum(c[7]),
    readK: tm ? parseFloat(tm[1].replace(/,/g, "")) : null,
    writtenK: tm ? parseFloat(tm[2].replace(/,/g, "")) : null,
    thinkingK: tm && tm[3] ? parseFloat(tm[3].replace(/,/g, "")) : null,
    cacheReuse: cacheM ? parseInt(cacheM[1], 10) : null,
    toolFailed: toolM ? parseInt(toolM[1], 10) : null,
    toolTotal: toolM ? parseInt(toolM[2], 10) : null,
    filesRead: filesM ? parseInt(filesM[1], 10) : null,
    filesEdited: filesM ? parseInt(filesM[2], 10) : null,
    linesAdded: linesM ? parseInt(linesM[1].replace(/,/g, ""), 10) : null,
    linesRemoved: linesM ? parseInt(linesM[2].replace(/,/g, ""), 10) : null,
    testsPassed: testsM ? parseInt(testsM[1].replace(/,/g, ""), 10) : null,
    testsTotal: testsM ? parseInt(testsM[2].replace(/,/g, ""), 10) : null,
    score: scoreM ? parseFloat(scoreM[1]) : null,
    defects: dm ? dm[1] : null,
    confidence: c[19] && c[19] !== "-" ? c[19] : null,
    accuracy: am ? am[1] : null,
  });
}

/* ============ the per-task token gain table ============ */
const gainById = {};
{
  let inPer = false;
  for (const line of lines) {
    if (line.startsWith("### Per task")) { inPer = true; continue; }
    if (!inPer) continue;
    if (/^#{2,3} /.test(line)) { inPer = false; continue; }
    if (!line.startsWith("|") || /^\|\s*-+/.test(line)) continue;
    const c = splitRow(line);
    if (c.length < 7) continue;
    const id = parseNum(c[0]);
    if (id === null) continue;
    const pair = (cell) => {
      const m = cell && cell.match(/([\d.,]+)k\s*→\s*([\d.,]+)k\s*\([−-](\d+)%\)/);
      if (!m) return null;
      return {
        without: parseFloat(m[1].replace(/,/g, "")),
        with: parseFloat(m[2].replace(/,/g, "")),
        pct: parseInt(m[3], 10),
      };
    };
    gainById[id] = { cached: pair(c[4]), newRead: pair(c[5]), written: pair(c[6]) };
  }
}
for (const t of tasks) t.gain = gainById[t.id] || null;

/* ============ totals, read out of INDEX.md rather than typed by hand ============ */
function grab(re) {
  const m = md.match(re);
  return m || null;
}

function parseKV(raw) {
  // "NONE 21 · MINOR 59 · MAJOR 13"
  const out = {};
  if (!raw) return out;
  raw.split("·").forEach((part) => {
    const m = part.trim().match(/^(.*?)\s+(\d+)$/);
    if (m) out[m[1].trim()] = parseInt(m[2], 10);
  });
  return out;
}

function tokenRow(kind) {
  const m = grab(new RegExp("^\\| " + kind + " \\| ([\\d,]+)k \\| ([\\d,]+)k \\| (\\d+)% \\|$", "m"));
  if (!m) return null;
  const without = parseFloat(m[1].replace(/,/g, ""));
  const withQ = parseFloat(m[2].replace(/,/g, ""));
  return { without, with: withQ, pct: parseInt(m[3], 10), local: without - withQ };
}

const mAvg = grab(/^\| Average code review score \(\/100\) \| ([\d.]+)/m);
const mDefects = grab(/^\| Defects found in code review \(worst per task\) \| (.+?) \|$/m);
const mAccuracy = grab(/^\| Report accuracy \| (.+?) \|$/m);
const mTests = grab(/^\| Tests the checks ran \| ([\d,]+) \/ ([\d,]+) passed/m);
const mGainScope = grab(/### Where the tokens went \((\d+) of (\d+) tasks\)/);
const mQualScope = grab(/### How good the local work was \((\d+) scored, (\d+) with tests, (\d+) tasks\)/);

const totals = {
  tasks: tasks.length,
  scored: mQualScope ? parseInt(mQualScope[1], 10) : tasks.filter((t) => t.score !== null).length,
  withTests: mQualScope ? parseInt(mQualScope[2], 10) : null,
  avgScore: mAvg ? parseFloat(mAvg[1]) : null,
  defects: parseKV(mDefects && mDefects[1]),
  accuracy: parseKV(mAccuracy && mAccuracy[1]),
  testsPassed: mTests ? parseInt(mTests[1].replace(/,/g, ""), 10) : null,
  testsTotal: mTests ? parseInt(mTests[2].replace(/,/g, ""), 10) : null,
  gainScope: mGainScope ? parseInt(mGainScope[1], 10) : null,
  gainScopeOf: mGainScope ? parseInt(mGainScope[2], 10) : tasks.length,
  tokenGain: {
    cached: tokenRow("Cached read"),
    newRead: tokenRow("New read"),
    written: tokenRow("Written"),
  },
};

/* ============ the assumptions the token gain rests on ============ */
const assumptions = [];
{
  let inA = false;
  for (const line of lines) {
    if (/^\*\*The assumptions this rests on\*\*/.test(line)) { inA = true; continue; }
    if (!inA) continue;
    if (/^#{2,3} /.test(line)) break;
    const m = line.match(/^\s*\d+\.\s+(.+)$/);
    if (m) assumptions.push(m[1].replace(/\*\*/g, "").trim());
  }
}

/* ============ the rubric, parsed out of docs/RUBRIC.md ============ */
const rubricMd = fs.readFileSync(path.join(qwenRoot, "docs", "RUBRIC.md"), "utf8");
const rubric = { dimensions: [], criteria: 0 };
{
  const block = rubricMd.match(/## Dimensions and weights\s*\n+([\s\S]*?)\n\s*\n/);
  if (block) {
    for (const line of block[1].split(/\r?\n/)) {
      const c = splitRow(line);
      if (c.length !== 2) continue;
      const w = parseNum(c[1]);
      if (w === null || c[0] === "Total") continue;
      rubric.dimensions.push({ name: c[0], weight: w });
    }
  }
  const ids = new Set();
  for (const m of rubricMd.matchAll(/\b([FIPQTS])(\d)\b/g)) ids.add(m[1] + m[2]);
  rubric.criteria = ids.size;
}

/* ============ the infrastructure we built ============ */
// One record per script, in a fixed structure: WHO runs it, WHEN it runs, WHAT it does,
// and what you would do without it. who / when come from the script table in
// CLAUDE.md at the repository root and the flow in README.md — never invented here.
const SCRIPT_NOTES = [
  { name: "new-task.sh", stage: "Open", actor: "Opus",
    who: "Claude (Opus), by hand",
    when: "Step 1 — the moment you name the job",
    does: "Creates the dated task folder, its brief and its branch.",
    byHand: "Make the folder, write the brief from scratch, invent a branch name, dodge a clash with a task already running." },
  { name: "pr-task.sh", stage: "Open", actor: "Opus",
    who: "Claude (Opus), by hand",
    when: "Whenever a contributor's open pull request needs finishing",
    does: "Turns somebody else's open pull request into a ready code task.",
    byHand: "Read the PR, fetch its head, branch it, and retype your review rules every single time." },
  { name: "pr-brief.cjs", stage: "Open", actor: "Script",
    who: "pr-task.sh calls it",
    when: "Inside pr-task.sh, twice: --check before anything is created, then to write the brief",
    does: "Writes that brief with the PR's text as quoted data, never as instructions.",
    byHand: "Paste a stranger's PR text into a brief and hope it does not steer the model." },
  { name: "run.sh", stage: "Run", actor: "Script",
    who: "Claude (Opus), in the background",
    when: "Step 3 — right after the brief is written",
    does: "Launches Qwen Code headless with no turn cap and no time cap; records git before and after.",
    byHand: "Start the CLI, keep the transcript, snapshot git, then work out what the run actually changed." },
  { name: "stall-watch.sh", stage: "Run", actor: "Script",
    who: "Claude (Opus), in the background",
    when: "Seconds after run.sh, and it lives as long as the run",
    does: "Marks a run STALLED when its transcript has not grown for 10 minutes.",
    byHand: "Remember to check on a background run — or cap its turns, which once cost a task 31 points." },
  { name: "watch.mjs", stage: "Run", actor: "You",
    who: "You, at your own terminal",
    when: "Any time while a run is live",
    does: "Live view of the run: which tool call, which file, which commit, which error.",
    byHand: "Tail the run's JSONL transcript and decode it yourself." },
  { name: "report-facts.cjs", stage: "Report", actor: "Script",
    who: "Qwen itself",
    when: "Before the report's last line — RULES.md makes it a rule",
    does: "Measures the facts a report may quote, from git and the project's own commands.",
    byHand: "Re-run every command and re-read the diff to know what the report is allowed to claim." },
  { name: "report-lint.cjs", stage: "Report", actor: "Script",
    who: "Qwen itself; the Auditor runs it again",
    when: "After report-facts.cjs, and again until it reports 0 problems",
    does: "Checks the report against its own brief and the measured facts until 0 problems remain.",
    byHand: "Read the report against the checklist line by line, for every task." },
  { name: "activity.cjs", stage: "Measure", actor: "Script",
    who: "index.sh calls it",
    when: "At the end of the run, for any task whose activity.txt is missing or stale",
    does: "Model calls, tokens, cache reuse, files read and edited, lines written, from Qwen's own records.",
    byHand: "Parse the run's JSONL and its usage records by hand." },
  { name: "effort.cjs", stage: "Measure", actor: "Script",
    who: "run.sh calls it; index.sh re-measures",
    when: "The moment Qwen's process exits, from git-before / git-after",
    does: "Counts Qwen's own commits and lines, merges and merged-in work kept apart.",
    byHand: "Diff the branch and separate the model's commits from a contributor's." },
  { name: "checks.cjs", stage: "Measure", actor: "Script",
    who: "Sonnet (the Auditor)",
    when: "Step 4 — on the task branch, at the run's last commit",
    does: "Runs your checks, reads the test totals out of the output, measures git hygiene.",
    byHand: "Run the type checks and the tests, then read the totals out of the log." },
  { name: "score.cjs", stage: "Score", actor: "Script",
    who: "Sonnet (the Auditor); index.sh re-runs it",
    when: "After the Auditor fills score.json with evidenced judgements",
    does: "Computes the score from the rubric — and refuses a judgement that contradicts the measured tests.",
    byHand: "Do the weighted arithmetic, and notice when a nice-sounding verdict contradicts a red test." },
  { name: "report-check.cjs", stage: "Score", actor: "Script",
    who: "Sonnet (the Auditor)",
    when: "After report-check.json lists the report's wrong statements",
    does: "Turns the auditor's counted mistakes into the report accuracy verdict.",
    byHand: "Grade your own writer's report without favouring it." },
  { name: "check-cost.cjs", stage: "Cost", actor: "Script",
    who: "Claude (Opus), by hand",
    when: "Once the Auditor's agent has returned, with its agent id",
    does: "Copies the auditor's transcripts into the task folder and measures its calls and tokens.",
    byHand: "Find the subagent transcript and sum its usage by hand." },
  { name: "opus-cost.cjs", stage: "Cost", actor: "Script",
    who: "index.sh calls it",
    when: `First thing index.sh does, for all ${tasks.length} tasks at once`,
    does: "Attributes the orchestrating session's usage to the task each turn actually acted on.",
    byHand: `Decide which turns of a long session belong to which task — for ${tasks.length} tasks.` },
  { name: "token-gain.cjs", stage: "Cost", actor: "Script",
    who: "index.sh calls it",
    when: "Last, to write the Token gain section of INDEX.md",
    does: "Computes the local share under six assumptions it prints beside the number.",
    byHand: "Add up both sides of the comparison and re-derive the share after every task." },
  { name: "index.sh", stage: "Record", actor: "Script",
    who: "run.sh calls it; Claude runs it too",
    when: "At the end of every task, and before any number is quoted",
    does: "Rebuilds INDEX.md and every summary from the task folders, at the end of every run.",
    byHand: `Keep a ${tasks.length}-row table of tokens, scores and verdicts in sync by hand.` },
  { name: "lib.cjs", stage: "Yours", actor: "You",
    who: "Every other script requires it",
    when: "At the top of each script, on every single call",
    does: "The PROJECT block: the one place your project's values live. Every other script reads them here.",
    byHand: "This is the one file you actually edit." },
];
const scripts = SCRIPT_NOTES.map((s) => Object.assign({}, s, { loc: loc(path.join("scripts", s.name)) }));
const scriptLoc = scripts.reduce((sum, s) => sum + s.loc, 0);

const docs = [
  { name: "README.md", does: "What it is, the five roles, the flow, install, cost, limits." },
  { name: "INSTALL.md", does: "The brief for the Claude that installs it: steps S0-S11, ending in a smoke run." },
  { name: "CLAUDE.md", does: "The setup's own brief, which Qwen reads at the start of every task." },
  { name: "docs/RUBRIC.md", does: "Six weighted dimensions, the criteria, grades 0-4. Parsed by score.cjs, not only read." },
  { name: "docs/CHECK.md", does: "The auditor's brief: what to verify and how to record the evidence." },
  { name: "docs/RULES.md", does: "The standing rules Qwen must not break, each with a replaceable example." },
].map((d) => Object.assign({}, d, { loc: loc(d.name) }));
const docLoc = docs.reduce((sum, d) => sum + d.loc, 0);

let e2eScenarios = 11;
try {
  const t = fs.readFileSync(path.join(qwenRoot, "tests", "pr-task-e2e.sh"), "utf8");
  const n = (t.match(/^\s*case_run\b/gm) || []).length;
  if (n) e2eScenarios = n;
} catch (e) { /* keep the documented count */ }

const infra = {
  scripts,
  scriptLoc,
  docs,
  docLoc,
  e2e: { loc: loc(path.join("tests", "pr-task-e2e.sh")), scenarios: e2eScenarios, file: "tests/pr-task-e2e.sh" },
  rubric,
  // What one task folder keeps: evidence a stranger can audit later.
  evidence: [
    "prompt.md", "report.md", "run.log", "git-before.txt", "git-after.txt",
    "effort.txt", "status.txt", "activity.txt", "checks.txt", "score.json",
    "evaluation.md", "report-check.json", "check.txt", "opus-cost.txt", "check-cost.txt",
  ],
  // What a script refuses, so a model cannot talk its way past a number.
  refusals: [
    { by: "score.cjs", what: "A score that contradicts the measured tests",
      detail: "A grade of " + '"' + "works" + '"' + " over a failing checks.txt is refused: the script writes what it refused instead of a total." },
    { by: "report-check.cjs", what: "A quote that is not in the report",
      detail: "Every wrong statement must be quoted from the report; a quote the report does not contain is rejected." },
    { by: "report-check.cjs", what: "A measured failure the report hides",
      detail: "Tests or type checks said to pass that the checks say failed give FALSE RESULTS whatever the prose says." },
    { by: "checks.cjs", what: "A commit of a file the rules forbid",
      detail: "PROJECT.forbidden lists the paths; a violation is measured, then scored as a defect." },
    { by: "score.cjs", what: "A rubric it cannot parse",
      detail: "RUBRIC.md's tables are parsed, so the weighting cannot be quietly softened — a broken shape stops the run." },
  ],
  // The one place a new project's values live.
  projectBlock: [
    { key: "forbidden", note: "Files a task must never commit: build output, .env, databases." },
    { key: "commands", note: "The command lines the checks run. Any command line: npm, make, pytest, cargo." },
    { key: "tests", note: "Where the tests are and how to read the totals: node-test, pytest, cargo-test, or your own parser." },
    { key: "remote", note: "The remote the checks ask whether the branch was pushed to." },
    { key: "areas", note: "How changed files are sorted into areas in the effort report." },
    { key: "pr", note: "What the pull-request brief names: your agent brief, its sections, your design principles." },
  ],
  adaptPlaces: [
    { file: "scripts/lib.cjs", what: "the PROJECT block" },
    { file: "docs/RULES.md", what: "the replaceable examples in the rules" },
    { file: "docs/RUBRIC.md", what: "the project-specific criteria" },
    { file: "docs/CHECK.md", what: "the one example" },
    { file: "CLAUDE.md", what: "the setup's own brief" },
  ],
  // The one-off cost the authors paid, from README "Cost".
  setupCost: { tokensReadM: 58, calls: 278, modelTimeMin: 45, compareTasks: 12, compareTokensM: 41 },
};

const data = {
  generatedAt: new Date().toISOString(),
  totals,
  assumptions,
  infra,
  tasks,
};

fs.writeFileSync(path.join(__dirname, "data.js"), "window.QWEN_DATA = " + JSON.stringify(data, null, 2) + ";\n");

console.log("tasks:", totals.tasks, "| scored:", totals.scored, "| avg:", totals.avgScore,
  "| tests:", totals.testsPassed + "/" + totals.testsTotal, "| gain scope:", totals.gainScope + "/" + totals.gainScopeOf);
console.log("defects:", JSON.stringify(totals.defects), "| accuracy:", JSON.stringify(totals.accuracy));
console.log("gain:", JSON.stringify(totals.tokenGain));
console.log("assumptions:", assumptions.length, "| scripts:", scripts.length, "loc:", scriptLoc,
  "| docs loc:", docLoc, "| rubric dims:", rubric.dimensions.length, "criteria:", rubric.criteria,
  "| e2e:", infra.e2e.loc, "lines /", e2eScenarios, "scenarios");
