# Report: 2026-12-11-tailwind4-focus — the admin panel's keyboard focus outline

1. **Summary: done** (C1-C5). The reviewer was right and the previous task's report was wrong: on v3
   `input/textarea:focus-visible` outranked `.outline-none`, so those three fields showed the indigo
   ring on keyboard focus; after the layer change the utility wins and the ring is gone. Fixed by
   dropping the three unprefixed classes, and one more candidate pair was found and shown to change
   nothing.

Branch `qwen/2026-12-11-tailwind4-focus`, commits on top of `5d0d9d2`:

| commit | what |
|---|---|
| `23460e0` | `fix(admin): the playground and inspector fields keep their focus ring` (C3) |
| `502f1a1` | `test(admin): a control keeps the keyboard focus ring admin.css draws` (C4) |

C1 and C2 are analysis; they changed no file, so they have no commit of their own.

## C1 — who is right? The reviewer. On v3 `admin.css` drew the outline; now the utility cancels it.

Both stylesheets on v3 (`main`) are unlayered — `git show main:admin/tailwind.css | grep -c '@layer'`
prints `0` — so the v3 cascade was specificity, then source order (`admin.css` linked first,
`tailwind.css` last). On this branch `admin/admin.css:16` declares
`@layer theme, base, components, admin;` and the built `admin/tailwind.css` puts its utilities in
`@layer utilities{`, so the layer order is `theme < base < components < admin < properties <
utilities` and **a utility wins over a rule of `@layer admin` whatever the specificity**.

The declarations that compete (`admin/admin.css:146-158`, unchanged from `main:admin/admin.css:214-225`):

```css
*:focus-visible { outline: 2px solid #4f46e5; outline-offset: 2px; }
button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible {
    outline: 2px solid #4f46e5; outline-offset: 2px;
}
```

and the built utility, which is **not** the same declaration in the two versions (brief, trap 1):

| | `.outline-none` in the built CSS | `.focus\:outline-none:focus` |
|---|---|---|
| v3 (`main:admin/tailwind.css`, one line) | `.outline-none{outline:2px solid transparent;outline-offset:2px}` | `.focus\:outline-none:focus{outline:2px solid transparent;outline-offset:2px}` |
| v4 (`admin/tailwind.css:2`) | `.outline-none{--tw-outline-style:none;outline-style:none}` | `.focus\:outline-none:focus{--tw-outline-style:none;outline-style:none}` |

### The table (C1)

| control | competing rules (file:line / built selector) | specificity | layer | winner on v3 | winner now | after the fix |
|---|---|---|---|---|---|---|
| `<textarea id="pgQuestion">` (`admin/index.html:829`) | `admin/admin.css:154` `textarea:focus-visible` (`outline: 2px solid #4f46e5`) | (0,1,1) | v3: none · now `admin` | **the rule** | the utility | the rule |
| | `admin/tailwind.css:2` `.outline-none` (`outline-style: none`) | (0,1,0) | v3: none · now `utilities` | | | |
| | `admin/admin.css:146` `*:focus-visible` (loses to both on v3) | (0,1,0) | v3: none · now `admin` | | | |
| `<input id="editDisplayName">` (`admin/index.html:939`) | `admin/admin.css:152` `input:focus-visible` | (0,1,1) | v3: none · now `admin` | **the rule** | the utility | the rule |
| | `admin/tailwind.css:2` `.outline-none` | (0,1,0) | v3: none · now `utilities` | | | |
| `<textarea id="editDescription">` (`admin/index.html:943`) | `admin/admin.css:154` `textarea:focus-visible` | (0,1,1) | v3: none · now `admin` | **the rule** | the utility | the rule |
| | `admin/tailwind.css:2` `.outline-none` | (0,1,0) | v3: none · now `utilities` | | | |
| the 15 controls with `focus:outline-none` (`admin/index.html`: 51, 55, 65, 69, 73, 77, 205, 558, 569, 582, 593, 606, 617, 630, 648) and the 6 class lists `admin/js` builds (`js/dialog.js:34,185`, `js/views/settings.js:12`, `js/views/users.js:12,35`) | `admin/admin.css:151-154` `button/input/select/textarea:focus-visible` | (0,1,1) | v3: none · now `admin` | the utility | the utility | unchanged |
| | `admin/tailwind.css:2` `.focus\:outline-none:focus` | (0,2,0) | v3: none · now `utilities` | | | |
| the two help links `<a id="viewHelp">` (`admin/index.html:157`), `<a id="tabHelp">` (`:767`), the card in `js/views/collections.js:124` | `admin/admin.css:146` `*:focus-visible` | (0,1,0) | v3: none · now `admin` | the utility | the utility | unchanged |
| | `.focus-visible\:outline:focus-visible`, `-outline-2`, `-outline-indigo-500/-600` | (0,2,0) | v3: none · now `utilities` | | | |

Read the first three rows: on v3 `textarea:focus-visible` (0,1,1) outranked `.outline-none` (0,1,0),
so **the keyboard focus of those three fields showed the 2px `#4f46e5` outline on v3** — the previous
task's report (row 2, "the utility (0,2,0 > 0,1,0)") compared the wrong pair: it used the
`focus:outline-none` selector for controls that carry the unprefixed class. Now the utility is in a
layer after `admin`, so `outline-style: none` wins and **the outline is gone**. The reviewer is right,
the earlier report was wrong, and nothing was rendered in a browser for either claim.

Two things the review did not mention:

- The outline is not the only difference. `.outline-none` in v4 also sets `--tw-outline-style: none`,
  and every `focus-visible:outline-*` utility reads `outline-style: var(--tw-outline-style)`. On an
  element carrying both, the outline stays invisible even when the width and colour utilities win
  (`admin/tailwind.css:2`). That is why "add `focus-visible:outline-2 focus-visible:outline-indigo-600`
  to those three fields" is not a fix (see C3).
- The 15 `focus:outline-none` controls are correct as they are: `.focus\:outline-none:focus` (0,2,0)
  beat `input:focus-visible` (0,1,1) on v3 — specificity compares the class count (2 > 1) before the
  element count — so they must keep showing no ring. Trap 2 of the brief is the reason: the prefixed
  utility is a different, more specific selector than the bare one.

## C2 — what else changed winner: one more pair, and it changes nothing on screen

Method (scripts in `C:\tmp\tw4-focus\`, outside the repo):

```
$ node audit.mjs            # every rule of admin/admin.css + the inline <style> of index.html
                            # x every utility of admin/tailwind.css x 791 elements of index.html
                            # + 151 class lists admin/js builds (class="…", classList.add/toggle)
elements: 791 static + 151 virtual
panel rules: 47 (layered: 30); pseudo-element rules skipped: 4
utility selectors not indexed (compound/arbitrary/complex): 76
competing triples: 67, winner changed v3 -> now: 5

--- A: layered rule beat a utility on v3, loses now (3 triples) ---
admin/admin.css [admin] textarea:focus-visible (0,1,1) vs .outline-none (0,1,0) [utilities]
    props=outline-style  v3=rule now=utility   on <textarea id=pgQuestion …>
admin/admin.css [admin] input:focus-visible (0,1,1) vs .outline-none (0,1,0) [utilities]
    props=outline-style  v3=rule now=utility   on <input id=editDisplayName …>
                                                            (+ <textarea id=editDescription …>, same shape)
distinct A shapes: 2
```

`audit.mjs` decides a triple by the CSS cascade: v3 = specificity of the two selectors, tie goes to
`tailwind.css` (later); now = the layer of the rule (`admin`) against the layer of the utility
(`utilities`). List A is the brief's question: a rule of `@layer admin` that beat a utility on v3 by
specificity and loses today.

The element-based audit only sees elements it can name, so I ran a second, over-approximating pass
that ignores elements and lists **every** property pair where a layered rule is more specific than a
utility — then each candidate was checked by hand against the markup:

```
$ node pairs.mjs HEAD~2 | grep -c '\[admin\]'    # 45 pairs before the fix (5d0d9d2), 44 after (23460e0)
$ node pairs.mjs HEAD~2 | grep '\[admin\]'       # in 4 rule groups; after the fix the first line is gone
admin/admin.css [admin] button:focus-visible, input:focus-visible, select:focus-visible,
    textarea:focus-visible (0,1,1)  beats .outline-none (0,1,0)                        on outline-style
admin/admin.css [admin] button[title]:disabled (0,2,1)  beats .cursor-not-allowed (0,1,0)
                                                               .cursor-pointer (0,1,0)
                                                               .disabled\:cursor-not-allowed:disabled (0,2,0)
                                                                            on cursor
admin/admin.css [admin] aside nav .nav-item @media (max-width: 767px) (0,1,2)
    beats .sr-only, .flex-1, .shrink-0, .flex-grow, .truncate, .whitespace-nowrap,
          .whitespace-pre, .whitespace-pre-wrap                                        on white-space / flex-*
index.html <style> [admin] .nav-item.active (0,2,0)  beats 33 .bg-* utilities  on background-color
```

| # | candidate | elements that could carry both | kept or ruled out | after the fix |
|---|---|---|---|---|
| 1 | `input/textarea:focus-visible` (0,1,1) vs `.outline-none` (0,1,0) | the three controls of C1; `grep -rn outline admin/js/` shows the panel's scripts only ever write `focus:outline-none` (`js/dialog.js:34,185`, `js/views/settings.js:12`, `js/views/users.js:12,35`), never the bare class | **kept — this is C1**, the only visible regression | the class is gone from the three controls (`23460e0`), so the rule wins again; `node audit.mjs` reports 0 triples in list A |
| 2 | `button[title]:disabled` (0,2,1) vs `.disabled\:cursor-not-allowed:disabled` (0,2,0) | one: the "Re-index now" button `admin/js/views/documents.js:129-136`, built with `disabled:cursor-not-allowed` and given `title` + `disabled` when the role lacks `reindexCollection` | **kept, no visible change** — both declarations say `cursor: not-allowed`, so the winner flips between two identical values | unchanged, on purpose (see C3): the value is the same either way |
| 3 | `button[title]:disabled` vs `.cursor-pointer` (0,1,0) | none: every `cursor-pointer` is on a `<summary>`, a `<label>` or a combobox option, never a `<button>` (`admin/index.html:137,793`; `admin/js/dom.js:243,307`; `js/views/audit.js:302,346,390,418,442,630`; `js/combobox.js:43`) | ruled out | nothing to fix |
| 4 | `button[title]:disabled` vs `.cursor-not-allowed` (0,1,0) | the same `documents.js:129-136` button is the only one; same value as #2 | ruled out (no visible change) | nothing to fix |
| 5 | `aside nav .nav-item` (0,1,2) vs `.shrink-0`, `.flex-1`, `.flex-grow`, `.whitespace-*`, `.truncate`, `.sr-only` | none: the nine `.nav-item` links are static (`admin/index.html:99,103,107,111,115,119,123,127,131`) and carry `flex items-center gap-3 px-3 py-2 rounded-md transition-colors hover:text-white hover:bg-slate-800` (+`hidden` on two); `grep -rn nav-item admin/js/` finds only `js/state.js:180` `querySelectorAll(".nav-item")`, so nothing builds one | ruled out | nothing to fix |
| 6 | `.nav-item.active` (0,2,0) vs the 33 `.bg-*` utilities | the `.nav-item` links carry no `bg-*` class at all; the only background utility on them is `hover:bg-slate-800` (0,2,0), a tie that `tailwind.css` won on v3 by source order and `utilities` wins today | ruled out (this is row 4 of the previous task's table, already fixed there) | nothing to fix |

So the answer to C2 is: **the three focus/outline controls of C1, plus one pair whose winner flips
between two identical declarations** (`cursor: not-allowed`). Nothing else in `@layer admin` or in the
inline `<style>` outranked a utility on v3.

Commands used to find the candidates, in order: `node audit.mjs` (element-level, whole cascade), then
`node pairs.mjs | grep '\[admin\]'` (property-level, no elements, so nothing can hide behind an
element the audit cannot name), then the `grep` lines above to keep or rule out each candidate.

## C3 — the fix: drop the three unprefixed `outline-none` classes

Commit `23460e0` (`admin/index.html`, `admin/admin.css`, `admin/tailwind.css`):

- `admin/index.html:829` `#pgQuestion`, `:939` `#editDisplayName`, `:943` `#editDescription` lose
  `outline-none`; the rest of their classes (`focus:ring-2 focus:ring-indigo-500 …`) stay.
- `admin/admin.css:141-145` the comment above the focus rules now says a control may only cancel the
  ring with the prefixed utility, and why the unprefixed one must not be used.
- `admin/tailwind.css` rebuilt: the only rule that changes is `.outline-none` disappearing (nothing
  uses it any more) — verified rule by rule against the previous build, 466 → 465 rules, one removal,
  no addition.

**Why this and not the alternatives.** With the layer order `… admin < utilities`, *no* selector of
`@layer admin` can beat a utility on the same element, whatever its specificity, so the fix has to
either remove the competing utility or move the ring out of the layer:

- **Chosen — remove the three classes.** The computed style of the three fields becomes what v3
  computed: `admin.css`'s `input/textarea:focus-visible` (0,1,1) draws the 2px `#4f46e5` ring with a
  2px offset on keyboard focus, and the `focus:ring-2` box-shadow stays. Nothing else in the panel
  changes, the built CSS only loses a class nobody uses, and the `.hidden` fix of the previous task is
  untouched (no layer, no rule moved).
- **Rejected — move the focus rules out of `@layer admin`** (unlayered, so they beat any utility).
  They would then also beat `.focus\:outline-none:focus` on the 15 controls that ask for no ring and
  on the two help links that draw their own `#6366f1` ring: 18 controls would change look, which is
  the opposite of the brief. It would also contradict the rule the file states at `admin.css:238-244`
  and break the test added by the previous task.
- **Rejected — keep `outline-none` and add `focus-visible:outline-2 focus-visible:outline-indigo-600`
  to the three fields.** In v4 `.outline-none` sets `--tw-outline-style: none`, and the
  `focus-visible:outline-*` utilities write `outline-style: var(--tw-outline-style)`, so the outline
  would stay invisible; the fix would depend on that custom-property detail, and it would still leave
  a class in the markup whose only effect is to fight the ring.
- **Rejected — a new layer after `utilities` holding the ring** (`@layer theme, base, components,
  admin, admin-focus`). Layer order beats specificity, so those rules would beat the help links' own
  ring utilities too (same problem as the first alternative), and it would hard-code utility class
  names into hand-written CSS.

C2 candidate 2 (`button[title]:disabled` vs `disabled:cursor-not-allowed` on the Re-index button of
`admin/js/views/documents.js:129-136`) needs no edit: both declarations compute to
`cursor: not-allowed`, so the winner flipping changes nothing. Making the rule win again would mean
unlayering it for one identical value, which the file's stated rule and the previous task's test both
argue against.

**Check.** The C1/C2 tables above carry the "after the fix" column, and the audit is re-run:

```
$ node audit.mjs            # after the fix
competing triples: 61, winner changed v3 -> now: 2
--- A: layered rule beat a utility on v3, loses now (0 triples) ---
distinct A shapes: 0
```

The two left in the "changed" list are the `body` clauses of the previous task's row 8 (unlayered, and
`<body>` always carries `overflow-hidden`, so `body.overflow-hidden` (0,1,1) decides in both versions).

```
$ npm run build:admin-css && git diff --exit-code admin/tailwind.css
> tailwindcss -i admin/tailwind.input.css -o admin/tailwind.css --minify
≈ tailwindcss v4.3.5   Done in 74ms
exit=0
```

## C4 — the test

`test/admin.static.test.ts:701-725` "keeps the keyboard focus ring: a control only cancels it with the
prefixed utility" (commit `502f1a1`). It asserts three things: `admin.css` still has the
`input:focus-visible` rule (so deleting the ring is not a fix), the three controls of C1 still carry
`focus:ring-2`, and no `class="…"` in `admin/index.html` and no class list built in `admin/js/` holds
the bare token `outline-none`.

**It fails with the C3 fix undone** (`git checkout 5d0d9d2 -- admin/index.html`, the commit before the
fix; the tree was restored with `git checkout HEAD -- admin/index.html` straight after):

```
$ npx tsx --test test/admin.static.test.ts
      error: |-
        "w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-sm" uses outline-none: it cancels the focus ring of admin.css, use focus:outline-none
not ok 1 - admin panel static contract
  error: '1 subtest failed'
# tests 33
# pass 32
# fail 1
```

and passes with it restored (`git checkout HEAD -- admin/index.html`):

```
# tests 33   # pass 33   # fail 0
```

The regex that reads the scripts' class lists was checked on its own, so it does not fire on the
prefixed utility:

```
$ node -e 'const re = /(^|[\s"'"'"'`])outline-none(?![\w-])/; …'
"class=\"outline-none\"" true
"focus:outline-none" false
"\"w-full outline-none text-sm\"" true
"\"outline-hidden\"" false
"xoutline-none" false
```

Trap 3 of the brief — "does the existing layer test still hold?" — yes: the previous task's test
"puts the panel's own CSS in a layer Tailwind orders before its utilities, so .hidden still hides"
(`ok 26`) still passes; the fix moves no rule between layers.

## C5 — checks (after the last commit `502f1a1`)

```
$ npm run typecheck
> tsc --noEmit                                              exit 0

$ npm run typecheck:test
> tsc -p tsconfig.test.json --noEmit && tsc -p tsconfig.scripts.json --noEmit
                                                             exit 0

$ npm test
# tests 999   # suites 192
# pass 999    # fail 0   # cancelled 0   # skipped 0   # todo 0
# duration_ms 42670.8108                                    exit 0
                                                        (998 before this task, +1 new test)

$ npm run build:admin-css && git diff --exit-code admin/tailwind.css
> tailwindcss -i admin/tailwind.input.css -o admin/tailwind.css --minify
≈ tailwindcss v4.3.5   Done in 74ms                         exit 0

$ git status --short                                        (empty)
```

## Summary table

| ID | status | what I did | commit | check |
|---|---|---|---|---|
| C1 | DONE | The reviewer is right, the earlier report is wrong: on v3 `input/textarea:focus-visible` (0,1,1) outranked `.outline-none` (0,1,0), so those three fields showed the indigo ring; the utilities layer now beats the rule, so it does not. Table above. | – | table + the two built declarations quoted (C1) |
| C2 | DONE | One more pair, and it flips between two identical declarations (`cursor: not-allowed`); five candidates ruled out by grep. | – | `node audit.mjs` + `node pairs.mjs` output (C2) |
| C3 | DONE | The three unprefixed `outline-none` classes are gone, the comment above the focus rules says why, the built CSS only loses `.outline-none`. | `23460e0` | `node audit.mjs` list A empty; `npm run build:admin-css && git diff --exit-code admin/tailwind.css` exit 0 (C3) |
| C4 | DONE | A test that fails when the classes come back. | `502f1a1` | 32/33 failing, 33/33 passing (C4) |
| C5 | PASS | `npm run typecheck`, `npm run typecheck:test`, `npm test`, build check, clean tree. | – | totals + exit codes (C5) |

## Skipped / unsure / deviations

- **NOT CHECKED: nothing was rendered in a browser.** No headless browser here and RULES.md forbids
  starting Docker. The claims rest on the CSS of both versions, the specificity of each competing
  selector, the layer order, and the static audits. A keyboard pass over the playground question field
  and the inspector's display-name/description fields is still worth doing before the merge.
- The `button[title]:disabled` pair (C2 row 2) is deliberately left with the utility winning: both
  declarations compute to `cursor: not-allowed`, so restoring the rule would change no pixel and would
  cost the file its "only id and body overrides stay unlayered" rule.
- One small, accepted difference: on a browser without `:focus-visible` support (Safari < 15.4) the
  three fields would now show the UA focus ring on a mouse click, where v3 showed a transparent
  outline. The panel's whole focus strategy already depends on `:focus-visible` (`admin/admin.css:146`),
  so this adds no new dependency.
- No `CHANGELOG.md` entry and no docs change: the Tailwind v4 upgrade this comes from is not released
  (0.10.3 is the last release; the upgrade commits are on this branch), so the missing ring never
  shipped, and nothing in `docs/`, `CLAUDE.md` or `CONTRIBUTING.md` describes the panel's focus CSS.
  The mechanism is documented where it lives: `admin/admin.css:3-15` and `:141-145`.
- `npm run test:integration` not run (needs live Chroma; RULES.md says not to start it).
- Audit scripts live in `C:\tmp\tw4-focus\` (outside the repo, as the previous task's did):
  `lib.mjs` (a small CSS parser, specificity, domino element walk), `audit.mjs` (element-level cascade
  comparison, v3 vs now), `pairs.mjs` (property-level candidate list, no elements).

REPORT COMPLETE