// Cost of the orchestrating model (Claude, usually Opus) per Qwen task, from Claude Code's own session
// transcripts (~/.claude/projects/<this repo>/*.jsonl), not from any model's estimate.
// Usage: node .local/qwen/scripts/opus-cost.cjs        (index.sh runs it; all tasks at once)
//
// - A turn starts at every prompt line of the transcript: a user message, a task notification or a message
//   from another session. Its model calls (and their tool calls) run until the next prompt.
// - A turn belongs to a task when its tool calls *act on* the task, not when they merely name it (folder
//   name, which is also in the branch qwen/<task>). Tool outputs and the user's own words are not looked at.
//   Acting on a task is one of three things (actsOn below), and all three are work on the task itself:
//     a write into the task's own folder (an Edit/Write whose file_path is tasks/<task>/..., or a shell
//       command redirecting into it, e.g. the verdict written to tasks/<task>/check.txt);
//     a setup script run with the task as its argument (run.sh, checks.cjs, check-cost.cjs, score.cjs,
//       stall-watch.sh, ... — the arguments up to the first flag), or pr-task.sh creating it (its
//       --slug, or pr<number> without one);
//     the checking agent launched for it (an Agent/Task call).
//   Reading a task's files, listing its folder or quoting it in a brief, a plan or a memory note is a
//   *mention*, not work on it: later sessions that use a finished task as an example would otherwise be
//   charged to it for ever. A mention still counts when it decides where the turn goes: a turn that acts
//   on one task and mentions another (a follow-up's brief naming its base) belongs to the one it acts on.
//   One task -> that task. Several tasks acted on in one chain (a follow-up task's task.txt has
//   base=qwen/<earlier task>) -> the newest of them: work on the earlier task is part of the follow-up's
//   work (its branch is created from it, its diff is read against it). Several otherwise, or a turn that
//   names several tasks and acts on none -> "shared"; a single mention and nothing else -> "unassigned".
//   A turn that writes any file of the Qwen setup itself (anything under .local/qwen/ except tasks/) is
//   "infrastructure", whatever task it names: building and testing the setup is not a task's cost.
//   So no call is counted twice.
// - "unassigned" only counts sessions that handled a Qwen task, from their first task (or infrastructure) turn on: other work
//   in this repo (the project's own development) is not the Qwen setup's cost.
// - For every session, task + shared + unassigned + (turns before the session's first task turn) must add
//   up to the session's total, or nothing is written.
// - Per call: tokens read = new input + cache writes + cache reads (the whole context, as for Qwen and
//   check-cost.cjs); model time = from the entry before the call (prompt, tool result) to its last line;
//   tool time = from a tool call to its result. Waiting for the user or for Qwen is neither.
// - Writes tasks/<task>/opus-cost.txt for every task with at least one turn, and tasks/opus-other.txt
//   (shared, unassigned, infrastructure). A task whose turns are no longer in any transcript (Claude Code deletes old
//   ones) keeps its earlier file.
const fs = require("fs"), os = require("os"), path = require("path");
const { REPO, TASKS, writeKv } = require("./lib.cjs");

function projectDir() {
  const root = path.join(os.homedir(), ".claude", "projects");
  const slug = REPO.replace(/[^A-Za-z0-9]/g, "-").toLowerCase();
  const hit = (fs.existsSync(root) ? fs.readdirSync(root) : []).find((d) => d.toLowerCase() === slug);
  // "~", not the absolute path: INDEX.md carries this message, and it may be published.
  if (!hit) throw new Error(`no Claude Code transcripts for this repo in ~/.claude/projects (looked for ${slug})`);
  return path.join(root, hit);
}

const tasks = () => fs.readdirSync(TASKS, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const isPrompt = (o) => o.type === "user" && !(Array.isArray(o.message?.content) && o.message.content.some((p) => p.type === "tool_result"));
const EDIT_TOOLS = ["Edit", "Write", "MultiEdit", "NotebookEdit"];
const AGENT_TOOLS = /^(Agent|Task)$/;
// Any file of the setup itself, but not of a task folder: writing scripts, docs or the rubric is building
// the setup, whatever task the turn happens to name. Task folders are excluded, so a task's own work is not.
const INFRA_FILE = /[\\/]\.local[\\/]qwen[\\/](?!tasks[\\/])[^\\/]/i;
const ms = (o) => (o.timestamp ? Date.parse(o.timestamp) : NaN);

// The arguments of every `scripts/<file>` in a shell command, up to the first flag: what a script was run on.
// pr-task.sh takes a pull request number, not the task: the task it creates is named by --slug, or
// pr<number> without one, so that name is what it acts on.
function scriptArgs(command) {
  return [...String(command).matchAll(/scripts[\\/]([^\s;|&]*?\.(?:cjs|mjs|sh))\b((?:\s+[^\s;|&]+)*)/g)]
    .flatMap((m) => {
      const toks = m[2].trim().split(/\s+/).filter(Boolean);
      if (/(^|[\\/])pr-task\.sh$/.test(m[1])) {
        const i = toks.indexOf("--slug"), n = toks.find((t) => /^\d+$/.test(t));
        return i >= 0 && toks[i + 1] ? [toks[i + 1]] : n ? [`pr${n}`] : [];
      }
      const a = []; for (const t of toks) { if (t.startsWith("-")) break; a.push(t); } return a;
    })
    .join(" ");
}

// The task's name, and the name new-task.sh takes it as (the folder name without its date prefix).
const nameOf = (task) => new RegExp(`(?<![A-Za-z0-9-])(?:${esc(task)}|${esc(task.replace(/^\\d{4}-\\d{2}-\\d{2}-/, ""))})(?![A-Za-z0-9-])`);

// Does this tool call do something *to* the task, as opposed to naming it? See the header comment.
function actsOn(tool, input, task) {
  const name = nameOf(task), inFolder = new RegExp(`[\\\\/]tasks[\\\\/]${esc(task)}[\\\\/]`);
  if (EDIT_TOOLS.includes(tool)) return inFolder.test(String(input?.file_path || ""));
  if (AGENT_TOOLS.test(tool)) return name.test(JSON.stringify(input || {}));
  if (typeof input?.command === "string") return name.test(scriptArgs(input.command)) || new RegExp(`>{1,2}[^\\n;&|]*${inFolder.source}`).test(input.command);
  return false;
}

function empty() { return { turns: 0, calls: 0, tokens_read: 0, cache_read_tokens: 0, tokens_written: 0, model_ms: 0, tool_ms: 0, models: new Set(), sessions: new Set() }; }
function add(a, b, session) {
  for (const k of ["turns", "calls", "tokens_read", "cache_read_tokens", "tokens_written", "model_ms", "tool_ms"]) a[k] += b[k];
  b.models.forEach((m) => a.models.add(m));
  if (b.calls) a.sessions.add(session);
}

// Splits one transcript into turns; each turn: { names: Set<task> named, acted: Set<task> acted on, cost }.
function turnsOf(file, names) {
  const pattern = names.length ? new RegExp(`(?<![A-Za-z0-9-])(${names.map(esc).join("|")})(?![A-Za-z0-9-])`, "g") : null;
  const turns = [];
  let turn = null, prevMs = NaN;
  const calls = new Map();          // message id -> { usage, model, start, end, turn }
  const toolStart = new Map();      // tool_use id -> ms
  const newTurn = () => { turn = { names: new Set(), acted: new Set(), infra: false, cost: empty() }; turn.cost.turns = 1; turns.push(turn); };
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    let o; try { o = JSON.parse(line); } catch { continue; }
    if (o.isSidechain) continue;
    const t = ms(o);
    if (isPrompt(o)) { newTurn(); if (!isNaN(t)) prevMs = t; continue; }
    if (o.type === "user") {                       // tool results
      for (const p of o.message.content) if (p.type === "tool_result" && toolStart.has(p.tool_use_id) && !isNaN(t)) {
        turn.cost.tool_ms += Math.max(0, t - toolStart.get(p.tool_use_id)); toolStart.delete(p.tool_use_id);
      }
      if (!isNaN(t)) prevMs = t;
      continue;
    }
    if (o.type !== "assistant" || !o.message?.usage) continue;
    if (!turn) newTurn();                           // calls before the first prompt
    const m = o.message, id = m.id || o.uuid;
    let c = calls.get(id);
    if (!c) { c = { usage: m.usage, model: m.model, start: prevMs, end: t, turn }; calls.set(id, c); }
    else { c.usage = m.usage; if (!isNaN(t)) c.end = t; }
    for (const p of Array.isArray(m.content) ? m.content : []) {
      if (p.type !== "tool_use") continue;
      if (!isNaN(t)) toolStart.set(p.id, t);
      if (EDIT_TOOLS.includes(p.name) && INFRA_FILE.test(String(p.input?.file_path || ""))) c.turn.infra = true;
      const s = JSON.stringify(p.input || {});
      if (pattern) for (const hit of s.matchAll(pattern)) {
        c.turn.names.add(hit[1]);
        if (actsOn(p.name, p.input, hit[1])) c.turn.acted.add(hit[1]);
      }
    }
  }
  for (const c of calls.values()) {
    const u = c.usage, k = c.turn.cost;
    k.calls++;
    k.tokens_read += (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0);
    k.cache_read_tokens += u.cache_read_input_tokens || 0;
    k.tokens_written += u.output_tokens || 0;
    if (!isNaN(c.start) && !isNaN(c.end)) k.model_ms += Math.max(0, c.end - c.start);
    if (c.model && c.model !== "<synthetic>") k.models.add(c.model);
  }
  return turns;
}

// The task a turn belongs to, or null: one name, or several on one base chain (the newest wins).
function ownerOf(named, baseOf) {
  const list = [...named];
  if (list.length === 1) return list[0];
  const chain = (t) => { const seen = []; for (let x = t; x && !seen.includes(x); x = baseOf[x]) seen.push(x); return seen; };
  return list.find((t) => list.every((o) => chain(t).includes(o))) || null;
}

function main() {
  const names = tasks(), dir = projectDir();
  const baseOf = {};                                // task -> the task its branch was created from
  for (const n of names) {
    const base = (() => { try { return (fs.readFileSync(path.join(TASKS, n, "task.txt"), "utf8").match(/^base=qwen\/(\S+)$/m) || [])[1]; } catch { return undefined; } })();
    if (base && names.includes(base)) baseOf[n] = base;
  }
  const perTask = Object.fromEntries(names.map((n) => [n, empty()]));
  const shared = empty(), unassigned = empty(), infrastructure = empty();
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".jsonl"))) {
    const session = f.replace(/\.jsonl$/, "");
    const turns = turnsOf(path.join(dir, f), names);
    // This session's buckets first; they are added to the totals only after they add up.
    const total = empty(), local = { shared: empty(), unassigned: empty(), infrastructure: empty(), before: empty() };
    let started = false;
    for (const t of turns) {
      add(total, t.cost, session);
      if (t.names.size || t.infra) started = true;
      const owner = t.acted.size && !t.infra ? ownerOf(t.acted, baseOf) : null;
      const key = t.infra ? "infrastructure" : owner ? "task:" + owner
        : t.acted.size || t.names.size > 1 ? "shared" : started ? "unassigned" : "before";
      add(local[key] = local[key] || empty(), t.cost, session);
    }
    for (const k of ["calls", "tokens_read", "tokens_written", "model_ms"]) {
      const sum = Object.values(local).reduce((a, b) => a + b[k], 0);
      if (sum !== total[k]) throw new Error(`session ${session}: ${k} of tasks + shared + unassigned + before (${sum}) != session total (${total[k]})`);
    }
    for (const [key, c] of Object.entries(local)) {
      if (key.startsWith("task:")) add(perTask[key.slice(5)], c, session);
      else if (key === "shared") add(shared, c, session);
      else if (key === "unassigned") add(unassigned, c, session);
      else if (key === "infrastructure") add(infrastructure, c, session);
    }
    if (process.env.OPUS_COST_DEBUG) console.error(session, Object.fromEntries(Object.entries(local).map(([k, c]) => [k, c.calls])), "total", total.calls);
  }
  const out = (c) => ({
    models: [...c.models].join(",") || "-",
    sessions: c.sessions.size,
    turns: c.turns,
    calls: c.calls,
    tokens_read: c.tokens_read,
    cache_read_tokens: c.cache_read_tokens,
    tokens_written: c.tokens_written,
    avg_context: c.calls ? Math.round(c.tokens_read / c.calls) : 0,
    model_seconds: Math.round(c.model_ms / 1000),
    tool_seconds: Math.round(c.tool_ms / 1000),
  });
  const result = {};
  for (const n of names) {
    if (!perTask[n].calls) continue;                // keep an earlier file when the transcripts are gone
    writeKv(path.join(TASKS, n, "opus-cost.txt"), out(perTask[n]));
    result[n] = out(perTask[n]);
  }
  const other = Object.fromEntries([...Object.entries(out(shared)).map(([k, v]) => ["shared_" + k, v]),
    ...Object.entries(out(unassigned)).map(([k, v]) => ["unassigned_" + k, v]),
    ...Object.entries(out(infrastructure)).map(([k, v]) => ["infrastructure_" + k, v])]);
  writeKv(path.join(TASKS, "opus-other.txt"), other);
  result.other = other;
  return result;
}

if (require.main === module) {
  try { console.log(main()); }
  catch (e) { console.error("opus-cost.cjs: " + e.message); process.exit(1); }
}
module.exports = { main };
