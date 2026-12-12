// Usage: node .local/qwen/scripts/watch.mjs [--all] [lines=40]
// Follows Qwen live, from Qwen Code's own session transcript (~/.qwen/projects/*/chats/*.jsonl, the
// newest one); switches when a newer session starts.
// Default view: what Qwen says it is doing (its own sentences), the commits it makes and real errors.
// --all: also every file read, edit and command (at start, only the last <lines> of them).
// Read-only. Works in PowerShell, cmd and Git Bash. Ctrl+C stops watching (Qwen keeps working).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import lib from "./lib.cjs";

const { PROJECT } = lib;
const args = process.argv.slice(2);
const all = args.includes("--all");
const lines = Number(args.find((a) => /^\d+$/.test(a)) || 40);
const here = path.dirname(fileURLToPath(import.meta.url));
const qwenDir = path.join(here, "..");
const repoDir = path.resolve(qwenDir, "..", "..");
const projects = path.join(os.homedir(), ".qwen", "projects");
const lockTask = path.join(qwenDir, ".lock", "task");

function newestSession() {
  let best = null;
  for (const p of fs.existsSync(projects) ? fs.readdirSync(projects) : []) {
    const chats = path.join(projects, p, "chats");
    if (!fs.existsSync(chats)) continue;
    for (const f of fs.readdirSync(chats)) {
      if (!f.endsWith(".jsonl")) continue;
      const full = path.join(chats, f), m = fs.statSync(full).mtimeMs;
      if (!best || m > best.m) best = { full, m };
    }
  }
  return best && best.full;
}

// PROJECT.watch.locale decides the format; null prints the machine's default.
const time = (ms) => new Date(ms).toLocaleTimeString(PROJECT.watch.locale || undefined, { hour12: false });
const short = (s, n) => { s = String(s).replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n) + "..." : s; };
const repo = repoDir.replace(/\\/g, "/").toLowerCase() + "/";
const rel = (p) => { const s = String(p || "").replace(/\\/g, "/"); return s.toLowerCase().startsWith(repo) ? s.slice(repo.length) : s; };
const icons = { run_shell_command: ">", read_file: "read", write_file: "WRITE", edit: "EDIT", replace: "EDIT", grep_search: "grep", glob: "glob", list_directory: "ls" };

// A tool failed when its response has an `error` field (a shell command with a non-zero exit code too).
function errorText(err) {
  const s = String(err);
  const out = s.match(/Output \(stdout and stderr combined\):([\s\S]*?)(\nError:|\nExit Code:|\nExecution Error:|$)/);
  return short(out ? out[1] : s, 160);
}

// Turns one transcript line into [{ms, text}] events.
function events(line) {
  let o; try { o = JSON.parse(line); } catch { return []; }
  const ms = o.timestamp ? Date.parse(o.timestamp) : Date.now(), out = [];
  for (const p of (o.message && o.message.parts) || []) {
    if (p.functionCall) {
      if (!all) continue;
      const a = p.functionCall.args || {}, n = p.functionCall.name;
      const what = a.command ? "$ " + short(a.command, 140) : a.file_path ? rel(a.file_path) : a.path ? rel(a.path)
        : a.pattern ? "pattern " + short(a.pattern, 80) : short(JSON.stringify(a), 120);
      out.push({ ms, text: `${(icons[n] || n).padEnd(5)} ${what}` });
    } else if (p.functionResponse) {
      const r = p.functionResponse.response || {};
      if (r.error !== undefined) out.push({ ms, text: `!     ${p.functionResponse.name} failed: ${errorText(r.error)}` });
    } else if (p.text && o.type === "assistant" && !p.thought && p.text.trim()) {
      out.push({ ms, text: `qwen: ${all ? short(p.text, 200) : p.text.trim()}` });
    }
  }
  return out;
}

// Commits come from git, not from the transcript: a commit shows only once it really exists.
const git = (...a) => execFileSync("git", ["-c", "core.quotepath=false", ...a], { cwd: repoDir, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
const seenCommits = new Set();
function newCommits(since) {
  let log = "";
  try { log = git("log", "--no-merges", "--format=%h %ct %s", since ? `${since}..HEAD` : "-0"); } catch { return []; }
  const out = [];
  for (const l of log.split("\n").filter(Boolean).reverse()) {
    const [h, ct, ...subject] = l.split(" ");
    if (seenCommits.has(h)) continue;
    seenCommits.add(h);
    out.push({ ms: Number(ct) * 1000, text: `COMMIT ${h} ${subject.join(" ")}` });
  }
  return out;
}
const print = (evs) => evs.sort((a, b) => a.ms - b.ms).forEach((e) => {
  const [first, ...rest] = e.text.split("\n");
  console.log(`${time(e.ms)}  ${first}`);
  for (const r of rest) console.log(`          ${r}`);
});

let file = newestSession();
if (!file) { console.log("no Qwen session found in " + projects); process.exit(1); }
const running = fs.existsSync(lockTask) ? fs.readFileSync(lockTask, "utf8").trim() : null;
// The task of a session: the running one, else the task folder that holds a copy of the session.
function taskOf(session) {
  if (running) return running;
  const tasks = path.join(qwenDir, "tasks"), copy = "session-" + path.basename(session);
  return (fs.existsSync(tasks) ? fs.readdirSync(tasks) : []).find((t) => fs.existsSync(path.join(tasks, t, copy))) || null;
}
function sinceOf(session) {
  const task = taskOf(session), before = task && path.join(qwenDir, "tasks", task, "git-before.txt");
  return before && fs.existsSync(before) ? (fs.readFileSync(before, "utf8").match(/head=(\S+)/) || [])[1] || null : null;
}
let since = sinceOf(file);
console.log(running ? `== running task: ${running}` : "== no task running; showing the last session");
console.log(`== session: ${path.basename(file)}${all ? "" : "  (Qwen's own words, commits and errors; --all for every command)"}`);

const text = fs.readFileSync(file, "utf8");
const first = text.split("\n").filter(Boolean);
const past = [...first.flatMap(events), ...(since ? newCommits(since) : [])].sort((a, b) => a.ms - b.ms);
print(all ? past.slice(-lines) : past);
let pos = Buffer.byteLength(text), rest = "";

setInterval(() => {
  const latest = newestSession();
  if (latest && latest !== file) { file = latest; pos = 0; rest = ""; since = sinceOf(file); console.log(`== new session: ${path.basename(file)}`); }
  const evs = since ? newCommits(since) : [];
  const size = fs.statSync(file).size;
  if (size > pos) {
    const fd = fs.openSync(file, "r"), buf = Buffer.alloc(size - pos);
    fs.readSync(fd, buf, 0, buf.length, pos); fs.closeSync(fd); pos = size;
    const parts = (rest + buf.toString("utf8")).split("\n");
    rest = parts.pop();
    evs.push(...parts.filter(Boolean).flatMap(events));
  }
  print(evs);
}, 2000);
