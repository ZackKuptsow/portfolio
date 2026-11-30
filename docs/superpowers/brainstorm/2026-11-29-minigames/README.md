# Minigames design: the pages behind the spec

The record behind `docs/superpowers/specs/2026-11-29-minigames-design.md` (issue #32): what Zack was asked, what he answered, and how each
mockup and measurement was made. The spec is the design. This folder is its evidence.

## What was asked, in order

Each page is a set of questions with mockups, shown to Zack in a browser. His answers came back
through its Submit button and are saved beside it.

| Page | What it asked | Answers |
| --- | --- | --- |
| 1 | The frame all three games share: where a game sits, where its keys show, what a scroll does | `page-1-answers.json` |
| 2 | The maze: how a board is drawn, which search the solve shows, what the levels change | `page-2-answers.json` |
| 3 | The maze's key bar, and the falling-blocks game: its solve, its pieces, its look, its name | `page-3-answers.json` |
| 4 | Two confirmations, and the portal game: how it moves, how you aim, what a chamber holds, its name | `page-4-answers.json` |
| 5 | Every line a visitor reads, the line for `stack` in `references.txt`, and which game is built first | `page-5-answers.json` |
| 6 | The finished design, for approval | `page-6-answers.json` |

`decisions.md` is the running log: every answer in the order it was given, in his words where he
typed any, with what was measured between pages and the questions a reviewer raised before
page 6. Where he ticked a row and typed nothing, the log quotes the row and calls it option text.

## What each file is

- `pages/minigames-page-<n>.html`: the page as he saw it. Each is an HTML fragment for the
  brainstorming companion of the superpowers plugin, not a page that stands alone: opened from
  the folder it has no frame, no theme and no Submit.
- `page-<n>-answers.json`: the Submit event of that page. `selectedChoices` is what he ticked,
  `otherText` and `note` are what he typed, `matchesRecommendation` says whether the tick was the
  recommended row.
- `build_page<n>.py`: the script that drew page n. Pages 3, 4 and 6 import the earlier ones,
  so the same maze, well and chamber are drawn on every page. `falling_pieces.py` holds the
  pieces and the search that fills a well.
- `font_coverage.py`, `font_subset_size.py`, `make_mock_font.py` with `font-coverage.json` and
  `font-subset-size.json`: which characters the site's font has, and what a second font file
  for line-drawing characters would weigh.
- `screen-measurements.json`: columns and rows of terminal output on the live site at sixteen
  window sizes, read in Chrome.
- `shot-seams.png`: block characters against lit cells at three times scale, the picture
  behind "block characters leave gaps".
- `solver_limits.py` and `solver-limits.json`: how often the well-filling search passes a limit
  of steps, and how often it can finish a board someone was playing.
- `shade_contrast.py` and `shade-contrast.json`: how far apart the four shades are in each
  theme, read from the site's stylesheet.
- `spec-after-approval.diff`: every line of the spec that changed after Zack approved it on
  page 6, which is its decision 12 and the lines that cite it. They came from drafting the
  build tickets against the code.
- `stage_commit.py`: the script that wrote this folder, with the list of what it copies.

## What is not here

- The text of Loeb & Loeb's summary of Tetris Holding v. Xio Interactive, which is theirs. The
  spec links it, and `decisions.md` quotes the lines page 3 showed.
- `jbm-official.ttf`, JetBrains' own font file, which `font_subset_size.py` and
  `make_mock_font.py` read, and the 3 KB cut they wrote. The pages carry the site's font, and
  page 2 that cut, inside their own markup, so the mockups draw as he saw them. The font's
  licence is `projects/resume/app/fonts/jetbrains-mono/OFL.txt`.
- The two files of the decision-page kit that every page loads from `/files/`.

## To open a page again

The scripts and pages carry the paths of the machine they ran on: a scratch folder for the
companion, and this repository under the author's home. Change those constants first.

1. Start the companion with a scratch folder as `--project-dir` (the brainstorming skill's
   `scripts/start-server.sh`). It prints a `screen_dir` and a keyed address.
2. Copy `decision-page-kit.js` and `decision-page-kit.css` from the decision-page skill's
   `assets/` into `screen_dir`.
3. Copy one `pages/minigames-page-<n>.html` into `screen_dir` last. The newest file there is the
   page the address shows.

To draw a page again from its script, run `python3 build_page<n>.py` from a folder that holds
all the scripts. Page 6 also needs the `markdown` package and reads the spec.
