# Minigames design (issue #32): decisions log

Running record of what Zack settled for the spec under `docs/superpowers/specs/`: his words where
he typed any, and the row's own text, marked option text, where he ticked one. Proposals of
Claude's are marked as such until he accepts them. Lines corrected after they were written are
listed under 2026-11-30.

## 2026-11-27, chat

Asked: what should someone come away with after finding one of the games (a show of how he
thinks, with the algorithm visible, or fun, with a fast solve)?

Zack: "Can we have a hybrid? Can we show the algorithm and maybe have a easy, medium, hard
option for the user to choose difficulty"

Settled:
- The solves show the algorithm working, and stay fun to watch (hybrid).
- Each game offers easy, medium and hard, chosen by the visitor.

Claude's proposals in the playback that followed (not yet accepted):
- Difficulty per game: maze size; falling speed for the falling-blocks game; harder levels for
  the Portal-style puzzle.
- A solve takes a few seconds whatever the size, on the command clock, and a key skips to the
  solved board.
- An optional line under a solved board naming what the solver did: copy, his to write or leave
  out.

He corrected none of them in his next answer (not the same as approving them; they go in the
spec as Claude's calls).

## 2026-11-27, picker: choosing the difficulty

Picked (option text, not his words): "Menu on the game's first screen (arrows + Enter); `maze
hard` skips it". Recommended; it matched.

Settled: a game opens on a menu of easy, medium and hard, chosen with the arrow keys and Enter.
The level typed after the name (`maze hard`) skips the menu. The reason given with it: his
sticky note says "terminal TUI style", and the game owns the arrows from the moment it starts,
so there is one rule for the keys.

## 2026-11-27, minigames-page-1: the frame all three games share

Answers saved in `page-1-answers.json`; the page in `pages/minigames-page-1.html`. 2 of 3
matched the recommendation (counted by script). He ticked rows and typed nothing, so what
follows quotes the rows' own text, which is option text and not his words.

- q1, where a game is on the screen. Picked A (recommended): "It takes the whole screen, and
  quitting puts everything back. What vim, less and top do in a real terminal: the cards go
  while the game runs, and on quitting the screen comes back exactly as it was, scroll position
  included. It is the same terminal, not a window, so it keeps 'no window inside the terminal'.
  The board always has the full screen to fit in, and there is nothing to scroll past. Cost:
  the engine needs a way to set the output aside and bring it back, which is new."
  Passed over, B: the board prints in the output after the card, like `breach` and `sl`, and
  stays in the scrollback.
- q2, where the keys show. Picked A (recommended): "In the prompt row, as nano and htop show
  theirs at the bottom. One place to look, the bottom row, and the board keeps every row of the
  screen, which matters at 200% text where only 15 rows fit. The prompt and its path come back
  when the game ends." Passed over, B: the keys print under the board, the prompt showing the
  game's name with a still cursor.
- q3, what a scroll does while a game is up. Picked B (recommended was A): "Scrolling does
  nothing until you quit. Workable: no stray flick can end a game. Only q, Escape or the menu
  leave. Cost: the one place on the site where scrolling does nothing, and someone who reaches
  for the wheel has to read the key bar to get out." Passed over, A: a deliberate swipe leaves
  the game and is spent.
  Reading (Claude's, said to him in the echo): a scroll does nothing at all while a game is up,
  so it does not skip a running solve either; a key or a click skips it.

The page's context box listed these as Claude's calls and he added no Context note: a game
starts by its name, is listed in `/usr/games`, can come up in `hint`, and is never in `help`; it
is a new kind of egg; it owns every key except Tab, and pauses when focus leaves; `q` and Escape
quit; the solve is a key inside the game (`s`) on the terminal's clock; a level that does not fit
the window is greyed out, and if none fits the command prints `<name>: window too narrow`; no
game in plain view, under reduced motion, with no script or on phones; `constants.ts` unchanged;
the games in their own folder; every word on a game screen is copy for his approval.

## 2026-11-27, measured before page 2

- The committed JetBrains Mono (`app/fonts/jetbrains-mono/latin.woff2`, Google's Latin subset,
  229 codepoints) holds no line-drawing, block or shape characters, and of the arrows only up and
  down (`font-coverage.json`, read from the file's cmap with fontTools). Every drawing on the
  site today is plain ASCII. So the stand-in maze on page 1, drawn with solid blocks, used
  characters the site's font does not have; on this Mac they came from a system font.
- JetBrains' own font file (version 2.305, which its changelog lists as unreleased, the latest
  tagged release being 2.304; OFL 1.1, the same 0.6 em advance) holds all 128 line-drawing
  and all 32 block characters. A second file with just those 160 is 2,692 bytes as woff2
  (`font-subset-size.json`).
- Block characters drawn side by side at the site's text size (14 px, in Chrome) leave hairline
  gaps between them, and rows of them leave gaps at the drawings' 1.35 line height
  (`shot-seams.png`). A lit cell (a space on a background, as a terminal draws its cursor) on
  rows a whole number of pixels high leaves none and needs no font. Line-drawing characters
  join at both line heights. So the solid look on page 2 is lit cells, and only the box-line
  look needs the second font file. Seen in Chrome on this Mac only.
- The walker (depth-first search, taking a turn at random) over 400 mazes of 14 by 6 cells from the
  recursive backtracker: a median 21% of its moves are backing up (quartiles 10% and 30%). With a
  fixed turn order of right, down, left, up it almost never backs up on these mazes, probably
  because the exit is down and to the right: on 264 of the 400 it never does, and on three quarters
  it backs up 2 moves or fewer. The page's mock maze is seed 326, picked as near the medians of path
  length, squares the flood looks at, walker moves and fill ticks. (Corrected on 2026-11-30 from
  `maze_measures.py`: this line said "median 2 wrong squares" and called 326 the nearest. The median
  is 0, and 326 is second nearest of the 400, after 262, by that script's own distance: over the
  four medians, the sum of each figure's distance from its median as a share of the median.)
- Columns by rows of output between the title bar and the prompt, on the live site
  (`screen-measurements.json`): 95 by 35 at 1280 by 800; 95 by 31 at 1280 by 720; 83 by 47 at
  768 by 1024; 38 by 27 at 360 by 640, the narrowest width in DESIGN.md; 72 by 15 at 1280 by
  800 with text at 200%; 41 by 21 at 768 by 1024 with text at 200%.

## 2026-11-28, the companion's idle timeout

Page 2 went up on 2026-11-27 at about 14:57 and drew no click in 24 hours, so the server stopped
on its idle timeout (`server-stopped`, reason "idle timeout") and the watcher ended with no
answer. Restarted with the same project directory: same port and key, so the open tab and the
link still work. Page 2 was copied back in from `pages/`, byte for byte the file he was shown.
Nothing is decided for the maze yet.

## 2026-11-28, minigames-page-2: the maze

Answers saved in `page-2-answers.json` (submitted 2026-11-28 23:08 UTC); the page in
`pages/minigames-page-2.html`. 1 of 3 matched the recommendation (counted by script).

- q1, how the maze is drawn. Picked A (recommended), no note. Option text, not his words:
  "Solid walls. Each wall is a lit cell, so nothing is added to the font and the walls have no
  gaps. The walls give the search and the way out the most to stand out against, and the
  falling-blocks game can draw solid pieces the same way. Cost: the fewest cells across, 22
  where thin walls fit 29 in the same 90 columns." Passed over: box lines (needs the second
  font file), hash walls, plus and minus lines.
- q2, which search you watch. Other, his words: "I want to have an option to decide between
  the three". The recommended row was the flood alone.
  Reading (Claude's, said to him in the echo, unconfirmed): all three searches are in the game
  (the flood, the walker, the dead ends closing) and the visitor chooses which one plays.
  Open: how the visitor chooses. Claude's proposal, to be shown on the next page for him to
  confirm: three keys, one per search, and after a solve another key plays a different search
  on the same maze.
- q3, what the levels change. Other, his words: "default is A. setting should be added later
  for B". Row A: "Only the size of the maze". Row B: "The size, and on hard you see only where
  you have been".
  Reading (Claude's, said to him in the echo, unconfirmed): the levels change only the size.
  Seeing only where you have been is not in the first build; it comes later as a setting of
  its own, and gets its own ticket.

The page's context box listed these as Claude's calls and he added no Context note: a new maze
every time, carved by the recursive backtracker, in at the top left and out at the bottom right,
with a fixed seed in the checks; arrow keys move one square a press and holding repeats; steps
leave a quiet trail; the solve runs from where the visitor stands, takes about the same few
seconds on every size, and a key or a click jumps to the solved board; after walking out or a
solve the board rests and the key bar offers a new maze or quit; the board sits in the middle of
the screen; walls in the arrows' colour because the border colour measures 1.94 to 1; the light
theme takes the same tokens; `maze solve` and `maze hard solve` open the game already solving
(Claude's own addition); every word in the mockups is a placeholder.

Sizes he was shown under row A of q3, in the solid look: easy 9 by 5 cells (38 columns by 11
rows), medium 16 by 8 (66 by 17), hard 22 by 13 (90 by 27).

## 2026-11-28, chat: the falling-blocks game

Asked in chat, open, with no options: what he pictures happening on screen after the command,
from his note "tetris (solves perfect board on command)".

Zack: "It speeds up and each piece falls in its optimal spot but the lines don't disappear. This
was a CS101 assignment that we did with python and turtle so would be cool to have it in my
portfolio site"

Settled, in his words: the solve speeds up, each piece falls in its optimal spot, and the lines
do not disappear. The game is his CS101 assignment (Python and turtle), which is why he wants it
on the site.

Readings (Claude's, put to him in page 3's context box, unconfirmed):
- When he plays it himself a full line clears; only the solve leaves the lines, so the well
  fills into one board with no gaps, and that is the "perfect board".
- "Its optimal spot" is the spot that leaves no gap under the piece, and the last piece closes
  the top row.

## 2026-11-28, measured before page 3

From `well_filling.py`, which takes a few minutes (`well-filling.json`), except the count of shapes
and of shades, which `well_drawing.py` makes (`shapes_of`, `tones`; they were in `build_page3.py`
until the shared modules of 2026-11-30). Until 2026-11-30 these were printed by `falling_pieces.py`
when it was run, and no file kept them.

- A piece must land flush: every column it covers meets the stack with no gap under it, because
  once lines stay a gap under a piece can never be filled.
- With pieces arriving in a random order (shuffled bags of the seven), a perfect board is
  usually out of reach: of 300 random orders, 20 could fill a well 6 by 6 exactly, 88 a well 8
  by 6, and 84 a well 8 by 8. Small wells only; 12 by 12 was not checked that way. So the solver
  has to choose which piece comes next.
- Choosing the pieces, a search that always fills the lowest, leftmost open square finds a
  perfect 12 by 12 board in a median 127 steps over 200 seeds; the slowest took 167,321. The
  build needs a limit on the search and a fresh start when one runs long.
- The seven four-square shapes are every way to join four squares edge to edge, mirror images
  counted apart (enumerated by program); there are eighteen five-square ones.
- Four shades always do for touching pieces never to share one (the four colour theorem); three
  did not do for the page's board (found by search).
- The Loeb & Loeb summary of Tetris Holding v. Xio was saved in the working folder and is not
  committed, since it is theirs (see the README's "What is not here"). Page 3 quotes it word for
  word, apart from straight quotation marks and one joined word ("wereprotectible") written as
  two.
- Page 3's line that "Tetris" is a trademark is not from the summary. The official site marks it
  TETRIS® (https://tetris.com/, read 2026-11-30).

## 2026-11-28, minigames-page-3: what it asked

Six questions: (1) how the visitor chooses between the maze's three searches, with three keys
recommended; (2) whether the drawn solve is the one he pictured, as he described it recommended;
(3) what the solve does to a game in progress, emptying the well recommended; (4) how the pieces
are drawn, solid shapes with a dark line around each piece recommended; (5) which pieces fall,
no recommendation; (6) the command's name, no recommendation. Its context box lists Claude's
calls for this game: a well 12 wide and 12 tall, one size everywhere; the levels change only how
fast pieces fall; left and right move, up turns, down drops, and the next piece shows; one
colour, a piece the same falling and landed, no landing outline, no rows pushed up from below,
nothing filling the well when a game ends.

## 2026-11-29, minigames-page-3: his answers

Answers saved in `page-3-answers.json` (submitted 2026-11-29 06:50 UTC); the page in
`pages/minigames-page-3.html`. 0 of 4 matched the recommendation (counted by script; questions
5 and 6 carried none). No Context note, so the calls in the page's box stand as Claude's, and
the two readings of his chat answer (a full line clears in his own play; "optimal spot" is the
spot that leaves no gap) were put to him there and not corrected.

- q1, how the visitor chooses between the maze's searches. Other, his words: "I want it to be
  options like 1 but it should be 1) solve 2) new maze 3) quit where 1 selected open the menu
  for B. I also want it to be clear that these mazes should be generated so they are different
  each time. Is that possible through an algorithm"
  Row A was three keys, one per search; row B was `s`, then a short list of the three searches.
  Reading (Claude's, said in the echo, to be shown built on the next page): the key bar is a
  numbered list of actions, 1 solve, 2 new maze, 3 quit, and 1 opens the short list of the
  three searches. Claude's calls on top: the same numbered bar on all three games; the arrow
  keys still move; Escape still quits without being shown.
  His requirement, in his words: the mazes "should be generated so they are different each
  time". His question, answered in the echo: yes, an algorithm does it. The recursive
  backtracker carves a different maze each run and always leaves exactly one route between any
  two squares, so every maze can be solved. A new maze every time was Claude's call on page 2 and
  is now his requirement; the recursive backtracker that does it stays Claude's call.
- q2, the solve. Picked B (recommended was A, the solve as he described it), no note. Option
  text, not his words: "The same, with each spot marked before the piece falls. Workable. You
  answered earlier that the solves should show the algorithm, and this shows the solver's
  choice a moment before it happens. Cost: a mark showing where a piece will land is close to
  the 'ghost' pieces the court named, and it makes the solve a little longer."
- q3, a game in progress. Picked B (recommended was A, the well always empties), no note.
  Option text: "The solver finishes your board when it can, and empties the well when it
  cannot. Workable. If your board has no gap under any piece, the solver fills the rest around
  it. A gap under a piece can never be filled once lines stay, so then the well empties as in
  A. Cost: two behaviours to build and check, and a visitor cannot tell beforehand which one
  they will get."
- q4, how the pieces are drawn. Picked B (recommended was A, solid shapes with a dark line
  around each piece), with a note, his words: "Shades of one color is correct but they should
  still be bricks like C". Row B: "Shades of the one colour, so that touching pieces differ".
  Row C: "Bricks: a line around every square", whose text said it is "the summary's 'four
  square blocks, each block visually delineated', so it is the closest of these to Tetris".
  Reading (Claude's): the note supersedes the row. Every square has its line, and the pieces
  are in shades of the one colour so that touching pieces differ.
  Open, from row B's own cost line: when a piece gets its shade. Claude's proposal, to be
  drawn on the next page for him to confirm: in the solve the solver gives each piece a shade
  none of its neighbours-to-be has; in his own play each new piece takes the next of four
  shades in turn and keeps it, so touching pieces can sometimes match; nothing changes on
  landing.
- q5, which pieces. Picked A, no recommendation was given, no note. Option text: "The seven
  four-square shapes", with the summary's "seven different shapes" and "shape" stated against
  it in the row.
- q6, the command's name. Picked B: `stack`. No recommendation was given.

The sum of these picks, said to him in the echo: the game shares with the summary's list the
seven shapes, every square marked off, a mark where a piece will land (in the solve only) and a
board that fills on command; it differs in one colour family, a 12 by 12 well, nothing changing
on landing, no rows pushed up, nothing filling the well when a game ends, and its name. (Noted on
2026-11-30: this sum left out that the game also shares the pieces falling from the top, moving
sideways and turning, which the summary lists as "movement".)

## 2026-11-29, chat: the Portal-style game

Asked in chat, open, with no options: what he pictures the player doing in it, from his note
"portal game like the game by valve".

Zack: "It's more like the 2D flash version" with the link https://portal.wecreatestuff.com/

What the link shows (Claude read the page and two of its screenshots, p1.jpg and p3.jpg): Portal:
The Flash Version, by Hen Mazolski and Ido Tal, "Based on Valve's Portal". A whole test chamber
side on, on one screen, with a number by the way in and a door for the way out. Walk and jump
with A, W and D; aim with the mouse and click to launch a portal, or Q for the blue one and E for
the yellow; R closes both; F picks up an object. Over 40 levels, with energy balls, cubes,
turrets and a crusher. One screenshot shows the two portals side by side on a pit floor with
arrows down into one and up out of the other; the other shows a cube on a floor button, two more
buttons and a beam across a gap.

## 2026-11-29, measured before page 4

- The playable chamber on page 4 (19 squares by 11, the script at the foot of
  `pages/minigames-page-4.html`) moves a square at a time. Its own breadth-first search, run in
  Chrome from the start position, finds a way out in 5 moves after looking at 680 positions, in
  under a tenth of a second: portal ahead on the far wall, portal down on the pit floor, step off
  the ledge, two steps left. Played by key presses in the browser as well, with the same result.
- Rules Claude made for that chamber, so the spec has them if he picks it: left and right walk
  one square, stepping up a ledge one square high; up and down look, and looking again looks
  ahead; a portal is fired the way you face, or at the ceiling over you, or at the floor just
  ahead of you however far down (under you when a wall is ahead); a new portal cannot take the
  face the other is on; walking into a wall portal puts you out of the other; a floor portal
  swallows you; you leave a portal moving the way it faces and fly as many squares as you fell
  (one at least), then fall; out of a ceiling portal you keep your fall; out of a floor portal
  you rise and then step aside; a chain of portals stops after 12 passes.
- With shades taken in turn from four, the page's mid-game board has 2 touching pairs of pieces
  that share a shade, and the full board would have 26.

## 2026-11-29, minigames-page-4: what it asked

Six questions: (1) the maze's numbered key bar as he wrote it, with the list of searches behind
1 and a new maze behind 2, to confirm; (2) when a brick gets its shade, keeping the shade it
falls with recommended; (3) how the portal game plays, a square at a time recommended over real
time, with a chamber he can play and the same chamber run in real time; (4) how a portal is
aimed, look then fire on the keyboard recommended over clicking a wall; (5) what is in a chamber
in the first build, portals, the fling and a cube with a button and a door recommended; (6) the
command's name, no recommendation, rows `chamber`, `warp`, `portal`.
Claude's calls in its box for the portal game: one chamber fills the screen, side on, in lit
cells; the two portals told apart by shade and mark; three chambers, one per level, easy 19
squares by 11; chambers drawn new by the builder and approved by him playing them, with the
solver run over every chamber in the checks if the game moves a square at a time; key bar 1
solve, 2 restart, 3 quit; nothing taken from Valve's game or the Flash version, and no turrets.

## 2026-11-29, minigames-page-4: his answers

Answers saved in `page-4-answers.json` (submitted 2026-11-29 19:21 UTC); the page in
`pages/minigames-page-4.html`. 5 of 5 matched the recommendation (counted by script; question 6
carried none). No note and no Context entry, so the calls in the page's box stand as Claude's.
He ticked rows and typed nothing, so what follows is option text, not his words.

- q1, the maze's key bar. Picked A (recommended): "Yes: 1 solve, 2 new maze, 3 quit, and 1
  opens the list of searches. The arrow keys still move. My additions: the other two games get
  the same numbered bar, and Escape still quits without being shown." So his page-3 note is
  confirmed as read, and the two additions were in the row he ticked.
- q2, when a brick gets its shade. Picked A (recommended): "A piece keeps the shade it falls
  with. In your own play each new piece takes the next of four shades in turn. Nothing changes
  when it lands, which is one of the things the court named. In the solve the solver knows where
  every piece will land, so it hands each one a shade its neighbours will not have; where it is
  finishing your board it does the same around your pieces as far as four shades allow. Cost: in
  your own play two touching pieces sometimes share a shade."
- q3, how the portal game plays. Picked A (recommended): "A square at a time. Each press is one
  move, and falls and flights play out by themselves: you fly out of a portal as far as you fell
  into the other. It is a puzzle you think through, with no timing to get right, and it suits a
  grid. A program can solve it by trying every position the chamber can be in, nearest first,
  which is the maze's flood again." The row said the rules are Claude's, made for the page; he
  could play them there. They are listed under "measured before page 4".
- q4, aiming a portal. Picked A (recommended): "Look, then fire, on the keyboard. As in the
  playable chamber: you fire the way you face, or up at the ceiling over you, or down at the
  floor just ahead of you, which is how you reach a pit from its edge. One key for each portal.
  Cost: three directions, where a mouse can pick any wall in sight, so chambers have to be drawn
  around straight shots."
- q5, what is in a chamber in the first build. Picked A (recommended): "Portals, the fling, and
  a cube with a button and a door. The cube is what makes the later chambers more than one
  trick: it has to be got on to a button, through portals if need be, to open the way. You push
  it by walking into it, which is my call. Cost: a second moving thing for the rules, the solver
  and the checks." The row above the options said the Flash version's turrets, energy balls and
  crusher are left out.
- q6, the command's name. Picked C, no recommendation was given: `portal`. The row said: "An
  ordinary word, and the one anybody would try. It is also the title of Valve's game, and this
  would be a game made to play like it, which is nearer to their name than an egg that quotes a
  line." His call, made with that in front of him.

## 2026-11-29, minigames-page-5: what it asked

Three questions: (1) the table of every line a visitor reads, 22 rows of which 6 print nothing,
approve as shown or write the rows to change; (2) what `references.txt` says for `stack`, no
recommendation, rows "left out, as maze is" and `Tetris (video game): stack`; (3) which game is
built first, maze then stack then portal recommended. The table is in `build_page5.py` (`GROUPS`)
and in the saved page. Claude's calls in its box: only labels a game cannot work without, no line
for a win, a loss or a finished solve; a key bar too long for a narrow window wraps into the rows
the prompt keeps free, and drops its words before its keys where it still does not fit.

## 2026-11-29, minigames-page-5: his answers

Answers saved in `page-5-answers.json` (submitted 2026-11-29 22:47 UTC); the page in
`pages/minigames-page-5.html`. 2 of 2 matched the recommendation (counted by script; question 2
carried none). No note and no Context entry. Option text, not his words:

- q1, the words. Picked A (recommended): "Yes, as shown. Every row is approved as written, and
  the rows that say 'nothing' print nothing." All 22 rows of the table stand, 6 of them printing
  nothing. The table is `GROUPS` in `build_page5.py`.
- q2, what `references.txt` says for `stack`. Picked B, no recommendation was given:
  "`Tetris (video game): stack`. The file does for this game what it does for every other egg.
  It also puts the trademark on the site, beside a game made to play like it." His call, made
  with that in front of him. `maze` stays out of the file, and portal's line is
  `Portal (video game): portal`, both from the approved table.
- q3, which game is built first. Picked A (recommended): "maze, then stack, then portal".

Nothing is open after this page. Next: the spec, the builder check, his approval.

## 2026-11-29, found while writing the spec

- In the light theme two of the four shades `stack` uses are almost the same grey: primary
  `#333333` and foreground `#262626` measure 1.2 to 1 against each other
  (`shade-contrast.json`). The other light greys are `#666666` and `#858585`, and `#cccccc`
  (border) measures 1.61 to 1 on white. In the dark theme primary and foreground measure 1.17 to
  1 by brightness (first logged here as 1.19, a slip) but differ in colour (a full green and a
  pale one), as page 3's shades mockup showed. Brought to him with the spec.

## 2026-11-29, the builder check

One reviewer subagent read the staged spec cold, as someone about to plan the build, with the
code and this folder to read and no way to ask. It was read-only. It came back with five
questions and said everything else checked out against the code and this folder (the measured
figures, the page-4 rules, the approved words against page 5's table). Its citations were read
back in the code before anything was changed. Sorted as the brainstorming skill asks:

1. What Tab and the click back do while a solve plays, since `CommandClock` has no pause
   (`engine/commandClock.ts`) and the engine hurries a busy terminal on any key or click
   (`TerminalEngine.ts`, `handleKeyDown`, `handleClick`). Minor, settled as Claude's call: a
   solve does not pause, it jumps to its end when focus leaves; only a game's own time (a
   falling piece, on the game's own timer) stops. Spec decision 1, "Pausing" and "The solve".
2. Which level `maze solve` opens with no level word, and whether `solve` survives the menu.
   Minor, Claude's call: the menu opens and the solve starts once a level is chosen, the same
   when the typed level does not fit. Decision 1.
3. What plain view, `help`, the theme switch and find in page do to a running game
   (`components/Terminal/components/Drawer.tsx`; `setPlain` resets the clock and removes session
   output; `beforematch` on the stage asks for plain view). Minor, Claude's calls: the theme switch
   leaves the game paused; a section, `help` and plain view quit it first and then do what they do
   today; the cards set aside stay findable (`DESIGN.md`: "Do keep the text in the HTML for search,
   screen readers and find in page"), so a find in page can end a game. Decision 1, "The terminal's
   menu".
4. The shade rule contradicted itself (the checks said no two touching pieces of a solve share
   a shade; decision 4 allowed matches around his pieces; the light theme had three shades),
   and the theme can be switched in the middle of a game. Answered in part by what was already
   decided, in part his:
   - A piece holds a shade by number, each number a token, so the theme switch recolours a
     board. The check is about numbers: none match from an empty well, and none of the
     solver's own match when it finishes a board. Claude's call.
   - "Cannot be told apart" was measured by contrast only. Redone by colour difference
     (`shade_contrast.py`, CIEDE2000, read from the site's stylesheet): the light theme's primary
     and foreground are 4.1 apart; the closest two of the dark four are 15.9 apart (primary and
     foreground, 1.17 to 1 by contrast but a full green against a pale one); the next closest light
     pair is 12.3. The dark four are the ones the mockups on pages 3 and 4 used (`.tone0` to
     `.tone3`, in `stack_style.css` since 2026-11-30 and in `build_page3.py` before), so he has seen
     and picked them.
   - His: whether the light theme stays as it is (three shades to the eye) or gets a grey of
     its own. Claude's call is to leave it, on the brief's "Don't add colour to the light
     theme, because he chose it as it is, on page 9". Drawn for him on the approval page.
5. The cube where page 4's rules say nothing: whether it stops a shot, whether it goes through
   a wall portal, a door closing on something, pushing a cube you stand on. Minor in the sense
   that every cube rule is already Claude's call until he plays the first build; each is now
   written down in decision 5. One rule of the player's that the spec had left out was added
   from the page-4 script: a flight stops at a wall whether or not it holds a portal.

Also added to the spec: a table of build tickets under "Order of work", and a line in "The
pages" saying the reviewer read it.

## 2026-11-29, minigames-page-6: what it showed and asked

The approval page, built by `build_page6.py` (run with `uv run --with markdown python3
build_page6.py --serve`; the flag is its own so the earlier builders it imports serve nothing).
One question, no recommendation: approved as written, approved once the changes in his note are
made, not yet. Above it, all read from the staged spec: what approval sets going; twelve still
frames with every pick applied (the key bars are checked word for word against the spec's table
of words); the spec's 20 calls and its 4 tickets; the whole text in a closed block.

Two frames show what he has not seen: S4, a full `stack` board in the light theme as the design
stands (of its 83 touching pairs, 17 hold the two greys that look alike), and S5, the same board
with a grey of the light theme's own, `#454545`, which is Claude's pick for the drawing and no
token of the site (9.59 to 1 on white, 10.0 in colour difference from its nearest neighbour).
The portal frame P1 is the page-4 chamber two moves into the solver's five: a portal in the
floor at column 4 and one on the far wall at row 2, where the rules put them.

## 2026-11-29, minigames-page-6: his answer

Answer saved in `page-6-answers.json` (submitted 2026-11-29 23:27 UTC); the page in
`pages/minigames-page-6.html`. The question carried no recommendation, so the script's count is
0 of 0. No note and no Context entry. Option text, not his words:

- q1, "Is this the design?". Picked A: "Approved as written. The Status line becomes approved,
  and the steps in the box at the top begin."

So the design is approved as it stood on the page, with the light theme left as it is (frame
S4) and every call in the spec's list standing. The spec's Status line now says so, and its
decision 11 records this page.

## 2026-11-29, the ticket drafts, and what they found in the spec

After the approval, one drafting subagent wrote the build tickets from the staged spec by the
project-manager breakdown: 14 tickets and a plan, in a drafts folder that git ignores and that is
not committed (as this folder was, before it was committed). `validate` and `dedupe` both exit 0,
run again by Claude. Nothing is filed. The spec's table of four is the floor it split from: each
game is its rules as checked code, its game on the frame, and the ticket that puts it in front of
visitors, which is the pull request Zack plays before it merges. One ticket is size M, the one where
`maze` goes live together with the engine's part, since neither can be checked without the other.

What the drafter reported against the spec, each read back in the code before the spec changed:

- Wrong: decision 9 put the frame's checks in jsdom. The engine cannot start there
  (`test/components/Terminal/Terminal.test.tsx`, "jsdom has no layout"). Decision 9 now splits
  them: the frame alone in jsdom, everything that needs the engine in the browser.
- Two lines pulling against each other: the key bar is "in the prompt row" (decision 1) and "outside
  any hidden element" (decision 8), and the prompt row is `aria-hidden`
  (`components/Terminal/components/Prompt.tsx`). Decision 8 now says the bar is an element of its
  own in that row's place.
- In the code's way, now listed under "Left to the builder": the wheel and touch listeners are
  passive, `TerminalLayout.measure()` shows every scene, and two checks pin `hint`'s candidates.
- Unsaid: eight things, each now a Claude's call in the spec's new decision 12. The drafter had
  written each as an `Assumption:` line. Seven were adopted as it wrote them. One was changed:
  it had the opening menu open on `easy`, and decision 12 has it open on `medium` where that
  fits, because the stills on pages 3 and 6 drew `medium` lit.

Every line of the spec that changed after his approval is in `spec-after-approval.diff`, and
decision 12 says in the spec itself that those lines came after it. 22 lines in the ticket
drafts were rewritten to cite decision 12 where they had said "the spec does not say".

Not acted on, outside this work: `projects/resume/DESIGN.md` says the arrow colour has no
variable of its own, and `app/globals.css` defines `--arrow` in both themes. The frame's ticket
names it for whoever writes the brief's "Games" part.

Two cold reads went out, on the frame's ticket and the one where `maze` goes live, by the
project-manager skill's brief, each with cases to walk by hand.

## 2026-11-29, the two cold reads, and what they added to the spec

Both readers found every path, line number and quote in their ticket right at 554ba02, and
both found rules a builder would have had to guess. Each fact below was read back in the code
before anything changed. What a visitor could notice went into the spec's decision 12, under
"From the two readers", as Claude's calls:

- A key the game does not use was passed on to the shell and the scroll keys, so End would
  have left the section and PageUp typed `exit` under the game. Now: while a game is up a key
  goes to the game and to nothing else, and the key that jumps a solve to its end is spent.
  The engine's own fast-forward ran before the game saw the key (`TerminalEngine.ts`,
  `handleKeyDown`), so `1` pressed during a solve would have started a second one.
- Losing the keyboard and a window too small both pause a game, and nothing said how they
  combine. Now: a game runs only while it has the keyboard and its board fits.
- Up and Down in the menu and the list stop at the ends.
- "Exactly as it was" could not mean the place the reader was at before typing: the echo of
  the typed line already scrolls to its end (`engine/appendedOutput.ts`, `showAppendedOutput`).
  Now it means as the screen stood when the game took it.
- A key bar wraps between its pairs, never inside one.
- The opening menu and the title are hidden from screen readers with the board.
- A game's words are written by the script and are in no HTML, which the root `CLAUDE.md`
  says of typed output only. The documents of decision 10 now have to say so.

One check in decision 9 read two ways: "whole at 360 wide and at 200% text". At 360 wide with
200% text the room is 19 columns by 8 rows (`screen-measurements.json`) and no board fits.
Decision 9 now names two windows, and adds that the narrow one prints the too-narrow line.

What stays in the tickets, as how to build: the key bar as a list of pairs of keys and word,
since `z x portals` cannot be split by rule; a way for the engine to be told the menu is open;
the game's elements made by the script so the server HTML does not change; the typed command
finishing before the game starts, so a game's own solve can take the busy flag; the room read
live while a game is up; a game made per engine; Verify lines that also run the static checks;
and Done when lines that were true before any work.

The corrections went out as one brief (kept with the ticket drafts, in a folder git ignores and
that is not committed) to one subagent. The frame's
ticket defines the model the others copy, so it gets a second read once corrected, and that is
the last round.

## 2026-11-29, the correction pass, and the frame's ticket split in two

One subagent applied the corrections brief to all 14 tickets and the plan. Checked by hand
afterwards: `validate`, `dedupe` and `check_waits.py` exit 0; the key bar is a list of pairs in
every ticket that names it; the engine is told of the menu by one method; the typed command
finishes before a game starts; every Verify runs `yarn check`; the frame's ticket and the one
where `maze` goes live were read whole.

It reported the frame's ticket as two sessions' work after its rewrite. The pieces that stand
alone (the key bar's rows, the board drawer, the words file, the stylesheet) were split out by
hand into a ticket of their own, which the frame's waits on. That made 15 tickets, and the ids
moved, since a ticket may only wait on an earlier one:

- T03 is now the shared pieces. The frame is T04. `maze`'s game is T05 and its going live T06.
- `stack` is T07 to T10, `portal` T11 to T14, and the maze setting T15.

The two reports of the first cold reads keep the ids of their day in their names: `T03.md` is
the frame (T04 now) and `T05.md` is `maze` going live (T06 now). Tickets name each other by
title, so only the `after` lists and the plan's order changed.

Calls the correction pass made where nothing said, each written in its ticket as Claude's
call: a held key's repeats do not land a solve, as they do not hurry a command today; a
section chosen from the menu while `maze` is still being echoed wins, and the game does not
start; where only `hard` fits, the menu opens on it; when even a bar's keys do not fit the
rows the prompt keeps, they are shown anyway, which no window of 38 columns or more reaches.

The frame defines the model the game tickets copy, so the pieces and the frame went out
together for a second cold read. That is the last round: its fixes are applied by hand and no
third read follows.

## 2026-11-29, the last cold read, and what it changed

One reader went over the shared pieces' ticket and the frame's together (its report is kept with
the ticket drafts and is not committed). It
found every line number, decision number and quote right, and no wrong claim in the frame's
ticket. Each finding acted on was read back first: `terminal.css` line 512, `commandClock.ts`
lines 7 and 18-22, `build_page3.py` lines 441-449, `build_page6.py` lines 136 and 147, and the
two lit-cell panels of `shot-seams.png`, looked at again.

The worst of it: the pieces' ticket described the stylesheet the way the gapped panel of
`shot-seams.png` was drawn, a line height alone. Lit cells need each square as an inline
block of the row's height, and rows that keep their spaces, or a strip shows unlit between
rows and a wall of two spaces collapses. No check before the browser run of `maze` could have
seen it. The ticket now says both, and the browser ticket measures that wall squares touch.

Also fixed by hand, in the tickets:

- The frame did nothing to say what its methods do with no game up, and the engine calls
  `quit()` before every navigation. They now do nothing then, and `isUp` is defined.
- The frame's own styles had no owner: the pieces' ticket wrote them before a frame existed
  and the frame's was told to change none. The frame's ticket now writes them, the title's
  two colours and the screen's centring included, and the title's empty row is one stylesheet
  rule, so the fit cannot be a row out.
- A key bar's rows: the gap counts toward the width and is dropped at a break, a row wider
  than the room does not fit, an empty bar gives no rows. The rows for all three games at 38
  columns were worked by a script and written into the ticket.
- A solve's steps are a chain on the clock, because the clock holds one wait at a time. The
  three game tickets that copy the model say so.
- "Held because nothing fits" read as letting a hard game take keys in a window where easy
  still fits. It is "held for room".

One call a visitor could notice, added to the spec's decision 12 with the one from the
correction pass it sits beside, both Claude's calls:

- Only a fresh press jumps a solve to its end, not a key already held down; and the press that
  does it is spent with its repeats, so holding `1` to skip a maze search does not then open
  the list again.
- A section chosen from the menu while a game's typed name is still being echoed wins.

Not acted on: the report's low items on `start` while a game is up (now a line: it does
nothing) aside, nothing was left. Not checkable without a browser, and left to the build:
whether `←` and `→` are one character wide through the fallback font, and what Chrome
measures inside a scene set aside.

`validate`, `dedupe` and `check_waits.py` exit 0 on the 15 tickets. No third read follows.

## 2026-11-30, the review of pull request 42, and what it changed

Zack, before the merge: "can we do a review of the code before we merge". Nine reviewers read the
branch at e9c348f and ran nothing from the repository: code-reviewer, silent-failure-hunter and
type-design-analyzer of the pr-review-toolkit, the security, testing, clean-code, documentation
and web-design auditors, and one general reviewer that fetched every outside source the spec
cites. They found no blocker, 17 things that should be fixed, gaps in the spec's plan of checks,
a batch of small things, and two to confirm.

His answer to the merged report, in his words: "Please fix all issues found".

Read as every numbered finding, the scripts' included. The report had recommended leaving the
page builders alone as a frozen record, and he did not take that. The saved pages themselves are
not edited: a page he was shown stays byte for byte what he saw, so a finding about a page is
answered by a line here or in the README.

Five findings needed a choice first, asked on a picker. He picked the first row of each, which
was the recommended one. Option text, not his words:

- The stack search can give up on a board it could have finished: "Say so in the spec: a search
  that runs out counts as giving up, and the well empties".
- In portal, walking into a wall portal whose partner is in the floor: "You come out of the floor
  portal and step aside, as the spec's words say".
- The key bar while a game waits for a bigger window: "paused, with 3 quit beside it".
- Lit cells that touch at under 3 to 1: "A thin screen-coloured line round lit cells that touch,
  as the bricks already have".
- The scripts naming the folders of the machine they ran on: "Take the tool and folder names out
  too, and squash-merge so main never holds them".

The last four were asked twice. He answered all five the first time, and only the first answer
was written down before the rest were lost from the session (Claude's miss). The four above are
his second answers.

All of it is the spec's decision 13. Still his, and asked again with the fixes in front of him:
whether decision 12 stands, and whether `stack` keeps `next`.

### Measured again

- `solver_limits.py` skipped a piece that had no flush landing and went on, so the boards it called
  "18 pieces down" held 11 to 18 pieces, and no full row ever cleared. It now counts such a piece
  and draws again, clears full rows as play does, and checks that on every board exactly as many
  pieces landed as its label says. Of 40 boards each, given three tries of 4,000 steps: with 6 down
  the search finished 40; with 12 down, 40; with 18 down, 34, and passed its limit on every try for
  the other 6; with 24 down, 25, running out of choices on 8 and passing its limit on 7. The figures
  these replace were 40, 40, 33 and 21. The empty well's did not move: 197 of 200 inside 20,000
  steps, half of them in 124 or fewer.
- New in that run. An S or a Z has no flush landing on a flat floor, where the other five shapes
  have 10 to 21. Of the pieces drawn to make those boards, 33 of 273 had no flush landing where
  the board stood at 6 down, 49 of 529 at 12, 100 of 820 at 18, and 221 of 1,181 at 24. Every
  piece drawn could land flush on 22, 17, 10 and 2 of the 40 boards.
- The outcome the results called `no_filling_exists` is now `search_exhausted`. The search only ever
  tries a piece that covers the lowest, leftmost open square, so running out of choices does not
  show that no filling exists. `check_solver.py` holds a board that an S and then an L fill and the
  search cannot, with four other known answers (six since the second round, below), and runs before
  anything is measured.
- `well_filling.py` is the script behind "measured before page 3". Run again, it gives what that
  section says: a median 127 steps and 167,321 at most, and of 300 orders from shuffled bags of
  seven, 20, 88 and 84. New: of 300 orders picked a piece at a time, which is how the game deals,
  23, 50 and 59 fill those wells.
- `maze_measures.py` is the script behind the walker's figure, which had none. Run again over the
  same 400 mazes, it gives the same share of moves backing up: a median 21%, a quarter of the mazes
  under 10% and a quarter over 30%. Two things in the line of 2026-11-27 did not come out the same
  and are corrected there. With the fixed turn order the walker backs up 0 moves on half the mazes,
  not 2. And seed 326 is the second nearest the medians, not the nearest, by the script's own
  distance (over the four medians, the sum of each figure's distance from its median as a share of
  the median): seed 262 is nearer by a hair, 0.114 against 0.12. The pages keep 326, the maze he
  saw.
- `font_subset_size.py`, run three times on 2026-11-30, gave 2,704, 2,688 and 2,688 bytes for the
  file of line-drawing and block characters, where the line of 2026-11-27 has 2,692. The font file
  carries the time it was saved, so its packed size moves by a few bytes from run to run.
  `font-subset-size.json` is not one run's output: its three sizes (2,692, 1,184 and 1,160 bytes)
  are the run of 2026-11-27, and its key `characters_the_font_lacks` was added on 2026-11-30, the
  day of the three runs above. The cut that `make_mock_font.py` writes differs the same way, so a
  cut made again is not byte for byte the one inside page 2.
- `check_pages.py` draws the six pages again and compares each with the saved one, byte for byte.
  The scripts were changed for the review (they name no machine's folders, write nothing when
  imported, and follow his Python rules, but for the length of four builders, which the last section
  of this log corrects), and every page still comes out the same. Page 6 is drawn from
  `spec-as-shown-on-page-6.md`, the spec as that page showed it, which was put back together from
  the saved page and checked by drawing the page from it.

### Read in the court's opinion

Claude read the slip opinion on 2026-11-30
(https://cases.justia.com/federal/district-courts/new-jersey/njdce/3:2009cv06115/235418/61/0.pdf,
page 31 of the slip opinion, page 32 of the PDF), after the reviewer that checks sources reported
what the summary leaves out. The court's own list of what it held protected has "the display of the
next piece to fall", which the summary's list does not, and `stack` shows the next piece. It names
"the individually delineated squares within the pieces" and "the downward, lateral, and rotating
movement" in its own voice, as part of "the design and movement of the playing pieces as discussed
above", and at page 27 it says Xio "was also free to design a puzzle game using pieces of different
shapes instead of using the same seven pieces used in Tetris". Of the six other elements it lists,
under the heading "Other Discrete Copyrightable Elements of Tetris", it says: "I note that standing
alone, these discrete elements might not amount to a finding of infringement, but here in the
context of the two games having such overwhelming similarity, these copied elements do support such
a finding." The spec's decision 7 now quotes these. What they mean for this game is a lawyer's
question. Claude is not one and has not answered it.

After the second round of review, Claude checked every sentence decision 7 quotes from the opinion
against the PDF itself, at the slip opinion's printed pages 27, 28, 30, 31 and 32 (printed page N is
page N+1 of the PDF): each is there word for word. The long sentence that runs from page 30 to 31,
with a footnote between, was matched in its two halves. The summary he read, and the opinion, also
decide a trade-dress claim, which neither page 3 nor the spec had mentioned. The summary says the
court "granted summary judgment in favor of plaintiffs on their claim that Xio infringed the Tetris
trade dress". Decision 7 now says so, and says nothing of what it means.

### What the saved pages got wrong, left as he saw them

- Page 4, row B of q2, put "the way they change when they enter 'lock-down' mode" among what
  Tetris protected. That is from Tetris's claim. "Color changes" is from the court's list.
- Page 6 showed the spec's text with 33 of 40 and 21 of 40 for finishing a board, the figures
  replaced above, and with the recipe for lit cells that leaves a strip between rows.
- Page 4's script and the spec's words differ on one portal rule. His pick above settles it for
  the words.
- Page 4 drew the portals' marks in black, the dark theme's primary-foreground, and the button's
  mark in the foreground colour, 2.96 to 1 on its square in the dark theme.
- Pages 1 to 4 start moving when they load and have no pause: page 1's cursor blinks, and the three
  searches on page 2, the two solves on page 3 and the real-time run on page 4 play again and again.
  Page 4's playable chamber has no name for a screen reader, and the line under it that answers your
  moves is not announced.
- Page 6 drew "Related issues" as three headings, with the "#" of each issue dropped.
- Page 2 called JetBrains' font file "JetBrains' own release". Its version, 2.305, is listed as
  unreleased in JetBrains' changelog; the latest tagged release is 2.304.

### Lines of this log corrected in place on 2026-11-30

- Its opening line said the record is in his words. Most of it is option text.
- "JetBrains' own release (2.305": its changelog lists 2.305 as unreleased.
- "All from `falling_pieces.py`", under "measured before page 3".
- "A full 12 by 12 board needs four shades": four always do.
- "The Loeb & Loeb summary ... is saved as": it is not in the folder.
- A new maze every time "is now his": the requirement is his, and the backtracker stays Claude's
  call.
- The paths of `Drawer.tsx` and `Prompt.tsx`.
- Three mentions of where the ticket drafts and their briefs are kept no longer name the folders.
- The sum of his Tetris picks, which left movement out, has a note beside it.
- The walker's line of 2026-11-27: "median 2 wrong squares", and seed 326 as "the one nearest".

## 2026-11-30, the second review round, and what it changed

The same nine reviewers read the second commit, which carried the first round's corrections, and ran
nothing from the repository. They found no blocker. The six auditors reported 47 findings and the
three who read the scripts line by line 16 more: wording that said more or less than was true,
labels, gaps in the spec's plan of checks, and small faults in the scripts. No measured figure and
no quotation was wrong. The report put them to him as ten numbered items, with the questions only he
could answer set apart by letter.

Asked, at the end of that report: "Which of 1 to 10 do you accept, and what is your answer on A?
"All" would cover 1 to 10 and none of B to I. C to F change a rule, so I would ask you those before
writing them: C on a decision page, since it is visual, and D to F on a picker."

His answer, in chat, his word: "All".

Read as every one of the ten items, and none of the lettered questions. It did not answer A, whether
a third round follows, which the same sentence asked, so A was asked again on a picker with D, E and
F. He picked the first row of each, which was the recommended one. Option text, not his words, with
the row he did not pick:

- A, whether a third round follows: "No third round: you rerun the checks and break the guards
  yourself, and the PR body names the commit no reviewer read". Not picked: "Run a third round: nine
  reviewers on the new fixes, about an hour".
- D, the bar when the window is too small and the keyboard has also left: "paused alone while the
  keyboard is away, and paused 3 quit once it is back and the window is still too small". Not
  picked: "paused 3 quit whenever the window is too small, keyboard or not".
- E, which side you step to out of a floor portal: "You step the way you face, a cube the way it was
  last pushed; with a wall on that side, back into the portal, as page 4 plays it". Not picked: "The
  same, but with a wall on that side step to the other side".
- F, where the corrected checks go: "Into the spec's decision 9, still marked as not ruled by you,
  and the tickets follow it". Not picked: "Only into the tickets; decision 9's added list stays as
  it is".

All of it is in the spec's decision 13. Still his, and not asked in this round: whether `stack`
keeps `next`, with the court's sentence on "the same seven pieces" and the trade-dress claim in
front of him; whether the scripts here get shared modules; the lines of issue #32 that say he
approved it in chat and that wait on his answer about Tetris; and, from the first round, decision
12, the too-narrow line in a window that is too short, a floor for the landing mark, and what else
to draw in the light theme.

### What a document had wrong, each now corrected

- The spec's Status line said only decisions 12 and 13 await him. Every line written after his
  approval does, and the spec's opening now names them by decision.
- Calls 8 and 20, reworded in the first round, sat under "He approved the document with these in
  it". They read as he approved them again, and what was added to them is calls 22 and 23. Call 21,
  which was in decision 1 of the text he approved, was grouped with the calls made after it.
- The spec's opening dated what was decided to 2026-11-29 and said "this paragraph" for the one
  above it, and the README listed less than the spec of what recording the approval changed.
- Decision 7 quoted the court's list without what it lists "in addition to", and left out the
  court's words on "the same seven pieces", on the pieces and on the preview piece, the sentences
  either side of "standing alone", and the trade-dress claim.
- "Read in the court's opinion", above, set "standing alone" beside the pieces' squares and
  movement, which the court had treated in an earlier part, and gave page 31 beside the PDF's link,
  where the PDF's page 31 is the slip opinion's 30.
- Decision 8 gave 2.53 as the lowest edge between tokens. Primary against foreground is 1.17 in the
  dark theme and 1.20 in the light.
- Decision 5 and this log said page 4 drew the portals' marks in black, "which is no token". Black
  is the dark theme's primary-foreground, and white the light theme's.
- Decision 4, decision 13 and this log said a board holds exactly the pieces its label says. Once
  full rows clear it does not: it is a board on which that many pieces landed.
- Decision 9 put the key bar's screen-reader check and three lines that live in the engine in the
  jsdom list, where a stand-in cannot show them. It gave the give-up rule one outcome, and had no
  case for a window too small with the keyboard away, for keys the game has no use for, for the
  colour of a mark on a lit square, for a square as high as its row, for a new maze from one `maze`
  to the next, for `portal`'s limit, or for the side out of a floor portal. Its example of a board
  the search cannot finish is one play never leaves.
- The pull request's body and decision 13 said one thing in this log was corrected, where two were,
  and that page 3's figures had no script, where `falling_pieces.py` printed them. The body called
  Loeb & Loeb's summary "the court summary", left decision 9's added checks out of its corrections,
  and left out of "Still his to decide" the wording of the corrections and three calls.
- The spec, the README and this log left page 2 out of the pages that move, and the README did not
  say that page 4's line answering your moves is not announced.
- This log's list of what the saved pages got wrong left out page 2's "JetBrains' own release".
- This log pointed to decision 1's "The menu", which the first round renamed "The terminal's menu".
- This log said `font-subset-size.json` keeps the figures of the first run. Its three sizes are the
  run of 2026-11-27, and one key was added on 2026-11-30.
- This log called seed 326 second nearest the medians without saying by which measure. It is by
  `maze_measures.py`'s own distance.
- The README's notes on the answers files and the builders left out page 3's two questions with no
  recommendation and page 1's import of page 2, its way to draw page 6 again left out what
  `--publish` needs and `MINIGAMES_SPEC`, and its run line did not pin `brotli`.

The scripts were corrected in the same round. `check_solver.py` holds the search to seven known
answers: the two new ones are a board the search runs out on only if it backs up, and the two ways
of dealing pieces. `check_maze.py` keeps one digest for each of the three searches, so a failure
names the search. The key `boards_holding_every_piece` in `solver-limits.json` is now
`boards_on_which_every_piece_landed`. Every `uv run` line pins its packages, and the folder's
`.gitignore` keeps out `__pycache__/`.

## 2026-11-30, minigames-page-7: what it asked

The question the second round's report called C, put on a page because it is about how squares look.
Built by `build_page7.py`. Three questions, each with a recommended first row and a row for his own
words: (1) where the line in the screen's colour goes, only between lit things of different kinds,
or round every lit square as the bricks have it; (2) with the first of those, what makes two lit
squares different kinds, what the square is, or its colour; (3) the colour of the mark on a button,
the screen's colour, or the foreground colour as page 4 drew it.

Its box quoted what he had already settled: the row he picked on page 2 ("Solid walls. Each wall is
a lit cell, so nothing is added to the font and the walls have no gaps."), his note on page 3
("Shades of one color is correct but they should still be bricks like C"), and the row he picked on
2026-11-30 ("A thin screen-coloured line round lit cells that touch, as the bricks already have").
It said that nothing on the page changes `stack`, where every square of a piece keeps the line on
all four sides. And it said why the question was back: Claude had written that pick into the spec as
"only between lit squares of different kinds", which is a reading and not his row's words, and the
spec had never said what a kind is.

Sixteen frames, L1 to L16, each answer in both themes: the top left of page 2's maze after a flood,
and a room made up for the page that puts a button in its floor, the cube, both portals and the
player in one drawing. Every board is at the site's text size, 14 pixel text in rows 19 pixels high,
with the line one pixel on each square. The ratios are computed from the site's tokens by the
script. Writing it found that the button's mark as page 4 drew it, foreground on the walls' colour,
is under the brief's 3.0 only in the dark theme, at 2.96 to 1; in the light theme it is 4.10. The
page says so. Not seen anywhere: any of it in a built game.

## 2026-11-30, minigames-page-7: his answers

Answers saved in `page-7-answers.json` (submitted 2026-11-30 18:40 UTC); the page in
`pages/minigames-page-7.html`. 3 of 3 matched the recommendation (counted by script). No note and no
Context entry. Option text, not his words, with the row he passed over:

- q1, "Where does the line go?". Picked A (recommended): "Only between lit things of different
  kinds. The walls stay one solid shape, as on page 2. The line shows only where the way out, you, a
  portal, the cube or a button meets a wall or another of them. This is how the design reads today."
  Passed over B: "Round every lit square, as the bricks have it. The plainest reading of the row you
  picked, and one rule for all three games. Workable. Cost: every wall square is outlined, so the
  walls read as a grid of tiles and not as one solid shape, which is the look you picked on page 2."
- q2, "With A in question 1: what makes two lit squares different kinds?". Picked A (recommended):
  "What the square is. A wall, the way out, you, each portal, the cube and a button are each a kind.
  So a button has the line against the floor it sits in, and you have it beside the second portal,
  though each of those pairs is one colour (1.00 to 1)." Passed over B: "Its colour. Fewer lines.
  Workable. Cost: the button and the floor are both #07a007 in the dark theme, so only its __ tells
  it from the floor. You and the second portal are both #b3ffb3, so standing beside it the two of
  you read as one bar."
- q3, "What colour is the mark on a button?". Picked A (recommended): "The screen's colour. 5.39 to
  1 on its square in the dark theme and 3.69 in the light. One rule for every mark on a lit square."
  Passed over B: "The foreground colour, as page 4 drew it. 2.96 to 1 in the dark theme, under the
  brief's 3.0, and 4.10 in the light. Workable if you liked the look: with A in question 2 the
  button is still lined off from the floor."

So three things the first round had written as Claude's calls are his: which sides get the line,
that two squares of one kind join with no line, and that a mark on a lit square is in the screen's
colour. A kind is what a square is. They are in the spec's decisions 2 and 5, with a check for each
named pair in decision 9, and recorded in decision 13. The wording there is Claude's and he has not
read it.

The page did not ask about the squares of a search, so two calls are Claude's and not ruled on (the
spec's call 24): a walker's trail is the same kind as the way out, which it becomes, and a walker's
head is a kind of its own, lit in the foreground colour as page 2 drew it.

Asked in chat beside the page's address, and again after his answers came in: whether the scripts
here get a shared module for the parts of a page and two drawing modules, which would bring the two
longest builders under his 500-line rule. Not answered, so no module was added, and four builders
stay over that length.

## 2026-11-30, the shared modules

The third commit's checks passed, and before asking for the merge Claude read its own messages again
and found one claim untrue. The pull request's body, the second commit's message and this log said
the scripts "follow his Python rules". Not for length. His conventions say of a file's size: over
500 lines consider splitting, over 800 a serious warning, over 1,000 it must be split. Four builders
were over 500, and `build_page3.py` had gone from 782 lines to 827 in the third commit, when its
lines over 140 characters were wrapped. Claude had given him the figure 827 twice without saying it
is past his 800.

Asked, with that said and the merge's three commands and its message written out: "Merge now with
commands 1 to 3, or modules first?" The two rows as put to him: "Merge now: the scripts land on main
as they are, and the split into shared modules becomes its own later change, or never happens." and
"Modules first: I add page_parts.py and the two drawing modules in a fourth commit, which no
reviewer reads either, and then ask you again. The page check still has to say 7 of 7." Claude
recommended merging now.

His answer, in chat, his words: "modules first".

So a fourth commit adds `page_parts.py`, `maze_drawing.py` and `well_drawing.py`, following the
split the clean-code reviewer had set out for him to decide. Every definition moved is the same text
as before, checked by script against the third commit, but for two that were written out more than
once and are now one function each: the terminal's frame and the well of bricks. All seven pages
still come out byte for byte. Pages 1 and 5 no longer import page 2, so drawing them no longer runs
its searches. The builders are now 396, 472, 658, 633, 248, 546 and 488 lines, and the new modules
85, 169 and 213.

What Claude had told him before he chose was wrong in one thing, said to him as soon as it was
found: that the modules would bring `build_page2.py` and `build_page3.py` under 500 lines. The
reviewer's own estimate had page 3 at about 590 to 645. It is 658, and pages 4 and 6 are 633 and
546: under his 800, over the 500 at which he says to consider a split. What is left in them is each
page's own boards and its prose, which the reviewer advised against moving. Whether to split them
further is his.

## 2026-11-30, after the merge: the design's ticket closed, and his answers to what was left

Pull request 42 merged by squash on 2026-11-30, on his word, and `main` has held the spec and this
folder since. Claude had told him twice that the merge would start the deploy workflow. It did not,
and he was told so in the next message: that workflow starts only when a push to `main` changes the
site, the infrastructure or the pipeline's own files, and this one changed documents alone. The
fifteen build tickets were then filed on his word, as issues #44 to #58 under a new parent, #43.

That evening, his words: "Let's close 32 and move the tickets into the correct spots. If that means
putting 43 under 28 then do it" and "Ask me questions for the "still his to decide" and ask me the
questions for 52". #43 went under #28, beside #32. The fifteen tickets were already under #43.

The questions were the six that the spec's decision 13 lists as still his, three of which are the
open questions on the ticket for the `stack` game (#52). They went to him as two forms in chat.
Before each form Claude wrote out what each choice rests on, and that text is below as he saw it.
Six questions had rows to pick from, the recommended row first. The one on `next` had a box for his
own words and no recommendation, because the form marks its first row as recommended and Claude
gives none on a lawyer's question. The forms as they came back are `closing-form-1-answers.json` and
`closing-form-2-answers.json`.

### The first form: the three open questions on #52

Written out before it, Claude's words to him:

> 1. The short window
>    - At 1280 by 720 with text at 200%, the terminal has 72 columns by 13 rows.
>    - stack needs 14 rows: 12 for the well and 2 for its title. So it prints "stack: window too
>      narrow" in a window that is wide enough.
>    - That line is the one a drawing already prints, and you approved it for the games on page 5.
>    - maze's easy board needs 13 rows, so only stack is caught at that size.
>    - The first row in the form, a second line for height, is my addition to the three options the
>      spec listed.
> 2. next
>    - The court's own list of protected elements names "the display of the next piece to fall". The
>      summary you read on page 3 left that out.
>    - The court also wrote that "standing alone, these discrete elements might not amount to a
>      finding of infringement", and that its concern was "the wholesale copying of the Tetris
>      look".
>    - It also said Xio was free to use "pieces of different shapes instead of using the same seven
>      pieces used in Tetris", and it decided a trade-dress claim as well.
>    - stack shares the seven shapes, each square marked off, the falling, moving and turning, and
>      next.
>    - stack does not share the colours, the well's size, any change as a piece lands, rows pushed
>      up, the fill at the end of a game, or the name.
>    - Dropping next costs the player the preview. The solve does not use it.
>    - I am not a lawyer and give no recommendation here, so this one is a free-text box: keep,
>      drop, or hold stack's release (#53) until a lawyer has looked.
> 3. The landing mark late in a solve
>    - The mark shows for three ticks, and the tick shrinks from 80 ms to 6 ms.
>    - From the 21st piece of 36 the mark shows for 18 ms, about one frame.
>    - Page 3's replay played it that way, and that is the replay you picked.
>    - A floor of 33 ms (two frames) adds 0.27 s to a solve of about 8 s. A floor of 50 ms adds 0.64
>      s.

The rows, and his answers:

- A window wide enough and one row too short. The rows: "Add a line for height: stack: window too
  short, when it is wide enough but not tall enough" (recommended), "One word for both, for the
  games only: stack: window too small", "Keep stack: window too narrow for both" and "Make it fit:
  in a 13-row room the title loses its empty row". He picked the first. Option text.
- `next`, asked as "Does stack keep next, the preview of the piece to fall? No recommendation from
  me." His words: "Yes should have it when it fits on screen".
- A floor for the landing mark. The rows: "No floor now: build it as page 3 played it, and I set it
  by feel when I play the build (#53)" (recommended), "A floor of 33 ms, two frames: adds 0.27 s to
  the solve" and "A floor of 50 ms, three frames: adds 0.64 s to the solve". He picked the first.
  Option text.

One thing in what he was shown was wrong, found afterwards and said to him in the message after the
ticket's closing: under 2, the list of what `stack` shares with Tetris left out two things the
spec's decision 7 counts, the mark where a piece will land during a solve and the board that fills
when asked. Both were in the document he approved, and in the sum of his picks he was told on
2026-11-29.

### The second form: the rest of the list

His words on `next` left one case open, a room where the well fits and `next` beside it does not, so
that was the first question. Written out before the form, Claude's words to him:

> 4. next where only the well fits
>    - The well alone is 24 columns. With next beside it the board is 34.
>    - The terminal's narrowest at normal text is 38 columns, so this only happens in a narrow
>      window with enlarged text: a room 24 to 33 columns wide.
>    - As designed, stack prints the too-narrow line there, because next is always part of the
>      board.
>    - Playing without next there means stack's board has two sizes, which changes the frame's fit
>      check (#47) and the stack game (#52).
> 5. A cube nothing has pushed
>    - Your pick: out of a floor portal a cube steps "the way it was last pushed".
>    - It says nothing of a cube that falls into a floor portal before anyone has pushed it. That
>      takes a chamber built for it, but the rules still need a value.
>    - #55 takes right, the way you start facing, as my call.
> 6. Light-theme stills before the build
>    - Only stack was drawn in the light theme before you approved (page 6).
>    - Page 7 drew single portal squares in both themes, never a whole chamber. The opening menu and
>      a dimmed level have not been drawn light.
>    - The theme switch works with a game up, so each build you play before it merges shows both
>      themes: #49 for the menu and the dimmed level, #57 for portal.
>    - The colours are tokens in one stylesheet, so a change found while playing is small.
> 7. Decision 12 and what was written after your approval
>    - The spec you approved on page 6 was 637 lines. It is 1,163 now. Your own picks since are
>      yours.
>    - Awaiting your ruling: decision 12 (17 calls from drafting the tickets), calls 22 to 24, the
>      checks added to decision 9, and the wording that carries out your picks.
>    - The ones a player would notice:
>       - The opening menu opens on medium. 3 quits from it and from the list of searches, though
>         neither bar shows it. Up and Down stop at the ends.
>       - maze: you are "@ " on a lit square, the list of searches opens on flood, and a walker's
>         head is a kind of its own in the foreground colour.
>       - stack: Up turns a piece clockwise, and a piece of odd width appears one square left of the
>         middle.
>       - portal: a key pressed while a move plays does nothing, except 2, 3 and Escape. A button is
>         one square. In the light theme only the marks tell the two portals apart.
>       - All three: a key the game has no use for does nothing, only a fresh press skips a solve,
>         "which maze" answers /usr/games/maze, and Tab completion never offers a game.
>    - Every ticket marks its share "Zack may overrule", and you play each game before it merges.
>    - The full text:
>      https://github.com/ZackKuptsow/portfolio/blob/main/docs/superpowers/specs/2026-11-29-minigames-design.md#12-after-approval-what-drafting-the-tickets-found

Two things in that text are loose. Under 5, the side in question is the one a cube steps to as it
comes out of a floor portal, as the question itself said. Under 7, "17 calls" counts decision 12's
bullets, and several hold more than one call.

The rows, and his answers, each the first row and each option text:

- `next` where only the well fits, asked as "You wrote "Yes should have it when it fits on screen".
  In a room where the well fits and next beside it does not, what happens?" The rows: "stack plays
  without next there, and shows it wherever the 34 columns fit" (recommended) and "stack prints the
  too-narrow line there, as designed: next is always part of the board".
- A cube nothing has pushed. The rows: "Right, the way you start facing, as #55 has it"
  (recommended), "The way you are facing when it comes out" and "Each chamber's data says which way
  its cube steps until it is pushed".
- Light-theme stills before the build. The rows: "No page: I judge the light theme when I play each
  build, with the theme switch" (recommended), "Yes, one page now: a portal chamber, the opening
  menu and a dimmed level in the light theme" and "Only portal, and only when its tickets come up
  (#54 to #57), since it is built last".
- Decision 12 and the lines written after his approval. The rows: "They stand as written, and I
  overrule any I dislike when I play each build" (recommended), "Put them on a page, a row each, and
  I rule line by line" and "Leave them awaiting my ruling for now".

Over the two forms, six of the six questions with rows matched the recommended row, and the seventh
is in his words.

### What the answers leave to Claude

Three things, said to him in chat after the second form, with the words "I will write them as my
calls, marked for you to overrule". He has ruled on none. They are calls 25 to 27 in the spec:

- `window too short` is the frame's line for any game, not only `stack`.
- A room that is both too narrow and too short prints the too-narrow line.
- A running `stack` that loses the room for `next` drops `next` and plays on.

Writing the answers into the filed tickets the same night found two readings the second of those
needs, and they were added to call 26 and said to him with the tickets: the smallest level is the
one with the narrowest board, and a game that is up is judged against the level being played, the
opening menu against every level.

### The design's ticket

Issue #32 was closed as completed that evening on his word, "yes", given to the command and the
whole comment written out. The comment gives the evidence for each of the ticket's Done when lines
and quotes his seven answers. One line is met in part, and the comment says so: the ticket asks that
he approve the design in chat, and he approved it on page 6. Told of that, his words: "Let's close
32". The comment says his answers were in neither the spec nor the tickets yet, which was true when
it was posted. The spec's decision 14 holds them now.

### What was written, and what he has not read

The spec gained decision 14 and calls 25 to 27. Lines changed in its Status line and opening, in
decisions 1, 4 to 7, 9, 12 and 13, in "Claude's calls", "The pages" and "Related issues", and
decision 14 lists them. `stage_commit.py` now stages the two forms and requires the diff from the
approved text to show decision 14. No page, no figure and no result file changed. The wording of all
of it is Claude's, written after his ruling on the earlier wording, and he has not read it.

Not asked that evening: whether three of the builders are split further (658, 633 and 546 lines),
which the pull request's body listed and the spec does not.

## 2026-12-01, what shows beside the well during a solve, and four lines of the spec put right

The pull request that wrote his answers into the spec (59) merged on the morning of 2026-12-01, on
his word, and the bodies of issues #43 to #57 were then brought into line with it, also on his word.
The ticket for the `stack` game (#52) had no open question left, and its needs-clarification label
came off.

### The question

Writing the answers into the tickets had found one thing the spec did not say: whether `next` is
drawn while `stack` solves itself. He was told of it the night before, with the tickets. Claude's
words:

> The spec does not say whether next is drawn during a stack solve. Page 6's stills of the solve
> draw nothing beside the well; the still of your own play draws next. I left the spec and #52 alone
> on this and will put it to you after the pull request.

It went to him the next morning as one question on a form in chat, with nothing more written out
beside it. Asked: "While stack solves itself, and on the solved board, what is drawn beside the
well?" The rows: "Nothing, as page 6's stills of the solve drew it; the well stays where it is"
(recommended), "next stays, showing the piece the solver will drop next" and "The word next stays,
with nothing under it". He picked the first. Option text. The form as it came back is
`closing-form-3-answers.json`.

What was loose in it:

- The stills are three separate pictures on page 6: S1, his own play, draws `next`, and S2 and S3,
  the solve under way and its end, draw the well with nothing beside it. They do not show whether a
  well moves. "The well stays where it is" was Claude's addition to the row he picked.
- The second row offered something the design does not have. In a solve the solver chooses each
  piece, and the game deals none.
- Nothing was written out for him between the note of the night before and the form.

One thing his pick leaves to Claude, and he has not ruled on it: `next` is back when `2` starts a
new game (call 28 in the spec).

### Four lines put right

After the form, Claude listed what was still open, among it: "Four small inconsistencies in the
spec's list of checks (decision 9), found during the second review round and never fixed." Asked
"Shall I prepare one small docs pull request for the solve answer and the four check-list fixes,
plus the matching edit to #52?", his word: "sure". Two things in that were loose. Three of the four
are in decision 9, and the fourth is between decisions 2 and 3. And they were found on 2026-11-30 by
the pass that corrected the drafted tickets after the second review round, not by a reviewer. The
four, as the spec's decision 15 lists them:

- Decision 9 listed `maze easy`, `3`, `maze easy` among the game's own checks, where a typed line is
  the shell's and the frame's. It now says the game checks it as start, stop and start.
- Decision 9 listed a cube's chain stopping after twelve passes twice. The second now says so, and
  that it is checked once.
- Decision 9 listed "a solve's whole time at each level falls within one band" under the frame
  alone, which has no solve of its own to time. It is listed with `maze` now, where the tickets
  already check it (#48). `stack`'s solve is the same at every level. `portal`'s plays at a set time
  a move (decision 5), so its length follows the chamber, and no check holds it to a band. That was
  so before this change, and it is not decided here.
- Decision 2 makes a walker's head a kind of lit square of its own, and decision 3 did not say that
  the search reports it apart from its trail. It does now.

The tickets already held each, so none changes for these.

### What was written, and what he has not read

The spec gained decision 15, call 28 and one check in decision 9, and lines changed in its Status
line and opening, in decisions 3, 4, 6 and 9, in "Claude's calls" and in "The pages".
`stage_commit.py` now stages the third form and requires the diff from the approved text to show
decision 15. No page, no figure and no result file changed. The wording of all of it is Claude's,
and he has not read it.
