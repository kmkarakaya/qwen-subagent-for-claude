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
#   Nothing about the pull request is written before the pull request has been accepted: every
#   refusal of its data (the base branch, the author, the URL, PROJECT.pr, the notes file) happens in
#   pr-brief.cjs --check, which this script runs first, so a refused pull request leaves no branch,
#   no task folder and no change to tasks/NEXT.md. Only after the base branch is there does this
#   script create anything, and a failure from there on says what it left behind and how to remove it.
#   Exit codes: 2 usage, 3 another run holds the lock, 4 gh is missing, 5 the pull request could not
#   be read or its data was refused, 6 the repository is not ready (a dirty tree, a pr-<pr> branch
#   that differs, no base), 1 a failure after the first thing was created.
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
# rest of the work happens), so its path is made absolute here. Whether it can be read and is not
# empty is one rule, in pr-brief.cjs, which --check below applies before anything is created.
if [ -n "$notes" ]; then
  ndir="$(cd "$(dirname "$notes")" 2>/dev/null && pwd)" || ndir=""
  [ -n "$ndir" ] && notes="$ndir/$(basename "$notes")"
fi

dir="$(cd "$(dirname "$0")/.." && pwd)"   # .local/qwen
repo="$(cd "$dir/../.." && pwd)"
command -v gh >/dev/null 2>&1 || { echo "gh (the GitHub CLI) is not on PATH; pr-task.sh reads the pull request with it. Install gh, or create the task with new-task.sh and write the brief by hand." >&2; exit 4; }
lock="$dir/.lock"
if [ -d "$lock" ] && ! kill -0 "$(cat "$lock/pid" 2>/dev/null || echo 0)" 2>/dev/null; then rm -rf "$lock"; fi
[ -d "$lock" ] && { echo "another qwen task is running: $(cat "$lock/task" 2>/dev/null)" >&2; exit 3; }

# Every refusal of the pull request's own data lives in pr-brief.cjs and runs here, before the first
# thing is created: PROJECT.pr, the notes file, the base branch, the author login, the URL. It prints
# the pull request, so the base branch comes from the same read that accepted it.
if [ -n "$notes" ]; then
  prdata="$(node "$dir/scripts/pr-brief.cjs" --check "$pr" --notes "$notes")" || exit $?
else
  prdata="$(node "$dir/scripts/pr-brief.cjs" --check "$pr")" || exit $?
fi
base="$(node -e 'process.stdout.write(JSON.parse(process.argv[1]).baseRefName)' "$prdata")" \
  || { echo "cannot read the base branch of #$pr" >&2; exit 5; }

remote="$(node -e 'process.stdout.write(require(process.argv[1]).PROJECT.remote)' "$dir/scripts/lib.cjs" 2>/dev/null)" \
  || { echo "cannot read PROJECT.remote from scripts/lib.cjs" >&2; exit 2; }
cd "$repo" || exit 1
[ -z "$(git status --porcelain)" ] || { echo "working tree not clean; commit or stash first (new-task.sh needs a clean tree)" >&2; exit 6; }

# The base branch first: a pull request whose base cannot be fetched is refused while nothing has been
# made yet, so it leaves no pr-<pr> branch behind.
git fetch -q "$remote" "+refs/heads/$base:refs/remotes/$remote/$base" || { echo "cannot fetch the base branch $base from $remote" >&2; exit 6; }
git rev-parse --verify --quiet "$remote/$base" >/dev/null || { echo "no branch $remote/$base after the fetch" >&2; exit 6; }

# From here on this script changes the repository, and a failure cannot tidy up after itself: it says
# what this run has made and how to remove it.
made=""; maybe=""
abandon() {   # abandon <exit code> <what went wrong>
  echo "$2" >&2
  if [ -n "$made" ]; then
    echo "Left behind by this run:" >&2
    printf '%s' "$made" >&2
    echo "Remove it by hand, if you want the repository as it was: this script never deletes." >&2
  else
    echo "Nothing of this run's is left; the repository is as it was." >&2
  fi
  if [ -n "$maybe" ]; then
    echo "A failed new-task.sh names no task (it builds the name itself); these match the slug — check them:" >&2
    printf '%s' "$maybe" >&2
  fi
  exit "$1"
}
# What a failed new-task.sh may have made before it stopped. It names the task itself (the date plus
# the slug); this does not rebuild that name, it only reports what matches the slug.
find_made_task() {
  local b d
  while IFS= read -r b; do
    [ -n "$b" ] && maybe="$maybe"'  branch '"$b"'  —  git switch - && git branch -D '"$b"$'\n'
  done < <(git branch --list "qwen/*-$slug" --format='%(refname:short)')
  for d in "$dir/tasks"/*-"$slug"; do
    [ -d "$d" ] && maybe="$maybe"'  task folder '"${d#"$repo/"}"'  —  delete the folder, and check tasks/NEXT.md'$'\n'
  done
}

# The head, into the local branch pr-<pr>. A branch that already exists is left alone unless it is
# exactly the pull request's head: it may hold work of yours.
git fetch -q "$remote" "pull/$pr/head" || { echo "cannot fetch pull/$pr/head from $remote" >&2; exit 5; }
head_sha="$(git rev-parse FETCH_HEAD)" || { echo "cannot read FETCH_HEAD after fetching pull/$pr/head" >&2; exit 5; }
branch="pr-$pr"
if git rev-parse --verify --quiet "$branch" >/dev/null; then
  here="$(git rev-parse "$branch")"
  [ "$here" = "$head_sha" ] || { echo "local branch $branch is at ${here:0:7}, but PR #$pr is at ${head_sha:0:7}. Delete it (git branch -D $branch) if it is only a copy of the pull request, then run this again." >&2; exit 6; }
  echo "branch $branch already points at PR #$pr"
else
  git branch "$branch" "$head_sha" || { echo "cannot create $branch" >&2; exit 6; }
  made="$made"'  branch '"$branch"'  —  git branch -D '"$branch"$'\n'
fi

# new-task.sh makes the task folder, the branch qwen/<task> and points tasks/NEXT.md at it; the brief
# is written after that, so a failure from here leaves a task that has no brief.
task="$(bash "$dir/scripts/new-task.sh" "$slug" --code "$branch")"; code=$?
if [ "$code" != 0 ]; then find_made_task; abandon "$code" "new-task.sh did not create the task"; fi
made="$made"'  branch qwen/'"$task"'  —  it is checked out: git switch - && git branch -D qwen/'"$task"$'\n'
made="$made"'  task folder .local/qwen/tasks/'"$task"'  —  delete the folder (it holds the skeleton prompt.md, no brief)'$'\n'
made="$made"'  tasks/NEXT.md  —  it points at that task: git restore tasks/NEXT.md, then point it at the task you meant'$'\n'

if [ -n "$notes" ]; then node "$dir/scripts/pr-brief.cjs" "$task" "$pr" --notes "$notes"; else node "$dir/scripts/pr-brief.cjs" "$task" "$pr"; fi \
  || abandon 1 "the brief was not written"
echo "task $task, branch qwen/$task from $branch (PR #$pr, base $remote/$base)"
echo "read the brief: .local/qwen/tasks/$task/prompt.md — tasks/NEXT.md points at it; launch with run.sh"