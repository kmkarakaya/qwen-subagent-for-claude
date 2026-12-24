# qwen subagent for claude — the measurement deck

An interactive HTML deck that reports how a free local model, **Qwen4 35B A3B**, did
real coding work under the supervision of a cloud model, over **130 tasks in fifteen
days**. It is a self-contained static page: no build step, no framework, no network
calls except Google Fonts.

**Open it here:** <https://kmkarakaya.github.io/qwen-subagent-for-claude/presentation/>

If GitHub Pages is not enabled for this repository, download the folder and open
`index.html` in a browser — it works from `file://` too.

## What is in this folder

| File | What it is |
|---|---|
| `index.html` | the 31 slides: all headings, prose and figures |
| `styles.css` | the whole look (colours, type scale, slide and step layout) |
| `app.js` | the slide engine (keyboard, dots, one-group-per-click reveal) and every chart, computed at run time from `data.js` |
| `data.js` | the frozen snapshot: one record per task, the totals, and the script inventory. Generated, never hand-edited |
| `build-data.cjs` | the generator: parses the repo's `INDEX.md`, `scripts/`, `docs/RUBRIC.md` and `tests/pr-task-e2e.sh` and rewrites `data.js` |

## Refreshing the numbers

`INDEX.md` in the repository root is written by `scripts/index.sh` and grows while the
library is in use, so the deck can lag behind it. To re-snapshot:

```sh
node presentation/build-data.cjs .        # writes presentation/data.js
```

Then check the deck against the new totals: `index.html` carries the figures that are
written as prose (a headline, a lead sentence, a caption), while `app.js` computes the
charts from `data.js` on its own. If the totals moved, update that prose and the
`data-count` attributes, and make sure the histogram edges in `buildEffort` and the
axis ceiling in the score-vs-size chart still cover the new maxima.

## Controls

- `→` / `Space` — next step; a slide reveals its heading and lead first, then one
  highlighted group per press, then moves on
- `←` / `Backspace` — previous step
- `Home` / `End` — first / last slide
- the dots at the bottom — jump to a slide
- `E` — edit mode (type into any text, `Ctrl+S` keeps it in this browser only)
- `F` / the ⛶ button — fullscreen

## Data and privacy

Every figure comes from the task folders the library itself wrote, and `data.js` holds
nothing but what `INDEX.md` already publishes: task titles, durations, token and line
counts, scores and defect grades. No machine paths, no service keys, no customer code.

## Licence

The content, data, charts and presentation engine in this folder are licensed under the
Apache License 2.0, like the rest of this repository (see [../LICENSE](../LICENSE)).

The visual style — the "Signal" palette of warm charcoal and gold, the type scale and
the slide/step CSS skeleton — is derived from the MIT-licensed
[frontend-slides](https://github.com/zarazhangrui/frontend-slides) template pack,
Copyright (c) 2025 Zara Zhang, used here with thanks.
