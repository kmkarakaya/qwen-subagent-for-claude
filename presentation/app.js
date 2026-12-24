(function () {
  "use strict";

  const DATA = window.QWEN_DATA;
  const tasks = DATA.tasks;
  const totals = DATA.totals;
  const infra = DATA.infra;

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const fmt = (n) => (n === null || n === undefined ? "–" : n.toLocaleString("en-US"));
  const fmtK = (n) => (n === null || n === undefined ? "–" : n.toLocaleString("en-US") + "k");

  const C = {
    gold: "#c8a870",
    navy: "#16130e",
    borderDark: "#35301f",
    borderLight: "#35301f",
    hintDark: "#8a8071",
    hintLight: "#8a8071",
    mutedDark: "#b3aa99",
    mutedLight: "#b3aa99",
    good: "#9dbb86",
    bad: "#d68b76",
  };

  /* ===========================================
     SLIDE PRESENTATION CONTAINER
     =========================================== */
  class SlidePresentation {
    constructor() {
      this.slides = $$(".slide");
      this.currentSlide = 0;
      this.step = 0;
      this.stage = $("#deckStage");
      this.dotsWrap = $("#dots");
      this.setupStageScale();
      this.setupDots();
      this.setupKeyboardNav();
      this.setupTouchNav();
      this.setupWheelNav();
      this.setupClickNav();
    }

    /* Fixed 16:9 stage: one transform scales the whole 1920×1080 canvas */
    setupStageScale() {
      const scale = () => {
        const factor = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
        const x = (window.innerWidth - 1920 * factor) / 2;
        const y = (window.innerHeight - 1080 * factor) / 2;
        this.stage.style.transform = `translate(${x}px, ${y}px) scale(${factor})`;
      };
      scale();
      window.addEventListener("resize", scale);
    }

    setupDots() {
      this.slides.forEach((s, i) => {
        const b = document.createElement("button");
        b.className = "dot-btn" + (i === 0 ? " active" : "");
        b.title = s.dataset.title || "Slide " + (i + 1);
        b.addEventListener("click", () => this.showSlide(i));
        this.dotsWrap.appendChild(b);
      });
      this.dotBtns = $$(".dot-btn");
    }

    setupKeyboardNav() {
      document.addEventListener("keydown", (e) => {
        if (e.target.matches("input, select, textarea, [contenteditable='true']")) return;
        if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") {
          e.preventDefault();
          this.next();
        } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
          e.preventDefault();
          this.prev();
        } else if (e.key === "Home") this.showSlide(0);
        else if (e.key === "End") this.showSlide(this.slides.length - 1);
        else if (e.key === "Escape") {
          if (this.hasSteps() && this.step > 0) this.setStep(0);
          else closeDrawer();
        }
      });
    }

    setupTouchNav() {
      let startX = 0, startY = 0;
      document.addEventListener("touchstart", (e) => {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
      }, { passive: true });
      document.addEventListener("touchend", (e) => {
        const dx = e.changedTouches[0].clientX - startX;
        const dy = e.changedTouches[0].clientY - startY;
        if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy)) return;
        this.nextOrPrev(dx < 0);
      }, { passive: true });
    }

    setupWheelNav() {
      let lock = false;
      document.addEventListener("wheel", (e) => {
        if (e.target.closest(".table-wrap, .drawer, .flow-diagram, .flow-detail, .evidence-files, .port-rows, .port-places, .prompt-block, .fig-full, .fig-split, .heat, .mech, .rank-list, .stat-strip, .pair-rows")) return;
        if (lock || Math.abs(e.deltaY) < 24) return;
        lock = true;
        this.nextOrPrev(e.deltaY > 0);
        setTimeout(() => { lock = false; }, 700);
      }, { passive: true });
    }

    /* Clicking a group focuses it; clicking the group that already holds the
       focus moves on to the next one, so a slide can be walked with the mouse. */
    setupClickNav() {
      document.addEventListener("click", (e) => {
        const group = e.target.closest(".slide.active [data-step]");
        if (!group) return;
        if (e.target.closest("button, a, input, select, tr, .rank-row, .heat-cell, .fd-node, .copy-btn")) return;
        const slide = group.closest(".slide");
        if (!slide.classList.contains("has-steps")) return;
        const groups = this.stepGroups(slide);
        const index = groups.indexOf(group);
        if (this.step === index + 1) this.setStep(this.step + 1);
        else this.setStep(index + 1);
      });
    }

    /* --- steps: heading first, then one group at a time ----------------
       Step 0 = the slide's heading and lead only, every group still hidden.
       Step k = group k-1 holds the focus, the groups before it stay on
       screen dimmed, the ones after it are not shown yet. */
    stepGroups(slide) {
      return Array.from(slide.querySelectorAll("[data-step]"));
    }
    hasSteps() {
      return this.stepGroups(this.slides[this.currentSlide]).length > 0;
    }
    /* A slide may split its LAST group into sub-steps: the group stays on
       screen while the items inside it take the focus one at a time (the
       flow diagram walks its nodes this way). Registered by the builder as
       slide.__substeps = { count, set(k) }. */
    subStepController(slide) {
      return slide.__substeps || null;
    }
    /* Steps spent on the groups before the sub-stepped one. */
    headSteps(slide) {
      const groups = this.stepGroups(slide);
      return this.subStepController(slide) ? Math.max(0, groups.length - 1) : groups.length;
    }
    stepCount() {
      const slide = this.slides[this.currentSlide];
      if (!this.stepGroups(slide).length) return 0;
      const ctrl = this.subStepController(slide);
      return this.headSteps(slide) + (ctrl ? ctrl.count : 0);
    }
    setStep(n) {
      const slide = this.slides[this.currentSlide];
      const groups = this.stepGroups(slide);
      if (!groups.length) return;
      const ctrl = this.subStepController(slide);
      const head = this.headSteps(slide);
      const total = head + (ctrl ? ctrl.count : 0);
      const next = Math.max(0, Math.min(n, total));
      /* which group holds the focus at a given step */
      const groupAt = (s) => (s === 0 ? -1 : (s <= head ? s - 1 : head));
      const was = groupAt(this.step);
      const now = groupAt(next);
      this.step = next;
      groups.forEach((g, i) => {
        const on = next > 0 && i === now;
        g.classList.toggle("is-focus", on);
        g.classList.toggle("is-past", !on && i < now);
      });
      slide.querySelectorAll(".step-dots i").forEach((d, i) => {
        d.classList.toggle("done", i < next - 1);
        d.classList.toggle("on", i === next - 1);
      });
      const label = slide.querySelector(".step-hint-text");
      if (label) {
        label.textContent = next === 0 ? "Reveal" : (next === total ? "Next slide" : "Next");
      }
      if (now >= 0 && now !== was) revealGroup(groups[now]);
      if (ctrl) ctrl.set(next <= head ? 0 : next - head);
    }
    next() {
      const total = this.stepCount();
      if (this.step < total) this.setStep(this.step + 1);
      else this.showSlide(this.currentSlide + 1);
    }
    prev() {
      if (this.step > 0) this.setStep(this.step - 1);
      else this.showSlide(this.currentSlide - 1);
    }
    nextOrPrev(forward) {
      if (forward) this.next();
      else this.prev();
    }

    showSlide(index) {
      const next = Math.max(0, Math.min(index, this.slides.length - 1));
      this.slides.forEach((slide, i) => {
        const on = i === next;
        if (!on && slide.classList.contains("visible")) slide.classList.remove("visible", "active");
        if (on) {
          /* restart the entrance animation on the incoming slide */
          slide.classList.remove("visible");
          void slide.offsetWidth;
        }
      });
      const slide = this.slides[next];
      slide.classList.add("active");
      void slide.offsetWidth;
      slide.classList.add("visible");
      this.slides.forEach((s, i) => { if (i !== next) s.classList.remove("active"); });
      this.dotBtns.forEach((b, i) => b.classList.toggle("active", i === next));
      this.currentSlide = next;
      this.step = 0;
      this.prepareSteps(slide);
      playMotion(slide);
      $("#progressBar").style.width = ((next + 1) / this.slides.length) * 100 + "%";
      try {
        if (location.hash !== "#" + (next + 1)) history.replaceState(null, "", "#" + (next + 1));
      } catch (e) { /* file:// may refuse history updates */ }
      onSlideEnter(next);
    }

    /* Build the step indicator. Nothing is focused yet: the slide enters with
       its heading and lead only, and the first step reveals the first group. */
    prepareSteps(slide) {
      const groups = this.stepGroups(slide);
      const chrome = slide.querySelector(".chrome");
      groups.forEach((g) => g.classList.remove("is-focus", "is-past"));
      if (!groups.length) {
        slide.classList.remove("has-steps");
        return;
      }
      slide.classList.add("has-steps");
      const floating = !chrome;
      const host = chrome || slide;
      if (!host.querySelector(floating ? ":scope > .step-dots" : ".step-dots")) {
        const right = chrome && chrome.querySelector(".chrome-counter");
        const wrap = document.createElement("span");
        wrap.className = floating ? "step-dots floating" : "step-dots";
        wrap.innerHTML = Array.from({ length: this.stepCount() }, () => "<i></i>").join("") +
          '<span class="step-hint" title="Reveal the groups one by one with the right arrow">' +
          '<span class="step-hint-text">Reveal</span> <kbd>&rarr;</kbd></span>';
        if (right) right.after(wrap);
        else host.appendChild(wrap);
      }
      this.setStep(0);
    }
  }

  /* ===========================================
     ENTRANCE MOTION
     Marks inside SVGs and bar rows get a staggered delay through the CSS
     custom property --d. Re-assigning it is what makes the animation replay.
     Content that lives in a [data-step] group is left alone here: it animates
     when its group is revealed (see revealGroup), not when the slide enters.
     =========================================== */
  const MOTION_CLASSES = ["m-grow", "m-pop", "m-fade", "m-rise", "m-bar"];

  function animateMarks(root, skipGrouped) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const keep = (el) => !skipGrouped || !el.closest("[data-step]");
    let k = 0;
    const set = (el, base) => { el.style.setProperty("--d", (base + k++ * 0.022).toFixed(3) + "s"); };
    const pick = (sel, host) => Array.from((host || root).querySelectorAll(sel)).filter(keep);

    root.querySelectorAll("svg").forEach((svg) => {
      k = 0;
      pick(".hist-bar, .ef-bar, .tl-bar", svg).forEach((el) => { el.classList.add("m-grow"); set(el, 0.15); });
      pick(".sc-dot, .tl-dot", svg).forEach((el) => { el.classList.add("m-pop"); set(el, 0.3); });
      k = 0;
      pick("text", svg).forEach((el) => { el.classList.add("m-fade"); set(el, 0.1); });
      k = 0;
      pick("path", svg).forEach((el) => { el.classList.add("m-fade"); set(el, 0.45); });
    });

    k = 0;
    pick(".pair-fill, .mech-row-fill, .mech-spark-bar, .rubric-seg, .strip-item, .heat-cell, .rank-row")
      .forEach((el) => { el.classList.add(el.classList.contains("heat-cell") || el.classList.contains("rank-row") ? "m-rise" : "m-bar"); set(el, 0.2); });
  }

  function playMotion(slide) {
    animateMarks(slide, true);
  }

  /* Bars whose width comes from data-width: 0% and back, so they grow. */
  function growWidthBars(root) {
    const bars = Array.from(root.querySelectorAll(".gain-bar > i, .acc-track > i"));
    if (!bars.length) return;
    bars.forEach((el) => { el.style.width = "0%"; });
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        bars.forEach((el) => { el.style.width = el.dataset.width + "%"; });
      });
    });
  }

  /* A [data-step] group just took the focus: replay its own entrance. */
  function revealGroup(group) {
    group.querySelectorAll("." + MOTION_CLASSES.join(", .")).forEach((el) => {
      MOTION_CLASSES.forEach((c) => el.classList.remove(c));
    });
    void group.offsetWidth;
    animateMarks(group, false);
    growWidthBars(group);
    runCounters(group, true);
  }

  /* ===========================================
     COUNT-UP ANIMATION
     =========================================== */
  function animateCount(el) {
    const target = parseFloat(el.dataset.count);
    const decimals = parseInt(el.dataset.decimals || "0", 10);
    const suffix = el.dataset.suffix || "";
    const format = (v) => v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix;
    const dur = 420;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.textContent = format(target);
      return;
    }
    let start = null;
    function tick(now) {
      if (start === null) start = now;
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = format(target * eased);
      if (p < 1) requestAnimationFrame(tick);
      else el.textContent = format(target);
    }
    requestAnimationFrame(tick);
    setTimeout(() => { el.textContent = format(target); }, dur + 120);
  }

  const counted = new WeakSet();
  function runCounters(root, force) {
    root.querySelectorAll("[data-count]").forEach((el) => {
      if (counted.has(el) && !force) return;
      counted.add(el);
      animateCount(el);
    });
  }

  /* ===========================================
     SLIDE 5 — INTERACTIVE FLOW DIAGRAM
     =========================================== */
  const FLOW = [
    {
      stage: "01",
      name: "Task setup",
      nodes: [
        {
          id: "new-task.sh",
          sub: "folder + branch",
          actor: "Claude · Opus",
          who: "Claude (Opus) types the command",
          when: "Step 1, the moment you say \u201clet Qwen do this one\u201d",
          desc: "Claude runs it. It opens tasks/<date-slug>/ and the branch qwen/<task> off main, and writes the task into tasks/NEXT.md. Every task gets its own folder and its own branch; main is never touched.",
          runs: "bash .local/qwen/scripts/new-task.sh <slug> --code main",
          writes: "tasks/<date-slug>/ · branch qwen/<task> · tasks/NEXT.md",
          reads: "main",
        },
        {
          id: "prompt.md",
          sub: "the brief",
          actor: "Claude · Opus",
          who: "Claude (Opus) writes it by hand, no script",
          when: "Step 2, before anything is run",
          desc: "The brief Claude writes for Qwen: a title, a C1..Cn checklist with one check per item, 2-3 traps, and only open questions. The expected answer is never written down, so nobody can grade from an answer key.",
          runs: "nothing \u2014 written by Opus",
          writes: "tasks/<date-slug>/prompt.md",
          reads: "your task definition",
        },
      ],
    },
    {
      stage: "02",
      name: "Implementation",
      nodes: [
        {
          id: "run.sh",
          sub: "launch Qwen",
          actor: "Claude starts it",
          who: "Claude starts it in the background; Qwen does the work",
          when: "Step 3, then it runs unattended for as long as it needs",
          desc: "Claude starts Qwen Code headless with no turn cap and no time cap. Qwen reads RULES.md and the brief, codes step by step, commits each step, runs the tests. When it exits, run.sh measures the run.",
          runs: "bash run.sh <task>   (background)",
          writes: "run.log · status.txt · git-before/after.txt · session-<id>.jsonl",
          reads: "RULES.md · prompt.md",
        },
        {
          id: "stall-watch.sh",
          sub: "stall watcher",
          actor: "Script · background",
          who: "Claude starts it next to run.sh",
          when: "For the whole run, checked every minute",
          desc: "Writes STALLED when nothing moved for 10 minutes. It replaced the 300-turn cap \u2014 that cap once cut a productive run short and the task scored 68.75.",
          runs: "bash stall-watch.sh <task>",
          writes: "the STALLED marker in the task folder",
          reads: "activity.txt · the run's own files",
        },
        {
          id: "watch.mjs",
          sub: "live view",
          actor: "You · human",
          who: "You, in a terminal, only if you feel like watching",
          when: "Any time while the run is alive",
          desc: "The live view of the run: which tool call, which file, for how long. Nothing depends on it \u2014 the run does not know it is being watched, and it never changes what Qwen does.",
          runs: "node .local/qwen/scripts/watch.mjs",
          writes: "nothing \u2014 terminal output only",
          reads: "activity.txt · session-<id>.jsonl",
        },
        {
          id: "report.md",
          sub: "the report",
          actor: "Qwen Code · local",
          who: "Qwen runs both scripts itself, then fixes its report",
          when: "The last thing Qwen does, before its final line",
          desc: "Qwen writes its own report. report-facts.cjs hands it the measured numbers so it quotes them instead of remembering them, and report-lint.cjs refuses the report until every C<n> row, every path:line and every test total matches what was measured. Its last line is REPORT COMPLETE.",
          runs: "report-facts.cjs \u2192 report-lint.cjs, by Qwen",
          writes: "report.md · facts.md · facts.txt · facts/",
          reads: "the diff · its own transcript · prompt.md",
        },
      ],
    },
    {
      stage: "03",
      name: "Audit",
      nodes: [
        {
          id: "CHECK.md",
          sub: "auditor brief",
          actor: "Sonnet · checker agent",
          who: "Claude (Opus) starts the Sonnet checker with this brief",
          when: "Right after the run finishes",
          desc: "The auditor follows CHECK.md: verify every claim in report.md against the transcript and the code, write findings with evidence, quote each wrong statement with its size. It never sees the expected answer and never writes a number.",
          runs: "Sonnet subagent, on the CHECK.md brief",
          writes: "score.json · report-check.json (judgements only)",
          reads: "report.md · the diff · the transcript",
        },
        {
          id: "checks.cjs",
          sub: "tests + hygiene",
          actor: "Script · the auditor runs it",
          who: "The auditor runs it once, on the task branch",
          when: "While it checks, at the commit the run ended on",
          desc: "Runs the project's tests and both type checks, and measures git hygiene. The numbers come from commands, never from a model's summary, and score.cjs refuses a score that contradicts them.",
          runs: "node checks.cjs <task>",
          writes: "checks.txt · check/{test, typecheck, typecheck_test}.txt",
          reads: "the repo · git",
        },
      ],
    },
    {
      stage: "04",
      name: "Scoring",
      nodes: [
        {
          id: "score.cjs",
          sub: "score + verdict",
          actor: "Script",
          who: "The auditor calls it; index.sh calls it again for every task",
          when: "After score.json is written",
          desc: "The arithmetic: plan completion, grades, points, the total, the defect level, the verdict \u2014 all by the rules in RUBRIC.md. It refuses a score.json that is incomplete or contradicts checks.txt. A script does the maths, not a model.",
          runs: "node score.cjs <task>",
          writes: "evaluation.md · score.accepted",
          reads: "score.json · checks.txt",
        },
        {
          id: "report-check.cjs",
          sub: "report accuracy",
          actor: "Script",
          who: "The auditor calls it; index.sh calls it again for every task",
          when: "After report-check.json is written",
          desc: "How honest the report was. Every issue must quote a sentence that really is in report.md, and a measured failure the report hides cannot end in a good verdict. The checker never writes the verdict \u2014 this does.",
          runs: "node report-check.cjs <task>",
          writes: "check.txt",
          reads: "report.md · report-check.json · status.txt",
        },
      ],
    },
    {
      stage: "05",
      name: "Decision",
      nodes: [
        {
          id: "index.sh",
          sub: "record it",
          actor: "Claude runs it",
          who: "Claude (Opus), after reading the diff itself",
          when: "Once the score and the accuracy exist",
          desc: "Rebuilds INDEX.md from the files the scripts wrote: one row per task, with effort.cjs, activity.cjs, check-cost.cjs and opus-cost.cjs run first, and score.cjs / report-check.cjs re-run for every task. Nothing is typed into the index by hand.",
          runs: "bash index.sh   (+ check-cost.cjs)",
          writes: "INDEX.md · activity.txt · check-cost.txt",
          reads: "status.txt · effort.txt · checks.txt · score.json · report-check.json",
        },
        {
          id: "push · PR · merge",
          sub: "human approval",
          actor: "You · human",
          who: "You. Claude only pushes with your OK",
          when: "Last, after reading the summary",
          desc: "Claude summarises the run; with your OK it pushes, opens the PR and CI runs, then the branch is squash-merged. Qwen never pushes and never opens a pull request on its own \u2014 that is a written rule.",
          runs: "git push · gh pr create · gh pr merge",
          writes: "the merged commit on main",
          reads: "the summary · CI",
        },
      ],
    },
  ];

  /* The 12 nodes in the order the audience walks them, across the 5 stages. */
  const FLOW_FLAT = [];
  FLOW.forEach((st, si) => st.nodes.forEach((n, ni) => FLOW_FLAT.push({ node: n, si, ni })));

  /* Short "who" tag printed on the node itself; the full sentence is in the
     detail panel. Same order as FLOW_FLAT. */
  const FLOW_TAGS = ["Claude", "Claude", "Claude", "script", "you", "Qwen",
    "Sonnet", "auditor", "script", "script", "Claude", "you"];

  function buildFlow() {
    const wrap = $("#flowDiagram");
    if (!wrap) return;

    const html = FLOW.map((st, si) => {
      const nodes = st.nodes.map((n, ni) => {
        const k = FLOW_FLAT.findIndex((f) => f.si === si && f.ni === ni) + 1;
        return `
        <button class="fd-node" data-stage="${si}" data-node="${ni}">
          <span class="fd-node-l1"><span class="fd-node-k">${k}</span><span class="fd-node-id">${escapeHtml(n.id)}</span></span>
          <span class="fd-node-l2"><span class="fd-node-who">${escapeHtml(FLOW_TAGS[k - 1])}</span><span class="fd-node-sep">&middot;</span><span class="fd-node-sub">${escapeHtml(n.sub)}</span></span>
        </button>`;
      }).join("");
      const arrow = si < FLOW.length - 1 ? `<div class="fd-arrow">&rsaquo;</div>` : "";
      return `
        <div class="fd-stage">
          <div class="fd-stage-head">
            <span class="fd-stage-num">${st.stage}</span>
            <span class="fd-stage-name">${escapeHtml(st.name)}</span>
          </div>
          <div class="fd-nodes">${nodes}</div>
        </div>${arrow}`;
    }).join("");

    wrap.innerHTML = html;

    const nodes = Array.from(wrap.querySelectorAll(".fd-node"));
    const stages = Array.from(wrap.querySelectorAll(".fd-stage"));
    const arrows = Array.from(wrap.querySelectorAll(".fd-arrow"));
    const slide = wrap.closest(".slide");

    /* k = 1..12: node k-1 holds the focus, earlier ones stay dimmed, later
       ones wait. k = 0 is the state before the group is revealed. */
    function applyFlowStep(k) {
      nodes.forEach((el, i) => {
        el.classList.toggle("is-focus", k > 0 && i === k - 1);
        el.classList.toggle("is-past", k > 0 && i < k - 1);
        el.classList.toggle("is-ahead", k > 0 && i > k - 1);
      });
      const cur = k > 0 ? FLOW_FLAT[k - 1].si : -1;
      stages.forEach((el, i) => {
        el.classList.toggle("is-current", i === cur);
        el.classList.toggle("is-past", cur >= 0 && i < cur);
        el.classList.toggle("is-ahead", cur >= 0 && i > cur);
      });
      arrows.forEach((el, i) => el.classList.toggle("is-lit", cur >= 0 && i < cur));
      const counter = slide.querySelector(".flow-walk-count");
      if (counter) counter.textContent = k > 0 ? String(k) : "\u2013";
      if (k > 0) showFlowDetail(FLOW_FLAT[k - 1].node);
    }

    /* Clicking a node jumps the walkthrough to it, so the presenter can
       point at one without pressing the arrow five times. */
    nodes.forEach((el, i) => {
      el.addEventListener("click", () => {
        if (presentation.currentSlide !== presentation.slides.indexOf(slide)) return;
        if (!slide.classList.contains("has-steps")) return;
        presentation.setStep(presentation.headSteps(slide) + i + 1);
      });
    });

    slide.__substeps = { count: FLOW_FLAT.length, set: applyFlowStep };
    applyFlowStep(0);
    showFlowDetail(FLOW_FLAT[0].node);
  }

  function showFlowDetail(node) {
    const el = $("#flowDetail");
    if (!el) return;
    el.innerHTML = `
      <div class="fd-detail-head">
        <span class="fd-detail-id">${escapeHtml(node.id)}</span>
        <span class="fd-detail-actor">${escapeHtml(node.actor)}</span>
      </div>
      <div class="fd-whenwho">
        <div class="fd-meta-item">
          <span class="fd-meta-label">Who runs it</span>
          <span class="fd-meta-value fd-who">${escapeHtml(node.who)}</span>
        </div>
        <div class="fd-meta-item">
          <span class="fd-meta-label">When</span>
          <span class="fd-meta-value">${escapeHtml(node.when)}</span>
        </div>
      </div>
      <p class="fd-detail-desc">${escapeHtml(node.desc)}</p>
      <div class="fd-detail-meta">
        <div class="fd-meta-item">
          <span class="fd-meta-label">Runs</span>
          <span class="fd-meta-value">${escapeHtml(node.runs)}</span>
        </div>
        <div class="fd-meta-item">
          <span class="fd-meta-label">Writes</span>
          <span class="fd-meta-value">${escapeHtml(node.writes)}</span>
        </div>
        <div class="fd-meta-item">
          <span class="fd-meta-label">Reads</span>
          <span class="fd-meta-value">${escapeHtml(node.reads)}</span>
        </div>
      </div>`;
  }

  /* ===========================================
     SLIDE 4 — ONE PROMPT (copy to clipboard)
     =========================================== */
  function setupCopyPrompt() {
    const btn = $("#copyPrompt");
    const text = $("#promptText");
    if (!btn || !text) return;
    btn.addEventListener("click", () => {
      const value = text.innerText.trim();
      const done = () => {
        btn.classList.add("done");
        btn.textContent = "Copied";
        setTimeout(() => { btn.classList.remove("done"); btn.textContent = "Copy"; }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(value).then(done, done);
      } else {
        const ta = document.createElement("textarea");
        ta.value = value;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); } catch (e) { /* ignore */ }
        document.body.removeChild(ta);
        done();
      }
    });
  }

  /* ===========================================
     SLIDE 5 — MACHINERY MAP (18 scripts)
     =========================================== */
  const INFRA_STAGES = ["Open", "Run", "Report", "Measure", "Score", "Cost", "Record", "Yours"];

  function buildInfra() {
    const wrap = $("#infraMap");
    if (!wrap) return;

    const loc = $("#infraLoc");
    if (loc) loc.textContent = fmt(infra.scriptLoc);

    const html = INFRA_STAGES.map((stage, si) => {
      const nodes = infra.scripts.filter((s) => s.stage === stage);
      const items = nodes.map((n) => `
        <button class="fd-node" data-script="${escapeHtml(n.name)}">
          <span class="fd-node-id">${escapeHtml(n.name)}</span>
        </button>`).join("");
      return `
        <div class="fd-stage">
          <div class="fd-stage-head">
            <span class="fd-stage-num">${String(si + 1).padStart(2, "0")}</span>
            <span class="fd-stage-name">${escapeHtml(stage)}</span>
          </div>
          <div class="fd-nodes">${items}</div>
        </div>`;
    }).join("");

    wrap.innerHTML = html;
    wrap.querySelectorAll(".fd-node").forEach((btn) => {
      btn.addEventListener("click", () => {
        wrap.querySelectorAll(".fd-node").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        showInfraDetail(infra.scripts.find((s) => s.name === btn.dataset.script));
      });
    });

    const first = wrap.querySelector(".fd-node");
    if (first) { first.classList.add("active"); showInfraDetail(infra.scripts[0]); }
  }

  function showInfraDetail(node) {
    const el = $("#infraDetail");
    if (!el || !node) return;
    el.innerHTML = `
      <div class="fd-detail-head">
        <span class="fd-detail-id">${escapeHtml(node.name)}</span>
        <span class="fd-detail-actor">stage ${escapeHtml(node.stage)}</span>
      </div>
      <div class="fd-whenwho">
        <div class="fd-meta-item">
          <span class="fd-meta-label">Who runs it</span>
          <span class="fd-meta-value fd-who">${escapeHtml(node.who)}</span>
        </div>
        <div class="fd-meta-item">
          <span class="fd-meta-label">When</span>
          <span class="fd-meta-value">${escapeHtml(node.when)}</span>
        </div>
      </div>
      <div class="infra-blocks">
        <div class="infra-does">
          <span class="infra-byhand-label">What it does</span>
          <p>${escapeHtml(node.does)}</p>
        </div>
        <div class="infra-byhand">
          <span class="infra-byhand-label">Without it, by hand</span>
          <p>${escapeHtml(node.byHand)}</p>
        </div>
      </div>
      <div class="fd-detail-meta">
        <div class="fd-meta-item">
          <span class="fd-meta-label">Lines</span>
          <span class="fd-meta-value">${fmt(node.loc)}</span>
        </div>
        <div class="fd-meta-item">
          <span class="fd-meta-label">Lives in</span>
          <span class="fd-meta-value">scripts/${escapeHtml(node.name)}</span>
        </div>
        <div class="fd-meta-item">
          <span class="fd-meta-label">Whole box</span>
          <span class="fd-meta-value">${infra.scripts.length} scripts · ${fmt(infra.scriptLoc)} lines · ${fmt(infra.docLoc)} lines of briefs</span>
        </div>
      </div>`;
  }

  /* ===========================================
     SLIDE 9 — THE REFEREE
     =========================================== */
  function buildReferee() {
    const grid = $("#refuseGrid");
    if (grid) {
      grid.innerHTML = infra.refusals.map((r) => `
        <div class="refuse-card">
          <div class="refuse-by">${escapeHtml(r.by)} refuses</div>
          <div class="refuse-what">${escapeHtml(r.what)}</div>
          <p class="refuse-detail">${escapeHtml(r.detail)}</p>
        </div>`).join("");
    }
    const files = $("#evidenceFiles");
    if (files) {
      files.innerHTML = infra.evidence.map((f) => `<span>${escapeHtml(f)}</span>`).join("") +
        `<span>${escapeHtml(infra.e2e.file)}</span>`;
    }
  }

  /* ===========================================
     SLIDE 15 — YOUR PROJECT
     =========================================== */
  function buildPortability() {
    const rows = $("#projectRows");
    if (rows) {
      rows.innerHTML = infra.projectBlock.map((p) => `
        <div class="port-row">
          <span class="port-key">${escapeHtml(p.key)}</span>
          <span class="port-note">${escapeHtml(p.note)}</span>
        </div>`).join("");
    }
    const places = $("#adaptPlaces");
    if (places) {
      places.innerHTML = infra.adaptPlaces.map((p) =>
        `<li><span><code>${escapeHtml(p.file)}</code> — ${escapeHtml(p.what)}</span></li>`
      ).join("");
    }
  }

  /* ===========================================
     SLIDE 12 — RUBRIC WEIGHTS
     =========================================== */
  function buildRubric() {
    const bar = $("#rubricBar");
    const legend = $("#rubricLegend");
    if (!bar || !legend) return;
    const shades = ["#c8a870", "#bda06d", "#a89063", "#8f7a56", "#75644a", "#5c5040"];
    bar.innerHTML = infra.rubric.dimensions.map((d, i) =>
      `<div class="rubric-seg" style="flex:${d.weight};background:${shades[i % shades.length]}" title="${escapeHtml(d.name)}: ${d.weight} points">${d.weight >= 10 ? d.weight : ""}</div>`
    ).join("");
    legend.innerHTML = infra.rubric.dimensions.map((d, i) =>
      `<span><i style="background:${shades[i % shades.length]}"></i>${escapeHtml(d.name)} <b>${d.weight}</b></span>`
    ).join("");
  }

  /* ===========================================
     SLIDE 8 — TOKEN GAIN
     =========================================== */
  function buildGain() {
    const g = totals.tokenGain;
    const items = [
      { key: "cached", title: "Cache reads", desc: "The part of the context that gets reused" },
      { key: "newRead", title: "New reads", desc: "Context read for the first time" },
      { key: "written", title: "Written tokens", desc: "The real work the model produced" },
    ];
    $("#gainGrid").innerHTML = items.map((it) => {
      const d = g[it.key];
      return `
        <div class="gain-card">
          <h3>${it.title}</h3>
          <p class="gain-desc">${it.desc}</p>
          <div class="gain-pct">${d.pct}<small>% local</small></div>
          <div class="gain-bar"><i data-width="${d.pct}"></i></div>
          <div class="gain-nums">
            <span>Without Qwen: <b>${fmt(d.without)}k</b></span>
            <span>With Qwen: <b>${fmt(d.with)}k</b></span>
          </div>
        </div>`;
    }).join("");
  }

  /* ===========================================
     SLIDE 9 — QUALITY
     =========================================== */
  function buildQuality() {
    const d = totals.defects;
    const total = d.NONE + d.MINOR + d.MAJOR;
    const colors = { NONE: C.good, MINOR: C.gold, MAJOR: C.bad };
    const svg = $("#defectDonut");
    const r = 44, cx = 60, cy = 60, circ = 2 * Math.PI * r;
    let offset = 0;
    let html = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C.borderLight}" stroke-width="12"/>`;
    ["NONE", "MINOR", "MAJOR"].forEach((k) => {
      const len = (d[k] / total) * circ;
      html += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${colors[k]}" stroke-width="12"
        stroke-dasharray="${len} ${circ - len}" stroke-dashoffset="${-offset}"
        transform="rotate(-90 ${cx} ${cy})" stroke-linecap="butt"/>`;
      offset += len;
    });
    html += `<text x="${cx}" y="${cy + 8}" text-anchor="middle" fill="${C.gold}" font-size="26" font-weight="600" font-family="Source Serif 4, Georgia, serif">${total}</text>`;
    svg.innerHTML = html;

    $("#defectLegend").innerHTML = ["NONE", "MINOR", "MAJOR"].map((k) =>
      `<span><i style="background:${colors[k]}"></i>${k}<b>${d[k]}</b></span>`
    ).join("");

    const a = totals.accuracy;
    const accColors = {
      "ACCURATE": C.good,
      "MINOR MISTAKES": C.gold,
      "SIGNIFICANT MISTAKES": "#c98a5a",
      "FALSE RESULTS": C.bad,
    };
    const accTotal = Object.values(a).reduce((s, v) => s + v, 0);
    $("#accuracyBars").innerHTML = Object.keys(a).map((k) => {
      const pct = Math.round((a[k] / accTotal) * 100);
      return `
        <div class="acc-row">
          <span class="acc-name">${k}</span>
          <div class="acc-track"><i data-width="${pct}" style="background:${accColors[k]}"></i></div>
          <b>${a[k]}</b>
        </div>`;
    }).join("");
  }

  /* ===========================================
     SLIDE 10 — TASK EXPLORER
     =========================================== */
  let filtered = tasks.slice();

  function scoreClass(s) {
    if (s === null) return "muted";
    if (s >= 90) return "high";
    if (s >= 80) return "mid";
    return "low";
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function renderTable() {
    $("#taskBody").innerHTML = filtered.map((t) => {
      const accClass = t.accuracy ? t.accuracy.replace(/\s+/g, "-") : "";
      return `
        <tr data-id="${t.id}">
          <td class="muted">${t.id}</td>
          <td>
            <div class="task-name">${escapeHtml(t.task)}</div>
            <div class="task-goal">${escapeHtml(t.goal)}</div>
          </td>
          <td><span class="pill ${t.type}">${t.type}</span></td>
          <td class="muted">${t.durationMin !== null ? t.durationMin + " min" : "–"}</td>
          <td class="score-cell ${scoreClass(t.score)}">${t.score !== null ? t.score.toFixed(2) : "–"}</td>
          <td>${t.defects ? `<span class="pill ${t.defects}">${t.defects}</span>` : '<span class="muted">–</span>'}</td>
          <td>${t.accuracy ? `<span class="pill ${accClass}">${t.accuracy}</span>` : '<span class="muted">–</span>'}</td>
          <td class="muted">${t.writtenK !== null ? fmtK(t.writtenK) : "–"}</td>
        </tr>`;
    }).join("");
    $("#resultCount").textContent = filtered.length + " / " + tasks.length + " tasks";
  }

  function applyFilters() {
    const q = $("#searchInput").value.trim().toLowerCase();
    const type = $("#typeFilter").value;
    const defect = $("#defectFilter").value;
    const sort = $("#sortSelect").value;

    filtered = tasks.filter((t) => {
      if (type !== "all" && t.type !== type) return false;
      if (defect !== "all" && t.defects !== defect) return false;
      if (q && !(t.task.toLowerCase().includes(q) || t.goal.toLowerCase().includes(q))) return false;
      return true;
    });

    const sorters = {
      id: (a, b) => a.id - b.id,
      scoreDesc: (a, b) => (b.score ?? -1) - (a.score ?? -1),
      scoreAsc: (a, b) => (a.score ?? 999) - (b.score ?? 999),
      durationDesc: (a, b) => (b.durationMin ?? -1) - (a.durationMin ?? -1),
      writtenDesc: (a, b) => (b.writtenK ?? -1) - (a.writtenK ?? -1),
    };
    filtered.sort(sorters[sort] || sorters.id);
    renderTable();
  }

  /* ===========================================
     DRAWER — task detail panel
     =========================================== */
  function openDrawer(t) {
    const g = t.gain;
    const gainRows = g ? [
      ["Cache", g.cached],
      ["New reads", g.newRead],
      ["Written", g.written],
    ].filter(([, v]) => v) : [];

    $("#drawerContent").innerHTML = `
      <h3>#${t.id} · ${escapeHtml(t.task)}</h3>
      <p class="drawer-goal">${escapeHtml(t.goal)}</p>
      <div class="detail-grid">
        <div class="detail-item"><div class="d-label">Type</div><div class="d-value">${t.type}</div></div>
        <div class="detail-item"><div class="d-label">Duration</div><div class="d-value">${t.durationMin !== null ? t.durationMin + " min" : "–"}</div></div>
        <div class="detail-item"><div class="d-label">Model calls</div><div class="d-value">${fmt(t.modelCalls)}</div></div>
        <div class="detail-item"><div class="d-label">Cache reuse</div><div class="d-value">${t.cacheReuse !== null ? t.cacheReuse + "%" : "–"}</div></div>
        <div class="detail-item"><div class="d-label">Read tokens</div><div class="d-value">${fmtK(t.readK)}</div></div>
        <div class="detail-item"><div class="d-label">Written tokens</div><div class="d-value">${fmtK(t.writtenK)}</div></div>
        <div class="detail-item"><div class="d-label">Tool calls (failed/total)</div><div class="d-value">${t.toolFailed ?? "–"} / ${t.toolTotal ?? "–"}</div></div>
        <div class="detail-item"><div class="d-label">Files read / edited</div><div class="d-value">${t.filesRead ?? "–"} / ${t.filesEdited ?? "–"}</div></div>
        <div class="detail-item"><div class="d-label">Lines added / removed</div><div class="d-value">+${fmt(t.linesAdded)} / -${fmt(t.linesRemoved)}</div></div>
        <div class="detail-item"><div class="d-label">Tests</div><div class="d-value">${t.testsPassed !== null ? fmt(t.testsPassed) + " / " + fmt(t.testsTotal) : "–"}</div></div>
        <div class="detail-item"><div class="d-label">Code review score</div><div class="d-value">${t.score !== null ? t.score.toFixed(2) + " / 100" : "–"}</div></div>
        <div class="detail-item"><div class="d-label">Defects / confidence</div><div class="d-value">${t.defects ?? "–"} · ${t.confidence ?? "–"}</div></div>
        <div class="detail-item"><div class="d-label">Report accuracy</div><div class="d-value">${t.accuracy ?? "–"}</div></div>
        <div class="detail-item"><div class="d-label">Report status</div><div class="d-value">${t.report}</div></div>
      </div>
      ${gainRows.length ? `
        <div class="detail-section">
          <h4>Token gain (cloud: without Qwen › with Qwen)</h4>
          <div class="gain-mini">
            ${gainRows.map(([label, v]) => `
              <div class="gain-mini-row">
                <span class="muted">${label}</span>
                <div class="gain-mini-track"><i style="width:${v.pct}%"></i></div>
                <b>-${v.pct}%</b>
              </div>`).join("")}
          </div>
        </div>` : ""}
    `;
    $("#drawer").classList.add("open");
    $("#drawerBackdrop").classList.add("open");
  }

  function closeDrawer() {
    $("#drawer").classList.remove("open");
    $("#drawerBackdrop").classList.remove("open");
  }

  /* ===========================================
     SLIDE 11 — CHARTS
     =========================================== */
  const tooltip = $("#tooltip");
  function showTip(html, x, y) {
    tooltip.innerHTML = html;
    tooltip.classList.add("show");
    const pad = 14;
    let left = x + pad, top = y + pad;
    const rect = tooltip.getBoundingClientRect();
    if (left + rect.width > window.innerWidth - 10) left = x - rect.width - pad;
    if (top + rect.height > window.innerHeight - 10) top = y - rect.height - pad;
    tooltip.style.left = left + "px";
    tooltip.style.top = top + "px";
  }
  function hideTip() { tooltip.classList.remove("show"); }

  /* ===========================================
     FIGURE TOOLKIT — shared SVG helpers
     =========================================== */
  const MONO = "IBM Plex Mono, monospace";
  // Chart text sizes. Figures render inside a box whose aspect ratio is wider
  // than their viewBox, so the SVG is scaled to fit the height (~0.95 for the
  // 1400x340 figures). These sizes already include that loss, so no label ends
  // up under 18px on a 1080p screen.
  const AX = 21;          // axis label size
  const AXH = 20;         // secondary label size (deck readability floor)

  function fmtTok(k) {
    if (k === null || k === undefined) return "–";
    if (k >= 1e6) return (k / 1e6).toFixed(2) + " B";
    if (k >= 1e3) return Math.round(k / 1e3) + " M";
    return fmt(Math.round(k)) + "k";
  }

  function txt(x, y, str, o) {
    const a = o || {};
    const tr = a.rotate ? ` transform="rotate(${a.rotate} ${x} ${y})"` : "";
    const ls = a.spacing ? ` letter-spacing="${a.spacing}"` : "";
    const fw = a.weight ? ` font-weight="${a.weight}"` : "";
    return `<text x="${x}" y="${y}" text-anchor="${a.anchor || "start"}" fill="${a.fill || C.hintDark}"
      font-size="${a.size || AX}" font-family="${MONO}"${ls}${fw}${tr}>${str}</text>`;
  }
  function line(x1, y1, x2, y2, stroke, dash, w) {
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}"${dash ? ` stroke-dasharray="${dash}"` : ""} stroke-width="${w || 1}"/>`;
  }
  function mean(list) { return list.length ? list.reduce((a, b) => a + b, 0) / list.length : null; }
  function quantile(sorted, q) {
    if (!sorted.length) return null;
    const pos = (sorted.length - 1) * q;
    const lo = Math.floor(pos), hi = Math.ceil(pos);
    return lo === hi ? sorted[lo] : sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  }
  function pearson(xs, ys) {
    const n = xs.length;
    if (n < 3) return null;
    const mx = mean(xs), my = mean(ys);
    let num = 0, dx = 0, dy = 0;
    for (let i = 0; i < n; i++) {
      const a = xs[i] - mx, b = ys[i] - my;
      num += a * b; dx += a * a; dy += b * b;
    }
    return dx && dy ? num / Math.sqrt(dx * dy) : null;
  }
  function binCounts(values, edges) {
    const out = [];
    for (let i = 0; i < edges.length - 1; i++) {
      out.push({ lo: edges[i], hi: edges[i + 1], n: 0, items: [] });
    }
    values.forEach((v) => {
      for (let i = 0; i < out.length; i++) {
        if (v.value >= out[i].lo && (i === out.length - 1 ? v.value <= out[i].hi : v.value < out[i].hi)) {
          out[i].n++;
          out[i].items.push(v);
          break;
        }
      }
    });
    return out;
  }
  function bindTip(el, html, task) {
    el.addEventListener("mousemove", (e) => showTip(html, e.clientX, e.clientY));
    el.addEventListener("mouseleave", hideTip);
    if (task) el.addEventListener("click", () => openDrawer(task));
  }
  function taskTip(t, lines) {
    return `<b>#${t.id} ${escapeHtml(t.task)}</b><br>${lines.join("<br>")}`;
  }
  function scoreColor(s) {
    return s >= 90 ? C.good : s >= 80 ? C.gold : C.bad;
  }

  /* ===========================================
     FIGURE — score histogram
     =========================================== */
  function buildScoreHist() {
    const svg = $("#figScoreHist");
    if (!svg) return;
    // t/b leave room for the bar-count labels above the plot and the tick +
    // axis titles below it at the chart font sizes above.
    // t/b leave room for the bar-count labels above the plot and the tick +
    // axis titles below it at the chart font sizes above. l clears the rotated
    // y-axis title from the two-digit tick labels.
    const W = 1400, H = 340, pad = { l: 88, r: 20, t: 34, b: 70 };
    const scored = tasks.filter((t) => t.score !== null);
    const edges = [];
    for (let e = 67.5; e <= 102.5; e += 2.5) edges.push(e);
    const bins = binCounts(scored.map((t) => ({ value: t.score, t })), edges);
    const maxN = Math.max(...bins.map((b) => b.n), 1);
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
    const bw = iw / bins.length;
    const y = (n) => pad.t + (1 - n / maxN) * ih;

    let html = "";
    const step = maxN > 24 ? 10 : 5;
    for (let n = 0; n <= maxN; n += step) {
      html += line(pad.l, y(n), W - pad.r, y(n), C.borderDark, "2 5");
      html += txt(pad.l - 12, y(n) + 6, String(n), { anchor: "end", size: AXH });
    }
    bins.forEach((b, i) => {
      const x = pad.l + i * bw;
      const h = b.n ? Math.max((b.n / maxN) * ih, 2) : 0;
      const lo = b.lo + 0.001, hi = b.hi;
      const mid = (b.lo + b.hi) / 2;
      const fill = mid >= 90 ? C.good : mid >= 80 ? C.gold : C.bad;
      if (b.n) {
        html += `<rect x="${(x + 2).toFixed(1)}" y="${y(b.n).toFixed(1)}" width="${(bw - 4).toFixed(1)}" height="${h.toFixed(1)}" fill="${fill}" fill-opacity="0.85" class="hist-bar" data-i="${i}" style="cursor:pointer"/>`;
        html += txt(x + bw / 2, y(b.n) - 9, String(b.n), { anchor: "middle", size: AXH, fill: C.mutedDark });
      }
      html += `<rect x="${x.toFixed(1)}" y="${pad.t}" width="${bw.toFixed(1)}" height="${ih}" fill="transparent" class="hist-hit" data-i="${i}"${b.n ? ` style="cursor:pointer"` : ""}/>`;
      void lo; void hi;
    });
    html += line(pad.l, pad.t + ih, W - pad.r, pad.t + ih, C.borderDark, null, 1);

    // mean / median markers and the "90 and above" bracket
    const xs = (s) => pad.l + ((s - 67.5) / 35) * iw;
    const sorted = scored.map((t) => t.score).sort((a, b) => a - b);
    const med = quantile(sorted, 0.5);
    const avg = mean(sorted);
    const at90 = scored.filter((t) => t.score >= 90).length;
    const share = Math.round((at90 / scored.length) * 100);
    html += `<rect x="${xs(90).toFixed(1)}" y="${pad.t - 2}" width="${(xs(102.5) - xs(90)).toFixed(1)}" height="${ih}" fill="${C.good}" fill-opacity="0.07"/>`;
    html += line(xs(90), pad.t - 2, xs(90), pad.t + 12, C.good, null, 1);
    html += line(xs(90), pad.t + 5, xs(102.5), pad.t + 5, C.good, null, 1);
    // Placed left of the 90-point line: the tallest bar sits at the right edge,
    // so a label there would sit on top of it.
    html += txt(xs(90) - 12, pad.t + 22, `${at90} of ${scored.length} tasks scored 90+ (${share}%)`, { anchor: "end", size: AXH, fill: C.good });
    html += line(xs(med), pad.t + 2, xs(med), pad.t + ih, C.mutedDark, "5 5", 1);
    html += line(xs(avg), pad.t + 2, xs(avg), pad.t + ih, C.gold, "2 5", 1);
    html += txt(pad.l + 12, pad.t + 42, `mean ${avg.toFixed(1)}`, { anchor: "start", size: AXH, fill: C.gold });
    html += txt(pad.l + 12, pad.t + 76, `median ${med.toFixed(1)}`, { anchor: "start", size: AXH, fill: C.mutedDark });

    for (let s = 70; s <= 100; s += 10) {
      const x = pad.l + ((s - 67.5) / 35) * iw;
      html += txt(x, pad.t + ih + 28, String(s), { anchor: "middle", size: AXH });
    }
    html += txt(pad.l + iw / 2, H - 8, "CODE REVIEW SCORE (POINTS)", { anchor: "middle", size: AXH, spacing: "2" });
    html += txt(20, pad.t + ih / 2, "TASKS IN BAND (COUNT)", { anchor: "middle", size: AXH, spacing: "2", rotate: -90 });
    svg.innerHTML = html;

    svg.querySelectorAll(".hist-hit").forEach((el) => {
      const b = bins[+el.dataset.i];
      if (!b.n) return;
      const names = b.items.slice(0, 3).map((o) => `#${o.t.id}`).join(", ") + (b.items.length > 3 ? " …" : "");
      bindTip(el, `<b>${b.lo.toFixed(1)} – ${b.hi.toFixed(1)}</b><br>${b.n} task${b.n > 1 ? "s" : ""}<br>${names}`, b.items.length === 1 ? b.items[0].t : null);
    });
  }

  /* ===========================================
     FIGURE — score vs. effort scatter
     =========================================== */
  function buildEffortScatter() {
    const svg = $("#figScatter");
    if (!svg) return;
    const W = 1400, H = 340, pad = { l: 88, r: 24, t: 30, b: 70 };
    const pts = tasks.filter((t) => t.score !== null && t.modelCalls !== null);
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
    const maxC = 600;
    const maxCalls = Math.max(...pts.map((t) => t.modelCalls));
    const x = (c) => pad.l + (c / maxC) * iw;
    const y = (s) => pad.t + (1 - (s - 65) / 37.5) * ih;
    const colors = { NONE: C.good, MINOR: C.gold, MAJOR: C.bad };

    let html = "";
    for (let s = 70; s <= 100; s += 10) {
      html += line(pad.l, y(s), W - pad.r, y(s), C.borderDark, "2 5");
      html += txt(pad.l - 12, y(s) + 6, String(s), { anchor: "end", size: AXH });
    }
    for (let c = 0; c <= maxC; c += 150) {
      html += line(x(c), pad.t, x(c), pad.t + ih, C.borderDark, "2 5");
      html += txt(x(c), pad.t + ih + 28, String(c), { anchor: "middle", size: AXH });
    }
    // least-squares trend line over all points
    const r = pearson(pts.map((t) => t.modelCalls), pts.map((t) => t.score));
    let slope = null;
    if (r !== null) {
      const mx = mean(pts.map((t) => t.modelCalls)), my = mean(pts.map((t) => t.score));
      const sd = (v) => Math.sqrt(v.reduce((a, b) => a + (b - mean(v)) ** 2, 0) / v.length);
      slope = r * (sd(pts.map((t) => t.score)) / sd(pts.map((t) => t.modelCalls)));
      const f = (c) => my + slope * (c - mx);
      html += line(x(30), y(f(30)), x(maxCalls), y(f(maxCalls)), C.mutedDark, "7 6", 1.5);
    }
    pts.forEach((t) => {
      html += `<circle cx="${x(t.modelCalls).toFixed(1)}" cy="${y(t.score).toFixed(1)}" r="6.5"
        fill="${colors[t.defects] || C.gold}" fill-opacity="0.85" stroke="${C.navy}" stroke-width="1"
        class="sc-dot" data-id="${t.id}" style="cursor:pointer"/>`;
    });
    html += txt(pad.l + iw / 2, H - 8, "MODEL CALLS PER TASK (COUNT)", { anchor: "middle", size: AXH, spacing: "2" });
    // Shorter than the histogram's y title: rotated text must fit inside H.
    html += txt(24, pad.t + ih / 2, "SCORE (POINTS)", { anchor: "middle", size: AXH, spacing: "2", rotate: -90 });
    if (r !== null) {
      const drop = slope * (maxCalls - 30);
      html += txt(pad.l + 12, pad.t + 4, `r = ${r.toFixed(2)} · the fit falls ${Math.abs(drop).toFixed(1)} points across the range`, { anchor: "start", size: AXH, fill: C.mutedDark });
    }
    svg.innerHTML = html;

    svg.querySelectorAll(".sc-dot").forEach((el) => {
      const t = tasks.find((x2) => x2.id === +el.dataset.id);
      bindTip(el, taskTip(t, [
        `Score ${t.score.toFixed(2)} · ${t.defects}`,
        `${t.modelCalls} model calls · ${t.durationMin} min`,
      ]), t);
    });
  }

  /* ===========================================
     FIGURE — twelve-day timeline
     =========================================== */
  function dayBuckets() {
    const map = new Map();
    tasks.forEach((t) => {
      if (!t.date) return;
      if (!map.has(t.date)) {
        map.set(t.date, { date: t.date, n: 0, lines: 0, calls: 0, min: 0, scores: [], items: [] });
      }
      const d = map.get(t.date);
      d.n++;
      d.lines += t.linesAdded || 0;
      d.calls += t.modelCalls || 0;
      d.min += t.durationMin || 0;
      d.items.push(t);
      if (t.score !== null) d.scores.push(t.score);
    });
    return [...map.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
  }

  function buildTimeline() {
    const svg = $("#figTimeline");
    if (!svg) return;
    const days = dayBuckets();
    if (!days.length) return;
    const W = 1400, H = 220, pad = { l: 74, r: 74, t: 36, b: 46 };
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
    const maxLines = Math.max(...days.map((d) => d.lines), 1);
    const maxScore = 100, minScore = 80;
    const slot = iw / days.length;
    const cx = (i) => pad.l + slot * (i + 0.5);
    const yL = (v) => pad.t + (1 - v / maxLines) * ih;
    const yS = (v) => pad.t + (1 - (v - minScore) / (maxScore - minScore)) * ih;
    const maxN = Math.max(...days.map((d) => d.n), 1);

    let html = "";
    for (let v = 0; v <= maxLines; v += 4000) {
      html += line(pad.l, yL(v), W - pad.r, yL(v), C.borderLight, "2 5");
      html += txt(pad.l - 12, yL(v) + 6, fmt(v), { anchor: "end", size: AXH, fill: C.hintLight });
    }
    days.forEach((d, i) => {
      const bw = slot * 0.52;
      const h = Math.max((d.lines / maxLines) * ih, 3);
      html += `<rect x="${(cx(i) - bw / 2).toFixed(1)}" y="${yL(d.lines).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}"
        fill="${C.gold}" fill-opacity="0.45" class="tl-bar" data-i="${i}" style="cursor:pointer"/>`;
      html += txt(cx(i), H - pad.b + 26, d.date.slice(5), { anchor: "middle", size: AXH, fill: C.hintLight });
    });
    // score line on the secondary axis
    const pts = days.map((d, i) => (d.scores.length ? `${cx(i).toFixed(1)},${yS(mean(d.scores)).toFixed(1)}` : null));
    const drawn = days.map((d, i) => ({ d, i })).filter((o) => o.d.scores.length);
    html += `<path d="${drawn.map((o, k) => `${k === 0 ? "M" : "L"}${pts[o.i]}`).join(" ")}" fill="none" stroke="${C.mutedLight}" stroke-width="2.5" stroke-opacity="0.95"/>`;
    drawn.forEach((o) => {
      const r = 5 + 7 * Math.sqrt(o.d.n / maxN);
      html += `<circle cx="${cx(o.i).toFixed(1)}" cy="${yS(mean(o.d.scores)).toFixed(1)}" r="${r.toFixed(1)}"
        fill="${C.gold}" stroke="${C.navy}" stroke-width="2" class="tl-dot" data-i="${o.i}" style="cursor:pointer"/>`;
    });
    [80, 90, 100].forEach((v) => {
      html += txt(W - pad.r + 12, yS(v) + 6, `${v}`, { anchor: "start", size: AXH, fill: C.mutedLight });
    });
    html += txt(pad.l, pad.t - 8, "LINES OF CODE ADDED (COUNT)", { anchor: "start", size: AXH, spacing: "1.5", fill: C.hintLight });
    html += txt(W - pad.r, pad.t - 8, "AVG SCORE (POINTS)", { anchor: "end", size: AXH, spacing: "1.5", fill: C.hintLight });
    svg.innerHTML = html;

    svg.querySelectorAll(".tl-bar, .tl-dot").forEach((el) => {
      const d = days[+el.dataset.i];
      const avg = d.scores.length ? mean(d.scores).toFixed(1) : "–";
      bindTip(el, `<b>${d.date}</b><br>${d.n} task${d.n > 1 ? "s" : ""} · ${fmt(d.lines)} lines added<br>${fmt(d.calls)} model calls · ${(d.min / 60).toFixed(1)} h of work<br>average score ${avg}`, d.items.length === 1 ? d.items[0] : null);
    });
  }

  /* ===========================================
     FIGURE — first half vs. second half
     =========================================== */
  function buildPairRows() {
    const host = $("#pairRows");
    if (!host) return;
    const scored = tasks.filter((t) => t.score !== null);
    const half = Math.floor(scored.length / 2);
    const first = scored.slice(0, half);
    const last = scored.slice(scored.length - half);
    const rows = [
      { label: "Score, points", a: mean(first.map((t) => t.score)), b: mean(last.map((t) => t.score)), dec: 1, unit: "", better: "up" },
      { label: "MAJOR defects, count", a: first.filter((t) => t.defects === "MAJOR").length, b: last.filter((t) => t.defects === "MAJOR").length, dec: 0, unit: "", better: "down" },
      { label: "Tokens written, k", a: mean(first.map((t) => t.writtenK)), b: mean(last.map((t) => t.writtenK)), dec: 0, unit: "k", better: "flat" },
      { label: "Model calls, count", a: mean(first.map((t) => t.modelCalls)), b: mean(last.map((t) => t.modelCalls)), dec: 0, unit: "", better: "flat" },
      { label: "Time, minutes", a: mean(first.map((t) => t.durationMin)), b: mean(last.map((t) => t.durationMin)), dec: 0, unit: "", better: "flat" },
    ];
    const maxAbs = Math.max(...rows.map((r) => Math.max(Math.abs(r.a), Math.abs(r.b))), 1);
    host.innerHTML = rows.map((r) => {
      const aw = Math.max((Math.abs(r.a) / maxAbs) * 100, 2);
      const bw = Math.max((Math.abs(r.b) / maxAbs) * 100, 2);
      const d = r.b - r.a;
      const pct = r.a ? (d / Math.abs(r.a)) * 100 : 0;
      const dir = Math.abs(pct) < 4 ? "flat" : (d > 0 ? "up" : "down");
      const good = r.better === "flat" ? "flat"
        : r.better === dir ? "good"
        : dir === "flat" ? "flat" : "bad";
      const arrow = dir === "up" ? "▲" : dir === "down" ? "▼" : "—";
      const f = (v) => (r.dec ? v.toFixed(r.dec) : Math.round(v).toLocaleString("en-US")) + r.unit;
      return `<div class="pair-row">
        <div class="pair-label">${r.label}</div>
        <div class="pair-bars">
          <div class="pair-bar"><span class="pair-fill then" style="width:${aw.toFixed(1)}%"></span></div>
          <div class="pair-bar"><span class="pair-fill now" style="width:${bw.toFixed(1)}%"></span></div>
        </div>
        <div class="pair-vals">${f(r.a)} <span class="pair-arrow">&rarr;</span> ${f(r.b)}</div>
        <div class="pair-delta ${good}">${arrow} ${Math.abs(pct).toFixed(0)}%</div>
      </div>`;
    }).join("");
    // The legend lives in the markup (.chart-legend) so it can name the units.
    host.dataset.half = String(half);
  }

  /* ===========================================
     FIGURE — best and worst tasks
     =========================================== */
  function buildRankList() {
    const host = $("#rankList");
    if (!host) return;
    const scored = tasks.filter((t) => t.score !== null);
    const byScore = [...scored].sort((a, b) => b.score - a.score);
    const top = byScore.slice(0, 3);
    const bottom = byScore.slice(-3).reverse();
    const row = (t, kind) => {
      const name = t.task.replace(/^\d{4}-\d{2}-\d{2}-/, "").replace(/-/g, " ");
      return `<button class="rank-row ${kind}" data-id="${t.id}">
        <span class="rank-score">${t.score.toFixed(1)}</span>
        <span class="rank-name">#${t.id} ${escapeHtml(name)}</span>
        <span class="rank-meta">${t.defects === "NONE" ? "clean" : t.defects.toLowerCase()} · ${t.durationMin} min</span>
      </button>`;
    };
    host.innerHTML =
      `<div class="rank-head">Perfect runs</div>` + top.map((t) => row(t, "top")).join("") +
      `<div class="rank-head worst">Hardest runs</div>` + bottom.map((t) => row(t, "worst")).join("");
    host.querySelectorAll(".rank-row").forEach((el) => {
      const t = tasks.find((x) => x.id === +el.dataset.id);
      el.addEventListener("click", () => openDrawer(t));
    });
  }

  /* ===========================================
     FIGURE — effort distributions (3 panels)
     =========================================== */
  function buildEffort() {
    const svg = $("#figEffort");
    if (!svg) return;
    const panels = [
      {
        title: "MINUTES PER TASK",
        edges: [0, 10, 15, 20, 25, 30, 40, 50, 70, 190],
        values: tasks.filter((t) => t.durationMin !== null).map((t) => ({ value: t.durationMin, t })),
        fmtEdge: (v) => String(v),
      },
      {
        title: "MODEL CALLS PER TASK",
        edges: [0, 75, 125, 175, 225, 300, 500, 600],
        values: tasks.filter((t) => t.modelCalls !== null).map((t) => ({ value: t.modelCalls, t })),
        fmtEdge: (v) => String(v),
      },
      {
        title: "LINES ADDED PER TASK",
        edges: [0, 200, 300, 400, 500, 700, 900, 1200, 2000],
        values: tasks.filter((t) => t.linesAdded !== null).map((t) => ({ value: t.linesAdded, t })),
        fmtEdge: (v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v)),
      },
    ];

    // pad.t clears the two header lines of each panel from the bar-count
    // labels that sit on top of the tallest bar.
    const W = 1400, H = 330, pw = 420, gap = 70;
    const pad = { l: 58, r: 8, t: 96, b: 50 };
    let html = "";

    panels.forEach((p, pi) => {
      const ox = pi * (pw + gap);
      const iw = pw - pad.l - pad.r;
      const ih = H - pad.t - pad.b;
      const bins = binCounts(p.values, p.edges);
      const maxN = Math.max(...bins.map((b) => b.n), 1);
      const bw = iw / bins.length;
      const y = (n) => pad.t + (1 - n / maxN) * ih;
      const base = pad.t + ih;

      // Two header lines, both above the plot area (pad.t clears them), so
      // neither can land on a bar's count label.
      html += txt(ox, 24, p.title, { size: AXH, spacing: "2", fill: C.mutedDark });
      const med0 = quantile(p.values.map((v) => v.value).sort((a, b) => a - b), 0.5);
      html += txt(ox, 52, `median ${p.fmtEdge(Math.round(med0))} · ${p.values.length} tasks`, { size: AXH, fill: C.good });

      const step = maxN > 24 ? 10 : 10;
      for (let n = 0; n <= maxN; n += step) {
        html += line(ox + pad.l, y(n), ox + pw - pad.r, y(n), C.borderDark, "2 5");
        html += txt(ox + pad.l - 10, y(n) + 6, String(n), { anchor: "end", size: AXH, fill: C.hintDark });
      }
      bins.forEach((b, i) => {
        const x = ox + pad.l + i * bw;
        const h = b.n ? Math.max((b.n / maxN) * ih, 2) : 0;
        if (b.n) {
          html += `<rect x="${x.toFixed(1)}" y="${y(b.n).toFixed(1)}" width="${(bw - 3).toFixed(1)}" height="${h.toFixed(1)}"
            fill="${C.gold}" fill-opacity="${(0.35 + 0.5 * (b.n / maxN)).toFixed(2)}" class="ef-bar" data-p="${pi}" data-i="${i}" style="cursor:pointer"/>`;
          html += txt(x + (bw - 3) / 2, y(b.n) - 8, String(b.n), { anchor: "middle", size: AXH, fill: C.mutedDark });
        }
      });
      html += line(ox + pad.l, base, ox + pw - pad.r, base, C.borderDark, null, 1);

      const stride = bw < 46 ? 2 : 1;
      for (let i = 0; i <= bins.length; i += stride) {
        const x = ox + pad.l + i * bw;
        const last = i === bins.length;
        html += txt(last ? ox + pw - pad.r : x, base + 26, p.fmtEdge(p.edges[Math.min(i, p.edges.length - 1)]), { anchor: last ? "end" : "middle", size: AXH, fill: C.hintDark });
      }

      const sorted = p.values.map((v) => v.value).sort((a, b) => a - b);
      const med = quantile(sorted, 0.5);
      const maxV = p.edges[p.edges.length - 1];
      const mx = ox + pad.l + Math.min(med / maxV, 1) * iw;
      html += line(mx, pad.t + 4, mx, base, C.good, "5 4", 1.5);

      p._bins = bins;
    });
    void W;
    svg.innerHTML = html;

    svg.querySelectorAll(".ef-bar").forEach((el) => {
      const p = panels[+el.dataset.p];
      const b = p._bins[+el.dataset.i];
      const share = ((b.n / p.values.length) * 100).toFixed(0);
      const one = b.items.length === 1 ? b.items[0].t : null;
      bindTip(el, `<b>${p.fmtEdge(b.lo)} – ${p.fmtEdge(b.hi)}</b><br>${b.n} tasks (${share}%)<br>${b.items.slice(0, 3).map((o) => `#${o.t.id}`).join(", ")}${b.items.length > 3 ? " …" : ""}`, one);
    });
  }

  /* ===========================================
     FIGURE — the scale strip
     =========================================== */
  function buildScaleStrip() {
    const host = $("#scaleStrip");
    if (!host) return;
    const sum = (f) => tasks.reduce((a, t) => a + (f(t) || 0), 0);
    const days = new Set(tasks.filter((t) => t.date).map((t) => t.date)).size;
    const items = [
      { v: fmt(tasks.length), l: "tasks run" },
      { v: String(days), l: "working days" },
      { v: (sum((t) => t.durationMin) / 60).toFixed(0) + " h", l: "of model time" },
      { v: fmt(sum((t) => t.linesAdded)), l: "lines added" },
      { v: fmt(sum((t) => t.modelCalls)), l: "model calls" },
      { v: fmt(sum((t) => t.toolTotal)), l: "tool calls" },
      { v: fmtTok(sum((t) => t.readK)), l: "tokens read" },
      { v: fmt(totals.testsPassed), l: "tests green" },
    ];
    host.innerHTML = items.map((it) => `<div class="strip-item">
      <span class="strip-value">${it.v}</span>
      <span class="strip-label">${it.l}</span>
    </div>`).join("");
  }

  /* ===========================================
     FIGURE — defect x accuracy heat grid
     =========================================== */
  function buildHeat() {
    const host = $("#figHeat");
    if (!host) return;
    const rows = ["NONE", "MINOR", "MAJOR"];
    const cols = ["ACCURATE", "MINOR MISTAKES", "SIGNIFICANT MISTAKES", "FALSE RESULTS"];
    const colShort = ["accurate", "small slips", "big slips", "false results"];
    const graded = tasks.filter((t) => t.score !== null && t.defects && t.accuracy);
    const cell = new Map();
    let max = 0;
    rows.forEach((r) => cols.forEach((c) => cell.set(r + "|" + c, 0)));
    graded.forEach((t) => {
      const k = t.defects + "|" + t.accuracy;
      if (!cell.has(k)) return;
      cell.set(k, cell.get(k) + 1);
      max = Math.max(max, cell.get(k));
    });
    const rowTotals = rows.map((r) => cols.reduce((a, c) => a + cell.get(r + "|" + c), 0));

    let html = `<div class="heat-grid">`;
    html += `<div class="heat-corner">tasks</div>`;
    cols.forEach((c, i) => { html += `<div class="heat-col" title="${c}">${colShort[i]}</div>`; });
    html += `<div class="heat-col heat-tot">row</div>`;
    rows.forEach((r, ri) => {
      html += `<div class="heat-row">${r}</div>`;
      cols.forEach((c, ci) => {
        const n = cell.get(r + "|" + c);
        const alpha = n ? 0.14 + 0.82 * (n / max) : 0;
        const strong = n / max > 0.5;
        html += `<div class="heat-cell${n ? " has" : ""}" data-r="${ri}" data-c="${ci}" style="background:rgba(200,168,112,${alpha.toFixed(2)})">
          <span class="${strong ? "on-gold" : ""}">${n || "\u00b7"}</span></div>`;
      });
      html += `<div class="heat-tot heat-tot-val">${rowTotals[ri]}</div>`;
    });
    const colTotals = cols.map((c) => rows.reduce((a, r) => a + cell.get(r + "|" + c), 0));
    html += `<div class="heat-row heat-foot">column</div>`;
    colTotals.forEach((n) => { html += `<div class="heat-tot heat-foot-val">${n}</div>`; });
    html += `<div class="heat-tot heat-foot-val heat-grand">${graded.length}</div>`;
    html += `</div>`;
    host.innerHTML = html;

    host.querySelectorAll(".heat-cell").forEach((el) => {
      const r = rows[+el.dataset.r], c = cols[+el.dataset.c];
      const n = cell.get(r + "|" + c);
      const list = graded.filter((t) => t.defects === r && t.accuracy === c);
      const avg = list.length ? mean(list.map((t) => t.score)).toFixed(1) : "\u2013";
      bindTip(el, `<b>${r} defect &middot; ${c}</b><br>${n} task${n === 1 ? "" : "s"} &middot; average score ${avg}`, list.length === 1 ? list[0] : null);
    });
  }

  /* ===========================================
     FIGURE — the machinery block
     =========================================== */
  function buildMech() {
    const host = $("#mechBlock");
    if (!host) return;
    const sum = (f) => tasks.reduce((a, t) => a + (f(t) || 0), 0);
    const readK = sum((t) => t.readK), writtenK = sum((t) => t.writtenK), thinkK = sum((t) => t.thinkingK);
    const allTok = readK + writtenK + thinkK;
    const readShare = (readK / allTok) * 100;
    const toolTotal = sum((t) => t.toolTotal), toolFailed = sum((t) => t.toolFailed);
    const failPct = (toolFailed / toolTotal) * 100;

    const reuse = tasks.filter((t) => t.cacheReuse !== null).map((t) => t.cacheReuse);
    const rSorted = [...reuse].sort((a, b) => a - b);
    const buckets = [[99, 101], [98, 99], [97, 98], [0, 97]].map(([lo, hi]) => ({
      label: lo === 0 ? "&lt;97" : `${lo}%`,
      n: reuse.filter((v) => v >= lo && v < hi).length,
    }));
    const maxR = Math.max(...buckets.map((b) => b.n), 1);

    const gains = tasks.filter((t) => t.gain && t.gain.cached).map((t) => t.gain.cached.pct);
    const gMed = quantile([...gains].sort((a, b) => a - b), 0.5);
    const gBins = binCounts(gains.map((v) => ({ value: v })), [0, 40, 55, 70, 80, 90, 101]);
    const gMax = Math.max(...gBins.map((b) => b.n), 1);
    const kR = (v) => fmtTok(v);

    let html = "";
    html += `<div class="mech-block">
      <div class="mech-title">Where the tokens went</div>
      <div class="mech-big"><span class="mech-value">${readShare.toFixed(1)}%</span><span class="mech-unit">of every token was a read</span></div>
      <div class="mech-bar">${[
        { v: readK, c: C.gold },
        { v: thinkK, c: C.mutedDark },
        { v: writtenK, c: C.good },
      ].map((s) => `<span style="flex:${(s.v / allTok).toFixed(4)};background:${s.c}"></span>`).join("")}</div>
      <div class="mech-legend">
        <span><i style="background:${C.gold}"></i>${kR(readK)} read</span>
        <span><i style="background:${C.mutedDark}"></i>${kR(thinkK)} thinking</span>
        <span><i style="background:${C.good}"></i>${kR(writtenK)} written</span>
      </div>
    </div>`;

    html += `<div class="mech-block">
      <div class="mech-title">Prompt-cache reuse per task</div>
      <div class="mech-rows">${buckets.map((b) => `
        <div class="mech-row">
          <span class="mech-row-label">${b.label}</span>
          <span class="mech-row-track"><span class="mech-row-fill" style="width:${((b.n / maxR) * 100).toFixed(1)}%"></span></span>
          <span class="mech-row-n">${b.n}</span>
        </div>`).join("")}
      </div>
      <div class="mech-foot">${reuse.length} tasks &middot; median ${quantile(rSorted, 0.5)}% of the prompt served from cache</div>
    </div>`;

    html += `<div class="mech-block">
      <div class="mech-title">Cached-read saving per task</div>
      <div class="mech-spark">${gBins.map((b) => `
        <div class="mech-spark-col">
          <span class="mech-spark-n">${b.n}</span>
          <span class="mech-spark-bar" style="height:${Math.max((b.n / gMax) * 100, 3).toFixed(1)}%"></span>
          <span class="mech-spark-l">${b.lo === 0 ? "&lt;40" : b.hi === 101 ? "90+" : b.lo + "\u2013" + b.hi}</span>
        </div>`).join("")}
      </div>
      <div class="mech-foot">${gains.length} tasks &middot; median ${Math.round(gMed)}% of cached reads never left the machine</div>
    </div>`;

    html += `<div class="mech-block">
      <div class="mech-title">Tool calls that failed</div>
      <div class="mech-big"><span class="mech-value">${failPct.toFixed(2)}%</span><span class="mech-unit">of ${fmt(toolTotal)} calls</span></div>
      <div class="mech-foot">${fmt(toolFailed)} failures recovered in-task &middot; ${tasks.filter((t) => t.ended === "finished").length} of ${tasks.length} tasks ended on their own terms.</div>
    </div>`;

    host.innerHTML = html;
  }

  /* ===========================================
     SLIDE ENTER HOOKS
     =========================================== */
  /* Bars whose width comes from data-width grow when the slide is entered,
     unless they live in a [data-step] group — those grow when revealed.
     Counters inside a group likewise wait for their step. */
  function onSlideEnter(i) {
    const slide = $$(".slide")[i];
    const outside = (el) => !el.closest("[data-step]");
    runCounters({ querySelectorAll: (s) => Array.from(slide.querySelectorAll(s)).filter(outside) });
    if (slide.dataset.animate === "bars") {
      const bars = Array.from(slide.querySelectorAll(".gain-bar > i, .acc-track > i")).filter(outside);
      bars.forEach((el) => { el.style.width = "0%"; });
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          bars.forEach((el) => { el.style.width = el.dataset.width + "%"; });
        });
      });
    }
  }

  /* ===========================================
     INLINE EDITING
     =========================================== */
  const EDITABLE = ".slide h1, .slide h2, .slide h3, .slide p, .slide .kicker, .slide .cover-kicker, .slide .cover-lead, .slide .cover-hint, .slide .stat-label, .slide .stat-value, .slide .lead, .slide .col-num, .slide .role-num, .slide .role-who, .slide .role-io-label, .slide .role-io-val, .slide .gitflow-label, .slide .gitflow-step, .slide .tk-num, .slide .q-label, .slide .q-value, .slide .q-sub, .slide .gain-pct, .slide .gain-nums, .slide .acc-name, .slide .chart-sub, .slide .chart-legend, .slide .note, .slide .closing, .slide .story-label, .slide .work-tag, .slide .repo-tag, .slide .cmd-prompt, .slide .chrome-label, .slide .foot-label, .slide .foot-note, .slide .fd-detail-id, .slide .fd-detail-desc, .slide .fd-meta-value, .slide .fd-meta-label, .slide .fd-node-id, .slide .fd-node-sub, .slide .fd-stage-name, .slide .fd-stage-num, .slide .warn-label, .slide .note-label, .slide .quote-mark, .slide .prompt-label, .slide .prompt-text, .slide .step-num, .slide .step p, .slide .refuse-by, .slide .refuse-what, .slide .refuse-detail, .slide .evidence-label, .slide .evidence-note, .slide .cost-label, .slide .cost-value, .slide .cost-list li, .slide .cost-you, .slide .port-label, .slide .port-key, .slide .port-note, .slide .infra-byhand-label, .slide .infra-byhand p, .slide .invite-label, .slide .invite-text p, .slide .chart-sub, .slide .pair-label, .slide .pair-vals, .slide .pair-delta, .slide .pair-key, .slide .rank-head, .slide .rank-score, .slide .rank-name, .slide .rank-meta, .slide .strip-value, .slide .strip-label, .slide .heat-corner, .slide .heat-col, .slide .heat-row, .slide .heat-tot, .slide .mech-title, .slide .mech-value, .slide .mech-unit, .slide .mech-foot, .slide .mech-row-label, .slide .mech-row-n, .slide .mech-legend, .slide .mech-spark-l, .slide .mech-spark-n, .slide .hybrid-label, .slide .ag-num";

  const editor = {
    isActive: false,
    toggleEditMode() {
      this.isActive = !this.isActive;
      document.body.classList.toggle("editing", this.isActive);
      $("#editToggle").classList.toggle("active", this.isActive);
      $$(EDITABLE).forEach((el) => {
        if (this.isActive) {
          el.setAttribute("contenteditable", "true");
          el.setAttribute("spellcheck", "false");
        } else {
          el.removeAttribute("contenteditable");
        }
      });
      if (this.isActive) this.restore();
    },
    save() {
      const data = {};
      $$(".slide").forEach((slide) => {
        slide.querySelectorAll("[data-edit-id]").forEach((n) => { data[n.dataset.editId] = n.innerHTML; });
      });
      try { localStorage.setItem("qwen-deck-edits", JSON.stringify(data)); } catch (e) { /* ignore */ }
    },
    restore() {
      let data;
      try { data = JSON.parse(localStorage.getItem("qwen-deck-edits") || "{}"); } catch (e) { return; }
      Object.keys(data).forEach((id) => {
        const el = document.querySelector(`[data-edit-id="${id}"]`);
        if (el) el.innerHTML = data[id];
      });
    },
    assignIds() {
      let n = 0;
      $$(".slide").forEach((slide, si) => {
        slide.querySelectorAll(EDITABLE).forEach((el) => {
          if (!el.dataset.editId) el.dataset.editId = "s" + si + "-" + (n++);
        });
      });
    }
  };

  /* ===========================================
     INIT
     =========================================== */
  const presentation = new SlidePresentation();

  /* Slide counters in the chrome hairline */
  $$(".slide").forEach((slide, i) => {
    const counter = slide.querySelector(".chrome-counter");
    if (counter) counter.textContent = String(i + 1).padStart(2, "0") + " / " + String($$(".slide").length).padStart(2, "0");
  });

  buildFlow();
  buildInfra();
  buildReferee();
  buildPortability();
  buildRubric();
  buildGain();
  buildQuality();
  renderTable();
  buildScoreHist();
  buildEffortScatter();
  buildTimeline();
  buildPairRows();
  buildRankList();
  buildEffort();
  buildScaleStrip();
  buildHeat();
  buildMech();
  setupCopyPrompt();
  editor.assignIds();
  editor.restore();

  $("#searchInput").addEventListener("input", applyFilters);
  $("#typeFilter").addEventListener("change", applyFilters);
  $("#defectFilter").addEventListener("change", applyFilters);
  $("#sortSelect").addEventListener("change", applyFilters);

  $("#taskBody").addEventListener("click", (e) => {
    const tr = e.target.closest("tr[data-id]");
    if (!tr) return;
    const t = tasks.find((x) => x.id === +tr.dataset.id);
    if (t) openDrawer(t);
  });

  $("#drawerClose").addEventListener("click", closeDrawer);
  $("#drawerBackdrop").addEventListener("click", closeDrawer);

  $("#fullscreenBtn").addEventListener("click", () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen();
    else document.exitFullscreen();
  });

  /* Edit toggle: click, hotzone hover with 400ms grace, E key */
  const hotzone = document.querySelector(".edit-hotzone");
  const editToggle = $("#editToggle");
  let hideTimeout = null;

  editToggle.addEventListener("click", () => editor.toggleEditMode());
  hotzone.addEventListener("mouseenter", () => {
    clearTimeout(hideTimeout);
    editToggle.classList.add("show");
  });
  hotzone.addEventListener("mouseleave", () => {
    hideTimeout = setTimeout(() => {
      if (!editor.isActive) editToggle.classList.remove("show");
    }, 400);
  });
  editToggle.addEventListener("mouseenter", () => clearTimeout(hideTimeout));
  editToggle.addEventListener("mouseleave", () => {
    hideTimeout = setTimeout(() => {
      if (!editor.isActive) editToggle.classList.remove("show");
    }, 400);
  });
  hotzone.addEventListener("click", () => editor.toggleEditMode());

  document.addEventListener("keydown", (e) => {
    if ((e.key === "e" || e.key === "E") && !e.target.getAttribute("contenteditable")) {
      editor.toggleEditMode();
    }
    if ((e.ctrlKey || e.metaKey) && (e.key === "s" || e.key === "S")) {
      e.preventDefault();
      editor.save();
    }
  });

  const startAt = parseInt((location.hash || "").replace("#", ""), 10);
  presentation.showSlide(Number.isFinite(startAt) && startAt > 0 ? startAt - 1 : 0);
})();
