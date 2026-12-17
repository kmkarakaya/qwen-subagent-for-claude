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
#   Nothing is created before the run has been accepted as a whole: the refusals of the pull request's
#   data (the base branch, the author, the URL, PROJECT.pr, the notes file) run in pr-brief.cjs
#   --check, then new-task.sh --check refuses a task name whose folder or qwen/<task> branch is taken
#   and hands back the name this run uses, then a pr-<pr> branch at another commit and an unfetchable
#   base branch are refused. Every one of them happens before the first thing is created, so a refused
#   pull request leaves no branch, no task folder and no change to tasks/NEXT.md. The first thing this
#   script creates is the branch pr-<pr>; a failure from there on measures what is there and says how
#   to remove it, whether or not this run made pr-<pr> itself. Every leftover is measured in the
#   repository it lives in: the branches here, in this repository, and tasks/NEXT.md in the setup's own
#   clone, which the project repository does not track.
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
# Where the setup sits inside the project repository, for the messages below; the whole path when it
# does not sit inside it.
rel="${dir#"$repo/"}"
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

# And the name of the task, with every refusal that goes with it: new-task.sh refuses a task folder
# and a qwen/<task> branch that is already there, and it is the one that names the task (today's date
# plus the slug), so it is asked here and its answer is the name used below. Nothing has been created
# when this runs, so a refusal here leaves nothing behind.
task="$(bash "$dir/scripts/new-task.sh" "$slug" --check)"; code=$?
[ "$code" = 0 ] || exit "$code"

# The pull request's head, read but not kept yet: a fetch writes FETCH_HEAD, which the next fetch
# overwrites, so head_sha is taken here and nowhere else.
git fetch -q "$remote" "pull/$pr/head" || { echo "cannot fetch pull/$pr/head from $remote" >&2; exit 5; }
head_sha="$(git rev-parse FETCH_HEAD)" || { echo "cannot read FETCH_HEAD after fetching pull/$pr/head" >&2; exit 5; }

# A pr-<pr> branch of yours is left alone unless it is exactly the pull request's head: it may hold
# your work, so refusing it here costs nothing.
branch="pr-$pr"
if git rev-parse --verify --quiet "$branch" >/dev/null; then
  here="$(git rev-parse "$branch")"
  [ "$here" = "$head_sha" ] || { echo "local branch $branch is at ${here:0:7}, but PR #$pr is at ${head_sha:0:7}. Delete it (git branch -D $branch) if it is only a copy of the pull request, then run this again." >&2; exit 6; }
  echo "branch $branch already points at PR #$pr"
fi

# The base branch, before the first thing is made: a pull request whose base cannot be fetched leaves
# no pr-<pr> branch behind.
git fetch -q "$remote" "+refs/heads/$base:refs/remotes/$remote/$base" || { echo "cannot fetch the base branch $base from $remote" >&2; exit 6; }
git rev-parse --verify --quiet "$remote/$base" >/dev/null || { echo "no branch $remote/$base after the fetch" >&2; exit 6; }

# From here on this script changes the repository, and a failure cannot tidy up after itself: it
# measures what is there and says how to remove it. new-task.sh stops without saying where it stopped,
# and the --check above proved that its branch and its folder were not here before, so whatever is
# here now is this run's.
made=""
abandon() {   # abandon <exit code> <what went wrong>
  echo "$2" >&2
  if git rev-parse --verify --quiet "qwen/$task" >/dev/null; then
    made="$made"'  branch qwen/'"$task"'  —  it is checked out: git switch - && git branch -D qwen/'"$task"$'\n'
  fi
  if [ -e "$dir/tasks/$task" ]; then
    made="$made"'  task folder .local/qwen/tasks/'"$task"'  —  delete the folder'$'\n'
  fi
  # The branches and the task folder are in this repository, so this repository is where they are
  # measured. NEXT.md is not: the setup is a clone of its own inside the project repository, whose
  # .gitignore excludes .local/, so its status has to be read with -C. The path is given relative to
  # that directory, which makes the same line right whether or not the setup has a .git of its own.
  if [ -n "$(git -C "$dir" status --porcelain -- tasks/NEXT.md)" ]; then
    made="$made"'  '"$rel"'/tasks/NEXT.md  —  it points at that task: git -C '"$rel"' restore tasks/NEXT.md, then point it at the task you meant'$'\n'
  fi
  if [ -n "$made" ]; then
    echo "Left behind by this run:" >&2
    printf '%s' "$made" >&2
    echo "Remove it by hand, if you want the repository as it was: this script never deletes." >&2
  else
    echo "Nothing of this run's is left; the repository is as it was." >&2
  fi
  exit "$1"
}

# The first thing this run creates, unless pr-<pr> was already there and points at the pull request.
if ! git rev-parse --verify --quiet "$branch" >/dev/null; then
  git branch "$branch" "$head_sha" || abandon 6 "cannot create $branch"
  made="$made"'  branch '"$branch"'  —  git branch -D '"$branch"$'\n'
fi

# new-task.sh makes the task folder, the branch qwen/<task> and points tasks/NEXT.md at it; the brief
# is written after that, so a failure from here leaves a task that has no brief.
task="$(bash "$dir/scripts/new-task.sh" "$slug" --code "$branch")"; code=$?
[ "$code" = 0 ] || abandon "$code" "new-task.sh did not create the task"

if [ -n "$notes" ]; then node "$dir/scripts/pr-brief.cjs" "$task" "$pr" --notes "$notes"; else node "$dir/scripts/pr-brief.cjs" "$task" "$pr"; fi \
  || abandon 1 "the brief was not written"
echo "task $task, branch qwen/$task from $branch (PR #$pr, base $remote/$base)"
echo "read the brief: .local/qwen/tasks/$task/prompt.md — tasks/NEXT.md points at it; launch with run.sh"