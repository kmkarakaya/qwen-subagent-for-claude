#!/usr/bin/env bash
# Usage: new-task.sh <slug> [--code <base-branch>]
#   Creates .local/qwen/tasks/<YYYY-MM-DD>-<slug>/ with task.txt and a prompt.md skeleton, and points
#   tasks/NEXT.md at it.
#   --code <base>: code task; also creates and checks out branch qwen/<task> from <base>
#                  (the working tree must be clean; Qwen never switches branches itself).
# Prints the task name. Claude then fills in prompt.md and runs run.sh. Run it in Git Bash.
set -u
{ [ $# -eq 1 ] || { [ $# -eq 3 ] && [ "$2" = "--code" ]; }; } || { echo "usage: new-task.sh <slug> [--code <base-branch>]" >&2; exit 2; }
slug="$1"
case "$slug" in *[!a-z0-9-]*|"") echo "slug: lower case letters, digits and - only" >&2; exit 2;; esac
mode="review"; base=""
if [ "${2:-}" = "--code" ]; then mode="code"; base="$3"; fi

dir="$(cd "$(dirname "$0")/.." && pwd)"   # .local/qwen
repo="$(cd "$dir/../.." && pwd)"
task="$(date '+%Y-%m-%d')-$slug"
tdir="$dir/tasks/$task"
cd "$repo" || exit 1

lock="$dir/.lock"
if [ -d "$lock" ] && ! kill -0 "$(cat "$lock/pid" 2>/dev/null || echo 0)" 2>/dev/null; then rm -rf "$lock"; fi
[ -d "$lock" ] && { echo "a qwen task is running: $(cat "$lock/task" 2>/dev/null)" >&2; exit 3; }
[ -e "$tdir" ] && { echo "task exists: $tdir" >&2; exit 2; }

if [ "$mode" = "code" ]; then
  [ -z "$(git status --porcelain)" ] || { echo "working tree not clean; commit or stash first" >&2; exit 2; }
  git rev-parse --verify --quiet "$base" >/dev/null || { echo "unknown base: $base" >&2; exit 2; }
  git switch -q -c "qwen/$task" "$base" || { echo "cannot check out qwen/$task from $base (the branch may already exist)" >&2; exit 1; }
fi

mkdir -p "$tdir"
if [ "$mode" = "code" ]; then
  printf 'mode=code\nbase=%s\nbranch=qwen/%s\n' "$base" "$task" > "$tdir/task.txt"
  branch_line="Code task. Branch \`qwen/$task\` (from \`$base\`) is checked out; commit each step there (RULES.md, Work)."
else
  printf 'mode=review\nbase=\nbranch=%s\n' "$(git branch --show-current)" > "$tdir/task.txt"
  branch_line="Read-only task. Change no tracked file."
fi
cat > "$tdir/prompt.md" <<EOF
# <Title: the goal in a few words, shown in INDEX.md>

Task name: \`$task\`. $branch_line

## Goal

TODO

## Steps / checklist

- **C1.** TODO. Check: TODO. Then add the C1 row to \`.local/qwen/tasks/$task/report.md\`.

## Traps

- TODO
EOF

cat > "$dir/tasks/NEXT.md" <<EOF
# Next task

Read \`.local/qwen/docs/RULES.md\` in full, then \`.local/qwen/tasks/$task/prompt.md\`, and do the task.

Task name: \`$task\`
EOF
echo "$task"
