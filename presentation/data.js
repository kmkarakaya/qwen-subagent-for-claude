window.QWEN_DATA = {
  "generatedAt": "2026-12-24T15:44:17.479Z",
  "totals": {
    "tasks": 130,
    "scored": 111,
    "withTests": 111,
    "avgScore": 92.87,
    "defects": {
      "NONE": 23,
      "MINOR": 75,
      "MAJOR": 13
    },
    "accuracy": {
      "ACCURATE": 20,
      "MINOR MISTAKES": 61,
      "SIGNIFICANT MISTAKES": 38,
      "FALSE RESULTS": 9
    },
    "testsPassed": 134574,
    "testsTotal": 134575,
    "gainScope": 127,
    "gainScopeOf": 130,
    "tokenGain": {
      "cached": {
        "without": 2735657,
        "with": 425742,
        "pct": 84,
        "local": 2309915
      },
      "newRead": {
        "without": 45546,
        "with": 17129,
        "pct": 62,
        "local": 28417
      },
      "written": {
        "without": 12327,
        "with": 2301,
        "pct": 81,
        "local": 10026
      }
    }
  },
  "assumptions": [
    "Without Qwen the workflow is: Opus plans, Sonnet writes the code, Sonnet reviews it.",
    "Sonnet would solve each task with about the same number of tokens Qwen used. This is not",
    "The Sonnet review after each task happens either way, so it counts on both sides.",
    "Opus planning and orchestration cost the same either way.",
    "Every token Qwen used is then a token that would otherwise have been spent in the cloud, so what the",
    "The quality of the local work is the score (`docs/RUBRIC.md`), the code defects and the report accuracy,"
  ],
  "infra": {
    "scripts": [
      {
        "name": "new-task.sh",
        "stage": "Open",
        "actor": "Opus",
        "who": "Claude (Opus), by hand",
        "when": "Step 1 — the moment you name the job",
        "does": "Creates the dated task folder, its brief and its branch.",
        "byHand": "Make the folder, write the brief from scratch, invent a branch name, dodge a clash with a task already running.",
        "loc": 98
      },
      {
        "name": "pr-task.sh",
        "stage": "Open",
        "actor": "Opus",
        "who": "Claude (Opus), by hand",
        "when": "Whenever a contributor's open pull request needs finishing",
        "does": "Turns somebody else's open pull request into a ready code task.",
        "byHand": "Read the PR, fetch its head, branch it, and retype your review rules every single time.",
        "loc": 147
      },
      {
        "name": "pr-brief.cjs",
        "stage": "Open",
        "actor": "Script",
        "who": "pr-task.sh calls it",
        "when": "Inside pr-task.sh, twice: --check before anything is created, then to write the brief",
        "does": "Writes that brief with the PR's text as quoted data, never as instructions.",
        "byHand": "Paste a stranger's PR text into a brief and hope it does not steer the model.",
        "loc": 193
      },
      {
        "name": "run.sh",
        "stage": "Run",
        "actor": "Script",
        "who": "Claude (Opus), in the background",
        "when": "Step 3 — right after the brief is written",
        "does": "Launches Qwen Code headless with no turn cap and no time cap; records git before and after.",
        "byHand": "Start the CLI, keep the transcript, snapshot git, then work out what the run actually changed.",
        "loc": 102
      },
      {
        "name": "stall-watch.sh",
        "stage": "Run",
        "actor": "Script",
        "who": "Claude (Opus), in the background",
        "when": "Seconds after run.sh, and it lives as long as the run",
        "does": "Marks a run STALLED when its transcript has not grown for 10 minutes.",
        "byHand": "Remember to check on a background run — or cap its turns, which once cost a task 31 points.",
        "loc": 39
      },
      {
        "name": "watch.mjs",
        "stage": "Run",
        "actor": "You",
        "who": "You, at your own terminal",
        "when": "Any time while a run is live",
        "does": "Live view of the run: which tool call, which file, which commit, which error.",
        "byHand": "Tail the run's JSONL transcript and decode it yourself.",
        "loc": 131
      },
      {
        "name": "report-facts.cjs",
        "stage": "Report",
        "actor": "Script",
        "who": "Qwen itself",
        "when": "Before the report's last line — RULES.md makes it a rule",
        "does": "Measures the facts a report may quote, from git and the project's own commands.",
        "byHand": "Re-run every command and re-read the diff to know what the report is allowed to claim.",
        "loc": 163
      },
      {
        "name": "report-lint.cjs",
        "stage": "Report",
        "actor": "Script",
        "who": "Qwen itself; the Auditor runs it again",
        "when": "After report-facts.cjs, and again until it reports 0 problems",
        "does": "Checks the report against its own brief and the measured facts until 0 problems remain.",
        "byHand": "Read the report against the checklist line by line, for every task.",
        "loc": 200
      },
      {
        "name": "activity.cjs",
        "stage": "Measure",
        "actor": "Script",
        "who": "index.sh calls it",
        "when": "At the end of the run, for any task whose activity.txt is missing or stale",
        "does": "Model calls, tokens, cache reuse, files read and edited, lines written, from Qwen's own records.",
        "byHand": "Parse the run's JSONL and its usage records by hand.",
        "loc": 132
      },
      {
        "name": "effort.cjs",
        "stage": "Measure",
        "actor": "Script",
        "who": "run.sh calls it; index.sh re-measures",
        "when": "The moment Qwen's process exits, from git-before / git-after",
        "does": "Counts Qwen's own commits and lines, merges and merged-in work kept apart.",
        "byHand": "Diff the branch and separate the model's commits from a contributor's.",
        "loc": 183
      },
      {
        "name": "checks.cjs",
        "stage": "Measure",
        "actor": "Script",
        "who": "Sonnet (the Auditor)",
        "when": "Step 4 — on the task branch, at the run's last commit",
        "does": "Runs your checks, reads the test totals out of the output, measures git hygiene.",
        "byHand": "Run the type checks and the tests, then read the totals out of the log.",
        "loc": 79
      },
      {
        "name": "score.cjs",
        "stage": "Score",
        "actor": "Script",
        "who": "Sonnet (the Auditor); index.sh re-runs it",
        "when": "After the Auditor fills score.json with evidenced judgements",
        "does": "Computes the score from the rubric — and refuses a judgement that contradicts the measured tests.",
        "byHand": "Do the weighted arithmetic, and notice when a nice-sounding verdict contradicts a red test.",
        "loc": 274
      },
      {
        "name": "report-check.cjs",
        "stage": "Score",
        "actor": "Script",
        "who": "Sonnet (the Auditor)",
        "when": "After report-check.json lists the report's wrong statements",
        "does": "Turns the auditor's counted mistakes into the report accuracy verdict.",
        "byHand": "Grade your own writer's report without favouring it.",
        "loc": 111
      },
      {
        "name": "check-cost.cjs",
        "stage": "Cost",
        "actor": "Script",
        "who": "Claude (Opus), by hand",
        "when": "Once the Auditor's agent has returned, with its agent id",
        "does": "Copies the auditor's transcripts into the task folder and measures its calls and tokens.",
        "byHand": "Find the subagent transcript and sum its usage by hand.",
        "loc": 71
      },
      {
        "name": "opus-cost.cjs",
        "stage": "Cost",
        "actor": "Script",
        "who": "index.sh calls it",
        "when": "First thing index.sh does, for all 130 tasks at once",
        "does": "Attributes the orchestrating session's usage to the task each turn actually acted on.",
        "byHand": "Decide which turns of a long session belong to which task — for 130 tasks.",
        "loc": 217
      },
      {
        "name": "token-gain.cjs",
        "stage": "Cost",
        "actor": "Script",
        "who": "index.sh calls it",
        "when": "Last, to write the Token gain section of INDEX.md",
        "does": "Computes the local share under six assumptions it prints beside the number.",
        "byHand": "Add up both sides of the comparison and re-derive the share after every task.",
        "loc": 173
      },
      {
        "name": "index.sh",
        "stage": "Record",
        "actor": "Script",
        "who": "run.sh calls it; Claude runs it too",
        "when": "At the end of every task, and before any number is quoted",
        "does": "Rebuilds INDEX.md and every summary from the task folders, at the end of every run.",
        "byHand": "Keep a 130-row table of tokens, scores and verdicts in sync by hand.",
        "loc": 78
      },
      {
        "name": "lib.cjs",
        "stage": "Yours",
        "actor": "You",
        "who": "Every other script requires it",
        "when": "At the top of each script, on every single call",
        "does": "The PROJECT block: the one place your project's values live. Every other script reads them here.",
        "byHand": "This is the one file you actually edit.",
        "loc": 193
      }
    ],
    "scriptLoc": 2584,
    "docs": [
      {
        "name": "README.md",
        "does": "What it is, the five roles, the flow, install, cost, limits.",
        "loc": 341
      },
      {
        "name": "INSTALL.md",
        "does": "The brief for the Claude that installs it: steps S0-S11, ending in a smoke run.",
        "loc": 416
      },
      {
        "name": "CLAUDE.md",
        "does": "The setup's own brief, which Qwen reads at the start of every task.",
        "loc": 172
      },
      {
        "name": "docs/RUBRIC.md",
        "does": "Six weighted dimensions, the criteria, grades 0-4. Parsed by score.cjs, not only read.",
        "loc": 174
      },
      {
        "name": "docs/CHECK.md",
        "does": "The auditor's brief: what to verify and how to record the evidence.",
        "loc": 91
      },
      {
        "name": "docs/RULES.md",
        "does": "The standing rules Qwen must not break, each with a replaceable example.",
        "loc": 77
      }
    ],
    "docLoc": 1271,
    "e2e": {
      "loc": 342,
      "scenarios": 11,
      "file": "tests/pr-task-e2e.sh"
    },
    "rubric": {
      "dimensions": [
        {
          "name": "Plan Adherence",
          "weight": 30
        },
        {
          "name": "Functional Correctness",
          "weight": 25
        },
        {
          "name": "Integration & Regression",
          "weight": 15
        },
        {
          "name": "Code Quality",
          "weight": 15
        },
        {
          "name": "Testing & Validation",
          "weight": 10
        },
        {
          "name": "Scope Control",
          "weight": 5
        }
      ],
      "criteria": 20
    },
    "evidence": [
      "prompt.md",
      "report.md",
      "run.log",
      "git-before.txt",
      "git-after.txt",
      "effort.txt",
      "status.txt",
      "activity.txt",
      "checks.txt",
      "score.json",
      "evaluation.md",
      "report-check.json",
      "check.txt",
      "opus-cost.txt",
      "check-cost.txt"
    ],
    "refusals": [
      {
        "by": "score.cjs",
        "what": "A score that contradicts the measured tests",
        "detail": "A grade of \"works\" over a failing checks.txt is refused: the script writes what it refused instead of a total."
      },
      {
        "by": "report-check.cjs",
        "what": "A quote that is not in the report",
        "detail": "Every wrong statement must be quoted from the report; a quote the report does not contain is rejected."
      },
      {
        "by": "report-check.cjs",
        "what": "A measured failure the report hides",
        "detail": "Tests or type checks said to pass that the checks say failed give FALSE RESULTS whatever the prose says."
      },
      {
        "by": "checks.cjs",
        "what": "A commit of a file the rules forbid",
        "detail": "PROJECT.forbidden lists the paths; a violation is measured, then scored as a defect."
      },
      {
        "by": "score.cjs",
        "what": "A rubric it cannot parse",
        "detail": "RUBRIC.md's tables are parsed, so the weighting cannot be quietly softened — a broken shape stops the run."
      }
    ],
    "projectBlock": [
      {
        "key": "forbidden",
        "note": "Files a task must never commit: build output, .env, databases."
      },
      {
        "key": "commands",
        "note": "The command lines the checks run. Any command line: npm, make, pytest, cargo."
      },
      {
        "key": "tests",
        "note": "Where the tests are and how to read the totals: node-test, pytest, cargo-test, or your own parser."
      },
      {
        "key": "remote",
        "note": "The remote the checks ask whether the branch was pushed to."
      },
      {
        "key": "areas",
        "note": "How changed files are sorted into areas in the effort report."
      },
      {
        "key": "pr",
        "note": "What the pull-request brief names: your agent brief, its sections, your design principles."
      }
    ],
    "adaptPlaces": [
      {
        "file": "scripts/lib.cjs",
        "what": "the PROJECT block"
      },
      {
        "file": "docs/RULES.md",
        "what": "the replaceable examples in the rules"
      },
      {
        "file": "docs/RUBRIC.md",
        "what": "the project-specific criteria"
      },
      {
        "file": "docs/CHECK.md",
        "what": "the one example"
      },
      {
        "file": "CLAUDE.md",
        "what": "the setup's own brief"
      }
    ],
    "setupCost": {
      "tokensReadM": 58,
      "calls": 278,
      "modelTimeMin": 45,
      "compareTasks": 12,
      "compareTokensM": 41
    }
  },
  "tasks": [
    {
      "id": 1,
      "task": "2026-12-10-zod4-deprecations",
      "date": "2026-12-10",
      "goal": "Replace two deprecated zod 4 forms (.strict(), z.string().url())",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 7,
      "modelCalls": 75,
      "readK": 4064,
      "writtenK": 31,
      "thinkingK": 14,
      "cacheReuse": 98,
      "toolFailed": 0,
      "toolTotal": 86,
      "filesRead": 15,
      "filesEdited": 11,
      "linesAdded": 463,
      "linesRemoved": 46,
      "testsPassed": 997,
      "testsTotal": 997,
      "score": 93.75,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "ACCURATE",
      "gain": {
        "cached": {
          "without": 7606,
          "with": 3612,
          "pct": 53
        },
        "newRead": {
          "without": 225,
          "with": 155,
          "pct": 31
        },
        "written": {
          "without": 55,
          "with": 24,
          "pct": 57
        }
      }
    },
    {
      "id": 2,
      "task": "2026-12-10-tailwind4 (+1 earlier)",
      "date": "2026-12-10",
      "goal": "Upgrade the admin panel's Tailwind CSS build from v3 to v4",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 33,
      "modelCalls": 194,
      "readK": 891,
      "writtenK": 16,
      "thinkingK": 6,
      "cacheReuse": 99,
      "toolFailed": 8,
      "toolTotal": 179,
      "filesRead": 4,
      "filesEdited": 1,
      "linesAdded": 200,
      "linesRemoved": 1,
      "testsPassed": 997,
      "testsTotal": 997,
      "score": 75.8,
      "defects": "MAJOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 20287,
          "with": 3013,
          "pct": 85
        },
        "newRead": {
          "without": 383,
          "with": 152,
          "pct": 60
        },
        "written": {
          "without": 140,
          "with": 26,
          "pct": 81
        }
      }
    },
    {
      "id": 3,
      "task": "2026-12-11-tailwind4-layers",
      "date": "2026-12-11",
      "goal": "Fix the admin panel's CSS cascade after the Tailwind v4 upgrade",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 23,
      "modelCalls": 150,
      "readK": 18220,
      "writtenK": 103,
      "thinkingK": 56,
      "cacheReuse": 99,
      "toolFailed": 7,
      "toolTotal": 148,
      "filesRead": 9,
      "filesEdited": 14,
      "linesAdded": 1427,
      "linesRemoved": 281,
      "testsPassed": 998,
      "testsTotal": 998,
      "score": 86.83,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 20611,
          "with": 2594,
          "pct": 87
        },
        "newRead": {
          "without": 296,
          "with": 92,
          "pct": 69
        },
        "written": {
          "without": 119,
          "with": 15,
          "pct": 87
        }
      }
    },
    {
      "id": 4,
      "task": "2026-12-11-tailwind4-focus",
      "date": "2026-12-11",
      "goal": "Restore the admin panel's keyboard focus outline after the CSS layer change",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 14,
      "modelCalls": 118,
      "readK": 10659,
      "writtenK": 66,
      "thinkingK": 31,
      "cacheReuse": 99,
      "toolFailed": 5,
      "toolTotal": 121,
      "filesRead": 7,
      "filesEdited": 6,
      "linesAdded": 1031,
      "linesRemoved": 147,
      "testsPassed": 999,
      "testsTotal": 999,
      "score": 97.5,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "ACCURATE",
      "gain": {
        "cached": {
          "without": 12903,
          "with": 2382,
          "pct": 82
        },
        "newRead": {
          "without": 224,
          "with": 85,
          "pct": 62
        },
        "written": {
          "without": 80,
          "with": 14,
          "pct": 83
        }
      }
    },
    {
      "id": 5,
      "task": "2026-12-11-tailwind4-browser",
      "date": "2026-12-11",
      "goal": "Compare the admin panel on Tailwind v3 (main) and v4 in a real browser",
      "type": "code",
      "ended": "turn limit (300)",
      "report": "partial",
      "durationMin": 101,
      "modelCalls": 300,
      "readK": 48147,
      "writtenK": 141,
      "thinkingK": 74,
      "cacheReuse": 99,
      "toolFailed": 10,
      "toolTotal": 300,
      "filesRead": 6,
      "filesEdited": 2,
      "linesAdded": 1662,
      "linesRemoved": 135,
      "testsPassed": 1000,
      "testsTotal": 1000,
      "score": 68.75,
      "defects": "MAJOR",
      "confidence": "Medium",
      "accuracy": "ACCURATE",
      "gain": {
        "cached": {
          "without": 50853,
          "with": 2992,
          "pct": 94
        },
        "newRead": {
          "without": 564,
          "with": 277,
          "pct": 51
        },
        "written": {
          "without": 166,
          "with": 25,
          "pct": 85
        }
      }
    },
    {
      "id": 6,
      "task": "2026-12-11-tailwind4-browser-finish",
      "date": "2026-12-11",
      "goal": "Finish the browser comparison of the admin panel on Tailwind v3 and v4",
      "type": "code",
      "ended": "finished",
      "report": "partial",
      "durationMin": 53,
      "modelCalls": 235,
      "readK": 47220,
      "writtenK": 145,
      "thinkingK": 78,
      "cacheReuse": 99,
      "toolFailed": 14,
      "toolTotal": 234,
      "filesRead": 16,
      "filesEdited": 2,
      "linesAdded": 1483,
      "linesRemoved": 285,
      "testsPassed": 1002,
      "testsTotal": 1002,
      "score": 97.08,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "FALSE RESULTS",
      "gain": {
        "cached": {
          "without": 50101,
          "with": 3443,
          "pct": 93
        },
        "newRead": {
          "without": 786,
          "with": 224,
          "pct": 71
        },
        "written": {
          "without": 167,
          "with": 22,
          "pct": 87
        }
      }
    },
    {
      "id": 7,
      "task": "2026-12-12-share-repo",
      "date": "2026-12-12",
      "goal": "Prepare this Qwen setup as a public GitHub repo (qwen-subagent-for-claude)",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 12,
      "modelCalls": 115,
      "readK": 11686,
      "writtenK": 61,
      "thinkingK": 21,
      "cacheReuse": 99,
      "toolFailed": 5,
      "toolTotal": 126,
      "filesRead": 28,
      "filesEdited": 10,
      "linesAdded": 1023,
      "linesRemoved": 67,
      "testsPassed": 11,
      "testsTotal": 11,
      "score": 79.5,
      "defects": "MAJOR",
      "confidence": "High",
      "accuracy": "ACCURATE",
      "gain": {
        "cached": {
          "without": 15611,
          "with": 4082,
          "pct": 74
        },
        "newRead": {
          "without": 303,
          "with": 147,
          "pct": 52
        },
        "written": {
          "without": 87,
          "with": 26,
          "pct": 70
        }
      }
    },
    {
      "id": 8,
      "task": "2026-12-12-share-repo-fixes",
      "date": "2026-12-12",
      "goal": "Finish the public repo qwen-subagent-for-claude: one-prompt install, review fixes",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 16,
      "modelCalls": 109,
      "readK": 12146,
      "writtenK": 81,
      "thinkingK": 43,
      "cacheReuse": 99,
      "toolFailed": 3,
      "toolTotal": 130,
      "filesRead": 23,
      "filesEdited": 15,
      "linesAdded": 770,
      "linesRemoved": 104,
      "testsPassed": 11,
      "testsTotal": 11,
      "score": 95,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 15833,
          "with": 3838,
          "pct": 76
        },
        "newRead": {
          "without": 267,
          "with": 116,
          "pct": 56
        },
        "written": {
          "without": 101,
          "with": 19,
          "pct": 81
        }
      }
    },
    {
      "id": 9,
      "task": "2026-12-12-token-gain",
      "date": "2026-12-12",
      "goal": "Token gain in INDEX.md, fairer cost attribution, stable old scores, install fixes",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 28,
      "modelCalls": 183,
      "readK": 31688,
      "writtenK": 127,
      "thinkingK": 72,
      "cacheReuse": 99,
      "toolFailed": 4,
      "toolTotal": 186,
      "filesRead": 16,
      "filesEdited": 13,
      "linesAdded": 977,
      "linesRemoved": 154,
      "testsPassed": 12,
      "testsTotal": 12,
      "score": 91.44,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "FALSE RESULTS",
      "gain": {
        "cached": {
          "without": 36213,
          "with": 4775,
          "pct": 87
        },
        "newRead": {
          "without": 395,
          "with": 146,
          "pct": 63
        },
        "written": {
          "without": 154,
          "with": 27,
          "pct": 82
        }
      }
    },
    {
      "id": 10,
      "task": "2026-12-12-token-gain-framing",
      "date": "2026-12-12",
      "goal": "Token gain under stated assumptions: cloud without Qwen vs with Qwen, plus quality",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 12,
      "modelCalls": 89,
      "readK": 10076,
      "writtenK": 64,
      "thinkingK": 37,
      "cacheReuse": 99,
      "toolFailed": 4,
      "toolTotal": 99,
      "filesRead": 13,
      "filesEdited": 5,
      "linesAdded": 466,
      "linesRemoved": 86,
      "testsPassed": 12,
      "testsTotal": 12,
      "score": 98.75,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "ACCURATE",
      "gain": {
        "cached": {
          "without": 13811,
          "with": 3883,
          "pct": 72
        },
        "newRead": {
          "without": 311,
          "with": 164,
          "pct": 47
        },
        "written": {
          "without": 93,
          "with": 29,
          "pct": 69
        }
      }
    },
    {
      "id": 11,
      "task": "2026-12-12-publish-audit",
      "date": "2026-12-12",
      "goal": "Audit: does the live Qwen setup work as documented, and is the public repo a correct copy?",
      "type": "review",
      "ended": "finished",
      "report": "complete",
      "durationMin": 30,
      "modelCalls": 102,
      "readK": 13851,
      "writtenK": 88,
      "thinkingK": 37,
      "cacheReuse": 99,
      "toolFailed": 4,
      "toolTotal": 117,
      "filesRead": 22,
      "filesEdited": 0,
      "linesAdded": 1537,
      "linesRemoved": 540,
      "testsPassed": null,
      "testsTotal": null,
      "score": null,
      "defects": null,
      "confidence": null,
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 17029,
          "with": 3362,
          "pct": 80
        },
        "newRead": {
          "without": 381,
          "with": 197,
          "pct": 48
        },
        "written": {
          "without": 111,
          "with": 23,
          "pct": 79
        }
      }
    },
    {
      "id": 12,
      "task": "2026-12-12-youtube-notes-sync",
      "date": "2026-12-12",
      "goal": "Do the YouTube notes match the current Qwen setup?",
      "type": "review",
      "ended": "finished",
      "report": "complete",
      "durationMin": 10,
      "modelCalls": 78,
      "readK": 7772,
      "writtenK": 54,
      "thinkingK": 24,
      "cacheReuse": 98,
      "toolFailed": 3,
      "toolTotal": 83,
      "filesRead": 14,
      "filesEdited": 0,
      "linesAdded": 467,
      "linesRemoved": 48,
      "testsPassed": null,
      "testsTotal": null,
      "score": null,
      "defects": null,
      "confidence": null,
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 10175,
          "with": 2536,
          "pct": 75
        },
        "newRead": {
          "without": 299,
          "with": 165,
          "pct": 45
        },
        "written": {
          "without": 71,
          "with": 17,
          "pct": 76
        }
      }
    },
    {
      "id": 13,
      "task": "2026-12-12-readonly-db-check",
      "date": "2026-12-12",
      "goal": "Start-up write check for the SQLite files (issue #37)",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 11,
      "modelCalls": 78,
      "readK": 5128,
      "writtenK": 39,
      "thinkingK": 18,
      "cacheReuse": 98,
      "toolFailed": 2,
      "toolTotal": 84,
      "filesRead": 12,
      "filesEdited": 8,
      "linesAdded": 676,
      "linesRemoved": 82,
      "testsPassed": 1006,
      "testsTotal": 1006,
      "score": 91.25,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "ACCURATE",
      "gain": {
        "cached": {
          "without": 6739,
          "with": 1705,
          "pct": 75
        },
        "newRead": {
          "without": 246,
          "with": 152,
          "pct": 38
        },
        "written": {
          "without": 57,
          "with": 18,
          "pct": 69
        }
      }
    },
    {
      "id": 14,
      "task": "2026-12-12-pr-18-19-review (+1 earlier)",
      "date": "2026-12-12",
      "goal": "Review of contributor PRs #18 (EPUB) and #19 (panel uploads)",
      "type": "review",
      "ended": "finished",
      "report": "complete",
      "durationMin": 20,
      "modelCalls": 144,
      "readK": 14515,
      "writtenK": 71,
      "thinkingK": 27,
      "cacheReuse": 99,
      "toolFailed": 3,
      "toolTotal": 158,
      "filesRead": 2,
      "filesEdited": 0,
      "linesAdded": 839,
      "linesRemoved": 8,
      "testsPassed": null,
      "testsTotal": null,
      "score": null,
      "defects": null,
      "confidence": null,
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 19131,
          "with": 4779,
          "pct": 75
        },
        "newRead": {
          "without": 373,
          "with": 211,
          "pct": 43
        },
        "written": {
          "without": 106,
          "with": 35,
          "pct": 67
        }
      }
    },
    {
      "id": 15,
      "task": "2026-12-13-langchain-deviations",
      "date": "2026-12-13",
      "goal": "Audit: where does RAGStation bypass LangChain's standard abstractions?",
      "type": "review",
      "ended": "finished",
      "report": "complete",
      "durationMin": 9,
      "modelCalls": 95,
      "readK": 9708,
      "writtenK": 37,
      "thinkingK": 8,
      "cacheReuse": 99,
      "toolFailed": 4,
      "toolTotal": 107,
      "filesRead": 27,
      "filesEdited": 0,
      "linesAdded": 612,
      "linesRemoved": 16,
      "testsPassed": null,
      "testsTotal": null,
      "score": null,
      "defects": null,
      "confidence": null,
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 13708,
          "with": 4135,
          "pct": 70
        },
        "newRead": {
          "without": 305,
          "with": 170,
          "pct": 44
        },
        "written": {
          "without": 61,
          "with": 24,
          "pct": 61
        }
      }
    },
    {
      "id": 16,
      "task": "2026-12-13-vector-store-adapter",
      "date": "2026-12-13",
      "goal": "Vector store groundwork: Chroma behind a LangChain adapter, one score scale (issue #44)",
      "type": "code",
      "ended": "finished",
      "report": "partial",
      "durationMin": 42,
      "modelCalls": 212,
      "readK": 39774,
      "writtenK": 158,
      "thinkingK": 72,
      "cacheReuse": 99,
      "toolFailed": 5,
      "toolTotal": 320,
      "filesRead": 42,
      "filesEdited": 39,
      "linesAdded": 1825,
      "linesRemoved": 334,
      "testsPassed": 1017,
      "testsTotal": 1017,
      "score": 79.49,
      "defects": "MAJOR",
      "confidence": "High",
      "accuracy": "FALSE RESULTS",
      "gain": {
        "cached": {
          "without": 42950,
          "with": 3682,
          "pct": 91
        },
        "newRead": {
          "without": 689,
          "with": 183,
          "pct": 73
        },
        "written": {
          "without": 190,
          "with": 33,
          "pct": 83
        }
      }
    },
    {
      "id": 17,
      "task": "2026-12-13-vector-store-adapter-fixes",
      "date": "2026-12-13",
      "goal": "Vector store adapter: fixes after review (issue #44, round 2)",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 19,
      "modelCalls": 195,
      "readK": 22899,
      "writtenK": 58,
      "thinkingK": 22,
      "cacheReuse": 99,
      "toolFailed": 7,
      "toolTotal": 209,
      "filesRead": 30,
      "filesEdited": 18,
      "linesAdded": 477,
      "linesRemoved": 73,
      "testsPassed": 1025,
      "testsTotal": 1025,
      "score": 90,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 27414,
          "with": 4687,
          "pct": 83
        },
        "newRead": {
          "without": 305,
          "with": 133,
          "pct": 57
        },
        "written": {
          "without": 82,
          "with": 24,
          "pct": 71
        }
      }
    },
    {
      "id": 18,
      "task": "2026-12-13-vector-store-adapter-review (+1 earlier)",
      "date": "2026-12-13",
      "goal": "Code review: vector store adapter (issue #44) against its plan",
      "type": "review",
      "ended": "finished",
      "report": "complete",
      "durationMin": 8,
      "modelCalls": 61,
      "readK": 5677,
      "writtenK": 35,
      "thinkingK": 21,
      "cacheReuse": 98,
      "toolFailed": 2,
      "toolTotal": 73,
      "filesRead": 12,
      "filesEdited": 0,
      "linesAdded": 316,
      "linesRemoved": 0,
      "testsPassed": null,
      "testsTotal": null,
      "score": null,
      "defects": null,
      "confidence": null,
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 7079,
          "with": 1536,
          "pct": 78
        },
        "newRead": {
          "without": 211,
          "with": 78,
          "pct": 63
        },
        "written": {
          "without": 44,
          "with": 8,
          "pct": 81
        }
      }
    },
    {
      "id": 19,
      "task": "2026-12-13-vector-store-adapter-errors",
      "date": "2026-12-13",
      "goal": "Vector store adapter: store errors mapped in one place, review nits (issue #44, round 3)",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 24,
      "modelCalls": 184,
      "readK": 23122,
      "writtenK": 70,
      "thinkingK": 30,
      "cacheReuse": 99,
      "toolFailed": 7,
      "toolTotal": 199,
      "filesRead": 30,
      "filesEdited": 18,
      "linesAdded": 556,
      "linesRemoved": 91,
      "testsPassed": 1035,
      "testsTotal": 1035,
      "score": 93.75,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 25321,
          "with": 2384,
          "pct": 91
        },
        "newRead": {
          "without": 459,
          "with": 274,
          "pct": 40
        },
        "written": {
          "without": 87,
          "with": 16,
          "pct": 81
        }
      }
    },
    {
      "id": 20,
      "task": "2026-12-13-vector-store-adapter-typed-errors",
      "date": "2026-12-13",
      "goal": "Vector store adapter: typed errors only, no message matching outside the adapter (issue #44, round 4)",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 18,
      "modelCalls": 173,
      "readK": 17429,
      "writtenK": 57,
      "thinkingK": 20,
      "cacheReuse": 99,
      "toolFailed": 5,
      "toolTotal": 172,
      "filesRead": 17,
      "filesEdited": 12,
      "linesAdded": 463,
      "linesRemoved": 99,
      "testsPassed": 1039,
      "testsTotal": 1039,
      "score": 91.25,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 22966,
          "with": 5690,
          "pct": 75
        },
        "newRead": {
          "without": 287,
          "with": 134,
          "pct": 53
        },
        "written": {
          "without": 86,
          "with": 29,
          "pct": 66
        }
      }
    },
    {
      "id": 21,
      "task": "2026-12-13-vector-store-adapter-unreachable",
      "date": "2026-12-13",
      "goal": "Vector store adapter: an unreachable store is a typed error too (issue #44, round 5)",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 28,
      "modelCalls": 141,
      "readK": 18720,
      "writtenK": 98,
      "thinkingK": 55,
      "cacheReuse": 99,
      "toolFailed": 2,
      "toolTotal": 150,
      "filesRead": 27,
      "filesEdited": 13,
      "linesAdded": 951,
      "linesRemoved": 146,
      "testsPassed": 1046,
      "testsTotal": 1046,
      "score": 88.75,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 23196,
          "with": 4662,
          "pct": 80
        },
        "newRead": {
          "without": 333,
          "with": 146,
          "pct": 56
        },
        "written": {
          "without": 126,
          "with": 28,
          "pct": 78
        }
      }
    },
    {
      "id": 22,
      "task": "2026-12-13-vector-store-adapter-unreachable-503",
      "date": "2026-12-13",
      "goal": "Vector store adapter: an unreachable store answers 503, as documented (issue #44, round 6)",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 24,
      "modelCalls": 155,
      "readK": 18375,
      "writtenK": 60,
      "thinkingK": 26,
      "cacheReuse": 99,
      "toolFailed": 1,
      "toolTotal": 177,
      "filesRead": 29,
      "filesEdited": 13,
      "linesAdded": 454,
      "linesRemoved": 123,
      "testsPassed": 1049,
      "testsTotal": 1049,
      "score": 86.25,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "FALSE RESULTS",
      "gain": {
        "cached": {
          "without": 21553,
          "with": 3339,
          "pct": 85
        },
        "newRead": {
          "without": 285,
          "with": 125,
          "pct": 56
        },
        "written": {
          "without": 79,
          "with": 19,
          "pct": 76
        }
      }
    },
    {
      "id": 23,
      "task": "2026-12-14-vector-store-adapter-live-check (+1 earlier)",
      "date": "2026-12-14",
      "goal": "Vector store adapter: live check of the running server (issue #44, round 7)",
      "type": "review",
      "ended": "finished",
      "report": "complete",
      "durationMin": 11,
      "modelCalls": 91,
      "readK": 8605,
      "writtenK": 50,
      "thinkingK": 24,
      "cacheReuse": 98,
      "toolFailed": 7,
      "toolTotal": 112,
      "filesRead": 17,
      "filesEdited": 0,
      "linesAdded": 259,
      "linesRemoved": 2,
      "testsPassed": null,
      "testsTotal": null,
      "score": null,
      "defects": null,
      "confidence": null,
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 13814,
          "with": 5347,
          "pct": 61
        },
        "newRead": {
          "without": 256,
          "with": 118,
          "pct": 54
        },
        "written": {
          "without": 73,
          "with": 23,
          "pct": 68
        }
      }
    },
    {
      "id": 24,
      "task": "2026-12-14-vector-store-neutral-names",
      "date": "2026-12-14",
      "goal": "Neutral vector store names in the API (issue #51)",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 23,
      "modelCalls": 144,
      "readK": 16060,
      "writtenK": 43,
      "thinkingK": 10,
      "cacheReuse": 99,
      "toolFailed": 11,
      "toolTotal": 181,
      "filesRead": 23,
      "filesEdited": 20,
      "linesAdded": 458,
      "linesRemoved": 79,
      "testsPassed": 1050,
      "testsTotal": 1050,
      "score": 86.25,
      "defects": "MAJOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 22396,
          "with": 6498,
          "pct": 71
        },
        "newRead": {
          "without": 351,
          "with": 188,
          "pct": 46
        },
        "written": {
          "without": 77,
          "with": 34,
          "pct": 56
        }
      }
    },
    {
      "id": 25,
      "task": "2026-12-15-remove-langchain-community (+1 earlier)",
      "date": "2026-12-15",
      "goal": "Remove @langchain/community: own PDF and DOC readers",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 17,
      "modelCalls": 159,
      "readK": 16999,
      "writtenK": 58,
      "thinkingK": 26,
      "cacheReuse": 99,
      "toolFailed": 8,
      "toolTotal": 171,
      "filesRead": 23,
      "filesEdited": 13,
      "linesAdded": 478,
      "linesRemoved": 104,
      "testsPassed": 1051,
      "testsTotal": 1051,
      "score": 93.75,
      "defects": "MINOR",
      "confidence": "Medium",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 22755,
          "with": 5920,
          "pct": 74
        },
        "newRead": {
          "without": 337,
          "with": 173,
          "pct": 49
        },
        "written": {
          "without": 88,
          "with": 30,
          "pct": 66
        }
      }
    },
    {
      "id": 26,
      "task": "2026-12-17-sample-files-per-format",
      "date": "2026-12-17",
      "goal": "One sample document per supported file format in data/sample",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 50,
      "modelCalls": 123,
      "readK": 10904,
      "writtenK": 170,
      "thinkingK": 130,
      "cacheReuse": 97,
      "toolFailed": 2,
      "toolTotal": 152,
      "filesRead": 53,
      "filesEdited": 5,
      "linesAdded": 1089,
      "linesRemoved": 15,
      "testsPassed": 1061,
      "testsTotal": 1061,
      "score": 97.5,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "ACCURATE",
      "gain": {
        "cached": {
          "without": 17653,
          "with": 7056,
          "pct": 60
        },
        "newRead": {
          "without": 465,
          "with": 158,
          "pct": 66
        },
        "written": {
          "without": 197,
          "with": 27,
          "pct": 86
        }
      }
    },
    {
      "id": 27,
      "task": "2026-12-17-pr66-ocr-finish (+1 earlier)",
      "date": "2026-12-17",
      "goal": "Finish PR #66 (OCR for scanned PDF pages and PNG/JPEG images) so it can be merged",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 18,
      "modelCalls": 162,
      "readK": 20697,
      "writtenK": 58,
      "thinkingK": 26,
      "cacheReuse": 99,
      "toolFailed": 6,
      "toolTotal": 167,
      "filesRead": 21,
      "filesEdited": 6,
      "linesAdded": 429,
      "linesRemoved": 46,
      "testsPassed": 1095,
      "testsTotal": 1095,
      "score": 89.25,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "FALSE RESULTS",
      "gain": {
        "cached": {
          "without": 22453,
          "with": 1942,
          "pct": 91
        },
        "newRead": {
          "without": 283,
          "with": 97,
          "pct": 66
        },
        "written": {
          "without": 73,
          "with": 15,
          "pct": 80
        }
      }
    },
    {
      "id": 28,
      "task": "2026-12-17-pr66-sync-comment",
      "date": "2026-12-17",
      "goal": "PR #66 follow-up: bring the branch up to date with main and correct the review text",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 13,
      "modelCalls": 102,
      "readK": 8113,
      "writtenK": 49,
      "thinkingK": 26,
      "cacheReuse": 99,
      "toolFailed": 4,
      "toolTotal": 101,
      "filesRead": 10,
      "filesEdited": 4,
      "linesAdded": 439,
      "linesRemoved": 20,
      "testsPassed": 1098,
      "testsTotal": 1098,
      "score": 92.5,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 10605,
          "with": 2613,
          "pct": 75
        },
        "newRead": {
          "without": 219,
          "with": 98,
          "pct": 55
        },
        "written": {
          "without": 66,
          "with": 17,
          "pct": 74
        }
      }
    },
    {
      "id": 29,
      "task": "2026-12-17-pr62-pgvector-finish",
      "date": "2026-12-17",
      "goal": "Finish PR #62 (pgvector vector store adapter) so it can be merged",
      "type": "code",
      "ended": "finished",
      "report": "partial",
      "durationMin": 39,
      "modelCalls": 277,
      "readK": 38990,
      "writtenK": 86,
      "thinkingK": 37,
      "cacheReuse": 99,
      "toolFailed": 13,
      "toolTotal": 298,
      "filesRead": 31,
      "filesEdited": 20,
      "linesAdded": 386,
      "linesRemoved": 199,
      "testsPassed": 1105,
      "testsTotal": 1105,
      "score": 91.64,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "FALSE RESULTS",
      "gain": {
        "cached": {
          "without": 39992,
          "with": 1395,
          "pct": 97
        },
        "newRead": {
          "without": 526,
          "with": 133,
          "pct": 75
        },
        "written": {
          "without": 99,
          "with": 13,
          "pct": 87
        }
      }
    },
    {
      "id": 30,
      "task": "2026-12-17-pr62-followup",
      "date": "2026-12-17",
      "goal": "PR #62 follow-up: finish the pgvector branch and write the review text",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 13,
      "modelCalls": 92,
      "readK": 6862,
      "writtenK": 35,
      "thinkingK": 14,
      "cacheReuse": 98,
      "toolFailed": 3,
      "toolTotal": 110,
      "filesRead": 21,
      "filesEdited": 8,
      "linesAdded": 317,
      "linesRemoved": 36,
      "testsPassed": 1105,
      "testsTotal": 1105,
      "score": 98.75,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 8571,
          "with": 1814,
          "pct": 79
        },
        "newRead": {
          "without": 212,
          "with": 107,
          "pct": 50
        },
        "written": {
          "without": 50,
          "with": 15,
          "pct": 69
        }
      }
    },
    {
      "id": 31,
      "task": "2026-12-17-pr62-eol-fix",
      "date": "2026-12-17",
      "goal": "PR #62: restore line endings and correct the review text",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 14,
      "modelCalls": 110,
      "readK": 9204,
      "writtenK": 51,
      "thinkingK": 26,
      "cacheReuse": 99,
      "toolFailed": 4,
      "toolTotal": 109,
      "filesRead": 7,
      "filesEdited": 0,
      "linesAdded": 177,
      "linesRemoved": 31,
      "testsPassed": 1105,
      "testsTotal": 1105,
      "score": 100,
      "defects": "NONE",
      "confidence": "High",
      "accuracy": "ACCURATE",
      "gain": {
        "cached": {
          "without": 10508,
          "with": 1430,
          "pct": 86
        },
        "newRead": {
          "without": 210,
          "with": 84,
          "pct": 60
        },
        "written": {
          "without": 63,
          "with": 12,
          "pct": 81
        }
      }
    },
    {
      "id": 32,
      "task": "2026-12-17-pr-task-script",
      "date": "2026-12-17",
      "goal": "A script that creates a ready-to-run task for an outside contributor's pull request",
      "type": "review",
      "ended": "finished",
      "report": "complete",
      "durationMin": 14,
      "modelCalls": 98,
      "readK": 9414,
      "writtenK": 70,
      "thinkingK": 39,
      "cacheReuse": 99,
      "toolFailed": 5,
      "toolTotal": 109,
      "filesRead": 14,
      "filesEdited": 6,
      "linesAdded": 554,
      "linesRemoved": 74,
      "testsPassed": null,
      "testsTotal": null,
      "score": null,
      "defects": null,
      "confidence": null,
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 10057,
          "with": 766,
          "pct": 92
        },
        "newRead": {
          "without": 204,
          "with": 81,
          "pct": 60
        },
        "written": {
          "without": 78,
          "with": 8,
          "pct": 90
        }
      }
    },
    {
      "id": 33,
      "task": "2026-12-17-pr63-qdrant-finish",
      "date": "2026-12-17",
      "goal": "Finish PR #63 (feat(vector-store): Qdrant adapter) so it can be merged",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 35,
      "modelCalls": 125,
      "readK": 12922,
      "writtenK": 76,
      "thinkingK": 49,
      "cacheReuse": 99,
      "toolFailed": 2,
      "toolTotal": 157,
      "filesRead": 18,
      "filesEdited": 8,
      "linesAdded": 165,
      "linesRemoved": 77,
      "testsPassed": 1106,
      "testsTotal": 1106,
      "score": 89.33,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 23558,
          "with": 10802,
          "pct": 54
        },
        "newRead": {
          "without": 360,
          "with": 194,
          "pct": 46
        },
        "written": {
          "without": 133,
          "with": 56,
          "pct": 57
        }
      }
    },
    {
      "id": 34,
      "task": "2026-12-17-pr63-followup",
      "date": "2026-12-17",
      "goal": "PR #63 follow-up: finish the Qdrant branch's docs and review text",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 20,
      "modelCalls": 111,
      "readK": 12418,
      "writtenK": 62,
      "thinkingK": 31,
      "cacheReuse": 99,
      "toolFailed": 4,
      "toolTotal": 125,
      "filesRead": 19,
      "filesEdited": 5,
      "linesAdded": 403,
      "linesRemoved": 40,
      "testsPassed": 1106,
      "testsTotal": 1106,
      "score": 89.66,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 14392,
          "with": 2133,
          "pct": 85
        },
        "newRead": {
          "without": 267,
          "with": 109,
          "pct": 59
        },
        "written": {
          "without": 77,
          "with": 15,
          "pct": 80
        }
      }
    },
    {
      "id": 35,
      "task": "2026-12-17-pr64-weaviate-finish",
      "date": "2026-12-17",
      "goal": "Finish PR #64 (feat(vector-store): Weaviate adapter) so it can be merged",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 29,
      "modelCalls": 206,
      "readK": 25641,
      "writtenK": 62,
      "thinkingK": 22,
      "cacheReuse": 99,
      "toolFailed": 6,
      "toolTotal": 211,
      "filesRead": 20,
      "filesEdited": 12,
      "linesAdded": 454,
      "linesRemoved": 116,
      "testsPassed": 1107,
      "testsTotal": 1107,
      "score": 84.42,
      "defects": "MAJOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 28083,
          "with": 2628,
          "pct": 91
        },
        "newRead": {
          "without": 301,
          "with": 115,
          "pct": 62
        },
        "written": {
          "without": 78,
          "with": 16,
          "pct": 80
        }
      }
    },
    {
      "id": 36,
      "task": "2026-12-17-pr64-followup",
      "date": "2026-12-17",
      "goal": "PR #64 follow-up: complete the vector database lists and correct the review text",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 13,
      "modelCalls": 123,
      "readK": 11802,
      "writtenK": 53,
      "thinkingK": 24,
      "cacheReuse": 99,
      "toolFailed": 3,
      "toolTotal": 125,
      "filesRead": 10,
      "filesEdited": 2,
      "linesAdded": 544,
      "linesRemoved": 52,
      "testsPassed": 1108,
      "testsTotal": 1108,
      "score": 83.75,
      "defects": "MAJOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 16281,
          "with": 4621,
          "pct": 72
        },
        "newRead": {
          "without": 263,
          "with": 121,
          "pct": 54
        },
        "written": {
          "without": 71,
          "with": 18,
          "pct": 75
        }
      }
    },
    {
      "id": 37,
      "task": "2026-12-17-docs-sweep-0-12",
      "date": "2026-12-17",
      "goal": "Docs sweep before 0.12.0: every change since 0.11.1 has its documentation",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 17,
      "modelCalls": 127,
      "readK": 16509,
      "writtenK": 59,
      "thinkingK": 27,
      "cacheReuse": 99,
      "toolFailed": 5,
      "toolTotal": 166,
      "filesRead": 19,
      "filesEdited": 5,
      "linesAdded": 367,
      "linesRemoved": 52,
      "testsPassed": 1108,
      "testsTotal": 1108,
      "score": 92.79,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 20804,
          "with": 4472,
          "pct": 79
        },
        "newRead": {
          "without": 297,
          "with": 120,
          "pct": 60
        },
        "written": {
          "without": 74,
          "with": 15,
          "pct": 80
        }
      }
    },
    {
      "id": 38,
      "task": "2026-12-17-docs-sweep-followup (+1 earlier)",
      "date": "2026-12-17",
      "goal": "Docs sweep follow-up: the last vector-store sentences, the roadmap, and two CHANGELOG credits",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 7,
      "modelCalls": 45,
      "readK": 3122,
      "writtenK": 31,
      "thinkingK": 15,
      "cacheReuse": 97,
      "toolFailed": 2,
      "toolTotal": 65,
      "filesRead": 8,
      "filesEdited": 3,
      "linesAdded": 244,
      "linesRemoved": 12,
      "testsPassed": 1108,
      "testsTotal": 1108,
      "score": 100,
      "defects": "NONE",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 5897,
          "with": 2863,
          "pct": 51
        },
        "newRead": {
          "without": 189,
          "with": 101,
          "pct": 47
        },
        "written": {
          "without": 44,
          "with": 13,
          "pct": 70
        }
      }
    },
    {
      "id": 39,
      "task": "2026-12-17-release-0-12",
      "date": "2026-12-17",
      "goal": "Prepare release 0.12.0",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 4,
      "modelCalls": 35,
      "readK": 1491,
      "writtenK": 12,
      "thinkingK": 4,
      "cacheReuse": 97,
      "toolFailed": 1,
      "toolTotal": 45,
      "filesRead": 7,
      "filesEdited": 3,
      "linesAdded": 156,
      "linesRemoved": 6,
      "testsPassed": 1108,
      "testsTotal": 1108,
      "score": 93.75,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 3697,
          "with": 2253,
          "pct": 39
        },
        "newRead": {
          "without": 117,
          "with": 69,
          "pct": 41
        },
        "written": {
          "without": 21,
          "with": 9,
          "pct": 58
        }
      }
    },
    {
      "id": 40,
      "task": "2026-12-17-release-0-12-lead (+1 earlier)",
      "date": "2026-12-17",
      "goal": "Release 0.12.0: a lead line that matches the entries, and a lock file npm accepts",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 8,
      "modelCalls": 53,
      "readK": 2388,
      "writtenK": 20,
      "thinkingK": 9,
      "cacheReuse": 98,
      "toolFailed": 2,
      "toolTotal": 52,
      "filesRead": 7,
      "filesEdited": 1,
      "linesAdded": 183,
      "linesRemoved": 9,
      "testsPassed": 1108,
      "testsTotal": 1108,
      "score": 93.75,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 5772,
          "with": 3439,
          "pct": 40
        },
        "newRead": {
          "without": 147,
          "with": 92,
          "pct": 38
        },
        "written": {
          "without": 31,
          "with": 11,
          "pct": 64
        }
      }
    },
    {
      "id": 41,
      "task": "2026-12-17-pr-title-as-data",
      "date": "2026-12-17",
      "goal": "pr-brief.cjs: text from GitHub enters the brief as quoted data, never as instructions",
      "type": "review",
      "ended": "finished",
      "report": "complete",
      "durationMin": 6,
      "modelCalls": 37,
      "readK": 2202,
      "writtenK": 44,
      "thinkingK": 28,
      "cacheReuse": 97,
      "toolFailed": 0,
      "toolTotal": 46,
      "filesRead": 7,
      "filesEdited": 4,
      "linesAdded": 291,
      "linesRemoved": 61,
      "testsPassed": null,
      "testsTotal": null,
      "score": null,
      "defects": null,
      "confidence": null,
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 8218,
          "with": 6085,
          "pct": 26
        },
        "newRead": {
          "without": 199,
          "with": 131,
          "pct": 34
        },
        "written": {
          "without": 61,
          "with": 17,
          "pct": 72
        }
      }
    },
    {
      "id": 42,
      "task": "2026-12-17-pr18-epub-finish",
      "date": "2026-12-17",
      "goal": "Finish PR #18 (`Feat/epub eval feat(ingestion): index EPUB e-books, one Markdown text per chapter`) so it can be merged",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 32,
      "modelCalls": 255,
      "readK": 32345,
      "writtenK": 79,
      "thinkingK": 28,
      "cacheReuse": 99,
      "toolFailed": 10,
      "toolTotal": 254,
      "filesRead": 14,
      "filesEdited": 10,
      "linesAdded": 737,
      "linesRemoved": 48,
      "testsPassed": 1124,
      "testsTotal": 1124,
      "score": 90,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 33519,
          "with": 1378,
          "pct": 96
        },
        "newRead": {
          "without": 307,
          "with": 103,
          "pct": 66
        },
        "written": {
          "without": 95,
          "with": 16,
          "pct": 83
        }
      }
    },
    {
      "id": 43,
      "task": "2026-12-17-pr-task-refuse-first",
      "date": "2026-12-17",
      "goal": "pr-task.sh: a refused pull request leaves nothing behind",
      "type": "review",
      "ended": "finished",
      "report": "complete",
      "durationMin": 14,
      "modelCalls": 104,
      "readK": 10003,
      "writtenK": 71,
      "thinkingK": 38,
      "cacheReuse": 99,
      "toolFailed": 5,
      "toolTotal": 109,
      "filesRead": 8,
      "filesEdited": 6,
      "linesAdded": 690,
      "linesRemoved": 114,
      "testsPassed": null,
      "testsTotal": null,
      "score": null,
      "defects": null,
      "confidence": null,
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 11042,
          "with": 1161,
          "pct": 89
        },
        "newRead": {
          "without": 221,
          "with": 100,
          "pct": 55
        },
        "written": {
          "without": 84,
          "with": 13,
          "pct": 85
        }
      }
    },
    {
      "id": 44,
      "task": "2026-12-17-pr18-followup",
      "date": "2026-12-17",
      "goal": "PR #18 follow-up: DRM-protected e-books and the archive limits",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 19,
      "modelCalls": 141,
      "readK": 16603,
      "writtenK": 81,
      "thinkingK": 35,
      "cacheReuse": 99,
      "toolFailed": 9,
      "toolTotal": 151,
      "filesRead": 16,
      "filesEdited": 8,
      "linesAdded": 959,
      "linesRemoved": 219,
      "testsPassed": 1134,
      "testsTotal": 1134,
      "score": 93.75,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 17874,
          "with": 1485,
          "pct": 92
        },
        "newRead": {
          "without": 320,
          "with": 106,
          "pct": 67
        },
        "written": {
          "without": 97,
          "with": 15,
          "pct": 84
        }
      }
    },
    {
      "id": 45,
      "task": "2026-12-17-pr-task-refusal-wording",
      "date": "2026-12-17",
      "goal": "pr-task.sh: the remaining refusals after creation, and docs that say exactly what is refused first",
      "type": "review",
      "ended": "finished",
      "report": "complete",
      "durationMin": 23,
      "modelCalls": 109,
      "readK": 11209,
      "writtenK": 81,
      "thinkingK": 42,
      "cacheReuse": 99,
      "toolFailed": 1,
      "toolTotal": 118,
      "filesRead": 11,
      "filesEdited": 9,
      "linesAdded": 813,
      "linesRemoved": 120,
      "testsPassed": null,
      "testsTotal": null,
      "score": null,
      "defects": null,
      "confidence": null,
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 12775,
          "with": 1692,
          "pct": 87
        },
        "newRead": {
          "without": 239,
          "with": 114,
          "pct": 52
        },
        "written": {
          "without": 95,
          "with": 14,
          "pct": 85
        }
      }
    },
    {
      "id": 46,
      "task": "2026-12-17-pr18-round3",
      "date": "2026-12-17",
      "goal": "PR #18, third round: a test helper that corrupts its archive, and docs that say only what was verified",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 18,
      "modelCalls": 135,
      "readK": 15278,
      "writtenK": 80,
      "thinkingK": 39,
      "cacheReuse": 99,
      "toolFailed": 2,
      "toolTotal": 136,
      "filesRead": 12,
      "filesEdited": 4,
      "linesAdded": 597,
      "linesRemoved": 64,
      "testsPassed": 1134,
      "testsTotal": 1135,
      "score": 96.25,
      "defects": "MINOR",
      "confidence": "Low",
      "accuracy": "FALSE RESULTS",
      "gain": {
        "cached": {
          "without": 17716,
          "with": 2662,
          "pct": 85
        },
        "newRead": {
          "without": 339,
          "with": 114,
          "pct": 66
        },
        "written": {
          "without": 98,
          "with": 18,
          "pct": 82
        }
      }
    },
    {
      "id": 47,
      "task": "2026-12-18-pr-task-nested-leftovers",
      "date": "2026-12-18",
      "goal": "pr-task.sh: the leftover report sees the setup's own repository, and the e2e sandbox is laid out like real use",
      "type": "review",
      "ended": "finished",
      "report": "complete",
      "durationMin": 26,
      "modelCalls": 132,
      "readK": 11580,
      "writtenK": 74,
      "thinkingK": 37,
      "cacheReuse": 99,
      "toolFailed": 4,
      "toolTotal": 131,
      "filesRead": 10,
      "filesEdited": 6,
      "linesAdded": 457,
      "linesRemoved": 97,
      "testsPassed": null,
      "testsTotal": null,
      "score": null,
      "defects": null,
      "confidence": null,
      "accuracy": "FALSE RESULTS",
      "gain": {
        "cached": {
          "without": 15020,
          "with": 3583,
          "pct": 76
        },
        "newRead": {
          "without": 343,
          "with": 200,
          "pct": 42
        },
        "written": {
          "without": 104,
          "with": 30,
          "pct": 71
        }
      }
    },
    {
      "id": 48,
      "task": "2026-12-18-pr18-round4",
      "date": "2026-12-18",
      "goal": "PR #18, round 4: the EPUB entry says how the size limit counts",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 4,
      "modelCalls": 30,
      "readK": 1440,
      "writtenK": 12,
      "thinkingK": 4,
      "cacheReuse": 96,
      "toolFailed": 1,
      "toolTotal": 35,
      "filesRead": 8,
      "filesEdited": 1,
      "linesAdded": 188,
      "linesRemoved": 13,
      "testsPassed": 1135,
      "testsTotal": 1135,
      "score": 100,
      "defects": "NONE",
      "confidence": "High",
      "accuracy": "ACCURATE",
      "gain": {
        "cached": null,
        "newRead": null,
        "written": null
      }
    },
    {
      "id": 49,
      "task": "2026-12-18-report-mistakes",
      "date": "2026-12-18",
      "goal": "What goes wrong in Qwen's reports: the mistakes the checks found, by kind",
      "type": "review",
      "ended": "finished",
      "report": "complete",
      "durationMin": 38,
      "modelCalls": 98,
      "readK": 10013,
      "writtenK": 80,
      "thinkingK": 39,
      "cacheReuse": 99,
      "toolFailed": 2,
      "toolTotal": 101,
      "filesRead": 4,
      "filesEdited": 0,
      "linesAdded": 760,
      "linesRemoved": 56,
      "testsPassed": null,
      "testsTotal": null,
      "score": null,
      "defects": null,
      "confidence": null,
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 14186,
          "with": 4296,
          "pct": 70
        },
        "newRead": {
          "without": 255,
          "with": 132,
          "pct": 48
        },
        "written": {
          "without": 107,
          "with": 27,
          "pct": 75
        }
      }
    },
    {
      "id": 50,
      "task": "2026-12-18-pr19-batch-uploads (+1 earlier)",
      "date": "2026-12-18",
      "goal": "Finish PR #19 (`feat(panel): batch uploads and derive per-file progress`) so it can be merged",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 19,
      "modelCalls": 160,
      "readK": 20473,
      "writtenK": 85,
      "thinkingK": 39,
      "cacheReuse": 99,
      "toolFailed": 3,
      "toolTotal": 172,
      "filesRead": 13,
      "filesEdited": 9,
      "linesAdded": 724,
      "linesRemoved": 170,
      "testsPassed": 1144,
      "testsTotal": 1144,
      "score": 82,
      "defects": "MAJOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 33758,
          "with": 13456,
          "pct": 60
        },
        "newRead": {
          "without": 363,
          "with": 191,
          "pct": 47
        },
        "written": {
          "without": 132,
          "with": 47,
          "pct": 64
        }
      }
    },
    {
      "id": 51,
      "task": "2026-12-18-pr19-switch-fix",
      "date": "2026-12-18",
      "goal": "PR #19 follow-up: an upload keeps going when another collection is opened",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 14,
      "modelCalls": 95,
      "readK": 9219,
      "writtenK": 61,
      "thinkingK": 36,
      "cacheReuse": 99,
      "toolFailed": 3,
      "toolTotal": 103,
      "filesRead": 12,
      "filesEdited": 7,
      "linesAdded": 572,
      "linesRemoved": 125,
      "testsPassed": 1151,
      "testsTotal": 1151,
      "score": 91.25,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 13284,
          "with": 4180,
          "pct": 69
        },
        "newRead": {
          "without": 261,
          "with": 146,
          "pct": 44
        },
        "written": {
          "without": 84,
          "with": 23,
          "pct": 73
        }
      }
    },
    {
      "id": 52,
      "task": "2026-12-18-pr19-return-tab",
      "date": "2026-12-18",
      "goal": "PR #19 follow-up: coming back to the collection whose upload is still running",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 33,
      "modelCalls": 197,
      "readK": 27192,
      "writtenK": 159,
      "thinkingK": 98,
      "cacheReuse": 98,
      "toolFailed": 5,
      "toolTotal": 211,
      "filesRead": 19,
      "filesEdited": 6,
      "linesAdded": 1237,
      "linesRemoved": 360,
      "testsPassed": 1160,
      "testsTotal": 1160,
      "score": 93.25,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "FALSE RESULTS",
      "gain": {
        "cached": {
          "without": 29382,
          "with": 2610,
          "pct": 91
        },
        "newRead": {
          "without": 542,
          "with": 121,
          "pct": 78
        },
        "written": {
          "without": 175,
          "with": 16,
          "pct": 91
        }
      }
    },
    {
      "id": 53,
      "task": "2026-12-18-pr19-signout-comment",
      "date": "2026-12-18",
      "goal": "PR #19 follow-up: what signing out does to an upload, in the comments and in memory",
      "type": "code",
      "ended": "finished",
      "report": "partial",
      "durationMin": 14,
      "modelCalls": 98,
      "readK": 9909,
      "writtenK": 58,
      "thinkingK": 33,
      "cacheReuse": 99,
      "toolFailed": 3,
      "toolTotal": 107,
      "filesRead": 13,
      "filesEdited": 5,
      "linesAdded": 349,
      "linesRemoved": 42,
      "testsPassed": 1161,
      "testsTotal": 1161,
      "score": 96.25,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 14452,
          "with": 4674,
          "pct": 68
        },
        "newRead": {
          "without": 248,
          "with": 117,
          "pct": 53
        },
        "written": {
          "without": 76,
          "with": 18,
          "pct": 76
        }
      }
    },
    {
      "id": 54,
      "task": "2026-12-18-flaky-fixed-sleeps",
      "date": "2026-12-18",
      "goal": "Flaky tests: replace fixed sleeps with waits on the event itself",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 43,
      "modelCalls": 165,
      "readK": 18050,
      "writtenK": 80,
      "thinkingK": 47,
      "cacheReuse": 99,
      "toolFailed": 5,
      "toolTotal": 168,
      "filesRead": 17,
      "filesEdited": 12,
      "linesAdded": 435,
      "linesRemoved": 118,
      "testsPassed": 1161,
      "testsTotal": 1161,
      "score": 97.5,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 23137,
          "with": 5255,
          "pct": 77
        },
        "newRead": {
          "without": 290,
          "with": 123,
          "pct": 58
        },
        "written": {
          "without": 102,
          "with": 22,
          "pct": 78
        }
      }
    },
    {
      "id": 55,
      "task": "2026-12-18-dependabot-failure",
      "date": "2026-12-18",
      "goal": "Why did the Dependabot update for undici fail?",
      "type": "review",
      "ended": "finished",
      "report": "complete",
      "durationMin": 6,
      "modelCalls": 63,
      "readK": 3579,
      "writtenK": 26,
      "thinkingK": 8,
      "cacheReuse": 98,
      "toolFailed": 5,
      "toolTotal": 70,
      "filesRead": 5,
      "filesEdited": 0,
      "linesAdded": 284,
      "linesRemoved": 25,
      "testsPassed": null,
      "testsTotal": null,
      "score": null,
      "defects": null,
      "confidence": null,
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 7384,
          "with": 3872,
          "pct": 48
        },
        "newRead": {
          "without": 158,
          "with": 90,
          "pct": 43
        },
        "written": {
          "without": 38,
          "with": 12,
          "pct": 69
        }
      }
    },
    {
      "id": 56,
      "task": "2026-12-18-sample-all-options",
      "date": "2026-12-18",
      "goal": "Sample collection: every retrieval option on, with OCR samples",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 24,
      "modelCalls": 159,
      "readK": 21655,
      "writtenK": 72,
      "thinkingK": 35,
      "cacheReuse": 99,
      "toolFailed": 5,
      "toolTotal": 164,
      "filesRead": 27,
      "filesEdited": 11,
      "linesAdded": 647,
      "linesRemoved": 51,
      "testsPassed": 1163,
      "testsTotal": 1163,
      "score": 96.25,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 24899,
          "with": 3440,
          "pct": 86
        },
        "newRead": {
          "without": 402,
          "with": 206,
          "pct": 49
        },
        "written": {
          "without": 98,
          "with": 27,
          "pct": 73
        }
      }
    },
    {
      "id": 57,
      "task": "2026-12-18-pr72",
      "date": "2026-12-18",
      "goal": "Finish PR #72 (`feat(ocr): harden worker lifecycle and cancellation`) so it can be merged",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 50,
      "modelCalls": 208,
      "readK": 29110,
      "writtenK": 86,
      "thinkingK": 44,
      "cacheReuse": 99,
      "toolFailed": 7,
      "toolTotal": 206,
      "filesRead": 19,
      "filesEdited": 5,
      "linesAdded": 680,
      "linesRemoved": 87,
      "testsPassed": 1170,
      "testsTotal": 1170,
      "score": 100,
      "defects": "NONE",
      "confidence": "High",
      "accuracy": "ACCURATE",
      "gain": {
        "cached": {
          "without": 31016,
          "with": 2112,
          "pct": 93
        },
        "newRead": {
          "without": 321,
          "with": 115,
          "pct": 64
        },
        "written": {
          "without": 98,
          "with": 11,
          "pct": 88
        }
      }
    },
    {
      "id": 58,
      "task": "2026-12-18-pr73",
      "date": "2026-12-18",
      "goal": "Finish PR #73 (`perf(embeddings): cache repeated query embeddings`) so it can be merged",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 30,
      "modelCalls": 213,
      "readK": 28697,
      "writtenK": 150,
      "thinkingK": 75,
      "cacheReuse": 98,
      "toolFailed": 7,
      "toolTotal": 245,
      "filesRead": 20,
      "filesEdited": 14,
      "linesAdded": 824,
      "linesRemoved": 172,
      "testsPassed": 1177,
      "testsTotal": 1177,
      "score": 90.1,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 31386,
          "with": 3124,
          "pct": 90
        },
        "newRead": {
          "without": 575,
          "with": 141,
          "pct": 76
        },
        "written": {
          "without": 171,
          "with": 21,
          "pct": 88
        }
      }
    },
    {
      "id": 59,
      "task": "2026-12-18-small-fixes",
      "date": "2026-12-18",
      "goal": "CI waits for every database job; two small test fixes",
      "type": "code",
      "ended": "finished",
      "report": "partial",
      "durationMin": 10,
      "modelCalls": 83,
      "readK": 5372,
      "writtenK": 32,
      "thinkingK": 17,
      "cacheReuse": 98,
      "toolFailed": 2,
      "toolTotal": 91,
      "filesRead": 12,
      "filesEdited": 3,
      "linesAdded": 287,
      "linesRemoved": 22,
      "testsPassed": 1170,
      "testsTotal": 1170,
      "score": 100,
      "defects": "NONE",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 7454,
          "with": 2171,
          "pct": 71
        },
        "newRead": {
          "without": 181,
          "with": 92,
          "pct": 49
        },
        "written": {
          "without": 43,
          "with": 11,
          "pct": 75
        }
      }
    },
    {
      "id": 60,
      "task": "2026-12-18-release-0-13-0",
      "date": "2026-12-18",
      "goal": "Release 0.13.0: version, CHANGELOG and a docs sweep",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 14,
      "modelCalls": 133,
      "readK": 15522,
      "writtenK": 49,
      "thinkingK": 28,
      "cacheReuse": 99,
      "toolFailed": 2,
      "toolTotal": 132,
      "filesRead": 23,
      "filesEdited": 8,
      "linesAdded": 202,
      "linesRemoved": 29,
      "testsPassed": 1177,
      "testsTotal": 1177,
      "score": 96.25,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "ACCURATE",
      "gain": {
        "cached": {
          "without": 19119,
          "with": 3763,
          "pct": 80
        },
        "newRead": {
          "without": 277,
          "with": 111,
          "pct": 60
        },
        "written": {
          "without": 62,
          "with": 13,
          "pct": 79
        }
      }
    },
    {
      "id": 61,
      "task": "2026-12-18-release-fixes",
      "date": "2026-12-18",
      "goal": "Release 0.13.0: three corrections before the tag",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 8,
      "modelCalls": 69,
      "readK": 4797,
      "writtenK": 32,
      "thinkingK": 16,
      "cacheReuse": 98,
      "toolFailed": 0,
      "toolTotal": 83,
      "filesRead": 17,
      "filesEdited": 4,
      "linesAdded": 244,
      "linesRemoved": 58,
      "testsPassed": 1177,
      "testsTotal": 1177,
      "score": 88.13,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 7371,
          "with": 2666,
          "pct": 64
        },
        "newRead": {
          "without": 196,
          "with": 104,
          "pct": 47
        },
        "written": {
          "without": 45,
          "with": 13,
          "pct": 72
        }
      }
    },
    {
      "id": 62,
      "task": "2026-12-18-release-fixes-2",
      "date": "2026-12-18",
      "goal": "Release 0.13.0: two sentences about automatic re-index, made exact and short",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 10,
      "modelCalls": 58,
      "readK": 3943,
      "writtenK": 33,
      "thinkingK": 20,
      "cacheReuse": 98,
      "toolFailed": 0,
      "toolTotal": 71,
      "filesRead": 14,
      "filesEdited": 3,
      "linesAdded": 189,
      "linesRemoved": 28,
      "testsPassed": 1177,
      "testsTotal": 1177,
      "score": 92.5,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 7181,
          "with": 3327,
          "pct": 54
        },
        "newRead": {
          "without": 192,
          "with": 103,
          "pct": 46
        },
        "written": {
          "without": 48,
          "with": 15,
          "pct": 68
        }
      }
    },
    {
      "id": 63,
      "task": "2026-12-18-ocr-needed",
      "date": "2026-12-18",
      "goal": "OCR: know which files need it, show it, and re-read only those",
      "type": "code",
      "ended": "finished",
      "report": "partial",
      "durationMin": 37,
      "modelCalls": 269,
      "readK": 40532,
      "writtenK": 89,
      "thinkingK": 31,
      "cacheReuse": 99,
      "toolFailed": 9,
      "toolTotal": 277,
      "filesRead": 29,
      "filesEdited": 26,
      "linesAdded": 1109,
      "linesRemoved": 113,
      "testsPassed": 1186,
      "testsTotal": 1186,
      "score": 88.75,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 44982,
          "with": 4841,
          "pct": 89
        },
        "newRead": {
          "without": 520,
          "with": 129,
          "pct": 75
        },
        "written": {
          "without": 109,
          "with": 19,
          "pct": 82
        }
      }
    },
    {
      "id": 64,
      "task": "2026-12-18-ocr-needed-fixes (+1 earlier)",
      "date": "2026-12-18",
      "goal": "OCR need: make the docs true and tidy the review's nits",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 14,
      "modelCalls": 102,
      "readK": 9632,
      "writtenK": 52,
      "thinkingK": 32,
      "cacheReuse": 99,
      "toolFailed": 0,
      "toolTotal": 119,
      "filesRead": 21,
      "filesEdited": 5,
      "linesAdded": 314,
      "linesRemoved": 37,
      "testsPassed": 1186,
      "testsTotal": 1186,
      "score": 100,
      "defects": "NONE",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 13360,
          "with": 3868,
          "pct": 71
        },
        "newRead": {
          "without": 252,
          "with": 113,
          "pct": 55
        },
        "written": {
          "without": 67,
          "with": 14,
          "pct": 78
        }
      }
    },
    {
      "id": 65,
      "task": "2026-12-18-pr80",
      "date": "2026-12-18",
      "goal": "Finish PR #80 (`refactor(rag): make collection search callable without an Express request`) so it can be merged",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 17,
      "modelCalls": 148,
      "readK": 14444,
      "writtenK": 58,
      "thinkingK": 29,
      "cacheReuse": 99,
      "toolFailed": 2,
      "toolTotal": 147,
      "filesRead": 13,
      "filesEdited": 2,
      "linesAdded": 442,
      "linesRemoved": 84,
      "testsPassed": 1202,
      "testsTotal": 1202,
      "score": 98.75,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "ACCURATE",
      "gain": {
        "cached": {
          "without": 21228,
          "with": 6924,
          "pct": 67
        },
        "newRead": {
          "without": 268,
          "with": 128,
          "pct": 52
        },
        "written": {
          "without": 79,
          "with": 21,
          "pct": 73
        }
      }
    },
    {
      "id": 66,
      "task": "2026-12-18-principles-chat-llm",
      "date": "2026-12-18",
      "goal": "The chat model stays outside, on purpose; what runs inside; CHANGELOG rule for contributors",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 11,
      "modelCalls": 90,
      "readK": 7293,
      "writtenK": 35,
      "thinkingK": 17,
      "cacheReuse": 99,
      "toolFailed": 0,
      "toolTotal": 98,
      "filesRead": 10,
      "filesEdited": 7,
      "linesAdded": 236,
      "linesRemoved": 23,
      "testsPassed": 1186,
      "testsTotal": 1186,
      "score": 90,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 9610,
          "with": 2419,
          "pct": 75
        },
        "newRead": {
          "without": 222,
          "with": 120,
          "pct": 46
        },
        "written": {
          "without": 56,
          "with": 21,
          "pct": 63
        }
      }
    },
    {
      "id": 67,
      "task": "2026-12-18-pr81",
      "date": "2026-12-18",
      "goal": "Finish PR #81 (`feat(mcp): MCP server for collection access keys`) so it can be merged",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 21,
      "modelCalls": 145,
      "readK": 19906,
      "writtenK": 66,
      "thinkingK": 28,
      "cacheReuse": 99,
      "toolFailed": 4,
      "toolTotal": 160,
      "filesRead": 19,
      "filesEdited": 4,
      "linesAdded": 282,
      "linesRemoved": 57,
      "testsPassed": 1237,
      "testsTotal": 1237,
      "score": 100,
      "defects": "NONE",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 22811,
          "with": 3096,
          "pct": 86
        },
        "newRead": {
          "without": 303,
          "with": 111,
          "pct": 63
        },
        "written": {
          "without": 82,
          "with": 16,
          "pct": 81
        }
      }
    },
    {
      "id": 68,
      "task": "2026-12-18-pr81-rebase",
      "date": "2026-12-18",
      "goal": "PR #81: carry our review commits onto the contributor's rebased head",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 21,
      "modelCalls": 167,
      "readK": 17242,
      "writtenK": 58,
      "thinkingK": 27,
      "cacheReuse": 99,
      "toolFailed": 4,
      "toolTotal": 160,
      "filesRead": 16,
      "filesEdited": 5,
      "linesAdded": 351,
      "linesRemoved": 32,
      "testsPassed": 1237,
      "testsTotal": 1237,
      "score": 100,
      "defects": "NONE",
      "confidence": "High",
      "accuracy": "ACCURATE",
      "gain": {
        "cached": {
          "without": 19180,
          "with": 2101,
          "pct": 89
        },
        "newRead": {
          "without": 274,
          "with": 111,
          "pct": 60
        },
        "written": {
          "without": 69,
          "with": 11,
          "pct": 84
        }
      }
    },
    {
      "id": 69,
      "task": "2026-12-18-pr82",
      "date": "2026-12-18",
      "goal": "Finish PR #82 (`feat(panel): MCP setup samples and an MCP test in Use in your app`) so it can be merged",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 32,
      "modelCalls": 270,
      "readK": 35900,
      "writtenK": 122,
      "thinkingK": 54,
      "cacheReuse": 99,
      "toolFailed": 8,
      "toolTotal": 288,
      "filesRead": 20,
      "filesEdited": 10,
      "linesAdded": 536,
      "linesRemoved": 127,
      "testsPassed": 1245,
      "testsTotal": 1245,
      "score": 100,
      "defects": "NONE",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 41626,
          "with": 6161,
          "pct": 85
        },
        "newRead": {
          "without": 580,
          "with": 144,
          "pct": 75
        },
        "written": {
          "without": 144,
          "with": 22,
          "pct": 85
        }
      }
    },
    {
      "id": 70,
      "task": "2026-12-19-release-0-14-0",
      "date": "2026-12-19",
      "goal": "Release 0.14.0: version, CHANGELOG and a docs sweep",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 11,
      "modelCalls": 95,
      "readK": 11259,
      "writtenK": 36,
      "thinkingK": 18,
      "cacheReuse": 99,
      "toolFailed": 1,
      "toolTotal": 103,
      "filesRead": 20,
      "filesEdited": 8,
      "linesAdded": 181,
      "linesRemoved": 29,
      "testsPassed": 1245,
      "testsTotal": 1245,
      "score": 96.25,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "ACCURATE",
      "gain": {
        "cached": {
          "without": 14789,
          "with": 3689,
          "pct": 75
        },
        "newRead": {
          "without": 258,
          "with": 99,
          "pct": 62
        },
        "written": {
          "without": 49,
          "with": 13,
          "pct": 73
        }
      }
    },
    {
      "id": 71,
      "task": "2026-12-19-pr87",
      "date": "2026-12-19",
      "goal": "Finish PR #87 (`docs: switching to another vector database without downtime (#69)`) so it can be merged",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 13,
      "modelCalls": 112,
      "readK": 11506,
      "writtenK": 57,
      "thinkingK": 30,
      "cacheReuse": 99,
      "toolFailed": 1,
      "toolTotal": 126,
      "filesRead": 11,
      "filesEdited": 6,
      "linesAdded": 410,
      "linesRemoved": 42,
      "testsPassed": 1246,
      "testsTotal": 1246,
      "score": 96.25,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 13856,
          "with": 2486,
          "pct": 82
        },
        "newRead": {
          "without": 323,
          "with": 187,
          "pct": 42
        },
        "written": {
          "without": 80,
          "with": 23,
          "pct": 71
        }
      }
    },
    {
      "id": 72,
      "task": "2026-12-19-mcp-agent-neutral",
      "date": "2026-12-19",
      "goal": "MCP setup in the panel: agent-neutral, with a setup prompt for any assistant",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 30,
      "modelCalls": 217,
      "readK": 30180,
      "writtenK": 74,
      "thinkingK": 25,
      "cacheReuse": 99,
      "toolFailed": 14,
      "toolTotal": 221,
      "filesRead": 22,
      "filesEdited": 18,
      "linesAdded": 619,
      "linesRemoved": 190,
      "testsPassed": 1247,
      "testsTotal": 1247,
      "score": 92.5,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "ACCURATE",
      "gain": {
        "cached": {
          "without": 32117,
          "with": 2136,
          "pct": 93
        },
        "newRead": {
          "without": 323,
          "with": 124,
          "pct": 62
        },
        "written": {
          "without": 89,
          "with": 15,
          "pct": 83
        }
      }
    },
    {
      "id": 73,
      "task": "2026-12-19-mcp-multi-collection",
      "date": "2026-12-19",
      "goal": "MCP setup: several collections, safer setup prompt, review fixes",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 32,
      "modelCalls": 112,
      "readK": 14291,
      "writtenK": 178,
      "thinkingK": 144,
      "cacheReuse": 98,
      "toolFailed": 1,
      "toolTotal": 132,
      "filesRead": 20,
      "filesEdited": 7,
      "linesAdded": 169,
      "linesRemoved": 33,
      "testsPassed": 1250,
      "testsTotal": 1250,
      "score": 95,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 16020,
          "with": 1992,
          "pct": 88
        },
        "newRead": {
          "without": 423,
          "with": 161,
          "pct": 62
        },
        "written": {
          "without": 194,
          "with": 16,
          "pct": 92
        }
      }
    },
    {
      "id": 74,
      "task": "2026-12-19-mcp-docs-audience",
      "date": "2026-12-19",
      "goal": "MCP docs: the reachable address, and who does what",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 17,
      "modelCalls": 89,
      "readK": 9826,
      "writtenK": 88,
      "thinkingK": 66,
      "cacheReuse": 98,
      "toolFailed": 1,
      "toolTotal": 123,
      "filesRead": 23,
      "filesEdited": 4,
      "linesAdded": 92,
      "linesRemoved": 28,
      "testsPassed": 1250,
      "testsTotal": 1250,
      "score": 90,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 11803,
          "with": 2150,
          "pct": 82
        },
        "newRead": {
          "without": 311,
          "with": 138,
          "pct": 56
        },
        "written": {
          "without": 105,
          "with": 17,
          "pct": 84
        }
      }
    },
    {
      "id": 75,
      "task": "2026-12-19-mcp-list-documents",
      "date": "2026-12-19",
      "goal": "MCP: let an assistant see which documents a collection holds",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 20,
      "modelCalls": 102,
      "readK": 14133,
      "writtenK": 87,
      "thinkingK": 50,
      "cacheReuse": 99,
      "toolFailed": 3,
      "toolTotal": 154,
      "filesRead": 25,
      "filesEdited": 15,
      "linesAdded": 573,
      "linesRemoved": 62,
      "testsPassed": 1260,
      "testsTotal": 1260,
      "score": 91.25,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "ACCURATE",
      "gain": {
        "cached": {
          "without": 16791,
          "with": 2848,
          "pct": 83
        },
        "newRead": {
          "without": 313,
          "with": 124,
          "pct": 61
        },
        "written": {
          "without": 102,
          "with": 15,
          "pct": 85
        }
      }
    },
    {
      "id": 76,
      "task": "2026-12-19-pr88",
      "date": "2026-12-19",
      "goal": "Finish PR #88 (`feat(vector-store): keep reading the previous database during a switch (#69)`) so it can be merged",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 13,
      "modelCalls": 96,
      "readK": 10168,
      "writtenK": 45,
      "thinkingK": 19,
      "cacheReuse": 99,
      "toolFailed": 4,
      "toolTotal": 131,
      "filesRead": 26,
      "filesEdited": 10,
      "linesAdded": 370,
      "linesRemoved": 121,
      "testsPassed": 1264,
      "testsTotal": 1264,
      "score": 100,
      "defects": "NONE",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 11760,
          "with": 1733,
          "pct": 85
        },
        "newRead": {
          "without": 248,
          "with": 107,
          "pct": 57
        },
        "written": {
          "without": 57,
          "with": 12,
          "pct": 79
        }
      }
    },
    {
      "id": 77,
      "task": "2026-12-19-pr89",
      "date": "2026-12-19",
      "goal": "Finish PR #89 (`feat(vector-store): copy the vectors from the previous database and show the switch in the panel (#69)`) so it can be merged",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 25,
      "modelCalls": 169,
      "readK": 22080,
      "writtenK": 77,
      "thinkingK": 40,
      "cacheReuse": 98,
      "toolFailed": 3,
      "toolTotal": 185,
      "filesRead": 19,
      "filesEdited": 4,
      "linesAdded": 482,
      "linesRemoved": 75,
      "testsPassed": 1267,
      "testsTotal": 1267,
      "score": 88.39,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 23664,
          "with": 1922,
          "pct": 92
        },
        "newRead": {
          "without": 457,
          "with": 119,
          "pct": 74
        },
        "written": {
          "without": 91,
          "with": 13,
          "pct": 85
        }
      }
    },
    {
      "id": 78,
      "task": "2026-12-19-pr89-unreachable (+1 earlier)",
      "date": "2026-12-19",
      "goal": "#89 follow-up: what each path does when the previous vector database is down",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 31,
      "modelCalls": 207,
      "readK": 29315,
      "writtenK": 88,
      "thinkingK": 41,
      "cacheReuse": 99,
      "toolFailed": 8,
      "toolTotal": 206,
      "filesRead": 34,
      "filesEdited": 11,
      "linesAdded": 1246,
      "linesRemoved": 129,
      "testsPassed": 1277,
      "testsTotal": 1277,
      "score": 96.25,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 32123,
          "with": 3185,
          "pct": 90
        },
        "newRead": {
          "without": 503,
          "with": 126,
          "pct": 75
        },
        "written": {
          "without": 105,
          "with": 16,
          "pct": 84
        }
      }
    },
    {
      "id": 79,
      "task": "2026-12-19-mcp-read-around",
      "date": "2026-12-19",
      "goal": "MCP: let an assistant read the passages around one it found",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 46,
      "modelCalls": 202,
      "readK": 25049,
      "writtenK": 212,
      "thinkingK": 139,
      "cacheReuse": 98,
      "toolFailed": 3,
      "toolTotal": 282,
      "filesRead": 35,
      "filesEdited": 22,
      "linesAdded": 998,
      "linesRemoved": 80,
      "testsPassed": 1274,
      "testsTotal": 1274,
      "score": 88.75,
      "defects": "MAJOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 26825,
          "with": 2294,
          "pct": 91
        },
        "newRead": {
          "without": 644,
          "with": 126,
          "pct": 81
        },
        "written": {
          "without": 226,
          "with": 14,
          "pct": 94
        }
      }
    },
    {
      "id": 80,
      "task": "2026-12-19-mcp-read-around-fix (+1 earlier)",
      "date": "2026-12-19",
      "goal": "MCP read-around: fixes from the check",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 26,
      "modelCalls": 109,
      "readK": 13071,
      "writtenK": 53,
      "thinkingK": 31,
      "cacheReuse": 99,
      "toolFailed": 0,
      "toolTotal": 126,
      "filesRead": 25,
      "filesEdited": 13,
      "linesAdded": 276,
      "linesRemoved": 45,
      "testsPassed": 1277,
      "testsTotal": 1277,
      "score": 77.5,
      "defects": "MAJOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 15167,
          "with": 2251,
          "pct": 85
        },
        "newRead": {
          "without": 258,
          "with": 102,
          "pct": 60
        },
        "written": {
          "without": 66,
          "with": 12,
          "pct": 81
        }
      }
    },
    {
      "id": 81,
      "task": "2026-12-19-mcp-read-around-fix2 (+1 earlier)",
      "date": "2026-12-19",
      "goal": "MCP read-around: the passageId bound refuses real ids",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 15,
      "modelCalls": 86,
      "readK": 8575,
      "writtenK": 45,
      "thinkingK": 19,
      "cacheReuse": 98,
      "toolFailed": 1,
      "toolTotal": 101,
      "filesRead": 20,
      "filesEdited": 6,
      "linesAdded": 329,
      "linesRemoved": 48,
      "testsPassed": 1278,
      "testsTotal": 1278,
      "score": 100,
      "defects": "NONE",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 10922,
          "with": 2479,
          "pct": 77
        },
        "newRead": {
          "without": 244,
          "with": 112,
          "pct": 54
        },
        "written": {
          "without": 58,
          "with": 13,
          "pct": 78
        }
      }
    },
    {
      "id": 82,
      "task": "2026-12-19-pr89-followup",
      "date": "2026-12-19",
      "goal": "Finish PR #89 (`feat(vector-store): copy the vectors from the previous database and show the switch in the panel (#69)`) so it can be merged",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 12,
      "modelCalls": 97,
      "readK": 8833,
      "writtenK": 47,
      "thinkingK": 23,
      "cacheReuse": 99,
      "toolFailed": 1,
      "toolTotal": 109,
      "filesRead": 10,
      "filesEdited": 1,
      "linesAdded": 334,
      "linesRemoved": 59,
      "testsPassed": 1279,
      "testsTotal": 1279,
      "score": 100,
      "defects": "NONE",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 11074,
          "with": 2358,
          "pct": 79
        },
        "newRead": {
          "without": 227,
          "with": 110,
          "pct": 51
        },
        "written": {
          "without": 61,
          "with": 13,
          "pct": 78
        }
      }
    },
    {
      "id": 83,
      "task": "2026-12-19-mcp-usage-view",
      "date": "2026-12-19",
      "goal": "Admin: see how a collection is used over MCP, per access key",
      "type": "code",
      "ended": "finished",
      "report": "partial",
      "durationMin": 19,
      "modelCalls": 193,
      "readK": 23839,
      "writtenK": 56,
      "thinkingK": 17,
      "cacheReuse": 99,
      "toolFailed": 4,
      "toolTotal": 192,
      "filesRead": 28,
      "filesEdited": 15,
      "linesAdded": 614,
      "linesRemoved": 38,
      "testsPassed": 1282,
      "testsTotal": 1282,
      "score": 76,
      "defects": "MAJOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 26610,
          "with": 3087,
          "pct": 88
        },
        "newRead": {
          "without": 442,
          "with": 126,
          "pct": 72
        },
        "written": {
          "without": 73,
          "with": 17,
          "pct": 76
        }
      }
    },
    {
      "id": 84,
      "task": "2026-12-19-mcp-usage-view-fix (+1 earlier)",
      "date": "2026-12-19",
      "goal": "Admin MCP usage view: fixes from the check",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 22,
      "modelCalls": 157,
      "readK": 22214,
      "writtenK": 73,
      "thinkingK": 37,
      "cacheReuse": 99,
      "toolFailed": 4,
      "toolTotal": 171,
      "filesRead": 34,
      "filesEdited": 12,
      "linesAdded": 312,
      "linesRemoved": 68,
      "testsPassed": 1284,
      "testsTotal": 1284,
      "score": 100,
      "defects": "NONE",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 24841,
          "with": 2826,
          "pct": 89
        },
        "newRead": {
          "without": 325,
          "with": 126,
          "pct": 61
        },
        "written": {
          "without": 88,
          "with": 15,
          "pct": 83
        }
      }
    },
    {
      "id": 85,
      "task": "2026-12-19-mcp-cleanup (+1 earlier)",
      "date": "2026-12-19",
      "goal": "MCP tools: leftovers from the checks, and one end-to-end pass",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 24,
      "modelCalls": 115,
      "readK": 13612,
      "writtenK": 125,
      "thinkingK": 85,
      "cacheReuse": 98,
      "toolFailed": 3,
      "toolTotal": 147,
      "filesRead": 33,
      "filesEdited": 8,
      "linesAdded": 483,
      "linesRemoved": 56,
      "testsPassed": 1291,
      "testsTotal": 1291,
      "score": 100,
      "defects": "NONE",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 16440,
          "with": 3068,
          "pct": 81
        },
        "newRead": {
          "without": 347,
          "with": 106,
          "pct": 69
        },
        "written": {
          "without": 138,
          "with": 13,
          "pct": 91
        }
      }
    },
    {
      "id": 86,
      "task": "2026-12-19-pr89-settle-test",
      "date": "2026-12-19",
      "goal": "Finish PR #89 (`feat(vector-store): copy the vectors from the previous database and show the switch in the panel (#69)`) so it can be merged",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 14,
      "modelCalls": 117,
      "readK": 10359,
      "writtenK": 41,
      "thinkingK": 21,
      "cacheReuse": 99,
      "toolFailed": 3,
      "toolTotal": 121,
      "filesRead": 13,
      "filesEdited": 1,
      "linesAdded": 277,
      "linesRemoved": 40,
      "testsPassed": 1280,
      "testsTotal": 1280,
      "score": 100,
      "defects": "NONE",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 11925,
          "with": 1701,
          "pct": 86
        },
        "newRead": {
          "without": 289,
          "with": 153,
          "pct": 47
        },
        "written": {
          "without": 52,
          "with": 11,
          "pct": 78
        }
      }
    },
    {
      "id": 87,
      "task": "2026-12-19-mcp-leftovers",
      "date": "2026-12-19",
      "goal": "MCP: the tool errors a folder collection can give, and the read-around refusals end to end",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 18,
      "modelCalls": 115,
      "readK": 15130,
      "writtenK": 59,
      "thinkingK": 31,
      "cacheReuse": 99,
      "toolFailed": 2,
      "toolTotal": 132,
      "filesRead": 23,
      "filesEdited": 7,
      "linesAdded": 453,
      "linesRemoved": 74,
      "testsPassed": 1297,
      "testsTotal": 1297,
      "score": 93.75,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 25383,
          "with": 10422,
          "pct": 59
        },
        "newRead": {
          "without": 339,
          "with": 169,
          "pct": 50
        },
        "written": {
          "without": 101,
          "with": 42,
          "pct": 58
        }
      }
    },
    {
      "id": 88,
      "task": "2026-12-20-mcp-passage-audit",
      "date": "2026-12-20",
      "goal": "MCP in the panel: an MCP tab of its own, the MCP test's read-around, and the audit log's name for each tool",
      "type": "code",
      "ended": "finished",
      "report": "partial",
      "durationMin": 189,
      "modelCalls": 292,
      "readK": 38565,
      "writtenK": 119,
      "thinkingK": 47,
      "cacheReuse": 99,
      "toolFailed": 6,
      "toolTotal": 307,
      "filesRead": 42,
      "filesEdited": 24,
      "linesAdded": 1174,
      "linesRemoved": 99,
      "testsPassed": 1344,
      "testsTotal": 1344,
      "score": 89.77,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 42159,
          "with": 4102,
          "pct": 90
        },
        "newRead": {
          "without": 658,
          "with": 150,
          "pct": 77
        },
        "written": {
          "without": 145,
          "with": 26,
          "pct": 82
        }
      }
    },
    {
      "id": 89,
      "task": "2026-12-20-mcp-tab-steps",
      "date": "2026-12-20",
      "goal": "The MCP tab: steps in order, one key picker, the no-key state, and the MCP use count removed",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 51,
      "modelCalls": 375,
      "readK": 48778,
      "writtenK": 161,
      "thinkingK": 61,
      "cacheReuse": 99,
      "toolFailed": 8,
      "toolTotal": 405,
      "filesRead": 31,
      "filesEdited": 24,
      "linesAdded": 1167,
      "linesRemoved": 821,
      "testsPassed": 1353,
      "testsTotal": 1353,
      "score": 96.25,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 50686,
          "with": 2468,
          "pct": 95
        },
        "newRead": {
          "without": 692,
          "with": 132,
          "pct": 81
        },
        "written": {
          "without": 175,
          "with": 14,
          "pct": 92
        }
      }
    },
    {
      "id": 90,
      "task": "2026-12-20-audit-mcp-channel",
      "date": "2026-12-20",
      "goal": "The audit log: every MCP tool call by name, and where each public request came from",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 37,
      "modelCalls": 325,
      "readK": 39958,
      "writtenK": 127,
      "thinkingK": 51,
      "cacheReuse": 99,
      "toolFailed": 8,
      "toolTotal": 349,
      "filesRead": 37,
      "filesEdited": 24,
      "linesAdded": 867,
      "linesRemoved": 195,
      "testsPassed": 1360,
      "testsTotal": 1360,
      "score": 90,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 41938,
          "with": 2548,
          "pct": 94
        },
        "newRead": {
          "without": 698,
          "with": 130,
          "pct": 81
        },
        "written": {
          "without": 144,
          "with": 17,
          "pct": 88
        }
      }
    },
    {
      "id": 91,
      "task": "2026-12-20-audit-channel-fixes",
      "date": "2026-12-20",
      "goal": "The audit log's channel: the picker's hint line, tests for the rule, and one rule for an empty origin",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 12,
      "modelCalls": 73,
      "readK": 7198,
      "writtenK": 45,
      "thinkingK": 29,
      "cacheReuse": 98,
      "toolFailed": 2,
      "toolTotal": 94,
      "filesRead": 17,
      "filesEdited": 5,
      "linesAdded": 189,
      "linesRemoved": 28,
      "testsPassed": 1363,
      "testsTotal": 1363,
      "score": 97.5,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "ACCURATE",
      "gain": {
        "cached": {
          "without": 9814,
          "with": 2738,
          "pct": 72
        },
        "newRead": {
          "without": 226,
          "with": 104,
          "pct": 54
        },
        "written": {
          "without": 59,
          "with": 14,
          "pct": 77
        }
      }
    },
    {
      "id": 92,
      "task": "2026-12-20-files-search-design",
      "date": "2026-12-20",
      "goal": "Design options: searching within given documents of a collection",
      "type": "review",
      "ended": "finished",
      "report": "partial",
      "durationMin": 12,
      "modelCalls": 129,
      "readK": 13665,
      "writtenK": 46,
      "thinkingK": 18,
      "cacheReuse": 98,
      "toolFailed": 1,
      "toolTotal": 146,
      "filesRead": 35,
      "filesEdited": 0,
      "linesAdded": 426,
      "linesRemoved": 100,
      "testsPassed": null,
      "testsTotal": null,
      "score": null,
      "defects": null,
      "confidence": null,
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 16142,
          "with": 2760,
          "pct": 83
        },
        "newRead": {
          "without": 390,
          "with": 107,
          "pct": 73
        },
        "written": {
          "without": 59,
          "with": 13,
          "pct": 77
        }
      }
    },
    {
      "id": 93,
      "task": "2026-12-20-read-around-path",
      "date": "2026-12-20",
      "goal": "The file name the MCP read-around answers",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 15,
      "modelCalls": 118,
      "readK": 13314,
      "writtenK": 49,
      "thinkingK": 26,
      "cacheReuse": 99,
      "toolFailed": 2,
      "toolTotal": 129,
      "filesRead": 23,
      "filesEdited": 5,
      "linesAdded": 431,
      "linesRemoved": 70,
      "testsPassed": 1367,
      "testsTotal": 1367,
      "score": 100,
      "defects": "NONE",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 14984,
          "with": 1823,
          "pct": 88
        },
        "newRead": {
          "without": 250,
          "with": 98,
          "pct": 61
        },
        "written": {
          "without": 59,
          "with": 10,
          "pct": 84
        }
      }
    },
    {
      "id": 94,
      "task": "2026-12-20-release-0-16",
      "date": "2026-12-20",
      "goal": "Release 0.16.0: version and CHANGELOG",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 11,
      "modelCalls": 73,
      "readK": 5459,
      "writtenK": 53,
      "thinkingK": 40,
      "cacheReuse": 98,
      "toolFailed": 3,
      "toolTotal": 87,
      "filesRead": 14,
      "filesEdited": 2,
      "linesAdded": 109,
      "linesRemoved": 21,
      "testsPassed": 1367,
      "testsTotal": 1367,
      "score": 89.82,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 10103,
          "with": 4744,
          "pct": 53
        },
        "newRead": {
          "without": 209,
          "with": 109,
          "pct": 48
        },
        "written": {
          "without": 70,
          "with": 17,
          "pct": 75
        }
      }
    },
    {
      "id": 95,
      "task": "2026-12-20-files-search-cont (+1 earlier)",
      "date": "2026-12-20",
      "goal": "Search within given documents (continued): an optional `files` list in /retrieve, /query and the MCP search tool",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 106,
      "modelCalls": 444,
      "readK": 62728,
      "writtenK": 211,
      "thinkingK": 99,
      "cacheReuse": 99,
      "toolFailed": 14,
      "toolTotal": 487,
      "filesRead": 39,
      "filesEdited": 34,
      "linesAdded": 1947,
      "linesRemoved": 167,
      "testsPassed": 1404,
      "testsTotal": 1404,
      "score": 84.69,
      "defects": "MINOR",
      "confidence": "Medium",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 66572,
          "with": 4641,
          "pct": 93
        },
        "newRead": {
          "without": 958,
          "with": 160,
          "pct": 83
        },
        "written": {
          "without": 235,
          "with": 25,
          "pct": 90
        }
      }
    },
    {
      "id": 96,
      "task": "2026-12-20-files-search",
      "date": "2026-12-20",
      "goal": "Search within given documents: an optional `files` list in /retrieve, /query and the MCP search tool",
      "type": "code",
      "ended": "not run",
      "report": "-",
      "durationMin": null,
      "modelCalls": null,
      "readK": null,
      "writtenK": null,
      "thinkingK": null,
      "cacheReuse": null,
      "toolFailed": null,
      "toolTotal": null,
      "filesRead": null,
      "filesEdited": null,
      "linesAdded": null,
      "linesRemoved": null,
      "testsPassed": null,
      "testsTotal": null,
      "score": null,
      "defects": null,
      "confidence": null,
      "accuracy": null,
      "gain": {
        "cached": null,
        "newRead": null,
        "written": null
      }
    },
    {
      "id": 97,
      "task": "2026-12-20-files-search-fixes (+1 earlier)",
      "date": "2026-12-20",
      "goal": "Search within given documents: a clear answer when the stored paths are from another root, and three small fixes",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 40,
      "modelCalls": 132,
      "readK": 11060,
      "writtenK": 35,
      "thinkingK": 16,
      "cacheReuse": 99,
      "toolFailed": 7,
      "toolTotal": 128,
      "filesRead": 14,
      "filesEdited": 7,
      "linesAdded": 199,
      "linesRemoved": 34,
      "testsPassed": 1419,
      "testsTotal": 1419,
      "score": 83.75,
      "defects": "MAJOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 16031,
          "with": 5097,
          "pct": 68
        },
        "newRead": {
          "without": 433,
          "with": 306,
          "pct": 29
        },
        "written": {
          "without": 60,
          "with": 25,
          "pct": 58
        }
      }
    },
    {
      "id": 98,
      "task": "2026-12-21-files-search-root-check",
      "date": "2026-12-21",
      "goal": "Search within given documents: the other-root answer for any size of index",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 44,
      "modelCalls": 223,
      "readK": 29451,
      "writtenK": 77,
      "thinkingK": 34,
      "cacheReuse": 99,
      "toolFailed": 6,
      "toolTotal": 221,
      "filesRead": 21,
      "filesEdited": 17,
      "linesAdded": 452,
      "linesRemoved": 152,
      "testsPassed": 1423,
      "testsTotal": 1423,
      "score": 96.25,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 32778,
          "with": 3527,
          "pct": 89
        },
        "newRead": {
          "without": 440,
          "with": 240,
          "pct": 46
        },
        "written": {
          "without": 93,
          "with": 16,
          "pct": 82
        }
      }
    },
    {
      "id": 99,
      "task": "2026-12-21-files-search-ci-fix (+1 earlier)",
      "date": "2026-12-21",
      "goal": "CI: the unit tests of `test/documents.searchFiles.test.ts` are cancelled on Linux",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 18,
      "modelCalls": 108,
      "readK": 7917,
      "writtenK": 47,
      "thinkingK": 26,
      "cacheReuse": 99,
      "toolFailed": 2,
      "toolTotal": 107,
      "filesRead": 10,
      "filesEdited": 2,
      "linesAdded": 301,
      "linesRemoved": 135,
      "testsPassed": 1423,
      "testsTotal": 1423,
      "score": 100,
      "defects": "NONE",
      "confidence": "Medium",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 12587,
          "with": 4781,
          "pct": 62
        },
        "newRead": {
          "without": 211,
          "with": 100,
          "pct": 52
        },
        "written": {
          "without": 59,
          "with": 12,
          "pct": 79
        }
      }
    },
    {
      "id": 100,
      "task": "2026-12-21-qdrant-flaky-and-paging (+1 earlier)",
      "date": "2026-12-21",
      "goal": "A Qdrant integration test that sometimes fails, and one paging helper for the stored-path reads",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 50,
      "modelCalls": 286,
      "readK": 33676,
      "writtenK": 128,
      "thinkingK": 65,
      "cacheReuse": 99,
      "toolFailed": 9,
      "toolTotal": 297,
      "filesRead": 26,
      "filesEdited": 8,
      "linesAdded": 724,
      "linesRemoved": 148,
      "testsPassed": 1427,
      "testsTotal": 1427,
      "score": 97.5,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 36616,
          "with": 3401,
          "pct": 91
        },
        "newRead": {
          "without": 583,
          "with": 121,
          "pct": 79
        },
        "written": {
          "without": 144,
          "with": 16,
          "pct": 89
        }
      }
    },
    {
      "id": 101,
      "task": "2026-12-21-qdrant-race-test",
      "date": "2026-12-21",
      "goal": "A test that shows the Qdrant first-write race every time, and two trailing newlines",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 25,
      "modelCalls": 81,
      "readK": 8696,
      "writtenK": 68,
      "thinkingK": 47,
      "cacheReuse": 98,
      "toolFailed": 6,
      "toolTotal": 104,
      "filesRead": 17,
      "filesEdited": 3,
      "linesAdded": 351,
      "linesRemoved": 29,
      "testsPassed": 1428,
      "testsTotal": 1428,
      "score": 100,
      "defects": "NONE",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 12983,
          "with": 4419,
          "pct": 66
        },
        "newRead": {
          "without": 237,
          "with": 104,
          "pct": 56
        },
        "written": {
          "without": 81,
          "with": 13,
          "pct": 84
        }
      }
    },
    {
      "id": 102,
      "task": "2026-12-21-unsaved-changes-guard",
      "date": "2026-12-21",
      "goal": "Admin panel: show and guard unsaved changes in every form",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 45,
      "modelCalls": 274,
      "readK": 35682,
      "writtenK": 150,
      "thinkingK": 72,
      "cacheReuse": 99,
      "toolFailed": 3,
      "toolTotal": 291,
      "filesRead": 37,
      "filesEdited": 21,
      "linesAdded": 1850,
      "linesRemoved": 132,
      "testsPassed": 1442,
      "testsTotal": 1442,
      "score": 74.29,
      "defects": "MAJOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 38363,
          "with": 3214,
          "pct": 92
        },
        "newRead": {
          "without": 697,
          "with": 164,
          "pct": 76
        },
        "written": {
          "without": 173,
          "with": 23,
          "pct": 87
        }
      }
    },
    {
      "id": 103,
      "task": "2026-12-21-unsaved-changes-fixes",
      "date": "2026-12-21",
      "goal": "Unsaved-changes guard: fixes after review",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 37,
      "modelCalls": 198,
      "readK": 24492,
      "writtenK": 117,
      "thinkingK": 56,
      "cacheReuse": 98,
      "toolFailed": 4,
      "toolTotal": 223,
      "filesRead": 37,
      "filesEdited": 8,
      "linesAdded": 1101,
      "linesRemoved": 95,
      "testsPassed": 1444,
      "testsTotal": 1444,
      "score": 91.25,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 26672,
          "with": 2587,
          "pct": 90
        },
        "newRead": {
          "without": 533,
          "with": 126,
          "pct": 76
        },
        "written": {
          "without": 134,
          "with": 17,
          "pct": 87
        }
      }
    },
    {
      "id": 104,
      "task": "2026-12-21-mcp-files-hint",
      "date": "2026-12-21",
      "goal": "MCP: make the search tool's `files` filter obvious to AI assistants",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 14,
      "modelCalls": 120,
      "readK": 10193,
      "writtenK": 42,
      "thinkingK": 15,
      "cacheReuse": 99,
      "toolFailed": 3,
      "toolTotal": 129,
      "filesRead": 16,
      "filesEdited": 5,
      "linesAdded": 338,
      "linesRemoved": 66,
      "testsPassed": 1429,
      "testsTotal": 1429,
      "score": 100,
      "defects": "NONE",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 11357,
          "with": 1278,
          "pct": 89
        },
        "newRead": {
          "without": 212,
          "with": 98,
          "pct": 54
        },
        "written": {
          "without": 50,
          "with": 9,
          "pct": 83
        }
      }
    },
    {
      "id": 105,
      "task": "2026-12-21-test-data-leaks",
      "date": "2026-12-21",
      "goal": "Tests must not write into the real data folder",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 41,
      "modelCalls": 177,
      "readK": 20254,
      "writtenK": 62,
      "thinkingK": 29,
      "cacheReuse": 99,
      "toolFailed": 2,
      "toolTotal": 186,
      "filesRead": 19,
      "filesEdited": 6,
      "linesAdded": 484,
      "linesRemoved": 69,
      "testsPassed": 1445,
      "testsTotal": 1445,
      "score": 93.75,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "ACCURATE",
      "gain": {
        "cached": {
          "without": 22001,
          "with": 1919,
          "pct": 91
        },
        "newRead": {
          "without": 281,
          "with": 109,
          "pct": 61
        },
        "written": {
          "without": 74,
          "with": 12,
          "pct": 84
        }
      }
    },
    {
      "id": 106,
      "task": "2026-12-21-open-document",
      "date": "2026-12-21",
      "goal": "Panel: open a collection's document from its Documents tab",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 86,
      "modelCalls": 243,
      "readK": 25667,
      "writtenK": 354,
      "thinkingK": 264,
      "cacheReuse": 97,
      "toolFailed": 7,
      "toolTotal": 316,
      "filesRead": 34,
      "filesEdited": 10,
      "linesAdded": 1325,
      "linesRemoved": 117,
      "testsPassed": 1453,
      "testsTotal": 1453,
      "score": 100,
      "defects": "NONE",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 26301,
          "with": 1328,
          "pct": 95
        },
        "newRead": {
          "without": 980,
          "with": 284,
          "pct": 71
        },
        "written": {
          "without": 364,
          "with": 10,
          "pct": 97
        }
      }
    },
    {
      "id": 107,
      "task": "2026-12-22-mcp-test-fields",
      "date": "2026-12-22",
      "goal": "Panel MCP test: show only the fields the chosen tool takes",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 28,
      "modelCalls": 222,
      "readK": 27038,
      "writtenK": 104,
      "thinkingK": 32,
      "cacheReuse": 99,
      "toolFailed": 4,
      "toolTotal": 244,
      "filesRead": 39,
      "filesEdited": 9,
      "linesAdded": 1678,
      "linesRemoved": 168,
      "testsPassed": 1455,
      "testsTotal": 1455,
      "score": 92.5,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 30286,
          "with": 3540,
          "pct": 88
        },
        "newRead": {
          "without": 421,
          "with": 129,
          "pct": 69
        },
        "written": {
          "without": 120,
          "with": 16,
          "pct": 87
        }
      }
    },
    {
      "id": 108,
      "task": "2026-12-22-docs-consistency (+1 earlier)",
      "date": "2026-12-22",
      "goal": "Docs: every document agrees with the code",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 23,
      "modelCalls": 131,
      "readK": 13418,
      "writtenK": 54,
      "thinkingK": 24,
      "cacheReuse": 99,
      "toolFailed": 2,
      "toolTotal": 136,
      "filesRead": 10,
      "filesEdited": 2,
      "linesAdded": 567,
      "linesRemoved": 15,
      "testsPassed": 1463,
      "testsTotal": 1463,
      "score": 100,
      "defects": "NONE",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 18651,
          "with": 5395,
          "pct": 71
        },
        "newRead": {
          "without": 329,
          "with": 167,
          "pct": 49
        },
        "written": {
          "without": 78,
          "with": 24,
          "pct": 69
        }
      }
    },
    {
      "id": 109,
      "task": "2026-12-22-test-checklist",
      "date": "2026-12-22",
      "goal": "A hands-on test checklist (Turkish) of every user-visible change since v0.11.0",
      "type": "review",
      "ended": "finished",
      "report": "complete",
      "durationMin": 14,
      "modelCalls": 126,
      "readK": 12821,
      "writtenK": 46,
      "thinkingK": 16,
      "cacheReuse": 99,
      "toolFailed": 2,
      "toolTotal": 153,
      "filesRead": 12,
      "filesEdited": 0,
      "linesAdded": 639,
      "linesRemoved": 44,
      "testsPassed": null,
      "testsTotal": null,
      "score": null,
      "defects": null,
      "confidence": null,
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 14805,
          "with": 2124,
          "pct": 86
        },
        "newRead": {
          "without": 252,
          "with": 111,
          "pct": 56
        },
        "written": {
          "without": 57,
          "with": 11,
          "pct": 80
        }
      }
    },
    {
      "id": 110,
      "task": "2026-12-22-mcp-files-fixes",
      "date": "2026-12-22",
      "goal": "Files search: a wrong SEARCH_FILES_ROOT_MISMATCH, and the MCP test's document picker",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 77,
      "modelCalls": 324,
      "readK": 44582,
      "writtenK": 278,
      "thinkingK": 186,
      "cacheReuse": 98,
      "toolFailed": 11,
      "toolTotal": 351,
      "filesRead": 43,
      "filesEdited": 15,
      "linesAdded": 1359,
      "linesRemoved": 277,
      "testsPassed": 1469,
      "testsTotal": 1469,
      "score": 91.25,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 47404,
          "with": 3684,
          "pct": 92
        },
        "newRead": {
          "without": 1134,
          "with": 272,
          "pct": 76
        },
        "written": {
          "without": 298,
          "with": 21,
          "pct": 93
        }
      }
    },
    {
      "id": 111,
      "task": "2026-12-22-mcp-files-fixes-2",
      "date": "2026-12-22",
      "goal": "Files search under another root: never the wrong document, and an honest 409 text",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 30,
      "modelCalls": 182,
      "readK": 25600,
      "writtenK": 80,
      "thinkingK": 37,
      "cacheReuse": 99,
      "toolFailed": 5,
      "toolTotal": 192,
      "filesRead": 19,
      "filesEdited": 13,
      "linesAdded": 699,
      "linesRemoved": 117,
      "testsPassed": 1477,
      "testsTotal": 1477,
      "score": 85.75,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 28669,
          "with": 3264,
          "pct": 89
        },
        "newRead": {
          "without": 317,
          "with": 122,
          "pct": 61
        },
        "written": {
          "without": 99,
          "with": 19,
          "pct": 81
        }
      }
    },
    {
      "id": 112,
      "task": "2026-12-23-tab-names",
      "date": "2026-12-23",
      "goal": "Panel: clearer names for the collection tabs, and every tab visible",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 30,
      "modelCalls": 200,
      "readK": 29310,
      "writtenK": 68,
      "thinkingK": 24,
      "cacheReuse": 99,
      "toolFailed": 6,
      "toolTotal": 247,
      "filesRead": 29,
      "filesEdited": 16,
      "linesAdded": 639,
      "linesRemoved": 111,
      "testsPassed": 1463,
      "testsTotal": 1463,
      "score": 97.5,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 31052,
          "with": 1943,
          "pct": 94
        },
        "newRead": {
          "without": 301,
          "with": 100,
          "pct": 67
        },
        "written": {
          "without": 77,
          "with": 9,
          "pct": 89
        }
      }
    },
    {
      "id": 113,
      "task": "2026-12-23-ocr-default-tur",
      "date": "2026-12-23",
      "goal": "OCR: new collections start with English and Turkish",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 21,
      "modelCalls": 115,
      "readK": 10331,
      "writtenK": 44,
      "thinkingK": 18,
      "cacheReuse": 99,
      "toolFailed": 1,
      "toolTotal": 137,
      "filesRead": 20,
      "filesEdited": 12,
      "linesAdded": 364,
      "linesRemoved": 138,
      "testsPassed": 1464,
      "testsTotal": 1464,
      "score": 91.25,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 12313,
          "with": 2112,
          "pct": 83
        },
        "newRead": {
          "without": 238,
          "with": 109,
          "pct": 54
        },
        "written": {
          "without": 56,
          "with": 12,
          "pct": 79
        }
      }
    },
    {
      "id": 114,
      "task": "2026-12-23-tab-split",
      "date": "2026-12-23",
      "goal": "Panel: split the API tab into Access keys and Code samples, rename Answer style, move the version to the top",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 33,
      "modelCalls": 227,
      "readK": 34472,
      "writtenK": 73,
      "thinkingK": 25,
      "cacheReuse": 99,
      "toolFailed": 9,
      "toolTotal": 264,
      "filesRead": 32,
      "filesEdited": 25,
      "linesAdded": 863,
      "linesRemoved": 145,
      "testsPassed": 1465,
      "testsTotal": 1465,
      "score": 92.5,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 36296,
          "with": 2183,
          "pct": 94
        },
        "newRead": {
          "without": 484,
          "with": 125,
          "pct": 74
        },
        "written": {
          "without": 83,
          "with": 11,
          "pct": 87
        }
      }
    },
    {
      "id": 115,
      "task": "2026-12-23-pr-113-search-folders",
      "date": "2026-12-23",
      "goal": "Finish PR #113 (`feat(rag): search within document folders`) so it can be merged",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 24,
      "modelCalls": 146,
      "readK": 16388,
      "writtenK": 59,
      "thinkingK": 27,
      "cacheReuse": 99,
      "toolFailed": 4,
      "toolTotal": 155,
      "filesRead": 17,
      "filesEdited": 8,
      "linesAdded": 380,
      "linesRemoved": 99,
      "testsPassed": 1490,
      "testsTotal": 1490,
      "score": 95.18,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 18293,
          "with": 2070,
          "pct": 89
        },
        "newRead": {
          "without": 286,
          "with": 121,
          "pct": 58
        },
        "written": {
          "without": 77,
          "with": 18,
          "pct": 76
        }
      }
    },
    {
      "id": 116,
      "task": "2026-12-23-pr-112-json-jsonl (+1 earlier)",
      "date": "2026-12-23",
      "goal": "Finish PR #112 (`feat(ingestion): index JSON and JSON Lines records`) so it can be merged",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 26,
      "modelCalls": 185,
      "readK": 21891,
      "writtenK": 70,
      "thinkingK": 32,
      "cacheReuse": 99,
      "toolFailed": 7,
      "toolTotal": 184,
      "filesRead": 10,
      "filesEdited": 5,
      "linesAdded": 259,
      "linesRemoved": 14,
      "testsPassed": 1501,
      "testsTotal": 1501,
      "score": 90.54,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 24799,
          "with": 3090,
          "pct": 88
        },
        "newRead": {
          "without": 300,
          "with": 118,
          "pct": 61
        },
        "written": {
          "without": 83,
          "with": 13,
          "pct": 85
        }
      }
    },
    {
      "id": 117,
      "task": "2026-12-23-pr-112-record-context",
      "date": "2026-12-23",
      "goal": "JSON records and neighbouring passages: what a merged context block says about its records",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 30,
      "modelCalls": 174,
      "readK": 21282,
      "writtenK": 56,
      "thinkingK": 24,
      "cacheReuse": 99,
      "toolFailed": 7,
      "toolTotal": 173,
      "filesRead": 25,
      "filesEdited": 8,
      "linesAdded": 451,
      "linesRemoved": 67,
      "testsPassed": 1507,
      "testsTotal": 1507,
      "score": 97.5,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 23721,
          "with": 2617,
          "pct": 89
        },
        "newRead": {
          "without": 287,
          "with": 109,
          "pct": 62
        },
        "written": {
          "without": 69,
          "with": 13,
          "pct": 81
        }
      }
    },
    {
      "id": 118,
      "task": "2026-12-23-docs-final",
      "date": "2026-12-23",
      "goal": "Docs: the documents agree with the code after the latest merges",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 19,
      "modelCalls": 144,
      "readK": 17910,
      "writtenK": 61,
      "thinkingK": 30,
      "cacheReuse": 99,
      "toolFailed": 2,
      "toolTotal": 150,
      "filesRead": 11,
      "filesEdited": 1,
      "linesAdded": 495,
      "linesRemoved": 91,
      "testsPassed": 1480,
      "testsTotal": 1480,
      "score": 100,
      "defects": "NONE",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 20954,
          "with": 3232,
          "pct": 85
        },
        "newRead": {
          "without": 298,
          "with": 111,
          "pct": 63
        },
        "written": {
          "without": 73,
          "with": 13,
          "pct": 83
        }
      }
    },
    {
      "id": 119,
      "task": "2026-12-23-dependabot",
      "date": "2026-12-23",
      "goal": "Dependencies: the six open Dependabot updates, tried one by one",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 55,
      "modelCalls": 213,
      "readK": 26171,
      "writtenK": 98,
      "thinkingK": 32,
      "cacheReuse": 98,
      "toolFailed": 9,
      "toolTotal": 225,
      "filesRead": 16,
      "filesEdited": 3,
      "linesAdded": 893,
      "linesRemoved": 163,
      "testsPassed": 1517,
      "testsTotal": 1517,
      "score": 92.5,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 30609,
          "with": 4859,
          "pct": 84
        },
        "newRead": {
          "without": 550,
          "with": 129,
          "pct": 76
        },
        "written": {
          "without": 118,
          "with": 20,
          "pct": 83
        }
      }
    },
    {
      "id": 120,
      "task": "2026-12-23-files-filter-bound",
      "date": "2026-12-23",
      "goal": "Files search: how many paths can reach the vector store filter",
      "type": "code",
      "ended": "finished",
      "report": "partial",
      "durationMin": 23,
      "modelCalls": 142,
      "readK": 15962,
      "writtenK": 68,
      "thinkingK": 40,
      "cacheReuse": 99,
      "toolFailed": 4,
      "toolTotal": 149,
      "filesRead": 18,
      "filesEdited": 9,
      "linesAdded": 451,
      "linesRemoved": 68,
      "testsPassed": 1520,
      "testsTotal": 1520,
      "score": 97.5,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "ACCURATE",
      "gain": {
        "cached": {
          "without": 17512,
          "with": 1712,
          "pct": 90
        },
        "newRead": {
          "without": 332,
          "with": 170,
          "pct": 49
        },
        "written": {
          "without": 81,
          "with": 13,
          "pct": 84
        }
      }
    },
    {
      "id": 121,
      "task": "2026-12-23-dependabot-119",
      "date": "2026-12-23",
      "goal": "Dependencies: Dependabot #119, TypeScript 7.0.2 → 7.1.2",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 16,
      "modelCalls": 91,
      "readK": 7046,
      "writtenK": 43,
      "thinkingK": 19,
      "cacheReuse": 98,
      "toolFailed": 1,
      "toolTotal": 102,
      "filesRead": 10,
      "filesEdited": 1,
      "linesAdded": 289,
      "linesRemoved": 28,
      "testsPassed": 1517,
      "testsTotal": 1517,
      "score": 100,
      "defects": "NONE",
      "confidence": "High",
      "accuracy": "ACCURATE",
      "gain": {
        "cached": {
          "without": 7857,
          "with": 960,
          "pct": 88
        },
        "newRead": {
          "without": 238,
          "with": 89,
          "pct": 63
        },
        "written": {
          "without": 51,
          "with": 8,
          "pct": 84
        }
      }
    },
    {
      "id": 122,
      "task": "2026-12-23-pr-120-opensearch",
      "date": "2026-12-23",
      "goal": "Finish PR #120 (`feat(vector-store): add OpenSearch`) so it can be merged",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 29,
      "modelCalls": 155,
      "readK": 19340,
      "writtenK": 60,
      "thinkingK": 29,
      "cacheReuse": 99,
      "toolFailed": 2,
      "toolTotal": 154,
      "filesRead": 11,
      "filesEdited": 9,
      "linesAdded": 205,
      "linesRemoved": 49,
      "testsPassed": 1524,
      "testsTotal": 1524,
      "score": 92.5,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 21239,
          "with": 2078,
          "pct": 90
        },
        "newRead": {
          "without": 310,
          "with": 131,
          "pct": 58
        },
        "written": {
          "without": 75,
          "with": 15,
          "pct": 80
        }
      }
    },
    {
      "id": 123,
      "task": "2026-12-24-pr-122-metadata-filter",
      "date": "2026-12-24",
      "goal": "Finish PR #122 (`feat(rag): filter searches by record metadata`) so it can be merged",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 39,
      "modelCalls": 170,
      "readK": 22680,
      "writtenK": 88,
      "thinkingK": 46,
      "cacheReuse": 99,
      "toolFailed": 4,
      "toolTotal": 179,
      "filesRead": 17,
      "filesEdited": 8,
      "linesAdded": 590,
      "linesRemoved": 142,
      "testsPassed": 1548,
      "testsTotal": 1548,
      "score": 93.75,
      "defects": "MINOR",
      "confidence": "Medium",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 26191,
          "with": 3711,
          "pct": 86
        },
        "newRead": {
          "without": 330,
          "with": 130,
          "pct": 61
        },
        "written": {
          "without": 104,
          "with": 16,
          "pct": 84
        }
      }
    },
    {
      "id": 124,
      "task": "2026-12-24-pr-122-followup",
      "date": "2026-12-24",
      "goal": "PR #122 follow-up: live databases, odd values, and the roadmap entry",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 143,
      "modelCalls": 537,
      "readK": 67283,
      "writtenK": 253,
      "thinkingK": 114,
      "cacheReuse": 99,
      "toolFailed": 20,
      "toolTotal": 551,
      "filesRead": 35,
      "filesEdited": 10,
      "linesAdded": 1866,
      "linesRemoved": 171,
      "testsPassed": 1549,
      "testsTotal": 1549,
      "score": 92.5,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 70513,
          "with": 4140,
          "pct": 94
        },
        "newRead": {
          "without": 1056,
          "with": 147,
          "pct": 86
        },
        "written": {
          "without": 277,
          "with": 25,
          "pct": 91
        }
      }
    },
    {
      "id": 125,
      "task": "2026-12-24-pr-122-docs-fix",
      "date": "2026-12-24",
      "goal": "Metadata filter: make the docs and the review text match what the tests pin",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 29,
      "modelCalls": 150,
      "readK": 17088,
      "writtenK": 55,
      "thinkingK": 25,
      "cacheReuse": 99,
      "toolFailed": 7,
      "toolTotal": 149,
      "filesRead": 15,
      "filesEdited": 4,
      "linesAdded": 203,
      "linesRemoved": 39,
      "testsPassed": 1549,
      "testsTotal": 1549,
      "score": 88.75,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 20995,
          "with": 4068,
          "pct": 81
        },
        "newRead": {
          "without": 307,
          "with": 146,
          "pct": 52
        },
        "written": {
          "without": 80,
          "with": 24,
          "pct": 70
        }
      }
    },
    {
      "id": 126,
      "task": "2026-12-24-qwen-tasks-prune",
      "date": "2026-12-24",
      "goal": "Which task-folder files the setup still needs",
      "type": "review",
      "ended": "finished",
      "report": "complete",
      "durationMin": 61,
      "modelCalls": 180,
      "readK": 22540,
      "writtenK": 87,
      "thinkingK": 40,
      "cacheReuse": 99,
      "toolFailed": 16,
      "toolTotal": 179,
      "filesRead": 10,
      "filesEdited": 0,
      "linesAdded": 675,
      "linesRemoved": 115,
      "testsPassed": null,
      "testsTotal": null,
      "score": null,
      "defects": null,
      "confidence": null,
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 23916,
          "with": 1565,
          "pct": 93
        },
        "newRead": {
          "without": 293,
          "with": 103,
          "pct": 65
        },
        "written": {
          "without": 100,
          "with": 13,
          "pct": 87
        }
      }
    },
    {
      "id": 127,
      "task": "2026-12-24-metadata-panel-design",
      "date": "2026-12-24",
      "goal": "Metadata filter in the panel: a design to approve",
      "type": "review",
      "ended": "finished",
      "report": "complete",
      "durationMin": 10,
      "modelCalls": 81,
      "readK": 9107,
      "writtenK": 45,
      "thinkingK": 20,
      "cacheReuse": 98,
      "toolFailed": 4,
      "toolTotal": 105,
      "filesRead": 26,
      "filesEdited": 0,
      "linesAdded": 608,
      "linesRemoved": 27,
      "testsPassed": null,
      "testsTotal": null,
      "score": null,
      "defects": null,
      "confidence": null,
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 11154,
          "with": 2199,
          "pct": 80
        },
        "newRead": {
          "without": 268,
          "with": 117,
          "pct": 56
        },
        "written": {
          "without": 59,
          "with": 14,
          "pct": 77
        }
      }
    },
    {
      "id": 128,
      "task": "2026-12-24-doc-consistency",
      "date": "2026-12-24",
      "goal": "Documentation consistency: seven claims from an outside review",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 18,
      "modelCalls": 165,
      "readK": 19014,
      "writtenK": 49,
      "thinkingK": 22,
      "cacheReuse": 98,
      "toolFailed": 6,
      "toolTotal": 164,
      "filesRead": 24,
      "filesEdited": 3,
      "linesAdded": 267,
      "linesRemoved": 50,
      "testsPassed": 1549,
      "testsTotal": 1549,
      "score": 97.5,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "MINOR MISTAKES",
      "gain": {
        "cached": {
          "without": 20385,
          "with": 1665,
          "pct": 92
        },
        "newRead": {
          "without": 405,
          "with": 111,
          "pct": 73
        },
        "written": {
          "without": 60,
          "with": 11,
          "pct": 82
        }
      }
    },
    {
      "id": 129,
      "task": "2026-12-24-readme-features",
      "date": "2026-12-24",
      "goal": "README: a structured, professional Features section",
      "type": "code",
      "ended": "finished",
      "report": "partial",
      "durationMin": 34,
      "modelCalls": 141,
      "readK": 14641,
      "writtenK": 57,
      "thinkingK": 27,
      "cacheReuse": 99,
      "toolFailed": 3,
      "toolTotal": 150,
      "filesRead": 8,
      "filesEdited": 0,
      "linesAdded": 315,
      "linesRemoved": 35,
      "testsPassed": 1549,
      "testsTotal": 1549,
      "score": 90,
      "defects": "MINOR",
      "confidence": "High",
      "accuracy": "SIGNIFICANT MISTAKES",
      "gain": {
        "cached": {
          "without": 16502,
          "with": 2022,
          "pct": 88
        },
        "newRead": {
          "without": 269,
          "with": 108,
          "pct": 60
        },
        "written": {
          "without": 68,
          "with": 11,
          "pct": 84
        }
      }
    },
    {
      "id": 130,
      "task": "2026-12-24-readme-features-short",
      "date": "2026-12-24",
      "goal": "README Features: short, scannable bullets",
      "type": "code",
      "ended": "finished",
      "report": "complete",
      "durationMin": 46,
      "modelCalls": 140,
      "readK": 19156,
      "writtenK": 69,
      "thinkingK": 34,
      "cacheReuse": 99,
      "toolFailed": 10,
      "toolTotal": 144,
      "filesRead": 15,
      "filesEdited": 1,
      "linesAdded": 422,
      "linesRemoved": 9,
      "testsPassed": null,
      "testsTotal": null,
      "score": null,
      "defects": null,
      "confidence": null,
      "accuracy": null,
      "gain": {
        "cached": null,
        "newRead": null,
        "written": null
      }
    }
  ]
};
