// The token gain of the setup: how much text the local model (Qwen) read and wrote for a task, against the
// text the cloud side used for the same task. index.sh calls section() and writes what it returns into
// INDEX.md; it can also be run alone to see the section:
//   node .local/qwen/scripts/token-gain.cjs [tasksDir]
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
// The setup's own cost (the infrastructure, shared and unassigned rows of INDEX.md) is not part of the gain:
// it belongs to building and running the setup, not to any one task.
const fs = require("fs"), path = require("path");
const { kv } = require("./lib.cjs");

const DASH = "–";                       // a value that was not measured
const KEYS = ["cached", "fresh", "written"];
const num = (v) => (/^\d+$/.test(String(v ?? "")) ? Number(v) : null);

// The three splits of one source, or null when the file does not measure them.
const split = (cached, fresh, written) => ([cached, fresh, written].some((n) => n == null) || fresh < 0 ? null : { cached, fresh, written });
const add = (a, b) => (a && b) ? Object.fromEntries(KEYS.map((key) => [key, a[key] + b[key]])) : null;
const sub = (a, b) => (a && b) ? Object.fromEntries(KEYS.map((key) => [key, a[key] - b[key]])) : null;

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

// Every task, with its three columns. A task counts in the totals only when both sides are measured.
function measure(tasksDir) {
  return fs.readdirSync(tasksDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort().reverse().map((task) => {
    const p = path.join(tasksDir, task), qwen = qwenTokens(p);
    const cloud = add(claudeTokens(path.join(p, "check-cost.txt")), claudeTokens(path.join(p, "opus-cost.txt")));
    return { task, qwen, cloud, gain: sub(qwen, cloud), counted: Boolean(qwen && cloud) };
  });
}

const k = (n) => (Math.abs(n) >= 1000 ? Math.round(n / 1000) + "k" : String(n));
const cell = (s, key) => (s ? k(s[key]) : DASH);
const total = (rows, side) => Object.fromEntries(KEYS.map((key) => [key, rows.reduce((a, r) => a + (r[side] ? r[side][key] : 0), 0)]));
const ratio = (cloud, qwen) => (cloud ? `1 : ${Math.round(10 * qwen / cloud) / 10}` : DASH);
const HEADS = ["Task", "Qwen cached read", "Qwen new read", "Qwen written", "Cloud cached read", "Cloud new read", "Cloud written", "Gain cached read", "Gain new read", "Gain written"];

// The whole section: the two tables, what a dash means, and the notes.
function section(tasksDir) {
  const rows = measure(tasksDir), counted = rows.filter((r) => r.counted);
  const q = total(counted, "qwen"), c = total(counted, "cloud"), g = total(counted, "gain");
  const L = [];
  L.push("## Token gain", "",
    "How much text the local model (Qwen) read and wrote for each task, against the text the cloud side used for",
    "the same task: the checking agent (`check-cost.txt`) and the orchestrating Claude session (`opus-cost.txt`),",
    "added up. Gain = Qwen − Cloud. Read tokens count the whole context of every call, so they grow with the",
    "number of calls; written tokens are what the model produced. k = thousand. The setup's own cost (the",
    "infrastructure, shared and unassigned rows above) is not part of it.", "");
  L.push("### Per task", "", `| ${HEADS.join(" | ")} |`, `|${HEADS.map(() => "---:").join("|")}|`);
  for (const r of rows) L.push(`| ${r.task} | ${["qwen", "cloud", "gain"].map((side) => KEYS.map((key) => cell(r[side], key)).join(" | ")).join(" | ")} |`);
  L.push("", `${DASH} = not measured: the task's files do not carry that side. Such a task is left out of the totals.`, "");
  L.push(`### Totals (${counted.length} of ${rows.length} tasks)`, "", "| Side | Cached read | New read | Written |", "|---|---:|---:|---:|",
    `| Qwen (local) | ${k(q.cached)} | ${k(q.fresh)} | ${k(q.written)} |`,
    `| Cloud (checking agent + orchestrating Claude) | ${k(c.cached)} | ${k(c.fresh)} | ${k(c.written)} |`,
    `| Gain (Qwen − Cloud) | ${k(g.cached)} | ${k(g.fresh)} | ${k(g.written)} |`,
    `| Ratio, cloud : Qwen | ${ratio(c.cached, q.cached)} | ${ratio(c.fresh, q.fresh)} | ${ratio(c.written, q.written)} |`, "");
  L.push("Notes:", "",
    `- The totals cover ${counted.length} of the ${rows.length} tasks above; a task with one side missing is left out of them.`,
    "- The gain is an **upper bound**: a cloud model might have done the same work with fewer tokens than the",
    "  local one needed.",
    "- Tokens of different models and of different kinds are not equal in value, so this compares **amounts of",
    "  work, not money**.",
    "- Where the numbers come from:",
    "  - **Qwen** — `status.txt`, which run.sh writes from Qwen Code's usage record: cached read = `cached_tokens`,",
    "    new read = `input_tokens` − `cached_tokens`, written = `output_tokens`. `input_tokens` is the whole prompt",
    "    of every call, cached tokens included, so the two do not overlap. The endpoint reports no cache-write",
    "    count, so nothing here is counted as a cache write.",
    "  - **Cloud** — `check-cost.txt` and `opus-cost.txt`, both made from Claude Code transcripts: cached read =",
    "    `cache_read_tokens`, new read = `tokens_read` − `cache_read_tokens`, written = `tokens_written`. For these",
    "    two, `tokens_read` is new input + cache writes + cache reads, so the **new read column includes the cache",
    "    writes**, which are not recorded separately. The checking agent is a sub-agent of the orchestrating",
    "    session and `opus-cost.cjs` skips sidechains, so the two files do not count one call twice.");
  return L;
}

module.exports = { measure, section };

if (require.main === module) console.log(section(process.argv[2] || path.join(__dirname, "..", "tasks")).join("\n"));
