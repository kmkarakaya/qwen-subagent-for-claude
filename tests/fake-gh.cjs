// Test hook for tests/pr-task-e2e.sh: every `gh` call pr-task.sh and pr-brief.cjs make is answered
// from the environment instead of the network, so the test needs no GitHub account, no pull request
// and no network. It is loaded into the scripts' node processes with NODE_OPTIONS --require.
//   FAKE_PR  the JSON `gh pr view` would print, or the word "fail" to make it fail
//   FAKE_GH_FAIL_AFTER  fail the call *after* the Nth one so far, counting across processes through
//            FAKE_GH_FAIL_AFTER_FILE: a transient gh failure at a later stage, which is what a
//            failure after the first thing was created looks like.
// Nothing else is faked: git, node and the file system are the real ones.
const cp = require("child_process"), fs = require("fs");
const real = cp.execFileSync;
cp.execFileSync = function (cmd, args, opts) {
  if (cmd !== "gh") return real.call(cp, cmd, args, opts);
  process.stderr.write(`[fake gh] gh ${args.join(" ")}\n`);
  if (process.env.FAKE_GH_FAIL_AFTER) {
    const f = process.env.FAKE_GH_FAIL_AFTER_FILE;
    const n = (fs.existsSync(f) ? Number(fs.readFileSync(f, "utf8")) : 0) + 1;
    fs.writeFileSync(f, String(n));
    if (n > Number(process.env.FAKE_GH_FAIL_AFTER)) throw new Error("gh: the connection was reset");
  }
  if (process.env.FAKE_PR === "fail") throw new Error("gh: could not read the pull request");
  if (args[1] === "view") return process.env.FAKE_PR;
  if (args[1] === "list") return "[]";
  throw new Error("fake gh: unhandled call: " + args.join(" "));
};
