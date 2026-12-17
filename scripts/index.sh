#!/usr/bin/env bash
# Usage: index.sh
# Rebuilds .local/qwen/INDEX.md: one row per task, and every task's evaluation.md (via score.cjs).
# Numbers come from files the scripts wrote: status.txt (run.sh), effort.txt (effort.cjs),
# checks.txt (checks.cjs), check-cost.txt (check-cost.cjs), opus-cost.txt (opus-cost.cjs, run here first),
# score.json -> score.cjs, report-check.json -> report-check.cjs -> check.txt (the report accuracy; its
# verdict is validated here).
# The last section, the token gain, is built by scripts/token-gain.cjs from the same files: what moved to
# the local model under the assumptions the section prints, and the quality of that work.
set -u
dir="$(cd "$(dirname "$0")/.." && pwd)"   # .local/qwen
node - "$dir" > "$dir/INDEX.md.tmp" <<'EOF'
const fs=require("fs"),path=require("path"),root=process.argv[2],dir=path.join(root,"tasks"),score=require(path.join(root,"scripts","score.cjs")),gain=require(path.join(root,"scripts","token-gain.cjs")),{kv,REPORT_VERDICTS,OLD_VERDICTS}=require(path.join(root,"scripts","lib.cjs"));
const effort=require(path.join(root,"scripts","effort.cjs")),activity=require(path.join(root,"scripts","activity.cjs"));
// Re-measure every task whose effort.txt / activity.txt is missing or older than its script (a failure keeps the old file and writes effort.err / activity.err).
for(const d of fs.readdirSync(dir,{withFileTypes:true}))if(d.isDirectory()){const p=path.join(dir,d.name);try{effort.refresh(p)}catch(err){console.error("index.sh: effort "+d.name+": "+err.message)}try{activity.refresh(p)}catch(err){console.error("index.sh: activity "+d.name+": "+err.message)}}
const k=n=>n==null||n===""?"-":n==="unknown"?"unknown":(+n>=1000?Math.round(+n/1000)+"k":n);
const esc=s=>String(s).replace(/\|/g,"/");
const issues=v=>["critical","major","minor"].filter(x=>+v[x]>0).map(x=>v[x]+" "+x).join(", ");
let opusErr="";try{require(path.join(root,"scripts","opus-cost.cjs")).main()}catch(err){opusErr=err.message;console.error("index.sh: opus-cost.cjs failed: "+err.message)}
const dur=sec=>sec==null||sec===""?"-":+sec>=60?Math.round(+sec/60)+" min":sec+" s";
const opus=o=>/^\d+$/.test(o.calls||"")?`${o.calls} · ${k(o.tokens_read)} / ${k(o.tokens_written)} · ${k(o.avg_context)} · ${dur(o.model_seconds)}`:"-";
const rows=fs.readdirSync(dir,{withFileTypes:true}).filter(d=>d.isDirectory()).map(d=>d.name).sort().reverse().map((t,i,all)=>{
  const p=path.join(dir,t),s=kv(path.join(p,"status.txt")),e=kv(path.join(p,"effort.txt")),ch=kv(path.join(p,"checks.txt")),v=kv(path.join(p,"check.txt")),cc=kv(path.join(p,"check-cost.txt")),oc=kv(path.join(p,"opus-cost.txt")),info=kv(path.join(p,"task.txt")),a=kv(path.join(p,"activity.txt"));
  let title="-";try{title=esc((fs.readFileSync(path.join(p,"prompt.md"),"utf8").match(/^# (.*)$/m)||[,"-"])[1].trim())}catch{}
  let sc={total:"-",codeDefects:"-",confidence:"-"},link=false;
  if(fs.existsSync(path.join(p,"score.json"))){link=true;try{const c=score.render(p);sc=c.errors.length?{total:"⚠ not accepted",codeDefects:"-",confidence:"-"}:{...c,total:c.total+(c.scoredWeight<100?" (scaled)":"")}}catch(err){sc={total:"⚠ "+esc(err.message),acceptance:"-",confidence:"-"}}}
  const time=s.seconds?(s.seconds>=60?Math.round(s.seconds/60)+" min":s.seconds+" s"):"-";
  const cache=s.input_tokens>0?Math.round(100*s.cached_tokens/s.input_tokens)+"%":"-";
  const v2=Number(e.version)>=2,old=e.commits!==undefined&&!v2?" ⚠ old method":"";
  const elsewhere=v2&&+e.commits===0&&+a.files_edited_outside>0?` ⚠ edited ${a.files_edited_outside} files in another repository; its commits are not measured`:"";
  const commits=e.commits===undefined?"-":elsewhere?"?"+elsewhere:v2?`${e.commits}`+(+e.setup_commits?` (${e.setup_commits} in the setup repo)`:"")+(+e.merges?` + ${e.merges} merge${+e.merges>1?"s":""}`:""):`${e.commits}${old}`;
  const lines=e.commits===undefined?"-":`+${e.lines_added} / −${e.lines_deleted} / ~${e.lines_modified} (${e.files} files)${old}`;
  const merge=!v2?"-":+e.merges?(e.merge_files==="unknown"?"unknown (git < 2.36)":`${e.merge_files} · +${e.merge_insertions} / −${e.merge_deletions}`):"-";
  const tok=a.output_tokens!==undefined?`${k(a.input_tokens)} / ${k(a.output_tokens)} (${k(a.thoughts_tokens)})`:`${k(s.input_tokens)} / ${k(s.output_tokens)}`;
  const files=a.files_read!==undefined?`${a.files_read} / ${a.files_edited}`:"-";
  const written=a.lines_written_added!==undefined&&a.lines_written_added!=="unknown"?`+${a.lines_written_added} / −${a.lines_written_removed}`:s.qwen_lines_added&&s.qwen_lines_added!=="unknown"?`+${s.qwen_lines_added} / −${s.qwen_lines_removed}`:"-";
  const tests=ch.tests_total?`${ch.tests_pass} / ${ch.tests_total}`+(ch.typecheck==="pass"&&ch.typecheck_test==="pass"?"":" ⚠ typecheck"):"-";
  const type=(info.mode||"?")+(info.mode==="review"&&s.repo_changed==="yes"?" ⚠ changed the repo":"");
  const verdict=!v.verdict?"-":REPORT_VERDICTS.includes(v.verdict)?v.verdict+(issues(v)?` (${issues(v)})`:""):OLD_VERDICTS.includes(v.verdict)?v.verdict+" (old scale)":"⚠ "+esc(v.verdict);
  const ccOk=["calls","tokens_read","cache_read_tokens","tokens_written"].every(f=>/^\d+$/.test(cc[f]||""));
  const ctok=ccOk?`${cc.calls} · ${k(cc.tokens_read)} / ${k(cc.tokens_written)} · ${cc.tokens_read>0?Math.round(100*cc.cache_read_tokens/cc.tokens_read)+"%":"-"}`
    :Object.keys(cc).length?"⚠ bad check-cost.txt":v.verdict?"⚠ run check-cost.cjs":"-";
  const prev=fs.existsSync(path.join(p,"previous-runs"))?` (+${fs.readdirSync(path.join(p,"previous-runs")).length} earlier)`:"";
  return `| ${all.length-i} | ${t}${prev} | ${title} | ${type} | ${s.reason||"not run"} | ${s.report||"-"} | ${time} | ${k(s.requests)} | ${tok} | ${cache} | ${s.tool_calls&&s.tool_calls!=="unknown"?s.tool_fails+" / "+s.tool_calls:k(s.tool_calls)} | ${files} | ${written} | ${commits} | ${lines} | ${merge} | ${tests} | ${link?`[${sc.total}](tasks/${encodeURI(t)}/evaluation.md)`:sc.total} | ${sc.codeDefects} | ${sc.confidence} | ${verdict} | ${ctok} | ${/^\d+$/.test(oc.calls||"")?opus(oc):opusErr?"⚠ opus-cost.cjs failed":"-"} |`;
});
console.log(["# Qwen tasks","","Generated by scripts/index.sh; do not edit by hand. Every number comes from a script (see the bottom).","",
"| # | Task | Goal | Type | How the run ended | Report | Duration | Model calls | Tokens read / written (of which thinking) | Cache reuse | Tool calls failed / total | Files read / edited by Qwen's tools | Lines written by Qwen's tools +added / −removed | Qwen's commits | Lines in Qwen's commits +added / −deleted / ~modified (files) | Conflict resolution in Qwen's merges: files · lines +/− | Tests passed / total | Code review score (/100) | Defects found in code review | Code review confidence | Report accuracy | Check cost: model calls · tokens read / written · cache reuse | Orchestration (Opus): model calls · tokens read / written · average context · model time |",
"|---:|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|",...rows,"",
"## Columns","",
"- **#:** the row number, counted from the bottom row (1) upwards, so the top row shows how many tasks there are; the Per task table below uses the same numbers. Rows are in task-folder order: newest date first, tasks of the same day in reverse alphabetical order.",
"- **Task / Goal:** the task folder and the title on the first line of its brief. \"(+N earlier)\": the task was re-run; older runs are in its `previous-runs/` folder.",
"- **Type:** `code` (Qwen changes code on its own branch) or `review` (read-only; ⚠ if it changed the repo anyway); `?` = the task has no `task.txt`.",
"- **How the run ended:** `finished` = Qwen stopped by itself; `turn limit` = it hit a step limit set in Qwen Code's own settings (run.sh sets none); `error (see run.log)` = Qwen Code stopped with an error.",
"- **Report:** Qwen's report. `complete` = finished; `partial` = cut off; `missing` = never written.",
"- **Duration:** how long Qwen worked.",
"- **Model calls:** how many requests Qwen sent to the model. `unknown`: Qwen Code wrote no usage record for the run.",
"- **Tokens read / written (of which thinking):** text the model read / produced (k = thousand), from Qwen Code's usage record (activity.cjs). Thinking is the reasoning part of what it produced, already inside the written number, not on top of it: the provider's count, or Qwen Code's estimate when the provider sends none.",
"- **Cache reuse:** share of the read text served from the cache (higher = faster and cheaper).",
"- **Tool calls failed / total:** tools Qwen used (reading files, running commands): how many failed / how many in total.",
"- **Files read / edited by Qwen's tools:** distinct files Qwen opened with its read tools / changed with its edit and write tools, from the run's transcript (activity.cjs). The task's own folder (brief, report, review text) and tasks/NEXT.md are left out; reads through shell commands (cat, grep) cannot be tied to a file and are not in it, nor are files a script it ran generated.",
"- **Lines written by Qwen's tools:** Qwen Code's own count of the lines its edit and write tools added / removed during the run, its report included, rewritten lines each time they were written (activity.cjs, usage record).",
"- **Qwen's commits:** the commits Qwen itself made during the run (effort.cjs): on its branch's first-parent line between the heads before and after the run, committed while it ran, and in the setup's own repository the commits with Qwen's trailer. Commits that reached its branch through a merge (the base branch, a contributor's) are not Qwen's and are not counted. \"+ N merges\": the merges Qwen made. \"? ⚠ edited N files in another repository\": the task worked in a repository other than this one and the setup's, where its commits cannot be measured.",
"- **Lines in Qwen's commits:** counted by git over Qwen's own commits (merges apart), each against its parent and summed: lines added, deleted and modified, and the number of distinct files. \"⚠ old method\": the task's commits are gone, so it still shows the old net change of the whole branch, which included merged-in work.",
"- **Conflict resolution in Qwen's merges:** what Qwen's merge commits hold that git's automatic merge would not have (git show --remerge-diff, git 2.36+): the files and lines Qwen wrote or chose while resolving conflicts. 0 for a merge git did by itself; - when Qwen made no merge.",
"- **Tests passed / total:** the tests checks.cjs ran itself; ⚠ when a type check failed.",
"- **Code review: score, defects, confidence.** The next three columns come from one code review: the checker's judgements with evidence in score.json, computed by score.cjs by docs/RUBRIC.md. Code tasks only (review tasks show -).",
"- **Code review score (/100):** how well the code meets the brief and the rules, the weighted sum of six dimensions: plan adherence 30, functional correctness 25, integration and regression 15, code quality 15, testing and validation 10, scope control 5. Click it for the task's evaluation.md (details: plan, criteria, defects, effort). \"(scaled)\": some dimensions could not be scored. \"⚠ not accepted\": score.json broke a rule; evaluation.md lists why.",
"- **Defects found in code review:** the worst defect the checker found in Qwen's work and counted against it (docs/RUBRIC.md), with the counts in brackets: `NONE`, `MINOR`, `MAJOR` or `CRITICAL`. It is not a merge decision (that is yours) and not taken from the score: one major defect gives `MAJOR` whatever the score. Defects are not only bugs: missing tests, missing docs, scope or convention breaks count too (the rubric's 20 criteria).",
"- **Code review confidence:** how far the code review score and its defects rest on verified evidence (not the report accuracy, which is a separate check). High: everything verified. Medium: some criterion unverified. Low: the main behaviour (F1) unverified, or the checks failed and the failure was not blamed on Qwen.",
"- **Report accuracy:** whether Qwen's report tells what really happened; it says nothing about the code, which the score measures. Sonnet lists each wrong statement in the report with a quote, evidence and a size, and report-check.cjs computes the verdict from the counts: `ACCURATE` = none; `MINOR MISTAKES` = only minor ones, at most 3 (a wrong detail that changes no conclusion, e.g. a line number); `SIGNIFICANT MISTAKES` = at least one major (a statement that leads the reader to a wrong conclusion, e.g. \"nothing else does X\" while something does) or more than 3 minor; `FALSE RESULTS` = at least one critical (a result that did not happen: tests, type checks or eval said to pass, a step said to be done). The counts are in brackets. `(old scale)`: checked before 2026-12-13, when Sonnet chose TRUSTED / TRUSTED WITH NOTES / NOT TRUSTED itself and any false statement, however small, meant NOT TRUSTED.",
"- **Check cost:** what the checking agent (Sonnet) used, summed over all its model calls by check-cost.cjs from its transcript: model calls · tokens read / written · cache reuse, defined as for Qwen. Tokens read count the whole context of every call, so they grow with the number of calls.",
"- **Orchestration (Opus):** what the orchestrating Claude session used for this task (brief, launch, reading the diff, check.txt, summary, re-runs), summed by opus-cost.cjs from Claude Code's session transcripts. A turn (from one prompt to the next) counts for a task when its tool calls act on it — a write into its folder, a setup script run on it, or its checking agent launched — and not when they only name it, so later work that mentions a finished task is not charged to it. A follow-up task gets the turns that also act on its base task. A turn that writes any file of this setup outside tasks/ counts as infrastructure. Average context = tokens read per call: it grows with the session's length, so the same task costs more in a long session. Model time = time the model spent answering, not waiting for Qwen or the user.","",
...gain.section(dir)].join("\n"));
EOF
mv "$dir/INDEX.md.tmp" "$dir/INDEX.md"
echo "$dir/INDEX.md"
