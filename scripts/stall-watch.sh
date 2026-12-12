#!/usr/bin/env bash
# Usage: stall-watch.sh <task>
# Claude starts this with run_in_background right after run.sh. It costs no tokens while Qwen is moving:
# it only ends (and so notifies Claude) when the run looks stuck, or when the run is over.
# Stuck = the run's own Qwen transcript (session id in .lock/session, written by run.sh) has not grown for
# 10 minutes (the user's choice, 2026-12-11) while the run's process lives. It checks once a minute.
# It never stops Qwen: on STALLED, Claude tells the user, who decides. On run.sh's own exit notification
# Claude stops this watcher with TaskStop, so a normal run wakes Claude once.
# Run it in Git Bash.
set -u
task="${1:?usage: stall-watch.sh <task>}"
[ $# -eq 1 ] || { echo "usage: stall-watch.sh <task>" >&2; exit 2; }
dir="$(cd "$(dirname "$0")/.." && pwd)"   # .local/qwen
lock="$dir/.lock"
stall_minutes=10

# Wait (up to 2 min) until run.sh holds the lock for this task and has written the session id.
for _ in $(seq 1 120); do
  if [ "$(cat "$lock/task" 2>/dev/null)" = "$task" ] && [ -s "$lock/session" ] && kill -0 "$(cat "$lock/pid" 2>/dev/null || echo 0)" 2>/dev/null; then break; fi
  sleep 1
done
if ! { [ "$(cat "$lock/task" 2>/dev/null)" = "$task" ] && [ -s "$lock/session" ]; }; then
  echo "NO RUN: run.sh does not hold the lock for $task with a session id (did it refuse to start?)"; exit 2
fi
sid="$(cat "$lock/session")"; pid="$(cat "$lock/pid")"

last=-1; idle=0
while kill -0 "$pid" 2>/dev/null && [ "$(cat "$lock/session" 2>/dev/null)" = "$sid" ]; do
  f="$(ls ~/.qwen/projects/*/chats/"$sid".jsonl 2>/dev/null | head -n 1)"
  if [ -n "$f" ]; then size="$(stat -c %s "$f")"; else size=0; fi
  if [ "$size" = "$last" ]; then idle=$((idle + 1)); else idle=0; last="$size"; fi
  if [ "$idle" -ge "$stall_minutes" ]; then
    echo "STALLED: $task: Qwen's transcript (session $sid) has not grown for $stall_minutes min; Qwen is still running. Tell the user; do not stop it."
    exit 1
  fi
  sleep 60
done
echo "run over: $task"
