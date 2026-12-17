#!/usr/bin/env bash
# Usage: pr-task.sh <pr> [--notes <file>] [--slug <slug>]
#   Creates a ready-to-run task for finishing an outside contributor's pull request:
#     - reads the pull request with `gh pr view` (title, author, base, head, whether it comes from a
#       fork, the issues it closes) and `gh pr list` (the other open pull requests of the same fork,
#       which is all GitHub allows one to guess about stacking from);
#     - fetches the pull request head into the local branch pr-<pr>;
#     - creates the code task with new-task.sh --code pr-<pr>, which checks out qwen/<task> from it;
#     - writes tasks/<task>/prompt.md with pr-brief.cjs, from the PROJECT.pr block of lib.cjs.
#   The brief is complete: every checklist item has its check and its report reminder. Your own
#   decisions (what the maintainer settled, what the PR must not do) go in a file of yours and are
#   passed with --notes; they are inserted under "## Maintainer's notes". Run it once: a second run
#   refuses, the task folder and the branch already exist.
#   Exit codes: 2 usage, 3 another run holds the lock, 4 gh is missing, 5 the pull request could not
#   be read, 6 the repository is not ready (a dirty tree, a pr-<pr> branch that differs, no base).
#   Run it in Git Bash on Windows. It never pushes and never writes to GitHub.
set -u
usage() { echo "usage: pr-task.sh <pr> [--notes <file>] [--slug <slug>]" >&2; }

pr=""; notes=""; slug=""
while [ $# -gt 0 ]; do
  case "$1" in
    --notes) [ $# -ge 2 ] && [ -n "${2:-}" ] || { usage; exit 2; }; notes="$2"; shift 2 ;;
    --slug)  [ $# -ge 2 ] && [ -n "${2:-}" ] || { usage; exit 2; }; slug="$2";  shift 2 ;;
    -*) usage; exit 2 ;;
    *) [ -z "$pr" ] || { echo "one pull request number only" >&2; exit 2; }; pr="$1"; shift ;;
  esac
done
case "$pr" in ""|*[!0-9]*) usage; exit 2 ;; esac
[ -n "$slug" ] || slug="pr$pr"
case "$slug" in *[!a-z0-9-]*) echo "slug: lower case letters, digits and - only" >&2; exit 2 ;; esac
# The notes file is read relative to where you ran this, not to the repository (which is where the
# rest of the work happens).
if [ -n "$notes" ]; then
  [ -s "$notes" ] || { echo "the notes file is missing or empty: $notes" >&2; exit 2; }
  notes="$(cd "$(dirname "$notes")" && pwd)/$(basename "$notes")"
fi

dir="$(cd "$(dirname "$0")/.." && pwd)"   # .local/qwen
repo="$(cd "$dir/../.." && pwd)"
command -v gh >/dev/null 2>&1 || { echo "gh (the GitHub CLI) is not on PATH; pr-task.sh reads the pull request with it. Install gh, or create the task with new-task.sh and write the brief by hand." >&2; exit 4; }
lock="$dir/.lock"
if [ -d "$lock" ] && ! kill -0 "$(cat "$lock/pid" 2>/dev/null || echo 0)" 2>/dev/null; then rm -rf "$lock"; fi
[ -d "$lock" ] && { echo "another qwen task is running: $(cat "$lock/task" 2>/dev/null)" >&2; exit 3; }

node "$dir/scripts/pr-brief.cjs" --check || exit $?   # PROJECT.pr, before anything is created

remote="$(node -e 'process.stdout.write(require(process.argv[1]).PROJECT.remote)' "$dir/scripts/lib.cjs" 2>/dev/null)" \
  || { echo "cannot read PROJECT.remote from scripts/lib.cjs" >&2; exit 2; }
cd "$repo" || exit 1
[ -z "$(git status --porcelain)" ] || { echo "working tree not clean; commit or stash first (new-task.sh needs a clean tree)" >&2; exit 6; }

json="$(gh pr view "$pr" --json number,baseRefName 2>&1)" || { echo "cannot read pull request #$pr: $json" >&2; exit 5; }
base="$(node -e 'process.stdout.write(JSON.parse(process.argv[1]).baseRefName)' "$json")" \
  || { echo "cannot read the base branch of #$pr" >&2; exit 5; }

# The head, into the local branch pr-<pr>. A branch that already exists is left alone unless it is
# exactly the pull request's head: it may hold work of yours.
git fetch -q "$remote" "pull/$pr/head" || { echo "cannot fetch pull/$pr/head from $remote" >&2; exit 5; }
head_sha="$(git rev-parse FETCH_HEAD)"
branch="pr-$pr"
if git rev-parse --verify --quiet "$branch" >/dev/null; then
  here="$(git rev-parse "$branch")"
  [ "$here" = "$head_sha" ] || { echo "local branch $branch is at ${here:0:7}, but PR #$pr is at ${head_sha:0:7}. Delete it (git branch -D $branch) if it is only a copy of the pull request, then run this again." >&2; exit 6; }
  echo "branch $branch already points at PR #$pr"
else
  git branch "$branch" "$head_sha" || { echo "cannot create $branch" >&2; exit 6; }
fi
git fetch -q "$remote" "+refs/heads/$base:refs/remotes/$remote/$base" || { echo "cannot fetch the base branch $base from $remote" >&2; exit 6; }
git rev-parse --verify --quiet "$remote/$base" >/dev/null || { echo "no branch $remote/$base after the fetch" >&2; exit 6; }

task="$(bash "$dir/scripts/new-task.sh" "$slug" --code "$branch")" || exit $?
if [ -n "$notes" ]; then node "$dir/scripts/pr-brief.cjs" "$task" "$pr" --notes "$notes"; else node "$dir/scripts/pr-brief.cjs" "$task" "$pr"; fi || exit $?
echo "task $task, branch qwen/$task from $branch (PR #$pr, base $remote/$base)"
echo "read the brief: .local/qwen/tasks/$task/prompt.md — tasks/NEXT.md points at it; launch with run.sh"