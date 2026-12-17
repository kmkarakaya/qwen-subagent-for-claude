// The token gain of the setup: how much of a task's work ran on the local model (Qwen) instead of in the
// cloud, and how good that work was. index.sh calls section() and writes what it returns into INDEX.md;
// it can also be run alone to see the section:
//   node .local/qwen/scripts/token-gain.cjs [tasksDir]
//
// The comparison rests on assumptions the user stated, and they are printed at the top of the section:
// without Qwen, Sonnet would write the code with about as many tokens as Qwen used, and the review and
// the Opus orchestration happen either way. So "the cloud without Qwen" is the measured cloud side plus
// what Qwen used, and "the cloud with Qwen" is the measured cloud side. The share of the first that the
// local model did is what moved. That is an upper bound (assumption 5), not a measurement of Sonnet.
//
// Every number comes from a file another script wrote, never from an estimate:
//   Qwen    tasks/<task>/status.txt      (run.sh, from Qwen Code's usage record)
//           cached read = cached_tokens, new read = input_tokens - cached_tokens, written = output_tokens.
//           input_tokens is the whole prompt of every call, cached tokens included (checked: over one session
//           it is the sum of the promptTokenCount values of its calls, and cached_tokens the sum of their
//           cachedContentTokenCount), so the two do not overlap. The endpoint reports no cache-write count,
//           so there is nothing to subtract here.
//   Cloud   tasks/<task>/check-cost.txt  (check-cost.cjs: the checking agent's own transcript)
//           tasks/<task>/opus-cost.txt   (opus-cost.cjs: the orchestrating session's transcript)
//           Both record tokens_read = new input + cache writes + cache reads, cache_read_tokens and
//           tokens_written, so: cached read = cache_read_tokens, new read = tokens_read - cache_read_tokens
//           (the fresh input *and* the cache writes, which are not recorded separately), written =
//           tokens_written. The checking agent is a sub-agent of the same session and opus-cost.cjs skips
//           sidechains, so the two files do not count the same call twice.
//   Quality tasks/<task>/score.json      (score.cjs, through score.evaluate: the score and the code defects)
//           tasks/<task>/check.txt       (report-check.cjs, the report accuracy)
//           tasks/<task>/checks.txt      (checks.cjs: the tests it ran)
// The Opus turns that belong to no single task (building the setup, other talk; tasks/opus-other.txt from
// opus-cost.cjs) are not part of the gain: they are not any one task's cost.
const fs = require("fs"), path = require("path");
const { kv, REPORT_VERDICTS, OLD_VERDICTS } = require("./lib.cjs");
const score = require("./score.cjs");

const DASH = "–";                       // a value that was not measured
const KEYS = ["cached", "fresh", "written"];
const LABEL = { cached: "Cached read", fresh: "New read", written: "Written" };
const DECISIONS = ["NONE", "MINOR", "MAJOR", "CRITICAL"];   // the worst code defect
const VERDICTS = [...REPORT_VERDICTS, ...OLD_VERDICTS.map((v) => v + " (old scale)")];
const num = (v) => (/^\d+$/.test(String(v ?? "")) ? Number(v) : null);

// The three splits of one source, or null when the file does not measure them.
const split = (cached, fresh, written) => ([cached, fresh, written].some((n) => n == null) || fresh < 0 ? null : { cached, fresh, written });
const add = (a, b) => (a && b) ? Object.fromEntries(KEYS.map((key) => [key, a[key] + b[key]])) : null;

function qwenTokens(dir) {
  const s = kv(path.join(dir, "status.txt"));
  const input = num(s.input_tokens), cached = num(s.cached_tokens), written = num(s.output_tokens);
  return input == null || cached == null || cached > input ? null : split(cached, input - cached, written);
}

function claudeTokens(file) {
  const c = kv(file);
  const read = num(c.tokens_read), cached = num(c.cache_read_tokens), written = num(c.tokens_written);
  return read == null || cached == null || cached > read ? null : split(cached, read - cached, written);
}

// What the task scored, or nothing when there is no score.json or score.json is not accepted.
function scored(dir) {
  if (!fs.existsSync(path.join(dir, "score.json"))) return { total: null, decision: null };
  let c;
  try { c = score.evaluate(dir).c; } catch { return { total: null, decision: null }; }
  return c.errors.length ? { total: null, decision: null } : { total: c.total, decision: c.worstDefect };
}

// Every task, with its tokens and its quality. A task counts in the totals only when both sides are measured.
function measure(tasksDir) {
  return fs.readdirSync(tasksDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort().reverse().map((task) => {
    const p = path.join(tasksDir, task), qwen = qwenTokens(p), cloud = add(claudeTokens(path.join(p, "check-cost.txt")), claudeTokens(path.join(p, "opus-cost.txt")));
    return { task, qwen, cloud, counted: Boolean(qwen && cloud), ...scored(p) };
  });
}

// The quality of the local work. Each figure counts only the tasks that have it: a task with no accepted
// score.json, no verdict in check.txt or no checks.txt is left out of that figure, never counted as zero.
function quality(tasksDir, rows) {
  const scores = [], decisions = new Map(), verdicts = new Map();
  let pass = 0, total = 0, tested = 0;
  for (const r of rows) {
    const p = path.join(tasksDir, r.task);
    if (r.total != null) {
      scores.push(r.total);
      decisions.set(r.decision, (decisions.get(r.decision) || 0) + 1);
    }
    const v = kv(path.join(p, "check.txt")).verdict;
    const shown = REPORT_VERDICTS.includes(v) ? v : OLD_VERDICTS.includes(v) ? v + " (old scale)" : null;
    if (shown) verdicts.set(shown, (verdicts.get(shown) || 0) + 1);
    const ch = kv(path.join(p, "checks.txt")), tp = num(ch.tests_pass), tt = num(ch.tests_total);
    if (tp != null && tt != null) { pass += tp; total += tt; tested++; }
  }
  const average = scores.length ? Math.round(100 * scores.reduce((a, n) => a + n, 0) / scores.length) / 100 : null;
  return { scored: scores.length, average, decisions, verdicts, pass, total, tested };
}

const k = (n) => (Math.abs(n) >= 1000 ? Math.round(n / 1000).toLocaleString("en-US") + "k" : String(n));
const total = (rows, side) => Object.fromEntries(KEYS.map((key) => [key, rows.reduce((a, r) => a + (r[side] ? r[side][key] : 0), 0)]));
// Without Qwen the cloud side does the task itself (assumptions 1, 2, 4): the tokens it spends are the
// cloud side plus what Qwen spent. The share of that which the local model did is what moved to it.
const share = (local, cloud, key) => (local && cloud && local[key] + cloud[key] > 0) ? local[key] / (local[key] + cloud[key]) : null;
const pct = (n) => (n == null ? DASH : Math.round(100 * n) + "%");
const cell = (r, key) => (r.qwen && r.cloud)
  ? `${k(r.qwen[key] + r.cloud[key])} → ${k(r.cloud[key])} (−${Math.round(100 * share(r.qwen, r.cloud, key))}%)` : DASH;

// The whole section: the assumptions, the totals, the quality of the work and the per-task table.
function section(tasksDir) {
  const rows = measure(tasksDir), counted = rows.filter((r) => r.counted), q = quality(tasksDir, rows);
  const local = total(counted, "qwen"), cloud = total(counted, "cloud");
  const L = [];
  L.push("## Token gain", "",
    "How much of the work ran on the local model instead of in the cloud, and how good that work was. Two",
    "columns per kind of token: what the cloud would have spent on the task without Qwen, and what it spent",
    "with it (the checking agent and the orchestrating Claude session, added up). Read tokens count the whole",
    "context of every call, so they grow with the number of calls; written tokens are what a model produced,",
    "the expensive kind and the one that is really work. k = thousand.", "");
  L.push("**The assumptions this rests on**:", "");
  L.push("1. Without Qwen the workflow is: **Opus plans, Sonnet writes the code, Sonnet reviews it.**",
    "2. Sonnet would solve each task with **about the same number of tokens Qwen used**. This is not",
    "   measured: to measure it, give the same brief to Sonnet on its own branch and compare.",
    "3. The Sonnet review after each task happens either way, so it counts on both sides.",
    "4. Opus planning and orchestration cost the same either way.",
    "5. Every token Qwen used is then a token that would otherwise have been spent in the cloud, so what the",
    "   tables show as moved is an **upper bound**.",
    "6. The quality of the local work is the score (`docs/RUBRIC.md`), the code defects and the report accuracy,",
    "   below. Follow-up tasks that fixed earlier work are tasks of their own in the table, so their cost is",
    "   counted too.", "");
  L.push(`### Where the tokens went (${counted.length} of ${rows.length} tasks)`, "",
    "| Kind of token | Cloud without Qwen (estimate) | Cloud with Qwen (measured) | Moved to the local model |",
    "|---|---:|---:|---:|");
  for (const key of KEYS) L.push(`| ${LABEL[key]} | ${k(local[key] + cloud[key])} | ${k(cloud[key])} | ${pct(share(local, cloud, key))} |`);
  L.push("",
    "“Cloud without Qwen” is the measured cloud side added to Qwen's own tokens (assumptions 1, 2, 4 and 5);",
    "“cloud with Qwen” is the measured cloud side alone. The last column is the share of the first that the",
    "local model did. A task with one side unmeasured is left out of these totals.", "");
  L.push(`### How good the local work was (${q.scored} scored, ${q.tested} with tests, ${rows.length} tasks)`, "",
    "| Figure | Value |", "|---|---|",
    `| Average code review score (/100) | ${q.average == null ? DASH : q.average} (${q.scored} tasks) |`,
    `| Defects found in code review (worst per task) | ${DECISIONS.filter((d) => q.decisions.has(d)).map((d) => `${d} ${q.decisions.get(d)}`).join(" · ") || DASH} |`,
    `| Report accuracy | ${VERDICTS.filter((v) => q.verdicts.has(v)).map((v) => `${v} ${q.verdicts.get(v)}`).join(" · ") || DASH} |`,
    `| Tests the checks ran | ${q.tested ? `${q.pass} / ${q.total} passed` : DASH} (${q.tested} tasks) |`, "",
    "Each figure counts only the tasks that have it: no accepted `score.json`, no verdict in `check.txt` or",
    "no `checks.txt` leaves a task out of that figure, and it is never counted as a zero.", "");
  const HEADS = ["#", "Task", "Code review score", "Defects found in code review", "Cached read", "New read", "Written"];
  L.push("### Per task", "", `| ${HEADS.join(" | ")} |`, `|---:|---|---:|---|---:|---:|---:|`);
  rows.forEach((r, i) => L.push(`| ${rows.length - i} | ${r.task} | ${r.total == null ? DASH : r.total} | ${r.decision || DASH} | ${KEYS.map((key) => cell(r, key)).join(" | ")} |`));
  L.push("", "Each cell is *without → with*, the cloud side without Qwen and the cloud side with it, and the",
    `share of the first that moved to the local model. ${DASH} = not measured: the task's files do not carry`,
    "that side. Such a task is in this table and out of the totals above.", "");
  L.push("Notes:", "",
    "- The cached-read share is the largest because almost all of what the local model read is cache reads,",
    `  the cheap kind (${pct(local.cached + local.fresh ? local.cached / (local.cached + local.fresh) : null)} of its reading). The written row is the one that says how much was produced.`,
    "- Tokens of different models and of different kinds are not equal in value, so this compares **amounts of",
    "  work, not money**.",
    "- Opus turns that belong to no single task (building and changing the setup, other talk in the same",
    "  sessions) are not part of it: they are not any one task's cost.",
    "- Where the numbers come from:",
    "  - **Qwen** — `status.txt`, which run.sh writes from Qwen Code's usage record: cached read = `cached_tokens`,",
    "    new read = `input_tokens` − `cached_tokens`, written = `output_tokens`. `input_tokens` is the whole prompt",
    "    of every call, cached tokens included, so the two do not overlap. The endpoint reports no cache-write",
    "    count, so nothing here is counted as a cache write.",
    "  - **Cloud** — `check-cost.txt` and `opus-cost.txt`, both made from Claude Code transcripts: cached read =",
    "    `cache_read_tokens`, new read = `tokens_read` − `cache_read_tokens`, written = `tokens_written`. For these",
    "    two, `tokens_read` is new input + cache writes + cache reads, so the **new read column includes the cache",
    "    writes**, which are not recorded separately. The checking agent is a sub-agent of the orchestrating",
    "    session and `opus-cost.cjs` skips sidechains, so the two files do not count one call twice.",
    "  - **Quality** — the score and the code defects from `score.json` by score.cjs (a score.json that is not",
    "    accepted counts as no score), the report accuracy from `check.txt`, the tests from `checks.txt`.");
  return L;
}

module.exports = { measure, quality, section };

if (require.main === module) console.log(section(process.argv[2] || path.join(__dirname, "..", "tasks")).join("\n"));
