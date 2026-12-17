#!/usr/bin/env bash
# End-to-end test of scripts/pr-task.sh: what it refuses, what a refusal leaves behind, what a
# failure after the first thing is created says, and what an accepted pull request writes.
#
#   bash tests/pr-task-e2e.sh
#
# It needs bash, git and node, and nothing else: no network, no GitHub account, no real pull request
# and no real repository. It builds a throwaway project repository and a throwaway origin under
# tests/tmp/ from the scripts sitting next to this file, fakes `gh` with tests/fake-gh.cjs (loaded
# into the scripts' node processes with NODE_OPTIONS --require; tests/bin/gh is only there so that
# pr-task.sh finds a `gh` on PATH), and removes tests/tmp/ when it is done. It never touches the
# repository it lives in, or any other.
#
# The sandbox is laid out the way the setup is installed (README, "Add `.local/` to your
# `.gitignore`"): the project repository ignores `.local/`, and the setup inside it is its own clone,
# with its own `.git` and its own tracked tasks/NEXT.md. That is what makes the leftovers of a run
# land in two repositories — the branches in the project repository, tasks/NEXT.md in the setup's —
# which a sandbox with the setup tracked by the project repository cannot show.
#
# Each case starts from a fresh throwaway pair of repositories, so nothing a case leaves behind can
# affect the next one. Exit status 0 means every case behaved as the case says.
set -u
here="$(cd "$(dirname "$0")" && pwd)"   # tests/
qwen="$(cd "$here/.." && pwd)"          # the setup under test
tmp="$here/tmp"
sb="$tmp/sandbox"                       # the throwaway project repository
setup="$sb/.local/qwen"                 # the setup, its own clone inside the project repository
setup_rel="${setup#"$sb/"}"             # ... and the path a message names it by, relative to the project root
src="$tmp/setup"                        # the repository the setup is cloned from
remote="$tmp/remote.git"                # the project repository's throwaway origin
pr_json_file="$tmp/pr-42.json"
notes_file="$tmp/notes.md"
calls_file="$tmp/.gh-calls"
pr=42
task_name="$(date '+%Y-%m-%d')-pr$pr"   # what new-task.sh names it: today's date plus the slug
fails=0

# Every path this test removes, and the one rule about them: it must lie inside tests/tmp/.
removable=("$setup" "$sb" "$src" "$remote")
for p in "${removable[@]}"; do
  case "$p" in "$tmp"/*) ;; *) echo "refusing to remove $p (it is not inside $tmp)"; exit 1 ;; esac
done

# pr-task.sh refuses a PROJECT.pr that is not filled in, and every case here has to get past that
# refusal, so say so instead of failing thirteen cases with the same message.
if ! msg="$(node "$qwen/scripts/pr-brief.cjs" --check 2>&1)"; then
  echo "the setup's PROJECT.pr is not filled in, so pr-task.sh refuses every case of this test:"
  printf '%s\n' "$msg" | sed 's/^/  | /'
  echo "Fill it in (INSTALL.md, S2) and run this test again."
  exit 1
fi
clean() {
  for p in "${removable[@]}"; do
    case "$p" in "$tmp"/*) ;; *) echo "refusing to remove $p (it is not inside $tmp)"; exit 1 ;; esac
    [ -e "$p" ] && rm -rf "$p"
  done
}
clean
mkdir -p "$tmp"
printf 'Settle the index name before the review.\n' > "$notes_file"
chmod +x "$here/bin/gh" 2>/dev/null

# The pull request the fake gh answers with. pr_json [base] [login] [url]
pr_json() {
  cat <<EOF
{"number":42,"title":"Add a pgvector adapter","url":"${3:-https://example.invalid/o/r/pull/42}","state":"OPEN","isDraft":false,
"author":{"login":"${2:-alice}"},"baseRefName":"${1:-main}","headRefName":"pgvector","headRepositoryOwner":{"login":"alice"},
"headRepository":{"nameWithOwner":"alice/r"},"isCrossRepository":true,"closingIssuesReferences":[]}
EOF
}

# The setup as its own repository, so that it can be cloned into the project repository the way the
# install does it (INSTALL.md, S1).
build_setup() {
  mkdir -p "$src/tasks"
  cp -r "$qwen/scripts" "$src/scripts"
  # The setup's own .gitignore rules for a task folder, so that a case can leave one behind without
  # dirtying its tree, and a tracked NEXT.md, so that the run's change to it is visible to git — in
  # the repository the file lives in, which is the setup's.
  printf 'tasks/*/\ntasks/*.txt\n' > "$src/.gitignore"
  printf '# Next task\n\n(none yet)\n' > "$src/tasks/NEXT.md"
  git -c init.defaultBranch=main -C "$src" init -q 2>/dev/null
  git -C "$src" -c user.email=t@example.invalid -c user.name=test add -A 2>/dev/null
  git -C "$src" -c user.email=t@example.invalid -c user.name=test -c commit.gpgsign=false \
    commit -q -m "the setup under test" 2>/dev/null
}

new_sandbox() {
  clean
  build_setup
  # The project repository, which ignores the setup's folder exactly as the install tells you to
  # (README, "Add `.local/` to your `.gitignore`"), and then the setup cloned inside it.
  mkdir -p "$sb"
  printf '.local/\n' > "$sb/.gitignore"
  git -c init.defaultBranch=main -C "$sb" init -q 2>/dev/null
  git -C "$sb" -c user.email=t@example.invalid -c user.name=test add -A 2>/dev/null
  git -C "$sb" -c user.email=t@example.invalid -c user.name=test -c commit.gpgsign=false \
    commit -q -m "the project" 2>/dev/null
  git clone -q "$src" "$setup" 2>/dev/null
  git init -q --bare "$remote" 2>/dev/null
  git -C "$sb" remote add origin "$remote"
  git -C "$sb" push -q origin HEAD:refs/heads/main 2>/dev/null
  git -C "$sb" push -q origin HEAD:refs/pull/$pr/head 2>/dev/null
}

# Everything a run could change, in a form two runs can be compared with: the project repository and
# the setup's own repository, because a run writes a branch into the first and NEXT.md into the
# second. FETCH_HEAD is left out on purpose: every fetch writes it, refused ones included, and nothing
# reads it after the run.
snap() {
  { git -C "$sb" status --porcelain
    echo "-- project refs"; git -C "$sb" for-each-ref --format='%(refname) %(objectname)'
    echo "-- HEAD"; git -C "$sb" rev-parse --abbrev-ref HEAD
    echo "-- setup status"; git -C "$setup" status --porcelain
    echo "-- setup refs"; git -C "$setup" for-each-ref --format='%(refname) %(objectname)'
    echo "-- tasks"; ls "$setup/tasks" 2>/dev/null || echo "(none)"
    echo "-- NEXT.md"; git -C "$setup" hash-object "$setup/tasks/NEXT.md" 2>/dev/null || echo "(none)"
    echo "-- origin refs"; git -C "$remote" for-each-ref --format='%(refname)'
  } 2>&1
}

# PREP is evaluated in the fresh sandbox before the run, for the cases whose state has to be set up.
case_run() {   # case_run <fixture: the PR JSON, or "fail"> <expected exit> <args...>
  local fixture="$1" expect="$2"; shift 2
  local before after out code
  new_sandbox
  [ -n "${PREP:-}" ] && eval "$PREP"
  before="$(snap)"
  out="$(FAKE_PR="$fixture" bash "$sb/.local/qwen/scripts/pr-task.sh" "$@" 2>&1)"; code=$?
  after="$(snap)"
  PREP=""
  printf '%s\n' "$out" | grep -v '^\[fake gh\]' | sed 's/^/  | /'
  [ "$code" = "$expect" ] || { echo "  FAIL: exit $code, expected $expect"; fails=$((fails + 1)); }
  if [ "$before" = "$after" ]; then
    echo "  state: unchanged — no branch in either repository, no task folder, no change to NEXT.md, no change on origin"
  else
    echo "  FAIL: the run changed something although it was refused:"
    diff <(printf '%s\n' "$before") <(printf '%s\n' "$after") | sed 's/^/    /'
    fails=$((fails + 1))
  fi
  printf '  exit=%d\n' "$code"
}

# The message of a failure must name exactly what the run made — nothing of what it made is left
# out, and nothing it did not make is claimed. Comma-separated fragments, each of them the part of a
# leftover line that only that line has (so that the run's own "branch pr-42 already points at ..."
# is not mistaken for a claim).
check_message() {   # check_message <output> <must name> <must not name>
  local out="$1" s old_ifs="$IFS"
  IFS=','
  for s in $2; do
    printf '%s\n' "$out" | grep -qF -- "$s" || { echo "  FAIL: the message does not name what it left: $s"; fails=$((fails + 1)); }
  done
  for s in $3; do
    printf '%s\n' "$out" | grep -qF -- "$s" && { echo "  FAIL: the message names what this run did not make: $s"; fails=$((fails + 1)); }
  done
  IFS="$old_ifs"
  # The two sentences of the old message contradicted each other; one of them must be there and only
  # one, and "nothing is left" must not sit next to a list.
  local has_list=no has_none=no
  printf '%s\n' "$out" | grep -qF "Left behind by this run:" && has_list=yes
  printf '%s\n' "$out" | grep -qF "Nothing of this run's is left" && has_none=yes
  if [ "$has_list" = yes ] && [ "$has_none" = yes ]; then
    echo "  FAIL: the message says both that nothing is left and that something is"; fails=$((fails + 1))
  fi
  if [ "$has_list" = no ] && [ "$has_none" = no ]; then
    echo "  FAIL: the message says neither what was left nor that nothing was"; fails=$((fails + 1))
  fi
}

export NODE_OPTIONS="--require $(
  hook="$(cd "$here" && pwd)/fake-gh.cjs"
  command -v cygpath >/dev/null 2>&1 && hook="$(cygpath -m "$hook")"
  printf '%s' "$hook"
)"
export PATH="$here/bin:$PATH"

echo "### the refusals — each must exit with its code and leave both repositories as they were"

echo
echo "=== the base branch holds characters the brief cannot show safely"
case_run "$(pr_json 'main`; git push --force; x')" 5 "$pr"

echo
echo "=== the author login is outside GitHub's own charset"
case_run "$(pr_json main 'ali ce')" 5 "$pr"

echo
echo "=== the pull request URL holds whitespace"
case_run "$(pr_json main alice 'https://example.invalid/o r/42')" 5 "$pr"

echo
echo "=== gh cannot read the pull request"
case_run "fail" 5 "$pr"

echo
echo "=== the base branch is not in the remote"
case_run "$(pr_json nosuchbranch)" 6 "$pr"

echo
echo "=== the notes file holds nothing"
printf '   \n' > "$tmp/blank-notes.md"
case_run "$(pr_json)" 2 "$pr" --notes "$tmp/blank-notes.md"

echo
echo "=== the notes file does not exist"
case_run "$(pr_json)" 2 "$pr" --notes "$tmp/no-such-notes.md"

echo
echo "=== the task folder is already there"
PREP='mkdir -p "$sb/.local/qwen/tasks/'"$task_name"'"' case_run "$(pr_json)" 2 "$pr"

echo
echo "=== the task branch is already there"
PREP='git -C "$sb" branch "qwen/'"$task_name"'" main' case_run "$(pr_json)" 2 "$pr"

echo
echo "=== the task branch is already there, and pr-42 was already there too — the case that used to
    leave pr-42 behind and then say the repository was as it was"
PREP='git -C "$sb" fetch -q origin "pull/'"$pr"'/head" && git -C "$sb" branch "pr-'$pr'" FETCH_HEAD && git -C "$sb" branch "qwen/'"$task_name"'" main' \
  case_run "$(pr_json)" 2 "$pr"

echo
echo "=== pr-42 is a branch of mine, at another commit"
PREP='git -C "$sb" switch -q --detach && git -C "$sb" -c user.email=t@example.invalid -c user.name=test -c commit.gpgsign=false commit -q --allow-empty -m "my own commit" && git -C "$sb" branch pr-42 HEAD && git -C "$sb" switch -q main' \
  case_run "$(pr_json)" 6 "$pr"

echo
echo "=== the working tree is not clean"
PREP='echo scratch > "$sb/scratch.txt"' case_run "$(pr_json)" 6 "$pr"

echo
echo "=== another run holds the lock"
PREP='mkdir -p "$sb/.local/qwen/.lock" && echo $$ > "$sb/.local/qwen/.lock/pid" && echo "another task" > "$sb/.local/qwen/.lock/task"' \
  case_run "$(pr_json)" 3 "$pr"

echo
echo "### the refusal of new-task.sh, which pr-task.sh calls twice, and which its own arguments cannot reach"

echo
echo "=== new-task.sh is given --check as the base of --code, so --check is taken for a branch name"
new_sandbox
before="$(snap)"
out="$(bash "$setup/scripts/new-task.sh" "pr$pr" --code --check 2>&1)"; code=$?
after="$(snap)"
printf '%s\n' "$out" | sed 's/^/  | /'
[ "$code" = 2 ] || { echo "  FAIL: exit $code, expected 2"; fails=$((fails + 1)); }
# Both the refusal and the accident it replaces exit 2, so the exit code alone does not tell them
# apart: the message has to say that the base is not a branch name, not "unknown base".
printf '%s\n' "$out" | grep -qF -- "--check is not a branch name" \
  || { echo "  FAIL: the message does not say that --check is not a branch name"; fails=$((fails + 1)); }
if [ "$before" = "$after" ]; then
  echo "  state: unchanged — no branch, no task folder, no change to NEXT.md"
else
  echo "  FAIL: the refusal changed something:"
  diff <(printf '%s\n' "$before") <(printf '%s\n' "$after") | sed 's/^/    /'
  fails=$((fails + 1))
fi
echo "  exit=$code"

echo
echo "### the failures that cannot be refused — the message must name exactly what was left"

echo
echo "=== creating pr-42 itself fails, so there is nothing of this run's to name"
new_sandbox
# A stale lock file where the branch would be written makes `git branch pr-42 <sha>` fail with exit
# 128 and leaves the repository untouched, which is what a failure to make the first thing of the run
# looks like from here: no branch, no task folder and NEXT.md as it was.
mkdir -p "$sb/.git/refs/heads" && : > "$sb/.git/refs/heads/pr-$pr.lock"
before="$(snap)"
out="$(FAKE_PR="$(pr_json)" bash "$sb/.local/qwen/scripts/pr-task.sh" "$pr" 2>&1)"; code=$?
after="$(snap)"
printf '%s\n' "$out" | grep -v '^\[fake gh\]' | sed 's/^/  | /'
[ "$code" = 6 ] || { echo "  FAIL: exit $code, expected 6"; fails=$((fails + 1)); }
check_message "$out" "Nothing of this run's is left" "git branch -D,task folder,$setup_rel/tasks/NEXT.md"
if [ "$before" = "$after" ]; then
  echo "  state: unchanged — no branch, no task folder, no change to NEXT.md, no change on origin"
else
  echo "  FAIL: the failed run changed something:"
  diff <(printf '%s\n' "$before") <(printf '%s\n' "$after") | sed 's/^/    /'
  fails=$((fails + 1))
fi
echo "  exit=$code"

echo
echo "=== gh drops out while the brief is written, and this run made pr-42"
new_sandbox
echo 0 > "$calls_file"
out="$(FAKE_PR="$(pr_json)" FAKE_GH_FAIL_AFTER=1 FAKE_GH_FAIL_AFTER_FILE="$calls_file" \
  bash "$sb/.local/qwen/scripts/pr-task.sh" "$pr" 2>&1)"; code=$?
printf '%s\n' "$out" | sed 's/^/  | /'
check_message "$out" "git branch -D pr-$pr,git branch -D qwen/$task_name,task folder .local/qwen/tasks/$task_name,$setup_rel/tasks/NEXT.md,git -C $setup_rel restore tasks/NEXT.md" ""
[ "$code" != 0 ] || { echo "  FAIL: exit 0"; fails=$((fails + 1)); }
echo "  (the cleanup it printed, run here in the throwaway repositories:)"
git -C "$sb" switch -q main 2>/dev/null
git -C "$sb" branch -D "pr-$pr" "qwen/$task_name" 2>&1 | sed 's/^/  | /'
case "$setup/tasks/$task_name" in "$tmp"/*) rm -rf "$setup/tasks/$task_name" ;; *) echo "refusing to remove $setup/tasks/$task_name" ;; esac
git -C "$setup" checkout -q -- tasks/NEXT.md 2>/dev/null
echo "  after the cleanup: project repository $(git -C "$sb" status --porcelain | wc -l) changed path(s): $(git -C "$sb" status --porcelain | tr '\n' ' ')"
echo "  after the cleanup: setup $(git -C "$setup" status --porcelain | wc -l) changed path(s): $(git -C "$setup" status --porcelain | tr '\n' ' ')"
echo "  branches: $(git -C "$sb" branch --list | tr '\n' ' ')"

echo
echo "=== gh drops out while the brief is written, but pr-42 was already there and is not this run's"
new_sandbox
git -C "$sb" fetch -q origin "pull/$pr/head" && git -C "$sb" branch "pr-$pr" FETCH_HEAD
before_branches="$(git -C "$sb" branch --list --format='%(refname:short)' | tr '\n' ' ')"
echo 0 > "$calls_file"
out="$(FAKE_PR="$(pr_json)" FAKE_GH_FAIL_AFTER=1 FAKE_GH_FAIL_AFTER_FILE="$calls_file" \
  bash "$sb/.local/qwen/scripts/pr-task.sh" "$pr" 2>&1)"; code=$?
printf '%s\n' "$out" | sed 's/^/  | /'
# pr-42 was there before the run and is not this run's: the message must not claim it, and must name
# the three things new-task.sh made.
check_message "$out" "git branch -D qwen/$task_name,task folder .local/qwen/tasks/$task_name,$setup_rel/tasks/NEXT.md,git -C $setup_rel restore tasks/NEXT.md" "git branch -D pr-$pr"
echo "  branches before the run: $before_branches"
echo "  branches after the run:  $(git -C "$sb" branch --list --format='%(refname:short)' | tr '\n' ' ')"

echo
echo "### an accepted pull request — the task it makes"
new_sandbox
out="$(FAKE_PR="$(pr_json)" bash "$sb/.local/qwen/scripts/pr-task.sh" "$pr" --notes "$notes_file" 2>&1)"; code=$?
printf '%s\n' "$out" | grep -v '^\[fake gh\]' | sed 's/^/  | /'
[ "$code" = 0 ] || { echo "  FAIL: exit $code"; fails=$((fails + 1)); }
head_branch="$(git -C "$sb" rev-parse --abbrev-ref HEAD)"
[ "$head_branch" = "qwen/$task_name" ] || { echo "  FAIL: on $head_branch, expected qwen/$task_name"; fails=$((fails + 1)); }
brief="$sb/.local/qwen/tasks/$task_name/prompt.md"
[ -f "$brief" ] || { echo "  FAIL: no brief at $brief"; fails=$((fails + 1)); }
grep -q "TODO" "$brief" 2>/dev/null && { echo "  FAIL: the brief still has a TODO"; fails=$((fails + 1)); }
grep -q "$task_name" "$sb/.local/qwen/tasks/NEXT.md" || { echo "  FAIL: NEXT.md does not point at the task"; fails=$((fails + 1)); }
echo "  branch: $head_branch; brief: $(wc -l < "$brief" 2>/dev/null) lines, $(grep -c '^- \*\*C' "$brief" 2>/dev/null) checklist items"
printf '  | %s\n' "$(head -1 "$brief" 2>/dev/null)"
printf '  | %s\n' "$(grep -m1 '^The CHANGELOG entry' "$brief" 2>/dev/null)"
printf '  | %s\n' "$(grep -m1 '^## Maintainer' "$brief" 2>/dev/null)"
printf '  | %s\n' "$(grep -A2 -m1 '^## Maintainer' "$brief" 2>/dev/null | tail -1)"

# KEEP_TMP=1 leaves the last sandbox in place, to look at what a run wrote; without it nothing is
# left, and `clean` used to run before this test, so the option did nothing.
if [ "${KEEP_TMP:-0}" = 1 ]; then echo "tests/tmp/ kept (KEEP_TMP=1)"; else clean; echo "tests/tmp/ removed"; fi
printf '\nfailures: %d\n' "$fails"
[ "$fails" = 0 ]
