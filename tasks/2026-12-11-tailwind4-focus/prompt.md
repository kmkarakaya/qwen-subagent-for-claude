# Restore the admin panel's keyboard focus outline after the CSS layer change

Task name: `2026-12-11-tailwind4-focus`. Code task. Branch `qwen/2026-12-11-tailwind4-focus` (from `qwen/2026-12-11-tailwind4-layers`) is checked out; commit each step there (RULES.md, Work).

## Goal

The branch upgrades the admin panel to Tailwind v4 (`qwen/2026-12-10-tailwind4`) and then moves `admin/admin.css` into `@layer admin`, before Tailwind's utilities (`qwen/2026-12-11-tailwind4-layers`; that task's report: `.local/qwen/tasks/2026-12-11-tailwind4-layers/report.md`). The aim of both is that the panel looks and behaves as it did on v3 (`main`).

A review of the layer change found this:

- `admin/index.html:829` (`pgQuestion`), `:939` (`editDisplayName`) and `:943` (`editDescription`) carry `outline-none` without a `focus:` prefix. `admin.css` has `input:focus-visible` / `textarea:focus-visible` rules that draw a 2px indigo outline.
- The reviewer says that on v3 (`main`) the `admin.css` rule won on those controls, so keyboard focus showed the indigo outline, and that after the layer change the utility wins, so it no longer shows. The earlier report said the utility won on v3 too. Nobody rendered it in a browser.

Find out who is right, and make keyboard focus on every control look as it did on v3.

## Steps / checklist

- **C1.** On `main` (v3), which rule set the outline of those three controls on keyboard focus, and which does on this branch? Work it out from the CSS of both versions (`git show main:admin/admin.css`, `git show main:admin/tailwind.css`, and the files on this branch), with the specificity of each competing selector and the layer it is in. Check: a table in the report: control, competing rules (`file:line` or the selector in the built CSS), specificity, layer, winner on v3, winner now. Then add the C1 row to `.local/qwen/tasks/2026-12-11-tailwind4-focus/report.md`.
- **C2.** The previous task checked conflicts with a table and still missed this. Which other rules in `@layer admin` (and the inline `<style>` in `admin/index.html`) won on v3 by specificity over a utility on the same element, and lose now? Look at every element, including classes set from `admin/js/`. Check: the list (or "none") with the commands you used to find the candidates and why each was kept or ruled out. Then add the C2 row to `.local/qwen/tasks/2026-12-11-tailwind4-focus/report.md`.
- **C3.** Fix every case from C1 and C2 so the v3 winner wins again, without undoing the `.hidden` fix of the previous task. Say why you chose your approach over at least one alternative. Check: the C1/C2 tables get an "after the fix" column; `npm run build:admin-css && git diff --exit-code admin/tailwind.css` exits 0 after committing. Then add the C3 row to `.local/qwen/tasks/2026-12-11-tailwind4-focus/report.md`.
- **C4.** Add a test in `test/admin.static.test.ts` that fails on the problem of C1 (show it failing with your C3 fix undone, then passing with it restored). Check: both runs, with totals. Then add the C4 row to `.local/qwen/tasks/2026-12-11-tailwind4-focus/report.md`.
- **C5.** `npm run typecheck`, `npm run typecheck:test`, `npm test`. Show totals and exit codes. Then add the C5 row to `.local/qwen/tasks/2026-12-11-tailwind4-focus/report.md`.

## Traps

- Is v4's `outline-none` the same declaration as v3's `outline-none`? Look at both built files.
- `focus:outline-none` and `outline-none` are different selectors with different specificity.
- Does the existing layer test in `test/admin.static.test.ts` still hold after your fix?
