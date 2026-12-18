#!/usr/bin/env bash
# Usage: new-task.sh <slug> [--code <base-branch>] [--check]
#   Creates .local/qwen/tasks/<YYYY-MM-DD>-<slug>/ with task.txt and a prompt.md skeleton, and points
#   tasks/NEXT.md at it.
#   --code <base>: code task; also creates and checks out branch qwen/<task> from <base>
#                  (the working tree must be clean; Qwen never switches branches itself). The base is
#                  a branch name: one that starts with -- is refused, so that `--code --check` cannot
#                  read the option as the base and drop it in silence.
#   --check: runs every refusal this script has that does not need the base branch — the slug, the
#            lock, and a task name whose folder or qwen/<task> branch is already taken — prints the
#            task name it would use, and writes nothing. The base branch is not looked at: the caller
#            may create it after the check. pr-task.sh runs this before it fetches anything, so a
#            task that would collide is refused before the first branch or folder is made, and the
#            name it prints is the one the real run uses (the date is computed once, here; no other
#            script rebuilds it).
# Prints the task name. Claude then fills in prompt.md and runs run.sh. Run it in Git Bash.
set -u
usage() { echo "usage: new-task.sh <slug> [--code <base-branch>] [--check]" >&2; }
slug=""; mode="review"; base=""; check=0
while [ $# -gt 0 ]; do
  case "$1" in
    --code)  [ $# -ge 2 ] && [ -n "${2:-}" ] || { usage; exit 2; }; mode="code"; base="$2"; shift 2 ;;
    --check) check=1; shift ;;
    -*) usage; exit 2 ;;
    *) [ -z "$slug" ] || { echo "one slug only" >&2; exit 2; }; slug="$1"; shift ;;
  esac
done
[ -n "$slug" ] || { usage; exit 2; }
case "$slug" in *[!a-z0-9-]*|"") echo "slug: lower case letters, digits and - only" >&2; exit 2;; esac
# --code takes the branch name as its argument, so an argument that looks like an option is a mistake:
# `--code --check` would otherwise read --check as the base and drop --check without saying so.
case "$base" in "" ) ;; --*) echo "--code: $base is not a branch name" >&2; exit 2 ;; esac

dir="$(cd "$(dirname "$0")/.." && pwd)"   # .local/qwen
repo="$(cd "$dir/../.." && pwd)"
task="$(date '+%Y-%m-%d')-$slug"
tdir="$dir/tasks/$task"
cd "$repo" || exit 1

lock="$dir/.lock"
if [ -d "$lock" ] && ! kill -0 "$(cat "$lock/pid" 2>/dev/null || echo 0)" 2>/dev/null; then rm -rf "$lock"; fi
[ -d "$lock" ] && { echo "a qwen task is running: $(cat "$lock/task" 2>/dev/null)" >&2; exit 3; }
[ -e "$tdir" ] && { echo "task exists: $tdir" >&2; exit 2; }
# The name of the branch this task would be checked out on. A code run needs it free to switch to it;
# --check asks it whatever the mode, because pr-task.sh asks before it knows the base branch and the
# name it gets back is the one the real run will take.
if [ "$mode" = "code" ] || [ "$check" = 1 ]; then
  git rev-parse --verify --quiet "qwen/$task" >/dev/null && { echo "branch qwen/$task already exists" >&2; exit 2; }
fi

if [ "$check" = 1 ]; then echo "$task"; exit 0; fi

if [ "$mode" = "code" ]; then
  [ -z "$(git status --porcelain)" ] || { echo "working tree not clean; commit or stash first" >&2; exit 2; }
  git rev-parse --verify --quiet "$base" >/dev/null || { echo "unknown base: $base" >&2; exit 2; }
  git switch -q -c "qwen/$task" "$base" || { echo "cannot check out qwen/$task from $base" >&2; exit 1; }
fi

mkdir -p "$tdir"
if [ "$mode" = "code" ]; then
  printf 'mode=code\nbase=%s\nbranch=qwen/%s\n' "$base" "$task" > "$tdir/task.txt"
  branch_line="Code task. Branch \`qwen/$task\` (from \`$base\`) is checked out; commit each step there (RULES.md, Work)."
  # A code change has docs to update. The item is written into every code brief so that it does not depend on
  # Claude remembering it; it stays the last item and is renumbered when items are added before it.
  docs_item="
- **C2.** Docs: update every document the project's agent brief names for the kind of change this task makes (its docs table or rule, and the changelog's unreleased section when users notice the change), or write per document why none is needed. Check: the report lists each document with what changed in it or why not. Then add the C2 row to \`.local/qwen/tasks/$task/report.md\`."
else
  printf 'mode=review\nbase=\nbranch=%s\n' "$(git branch --show-current)" > "$tdir/task.txt"
  branch_line="Read-only task. Change no tracked file."
  docs_item=""
fi
cat > "$tdir/prompt.md" <<EOF
# <Title: the goal in a few words, shown in INDEX.md>

Task name: \`$task\`. $branch_line

## Goal

TODO

## Steps / checklist

- **C1.** TODO. Check: TODO. Then add the C1 row to \`.local/qwen/tasks/$task/report.md\`.$docs_item

## Traps

- TODO
EOF

cat > "$dir/tasks/NEXT.md" <<EOF
# Next task

Read \`.local/qwen/docs/RULES.md\` in full, then \`.local/qwen/tasks/$task/prompt.md\`, and do the task.

Task name: \`$task\`
EOF
echo "$task"
