// What Qwen did during a run, from its own records (not from any model's estimate): model use, tool
// use, which files it read and which it edited, and the lines its edit tools wrote.
// Usage: node .local/qwen/scripts/activity.cjs <task>   -> writes tasks/<task>/activity.txt
//        (index.sh runs it for every task whose activity.txt is missing or older than VERSION)
//
// Sources, both written by Qwen Code itself:
// - ~/.qwen/usage_record.jsonl, the records of the run's session id (status.txt session=): model
//   requests and tokens, tool calls by name with failures, and files.linesAdded / linesRemoved, Qwen
//   Code's own count of the lines its edit and write tools changed.
// - tasks/<task>/session-<id>.jsonl, the run's transcript (run.sh copies it): every tool call with its
//   arguments, so the files behind read_file / read_many_files and edit / write_file are known.
//   When the usage record is gone, the tokens and tool counts are summed from this transcript instead
//   (usage_source=transcript); the line count then is unknown, because only the usage record has it.
//
// The numbers
// - tokens: input = the whole prompt of every request (cached part included), output = everything the
//   model generated. thoughts = the reasoning part of output (already inside output, not on top of
//   it): Qwen Code takes the provider's reasoning_tokens, or, when the provider sends none, an
//   estimate from the reasoning text, capped at the output (thoughts_source says which can apply).
// - files_read: distinct files opened with read_file / read_many_files. files_edited: distinct files
//   changed with edit / write_file. Both leave out the task's own folder (brief, report) and
//   tasks/NEXT.md, which are bookkeeping, not work on the code, and Qwen Code's own files (~/.qwen, the
//   temp folder). Files in another repository count; files_edited_outside says how many of the edited
//   ones lie outside this repository (effort.cjs cannot measure commits there). Reads through shell commands
//   (cat, sed, grep in run_shell_command) cannot be tied to files and are counted as shell commands.
// - lines_written_added / _removed: Qwen Code's own count, the task's report included; git counts what
//   was committed (effort.cjs).
const fs = require("fs"), os = require("os"), path = require("path");
const { REPO, kv, writeKv, taskDir } = require("./lib.cjs");

const VERSION = 2;
const READ_TOOLS = ["read_file", "read_many_files"], EDIT_TOOLS = ["edit", "write_file", "replace"];

function usageRecords(sid) {
  let lines = [];
  try { lines = fs.readFileSync(path.join(os.homedir(), ".qwen", "usage_record.jsonl"), "utf8").split("\n"); } catch {}
  return lines.map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((j) => j && j.sessionId === sid);
}

// Every tool call (name, args) and every usage block of the transcript.
function transcript(file) {
  const calls = [], usage = [];
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    let o; try { o = JSON.parse(line); } catch { continue; }
    const parts = o?.message?.parts || o?.parts || [];
    for (const p of Array.isArray(parts) ? parts : []) if (p?.functionCall?.name) calls.push(p.functionCall);
    if (o?.usageMetadata) usage.push(o.usageMetadata);
  }
  return { calls, usage };
}

// The run's session id. The first runs (2026-12-10) wrote "sessions=<id>"; one id there is the run's session.
const sessionOf = (s) => s.session || (s.sessions && !/[,\s]/.test(s.sessions.trim()) ? s.sessions.trim() : "");

function measure(dir, task) {
  const s = kv(path.join(dir, "status.txt"));
  const sid = sessionOf(s);
  if (!sid) throw new Error("status.txt has no session=");
  const tfile = path.join(dir, `session-${sid}.jsonl`);
  const t = fs.existsSync(tfile) ? transcript(tfile) : null;
  const recs = usageRecords(sid);
  if (!recs.length && !t) throw new Error(`neither a usage record nor session-${sid}.jsonl for this run`);

  const out = { version: VERSION, session: sid };
  if (recs.length) {
    let r = 0, i = 0, o = 0, c = 0, th = 0, calls = 0, fails = 0, la = 0, lr = 0; const by = {};
    for (const j of recs) {
      for (const m of Object.values(j.models || {})) { r += m.requests || 0; i += m.inputTokens || 0; o += m.outputTokens || 0; c += m.cachedTokens || 0; th += m.thoughtsTokens || 0; }
      calls += j.tools?.totalCalls || 0; fails += j.tools?.totalFail || 0;
      for (const [n, x] of Object.entries(j.tools?.byName || {})) { const b = by[n] = by[n] || { count: 0, fail: 0 }; b.count += x.count || 0; b.fail += x.fail || 0; }
      la += j.files?.linesAdded || 0; lr += j.files?.linesRemoved || 0;
    }
    Object.assign(out, { usage_source: "usage_record", requests: r, input_tokens: i, cached_tokens: c, output_tokens: o, thoughts_tokens: th,
      tool_calls: calls, tool_fails: fails, lines_written_added: la, lines_written_removed: lr });
    for (const n of Object.keys(by).sort()) { out[`tool_${n}`] = by[n].count; if (by[n].fail) out[`tool_${n}_fail`] = by[n].fail; }
  } else {
    const sum = (k) => t.usage.reduce((a, u) => a + (u[k] || 0), 0), by = {};
    for (const f of t.calls) by[f.name] = (by[f.name] || 0) + 1;
    Object.assign(out, { usage_source: "transcript", requests: t.usage.length, input_tokens: sum("promptTokenCount"), cached_tokens: sum("cachedContentTokenCount"),
      output_tokens: sum("candidatesTokenCount"), thoughts_tokens: sum("thoughtsTokenCount"), tool_calls: t.calls.length, tool_fails: "unknown",
      lines_written_added: "unknown", lines_written_removed: "unknown" });
    for (const n of Object.keys(by).sort()) out[`tool_${n}`] = by[n];
  }
  out.thoughts_source = "provider reasoning_tokens, else Qwen Code's estimate";

  if (t) {
    // Paths as the repository sees them: relative, forward slashes; the setup's files keep their place.
    const norm = (p) => {
      const abs = path.resolve(REPO, String(p));
      const rel = path.relative(REPO, abs).split(path.sep).join("/");
      return process.platform === "win32" ? rel.toLowerCase() : rel;
    };
    // Left out: bookkeeping (the task's own folder and NEXT.md, wherever the setup sits) and Qwen Code's
    // own files (~/.qwen: the output of a background shell it started) and the temp folder. Files in
    // another repository count: a task may work in one (files_edited_outside says how many).
    const name = path.basename(dir).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const bookkeeping = new RegExp(`(^|/)tasks/(${name}/|next\\.md$)`, "i");
    const own = [path.join(os.homedir(), ".qwen"), os.tmpdir()].map(norm);
    const keep = (p) => p && !bookkeeping.test(p) && !own.some((o) => p === o || p.startsWith(o + "/"));
    const outside = (p) => p.startsWith("../") || path.isAbsolute(p);
    const read = new Set(), edited = new Set();
    for (const f of t.calls) {
      const a = f.args || {};
      const paths = [a.file_path, a.absolute_path, a.path, ...(Array.isArray(a.paths) ? a.paths : []), ...(Array.isArray(a.file_paths) ? a.file_paths : [])].filter((x) => typeof x === "string");
      if (READ_TOOLS.includes(f.name)) paths.map(norm).filter(keep).forEach((p) => read.add(p));
      if (EDIT_TOOLS.includes(f.name)) paths.map(norm).filter(keep).forEach((p) => edited.add(p));
    }
    out.files_read = read.size; out.files_edited = edited.size;
    out.files_edited_outside = [...edited].filter(outside).length;
    out.shell_commands = t.calls.filter((f) => f.name === "run_shell_command").length;
    out.searches = t.calls.filter((f) => ["grep_search", "glob", "search_file_content", "list_directory"].includes(f.name)).length;
  } else Object.assign(out, { files_read: "unknown", files_edited: "unknown", files_edited_outside: "unknown", shell_commands: out.tool_run_shell_command ?? "unknown", searches: "unknown" });
  return out;
}

function write(dir) { const a = measure(dir); writeKv(path.join(dir, "activity.txt"), a); return a; }

// For index.sh: measure when activity.txt is missing or older than VERSION and the task has run.
function refresh(dir) {
  const old = kv(path.join(dir, "activity.txt"));
  if (Number(old.version) === VERSION || !sessionOf(kv(path.join(dir, "status.txt")))) return;
  try { write(dir); fs.rmSync(path.join(dir, "activity.err"), { force: true }); }
  catch (err) { fs.writeFileSync(path.join(dir, "activity.err"), `activity.cjs v${VERSION}: ${err.message}\n`); }
}

module.exports = { measure, write, refresh, VERSION };

if (require.main === module) {
  try { console.log(write(taskDir(process.argv[2]))); }
  catch (e) { console.error(e.message); process.exit(1); }
}
