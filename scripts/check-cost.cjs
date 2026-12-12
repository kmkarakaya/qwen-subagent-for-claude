// Cost of the checking agent (Sonnet), measured from its own transcript, not from the harness's
// `subagent_tokens` (that number is only the size of the agent's last model call).
// Usage: node .local/qwen/scripts/check-cost.cjs <task> <agentId>[,<agentId>...]
//   agentId: the id the Agent tool returned (e.g. a0104c41054b2304c); several when the check used more than one agent.
// It copies each transcript (~/.claude/projects/*/*/subagents/agent-<id>.jsonl) into the task folder as
// check-session-<id>.jsonl, so the numbers can be computed again after Claude Code deletes old transcripts,
// and writes tasks/<task>/check-cost.txt:
//   agents, models, calls (model calls), tokens_read (new input + cache writes + cache reads: everything the
//   model read, like Qwen's input_tokens), cache_read_tokens, tokens_written (output).
const fs = require("fs"), os = require("os"), path = require("path");
const { writeKv, taskDir } = require("./lib.cjs");

function findTranscript(dir, id) {
  const copy = path.join(dir, `check-session-${id}.jsonl`);
  const projects = path.join(os.homedir(), ".claude", "projects");
  for (const p of fs.existsSync(projects) ? fs.readdirSync(projects) : []) {
    const pd = path.join(projects, p);
    if (!fs.statSync(pd).isDirectory()) continue;
    for (const s of fs.readdirSync(pd)) {
      const f = path.join(pd, s, "subagents", `agent-${id}.jsonl`);
      if (fs.existsSync(f)) { fs.copyFileSync(f, copy); return copy; }
    }
  }
  if (fs.existsSync(copy)) return copy;   // the original is gone; the earlier copy still counts
  throw new Error(`no transcript for agent ${id} (looked for ~/.claude/projects/*/*/subagents/agent-${id}.jsonl and ${copy})`);
}

// One model call can span several transcript lines (one per content block), all with the same message id
// and the same usage: count each id once.
function usage(file) {
  const calls = new Map(), models = new Set();
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    let o; try { o = JSON.parse(line); } catch { continue; }
    const m = o.message;
    if (o.type !== "assistant" || !m || !m.usage) continue;
    calls.set(m.id || o.uuid, m.usage);
    if (m.model) models.add(m.model);
  }
  return { calls: [...calls.values()], models };
}

function main(task, ids) {
  const dir = taskDir(task);
  if (!fs.existsSync(dir)) throw new Error("no such task folder: " + dir);
  const list = String(ids || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!list.length || list.some((id) => !/^[A-Za-z0-9]+$/.test(id))) throw new Error("give the agent id(s), e.g. a0104c41054b2304c");
  const all = [], models = new Set();
  for (const id of list) {
    const u = usage(findTranscript(dir, id));
    if (!u.calls.length) throw new Error(`the transcript of agent ${id} has no model calls`);
    all.push(...u.calls); u.models.forEach((m) => models.add(m));
  }
  const sum = (k) => all.reduce((a, u) => a + (u[k] || 0), 0);
  const r = {
    agents: list.join(","),
    models: [...models].join(","),
    calls: all.length,
    tokens_read: sum("input_tokens") + sum("cache_creation_input_tokens") + sum("cache_read_input_tokens"),
    cache_read_tokens: sum("cache_read_input_tokens"),
    tokens_written: sum("output_tokens"),
  };
  writeKv(path.join(dir, "check-cost.txt"), r);
  return r;
}

if (require.main === module) {
  try { console.log(main(process.argv[2], process.argv[3])); }
  catch (e) { console.error("check-cost.cjs: " + e.message); process.exit(1); }
}
module.exports = { main };
