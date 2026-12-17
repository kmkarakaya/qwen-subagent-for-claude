#!/usr/bin/env bash
# Usage: run.sh <task>
# Runs Qwen Code headless (yolo: Qwen works freely, GitHub included) on the task tasks/NEXT.md points to.
# No turn or time limit (the user's decision, 2026-12-11): Qwen is an agent meant to work as long as the
# task needs. A limit picked per task is a guess, and a wrong guess cut a productive run and showed up as
# Qwen's failure in the score. To stop a run by hand, kill the qwen process (watch.mjs shows what it does).
# Claude starts this with run_in_background and is notified when it exits. Run it in Git Bash.
# Output in tasks/<task>/: run.log, status.txt, git-before.txt, git-after.txt, effort.txt, session-<id>.jsonl
# (and activity.txt, which index.sh writes from the usage record and that transcript).
# A re-run first moves the previous run's files to tasks/<task>/previous-runs/<time>/.
set -u
[ $# -eq 1 ] || { echo "usage: run.sh <task> (runs have no turn or time limit; drop the extra arguments)" >&2; exit 2; }
task="$1"
case "$task" in *[!A-Za-z0-9-]*|"") echo "bad task name" >&2; exit 2;; esac

dir="$(cd "$(dirname "$0")/.." && pwd)"   # .local/qwen
repo="$(cd "$dir/../.." && pwd)"
tdir="$dir/tasks/$task"
cd "$repo" || exit 1
[ -f "$tdir/prompt.md" ] || { echo "missing $tdir/prompt.md" >&2; exit 2; }
[ -f "$tdir/task.txt" ] || { echo "missing $tdir/task.txt (create tasks with new-task.sh)" >&2; exit 2; }
mode="$(sed -n 's/^mode=//p' "$tdir/task.txt")"; branch="$(sed -n 's/^branch=//p' "$tdir/task.txt")"
grep -qF "tasks/$task/" "$dir/tasks/NEXT.md" || { echo "tasks/NEXT.md does not point to tasks/$task/" >&2; exit 2; }
if [ "$mode" = "code" ] && [ "$(git branch --show-current)" != "$branch" ]; then
  echo "code task: check out $branch first (now on $(git branch --show-current))" >&2; exit 2
fi

# One task at a time. A lock whose process is gone (killed run, reboot) is stale and removed.
lock="$dir/.lock"
if [ -d "$lock" ] && ! kill -0 "$(cat "$lock/pid" 2>/dev/null || echo 0)" 2>/dev/null; then rm -rf "$lock"; fi
mkdir "$lock" 2>/dev/null || { echo "another qwen task is running: $(cat "$lock/task" 2>/dev/null)" >&2; exit 3; }
echo "$task" > "$lock/task"; echo $$ > "$lock/pid"
trap 'rm -rf "$lock"' EXIT

# A re-run must not mix with the previous run's report, checks or score.
if ls "$tdir" | grep -qvxE 'prompt\.md|task\.txt|previous-runs'; then
  old="$tdir/previous-runs/$(date '+%Y%m%d-%H%M%S')"; mkdir -p "$old"
  for f in "$tdir"/* "$tdir"/.[!.]*; do
    [ -e "$f" ] || continue
    case "$(basename "$f")" in prompt.md|task.txt|previous-runs) ;; *) mv "$f" "$old/" ;; esac
  done
  echo "previous run moved to $old"
fi

git_state() { echo "branch=$(git branch --show-current) head=$(git rev-parse --short HEAD)"; git status --short; }
git_state > "$tdir/git-before.txt"
sid="$(node -e 'console.log(require("crypto").randomUUID())')"
echo "$sid" > "$lock/session"   # stall-watch.sh follows exactly this run's transcript
started="$(date '+%Y-%m-%d %H:%M:%S')"; t0=$(date +%s)

qwen --approval-mode yolo --session-id "$sid" \
  "Do the task described in .local/qwen/tasks/NEXT.md." \
  < /dev/null > "$tdir/run.log" 2>&1
code=$?
ended="$(date '+%Y-%m-%d %H:%M:%S')"; secs=$(( $(date +%s) - t0 ))
git_state > "$tdir/git-after.txt"
node "$dir/scripts/effort.cjs" "$task" >/dev/null 2>"$tdir/effort.err" && rm -f "$tdir/effort.err"   # coding effort from git
if cmp -s "$tdir/git-before.txt" "$tdir/git-after.txt"; then repo_changed="no"; else repo_changed="yes"; fi

case "$code" in
  0) reason="finished" ;;
  53) reason="turn limit (Qwen Code's own setting; run.sh sets none)" ;;
  *) reason="error (see run.log)" ;;
esac
# The report is complete when its last non-empty line is REPORT COMPLETE (bold or backticks allowed).
rep="$tdir/report.md"
if [ ! -f "$rep" ]; then report="missing"
elif [ "$(grep -v '^[[:space:]]*$' "$rep" | tail -n 1 | tr -d '\r *`')" = "REPORTCOMPLETE" ]; then report="complete"
else report="partial"; fi

# Token use of exactly this run: Qwen Code's usage log, records of this session id.
usage=$(node -e '
const fs=require("fs"),os=require("os"),path=require("path"),sid=process.argv[1];
let r=0,i=0,o=0,c=0,tc=0,tf=0,la=0,lr=0,n=0;
let lines=[];try{lines=fs.readFileSync(path.join(os.homedir(),".qwen","usage_record.jsonl"),"utf8").split("\n")}catch{}
for(const l of lines){let j;try{j=JSON.parse(l)}catch{continue}
 if(j.sessionId!==sid)continue;n++;
 for(const m of Object.values(j.models||{})){r+=m.requests||0;i+=m.inputTokens||0;o+=m.outputTokens||0;c+=m.cachedTokens||0}
 tc+=(j.tools||{}).totalCalls||0;tf+=(j.tools||{}).totalFail||0;la+=(j.files||{}).linesAdded||0;lr+=(j.files||{}).linesRemoved||0}
const u=v=>n?v:"unknown";
console.log(`usage_records=${n}\nrequests=${u(r)}\ninput_tokens=${u(i)}\noutput_tokens=${u(o)}\ncached_tokens=${u(c)}\ntool_calls=${u(tc)}\ntool_fails=${u(tf)}\nqwen_lines_added=${u(la)}\nqwen_lines_removed=${u(lr)}`)' "$sid")

status="task=$task
mode=$mode
exit=$code
reason=$reason
report=$report
started=$started
ended=$ended
seconds=$secs
session=$sid
repo_changed=$repo_changed
$usage"
printf '%s\n' "$status" > "$tdir/status.txt"
printf '%s\n' "$status"
for f in ~/.qwen/projects/*/chats/"$sid".jsonl; do [ -f "$f" ] && cp "$f" "$tdir/session-$sid.jsonl"; done
printf '# Next task\n\nNo task is waiting. Reply "no task" and stop.\n' > "$dir/tasks/NEXT.md"
bash "$dir/scripts/index.sh" >/dev/null
echo "--- git after ---"; cat "$tdir/git-after.txt"
echo "--- last lines of run.log ---"; tail -n 10 "$tdir/run.log"
exit "$code"
