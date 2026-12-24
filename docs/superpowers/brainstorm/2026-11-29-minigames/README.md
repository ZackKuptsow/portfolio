# Minigames design: the pages behind the spec

The record behind `docs/superpowers/specs/2026-11-29-minigames-design.md` (issue #32): what Zack was
asked, what he answered, and how each mockup and measurement was made. The spec is the design.
This folder is its evidence.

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
| 7 | After the review: where the line between lit squares goes, what a kind of lit square is, the colour of a button's mark | `page-7-answers.json` |

`decisions.md` is the running log: every answer in the order it was given, in his words where he
typed any, with what was measured between pages and the questions a reviewer raised before page 6.
Where he ticked a row and typed nothing, the log quotes the row and calls it option text. Its last
sections are the two review rounds of 2026-11-30, with what each found, his answers, what was
measured again, and every line of the log that was corrected in place, then page 7, which asked him
what the second round could not settle without him, then the shared modules, then the evening of
2026-11-30, when the design's ticket was closed and he answered what the spec had still left to him,
and last the morning of 2026-12-01, with one question more and four lines of the spec put right.

The answers of that evening and of the next morning came on three forms in chat and not on a page.
`closing-form-1-answers.json`, `closing-form-2-answers.json` and `closing-form-3-answers.json` hold
each question, the rows offered and his answer, and `decisions.md` holds what was written out for
him before each form.

After he played `stack` on 2026-12-11, one more page, `stack-feedback-page-1`, asked him six
questions on his notes from playing it. His answers are `stack-feedback-page-1-answers.json`, copied
here on 2026-12-13 so that the spec's decision 16 cites a file in the repository. The page itself,
and the log of that sitting, are in a folder git ignores.

Once the fill was built (#78), one more page, `stack-fill-page-1`, asked him four questions on it
on 2026-12-23, its boards drawn from the built fill's own frames, but for four rows tagged as
prototypes. His answers are `stack-fill-page-1-answers.json`, copied here the same night so that
the spec's decision 17 cites a file in the repository. The page itself, and the log of that
sitting, are in a folder git ignores.

## What each file is

- `pages/minigames-page-<n>.html`: the page as he saw it. Each is an HTML fragment for the
  brainstorming companion of the superpowers plugin, not a page that stands alone: opened from
  the folder it has no frame, no theme and no Submit. No saved page has been changed since he saw
  it, including where a later check found one wrong. `decisions.md` lists those places.
- `page-<n>-answers.json`: the Submit event of that page. `selectedChoices` is what he ticked,
  `otherText` and `note` are what he typed. `matchesRecommendation` is true when the tick was the
  recommended row. It is false when the tick was another row, and also when the question had no
  recommended row: page 3's fifth and sixth questions, page 4's sixth, page 5's second, and page 6's
  one.
- `closing-form-1-answers.json` and `closing-form-2-answers.json`: the two forms of the evening of
  2026-11-30, each question as the form gave it back: the question, the rows offered and his answer.
  A question with no rows had a box for his own words. `closing-form-3-answers.json` is the one
  question of the morning of 2026-12-01, in the same shape.
- `stack-feedback-page-1-answers.json`: the Submit event of the page `stack-feedback-page-1` of
  2026-12-11, in the shape of `page-<n>-answers.json`. Five of its `selectedLabels` start with the
  tag the row wore on the page, `SKETCH` or `NO PICTURE`, run into the row's title. It was copied in
  by hand, a copy byte for byte of the saved file, so `stage_commit.py` does not list it.
- `stack-fill-page-1-answers.json`: the Submit event of the page `stack-fill-page-1` of
  2026-12-23, in the same shape. Each of its `selectedLabels` starts with the tag the row wore on
  the page, `BUILT`, run into the row's title. It was copied in by hand, as the one above was.
- `build_page<n>.py`: the script that drew page n. Pages 3, 4, 6 and 7 import `build_page2.py`,
  pages 4, 6 and 7 `build_page3.py`, and pages 6 and 7 `build_page4.py`, for the maze, the boards,
  the stills and the styles those pages made, so the same maze, well and chamber are drawn on every
  page. Pages 1 and 5 import no other page.
- `page_parts.py`, `maze_drawing.py` and `well_drawing.py`: what the builders share. The first holds
  the HTML helpers the pages use, a span, a key bar, the terminal's frame and the Other row. The
  second holds the looks of a maze board and its drawing, and the third the drawing of a `stack`
  well and its bricks. They were parts of `build_page2.py`, `build_page3.py` and `build_page6.py`
  until 2026-11-30, and were moved as they stood, but for the terminal's frame and the well of
  bricks, which were each written out more than once and are now one function each. No page changed.
- `perfect_maze.py` holds the maze and its three searches, and `falling_pieces.py` the pieces and
  the search that fills a well. `folders.py` says where the scripts read and write, so that none
  names a machine, and `evidence_checks.py` is the check they stop on.
- `maze_style.css`, `maze_player.html`, `maze_demo_script.html`, `stack_style.css`,
  `stage_player.html`, `portal_style.css` and `chamber_script.html`: the styles and the scripts
  inside the pages, each in a file of its own that a builder reads. Their short names for things
  are the pages' own, so they are left as they are.
- `spec-as-shown-on-page-6.md`: the spec as page 6 showed it, which is the text he approved.
  `build_page6.py` draws page 6 from it. It was put back together from the saved page after the
  approval, and it is right because the page drawn from it is the saved page, byte for byte.
- `spec-after-approval.diff`: every line of the spec that differs from that text. Recording the
  approval on 2026-11-29 changed some (the Status line, the opening paragraph, the light-theme call
  in decision 4, decision 11, and the openings of "Claude's calls" and "The pages"). Drafting the
  build tickets the same day added decision 12. The two review rounds of 2026-11-30 added decision
  13 and corrected lines throughout, which the spec's opening names by decision. His answers of the
  evening of 2026-11-30 added decision 14. His pick of 2026-12-01 added decision 15. The file was
  not made again for decision 16 of 2026-12-13 or decision 17 of 2026-12-23, so it shows the spec as
  it stood on 2026-12-01.
- `check_pages.py`: draws the seven pages again from their scripts and compares each with the
  saved page.
- `font_coverage.py` and `font-coverage.json`: which characters the site's font has.
  `font_subset_size.py` and `font-subset-size.json`: what a second font file for line-drawing
  characters would weigh. That file is not one run's output: its three sizes are the run of
  2026-11-27, and its key `characters_the_font_lacks` was added on 2026-11-30, when three runs gave
  2,704, 2,688 and 2,688 bytes for the first of them, where the file has 2,692. `make_mock_font.py`
  wrote the 3 KB cut of JetBrains' font that page 2 draws its box-line look in.
- `screen-measurements.json`: columns and rows of terminal output on the live site at sixteen
  window sizes, read in Chrome. It has no script: the reading was done in the browser.
- `shot-seams.png`: block characters, lit cells and box lines at three times scale, the picture
  behind "block characters leave gaps". Its third panel is lit cells with a strip of the screen
  between rows, and its fourth is the way of drawing them that leaves none.
- `solver_limits.py` and `solver-limits.json`: how often the well-filling search passes a limit of
  steps, and how often it can finish a board in play. `well_filling.py` and `well-filling.json`:
  whether pieces in a random order can fill a well, and how many steps the search that chooses its
  pieces takes. `check_solver.py` holds that search to seven known answers, among them a board it
  can only run out on by backing up, and the two ways of dealing pieces (from bags of seven, and one
  at a time), and both scripts run it before they measure.
- `maze_measures.py` and `maze-measures.json`: how much of the walker's search is backing up, over
  400 mazes, and where the page's maze sits among them. `check_maze.py` holds the maze and its
  searches to five known answers first. One of them is a digest of every step of each of the three
  searches, which the searches gave when the pages were drawn, and a digest that moves names its
  search: the pages alone would not show a change in the order a tile's neighbours are taken.
- `shade_contrast.py` and `shade-contrast.json`: how far apart the four shades are in each
  theme, read from the site's stylesheet.
- `stage_commit.py`: the script that wrote this folder, with the list of what it copies and the
  checks it makes before it writes.
- `.gitignore`: keeps out the `__pycache__/` folder Python writes when the scripts run.

## What is not here

- The text of Loeb & Loeb's summary of Tetris Holding v. Xio Interactive, which is theirs. The
  spec links it, and `pages/minigames-page-3.html` holds the lines page 3 quoted.
- `jbm-official.ttf`, JetBrains' own font file, which `font_subset_size.py` and
  `make_mock_font.py` read, and the 3 KB cut `make_mock_font.py` wrote from it. The pages carry
  the site's font, and page 2 that cut, inside their own markup, so the mockups draw as he saw
  them. The font's licence is `projects/resume/app/fonts/jetbrains-mono/OFL.txt`.
- The two files of the decision-page kit that every page loads from `/files/`.
- The build tickets, which are issues #44 to #58 under #43, and the reports of the two review
  rounds, which are in a folder git ignores.
- The page `stack-feedback-page-1` of 2026-12-11 and the log of the sitting it came from, which are
  in a folder git ignores. The spec's decision 16 quotes what was said there.
- The page `stack-fill-page-1` of 2026-12-23, the script that drew it and the log of that sitting,
  which are in a folder git ignores. The spec's decision 17 quotes the rows he picked.

## The pages move

Pages 1 to 4 start moving when they load. Page 1's cursor blinks, and the three searches on page 2,
the two solves on page 3 and the real-time run on page 4 play again and again. None has a pause or
looks for reduced motion. The chamber you can play on page 4 has no name for a screen reader, and
the line under it that answers your moves is not announced. Page 7 does not move. They are the
record of what he saw, so they are left that way. The games themselves give way to the plain flow
under reduced motion (the spec's decision 8).

## To open a page again

1. Start the companion with a scratch folder as `--project-dir` (the brainstorming skill's
   `scripts/start-server.sh`). It prints a `screen_dir` and a keyed address.
2. Copy `decision-page-kit.js` and `decision-page-kit.css` from the decision-page skill's
   `assets/` into `screen_dir`.
3. Copy one `pages/minigames-page-<n>.html` into `screen_dir` last. The newest file there is the
   page the address shows.

## To draw a page again from its script

The scripts name no folder of any machine. They find the site's files from the checkout they sit
in and take the rest from the environment:

    MINIGAMES_OUT=<a folder> python3 build_page<n>.py

writes the page into that folder. With `--publish`, and `MINIGAMES_SCREEN_DIR` set to the
companion's `screen_dir`, it writes the page there too. Page 6 also wants `MINIGAMES_STATE_DIR`, the
`state` folder beside `screen_dir`, and will not replace a page he has already touched. It also
needs the companion's server running and the kit's two files already in `screen_dir`.

- Page 2 alone needs the font cut. Set `MINIGAMES_FONT_CUT` to it, or put
  `jbm-lines-blocks.woff2` beside the scripts. `make_mock_font.py` writes one from JetBrains'
  file, named by `JETBRAINS_MONO_TTF`. A cut made again differs from the one inside the saved
  page by the time the font file carries, so page 2 drawn from it differs by those bytes.
- Page 6 needs the `markdown` package and is drawn from `spec-as-shown-on-page-6.md`. It checks that
  the text's Status says draft, so it does not draw from the spec as it is now. Set `MINIGAMES_SPEC`
  to draw it from another text.
- Page 7 needs neither. It computes each ratio it states from the site's stylesheet, and stops if
  one is not the figure the spec gives.

To check that all seven still come out as saved, with no font file to fetch, since the check reads
the cut back out of the saved page 2:

    uv run --with markdown==3.11.4 python3 check_pages.py

It ends with `7 of 7 pages are byte for byte the saved ones`.

## To take a measurement again

    python3 solver_limits.py
    python3 well_filling.py
    python3 maze_measures.py
    python3 shade_contrast.py
    uv run --with fonttools==4.69.1 --with brotli==1.2.1 python3 font_coverage.py

`well_filling.py` takes a few minutes and the others under one. `font_subset_size.py` and
`make_mock_font.py` also need JetBrains' file, and the sizes `font_subset_size.py` gives move by a
few bytes from run to run, for the same reason a new cut differs. Every other measurement comes out
the same each time. The packages are the versions these ran with, `markdown` 3.11.4 and `fonttools`
4.69.1, with `brotli` 1.2.1, the version `uv` gave on 2026-11-30, on Python 3.12 and 3.14. No
manifest lists them, because nothing in the site uses them.
