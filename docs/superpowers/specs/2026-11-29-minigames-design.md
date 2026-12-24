# Three terminal minigames: design

Date: 2026-11-29 · Issue #32 · Read against `origin/main` @ 554ba02

**Status: approved by Zack on 2026-11-29, on page 6 (`minigames-page-6`), as that page showed it (`spec-as-shown-on-page-6.md`). Every line written between that approval and the merge on 2026-11-30, decisions 12 and 13 among them, he let stand on the evening of 2026-11-30: "They stand as written, and I overrule any I dislike when I play each build" (option text, decision 14). His picks of 2026-11-30, on pickers, on a seventh page (`minigames-page-7`) and on two forms that evening, quoted in decisions 13 and 14, are his. The lines that carry out decision 14, calls 25 to 27 among them, were written after that ruling, and he has not read them. His pick of 2026-12-01, on a third form, is quoted in decision 15. He has not read the lines that carry it out, call 28 among them, or the four lines that decision put right. His notes of 2026-12-11, after playing `stack`, and his answers of that day and of 2026-12-13, in chat, on a picker and on a page (`stack-feedback-page-1`), with his "hold until built" for #76, are quoted in decision 16. He has not read the lines that carry them out, calls 29 to 31 among them. His picks of 2026-12-23, on a page drawn from the built fill (`stack-fill-page-1`), are quoted in decision 17. He has not read the lines that carry them out.**

Decided with Zack between 2026-11-27 and 2026-12-23, in chat, on five decision pages and on pickers,
and approved by him on a sixth on 2026-11-29. A seventh page, on 2026-11-30, put to him three things
about lit squares that the review had left as Claude's calls (decision 13). That evening, after the
pull request merged, he answered what decision 13 had left to him (decision 14). The next morning he
answered one question more (decision 15). On 2026-12-11 he played `stack` and gave his notes on it,
and that day and on 2026-12-13 he answered what they left open, in chat, on a picker and on one more
page, `stack-feedback-page-1` (decision 16). On 2026-12-23, with the fill built, he answered four
questions on it on one more page, `stack-fill-page-1` (decision 17). His words are quoted. Where he
ticked a row and typed nothing, the row is quoted and called "option text". The calls that are
Claude's are marked "Claude's call" and listed again near the end. The pages, his answers and the
measurements are in `docs/superpowers/brainstorm/2026-11-29-minigames/` (see "The pages").

What he approved is the text page 6 showed, kept as `spec-as-shown-on-page-6.md` in that folder.
Three things changed it afterwards. He had ruled on none of the lines they wrote until the evening
of 2026-11-30, when he let them stand (decision 14). Recording the approval, on 2026-11-29, changed
the Status line, the paragraph above, the light-theme call in decision 4, decision 11, and the
openings of "Claude's calls" and "The pages". Drafting the build tickets, the same day, added
decision 12 and the lines of decisions 8 and 9 and of "Left to the builder" that cite it. Two rounds
of review on 2026-11-30 added decision 13 and this paragraph, and changed lines in the Status line,
the paragraph above, "Approaches" (the opening menu's name), decisions 1, 2, 4 to 10 and 12,
"Claude's calls" (its opening, calls 13 and 16, and calls 21 to 24), "Measurements" and "The pages".
His answers on page 7, the same day, are written into decisions 2, 5, 9 and 13. Decision 13 says
what each round changed and quotes his picks of that day, which are his. A fourth thing, his answers
of that evening, added decision 14 and changed lines in the Status line, this opening, decisions 1,
4 to 7, 9, 12 and 13, "Claude's calls" (its opening and calls 25 to 27), "The pages" and "Related
issues". He has not read the wording of those lines. A fifth, on 2026-12-01, added decision 15 and
changed lines in the Status line, this opening, decisions 3, 4, 6 and 9, "Claude's calls" (its
opening and call 28) and "The pages", and he has not read those either. A sixth, on 2026-12-13,
after he had played `stack`, added decision 16 and changed lines in the Status line, this opening,
decisions 1, 4, 6, 7, 9 and 15, "Order of work", "Claude's calls" (its opening, calls 7, 18 and 27,
and calls 29 to 31), "Measurements" and "The pages", and he has not read those either. A seventh,
on 2026-12-23, after the fill was built (#78), added decision 17 and changed lines in the Status
line, this opening, decision 4 ("Where each goes" and "After a fill"), decision 16's line on calls
29 to 31, "Claude's calls" (its opening and the line over calls 29 to 31) and "The pages", and he
has not read those either.
`spec-after-approval.diff` in the folder shows every line that differed from the text he approved up
to 2026-12-01, before decision 16.

## Intent

The typed shell hides commands for whoever goes looking. Zack wants three of them to be games.
"I would love to include a minigame somewhere but that may be its own session in and of itself"
(2026-11-06). His sticky notes of 2026-11-11, word for word: "easter egg games in terminal TUI
style", "maze (solves itself on command)", "tetris (solves perfect board on command)", "portal
game like the game by valve".

Each game is played in the terminal, in its own type and colours, and each can solve itself while
the visitor watches how. Asked whether a solve should show a hiring manager the algorithm or
simply be fun: "Can we have a hybrid? Can we show the algorithm and maybe have a easy, medium,
hard option for the user to choose difficulty" (2026-11-27).

The second game is personal: "This was a CS101 assignment that we did with python and turtle so
would be cool to have it in my portfolio site" (2026-11-28).

It stays for show. A game's logic is the site's own code reacting to keys. Nothing typed is
evaluated, sent or stored: "we are not building a full shell because that introduces security
nightmares" (2026-11-06).

## Goals

- Three games, `maze`, `stack` and `portal`, each started by typing its name at the prompt.
- One frame for all three: how a game starts, takes the keys, shows its keys, solves itself, and
  gives the screen back.
- Easy, medium and hard in each, chosen by the visitor.
- A solve in each that shows its working: three searches to choose from in `maze`, each landing
  spot marked in `stack`, the shortest way out played in `portal`.
- Mazes carved fresh every time. His words: they "should be generated so they are different each
  time".

## Non-goals

- Phones and touch (issue #27), plain view, reduced motion and no script. There is no prompt
  there, so there is no game, and nothing in the server HTML changes.
- A score, a line count, a timer, or anything kept between visits.
- In `maze`: seeing only where you have been. It is a later setting with its own ticket (see
  "Later").
- In `portal`: the Flash version's turrets, energy balls and crusher, more than three chambers,
  movement in real time, and aiming with the mouse.
- In `stack`: five-square pieces, a mark showing where a piece will land while you play, rows
  pushed up from below, and anything filling the well when a game ends.

## Anti-goals

- A scroll distance or time in `components/Terminal/constants.ts` changing. Zack set them by feel
  and called the speed "absolutely perfect" (2026-11-05).
- A visitor who only scrolls noticing anything.
- Art, a level, a name of a character or place, a line or code taken from Tetris, from Valve's
  Portal, or from Portal: The Flash Version.
- A line a visitor reads shipping without Zack's approval, or a joke written by Claude. "I will
  add them if I want them."
- An em dash or en dash in anything printed.
- Typed text being evaluated, sent anywhere or stored.

## Constraints

- The shell is a closed table
  (`docs/superpowers/specs/2026-11-06-typed-terminal-commands-design.md`, decision 2). A game is one
  more entry in it. Its output is built with `createElement` and `textContent`; the ESLint override
  that forbids `innerHTML` and `eval` under `components/Terminal/` already covers a `games/` folder
  there.
- Today the keys belong to the shell and the scroll (that design's decision 1): with an empty line
  Space and the arrows scroll, Tab moves focus, and any key hurries a running command. A game needs
  the arrows, so this design changes those rules while a game is up, and only then.
- `engine/TerminalEngine.ts` is 667 lines. The games are their own modules, and the engine gains a
  small surface for them, never the games themselves.
- `DESIGN.md`: "Don't put a window inside the terminal"; every colour is a token with a value in
  each theme; an edge that carries meaning measures at least 3.0 to 1; "Don't add colour to the
  light theme"; reduced motion, no script and plain view get the plain flow.
- The committed JetBrains Mono holds 229 characters. None is a block or line-drawing character, and
  of the arrows it has only up and down. Every drawing on the site today is plain ASCII.
- The room a game has, measured on the live site as columns by rows of output between the title bar
  and the prompt: 95 by 35 in a 1280 by 800 window, 95 by 31 at 1280 by 720, 83 by 47 at 768 by
  1024, 38 by 27 at 360 by 640 (the narrowest width in `DESIGN.md`), and 72 by 15 at 1280 by 800
  with text at 200%.

## Approaches

The ways considered for each part, and the one chosen. Each was put to Zack with mockups; the
pages hold them.

| Part | Considered | Chosen |
| --- | --- | --- |
| Where a game sits | The whole screen, restored on quitting; or printed in the output after the card, like `breach` | The whole screen (page 1) |
| Where its keys show | In the prompt row; or under the board | The prompt row (page 1) |
| A scroll while a game is up | A swipe leaves the game; or it does nothing | It does nothing (page 1, against the recommendation) |
| Choosing a level | A menu on the first screen; a question at the prompt; only a word after the command | The opening menu, and the word skips it (picker, 2026-11-27) |
| Drawing a board | Lit cells; box lines from a second font file; `#` walls; `+` and `-` lines | Lit cells (page 2) |
| The maze's search | The flood; the walker; the dead ends closing | All three, chosen from a list (pages 2 to 4) |
| What the maze's levels change | The size; or the size, and on hard seeing only where you have been | The size, the other later as a setting (page 2) |
| `stack`'s solve | As he described it; or the same with each spot marked first | Each spot marked first (page 3, against the recommendation) |
| A game in progress when `stack` solves | The well always empties; or the solver finishes the board when it can | It finishes the board when it can (page 3, against the recommendation) |
| `stack`'s pieces | Solid shapes with a line round each piece; shades; bricks; brackets | Bricks in shades (page 3, his note) |
| Which pieces | The seven four-square shapes; or five-square shapes | The seven (page 3) |
| How `portal` plays | A square at a time; or in real time as the Flash version does | A square at a time (page 4) |
| Aiming a portal | Look, then fire, on the keyboard; or click a wall | The keyboard (page 4) |
| What a chamber holds | Portals and the fling; or those and a cube, a button and a door | With the cube (page 4) |

## Decisions

### 1. The frame all three share

**Starting.** A game starts by its name: `maze`, `stack`, `portal`. It is listed in `/usr/games`
with the eggs, `hint` can name it, and `help` never does. `/usr/games/maze` runs `maze`, as that
folder already works. The typed line is echoed into the session output first, as every typed line
is, and joins the history. A game is a new kind of entry beside the command eggs, because an egg
prints once and stops (Claude's call, shown in page 1's box, not corrected).

**The level.** Picked on 2026-11-27, option text: "Menu on the game's first screen (arrows + Enter);
`maze hard` skips it". The opening menu shows the game's name and `easy`, `medium`, `hard`. A level
whose board does not fit the window is dimmed, with no words, and the arrows pass over it. A level
word after the name skips the opening menu. If that level does not fit, the opening menu opens
instead (Claude's call). A word that is not a level or `solve` is ignored and the opening menu
opens, so no usage line is needed (Claude's call).

**`solve` after the name.** `maze solve`, `stack hard solve` and the like open the game already
solving, so "solves itself on command" is also true at the prompt (Claude's own addition, shown in
page 2's box, not corrected). With no level word, or with one that does not fit, the opening menu
opens first and the solve starts once a level is chosen (Claude's call). In `maze` it then opens the
list of searches. For `stack` the word is `fill`: `stack fill` and `stack hard fill` open it already
filling, and after `stack` the word `solve` is ignored, as any word it does not know is, so
`stack solve` opens the opening menu. His pick of 2026-12-11, on page `stack-feedback-page-1`,
option text: "fill only" (decision 16). `maze` and `portal` keep `solve`.

**The whole screen.** Page 1, option text: "It takes the whole screen, and quitting puts
everything back. What vim, less and top do in a real terminal: the cards go while the game runs,
and on quitting the screen comes back exactly as it was, scroll position included. It is the same
terminal, not a window, so it keeps 'no window inside the terminal'." The title bar, the prompt
row and the footer stay where they are. The output between them is set aside, not removed, and
the board sits in the middle of that space (Claude's call).

**The keys.** While a game is up it has every key except Tab, which still moves focus off it, and
any key pressed with Ctrl, Meta or Alt, which stays the browser's (Claude's calls). The page never
traps the keyboard. A game also hears a key let go: while a game is up the engine listens for a
key's release and the frame passes it to the game in play, so `stack` stops a held Down the moment
it is let go. His words of 2026-12-13: "Release so timing is exact" (decision 16). When the game
pauses or stops, by Tab, the terminal's menu, a room too small or quitting, the frame releases every
key for it, since a release that comes while it is paused or gone never reaches it (Claude's call,
call 31).

**The key bar.** Page 1, option text: "In the prompt row, as nano and htop show theirs at the
bottom." The prompt's path, `$` and cursor give way to the game's keys and come back when it
ends. His note on page 3 set its form: "it should be 1) solve 2) new maze 3) quit where 1 selected
open the menu for B". Confirmed on page 4, option text: "Yes: 1 solve, 2 new maze, 3 quit, and 1
opens the list of searches. The arrow keys still move. My additions: the other two games get the
same numbered bar, and Escape still quits without being shown." A bar too long for a narrow window
wraps into the rows the prompt already keeps free, and where it still does not fit it drops its
words and keeps its keys (Claude's call, shown in page 5's box).

**Scrolling.** Page 1, option text: "Scrolling does nothing until you quit. Workable: no stray flick
can end a game. Only q, Escape or the menu leave." On page 3 that `q` became `3`. Claude's reading,
said to him and not corrected: it does nothing at all, so it does not skip a running solve either.
Wheel, touch and the keys that scroll are all the game's or nobody's.

**The terminal's menu.** Opening it takes focus, so it pauses the game. Its theme switch changes the
theme and leaves the game paused under it. Everything else in it leaves the game. Choosing a section
quits the game and then types that section's command, as it does today. `help` and plain view each
quit the game first, so the output is back as it was, and then do what they do today. Plain view
started by find in page does the same. The cards a game sets aside stay findable, as a section off
screen is (`hidden="until-found"`, never `display: none`), because the brief keeps every word
findable, so a find in page can reach them and end a game. (Claude's calls.)

**Pausing.** When focus leaves the game (Tab, the terminal's menu opening), the game stops and the
bar reads `paused`. A click on the terminal puts focus back, as it does today, and the game goes on.
What stops is the game's own time: a piece falling in `stack` runs on a timer of the game's, which
can stop. A solve is different. It runs on the terminal's clock, which has no pause and is not given
one, so a solve that loses focus jumps to its end first, as it does for any key or click, and the
bar then reads `paused` over the solved board (Claude's call).

**Fitting.** A game never scrolls and never shows part of a board. If no level fits, the command
prints `<name>: window too narrow`, the line a drawing already prints, and no game starts. Where the
window is wide enough for the smallest level and only too short for it, the line is
`<name>: window too short`. His pick on 2026-11-30, option text: "Add a line for height: stack:
window too short, when it is wide enough but not tall enough" (decision 14). He picked it for
`stack`. That every game prints it, and that a window both too narrow and too short gets the
too-narrow line, are Claude's calls (calls 25 and 26). The smallest level is the one with the
narrowest board. If the window shrinks under a running game, the board gives way to whichever of the
two lines fits, judged against the level being played, or against every level while the opening menu
is up, and the game is paused until it fits again (Claude's calls, and how the fit is judged is part
of call 26). The bar then reads `paused   3 quit`, so the way to quit stays on the screen. His pick
on 2026-11-30, option text: "paused, with 3 quit beside it" (decision 13). While focus is away as
well, it reads `paused`, because the keys do not reach the game; it reads `paused   3 quit` again
once focus is back and the window is still too small. His pick on 2026-11-30, option text: "paused
alone while the keyboard is away, and paused 3 quit once it is back and the window is still too
small" (decision 13). Since decision 16 a `stack` board too big for the room at the terminal's text
size draws, with its title, at the largest whole-pixel text size at which it fits, down to half the
text size, before any line prints. Only where it fits at no size down to half does it get the
too-narrow or the too-short line, judged at half size. Each row is still the text size it is drawn
at times 1.35, rounded to a whole pixel (decision 2), and the key bar keeps the terminal's text
size. `maze` never draws smaller. Asked on 2026-12-13 "Shall I go with 18 rows at every level,
shrinking to fit smaller windows down to half size?", his words: "yes that would be perfect"
(decision 16).

**The solve.** It plays on the terminal's `CommandClock`, as every animation on the site does, and
the terminal is busy while it plays, which is what already lets a key or a click jump a command to
its end. That key or click does nothing else, except `3` and Escape, which quit (Claude's call). A
solve takes about the same few seconds whatever the level (Claude's call, said on 2026-11-27 and
shown in page 2's box).

**Quitting.** `3` or Escape. The output comes back exactly as it was, scroll position and session
output included, and the prompt returns. Nothing prints. What followed `&&` on the typed line is
dropped (Claude's call).

**Where there is no game.** Plain view, reduced motion and no script have no prompt. A phone has
no shell (issue #27). The server HTML is unchanged, so search engines, print and
`test-built-site/` see what they see today.

### 2. How a board is drawn

Page 2, option text: "Solid walls. Each wall is a lit cell, so nothing is added to the font and
the walls have no gaps." A lit cell is a space on a background colour, the way a terminal draws
its cursor. A square of a board is two characters wide, which is close to square in this font.

Block characters were tried and dropped: the site's font has none, and drawn side by side at the
site's text size they leave hairline gaps (seen in Chrome on one Mac, `shot-seams.png`). Lit
cells leave none only when each square is an inline block as high as its row, in rows a whole
number of pixels high that keep their spaces. A line height alone leaves a strip of the screen
between rows: in `shot-seams.png` that is the panel "lit cells, line-height 1.35", and the panel
"lit cells, rows 18px, cells inline-block 18px" is the one with no gaps, which is how every
mockup is drawn. So a board's row is the text size times 1.35, rounded to a whole pixel, and each
square is an inline block of that height (Claude's call). No font file is added.

Colours are the brief's tokens, so the light theme gains none:

| What | Token | Dark | Light |
| --- | --- | --- | --- |
| Walls, the well's edge, marks | arrow | `#07a007` | `#858585` |
| The way out, a walker's trail | primary | `#00ff00` | `#333333` |
| The player | foreground, with the screen's colour for its character | `#b3ffb3` | `#262626` |
| A walker's head | foreground, as page 2 drew it | `#b3ffb3` | `#262626` |

Walls are not in the border colour: `#004d00` measures 1.84 to 1 on the dark screen, under the
3.0 the brief asks of an edge that means something (Claude's call, shown in page 2's box; that
page said 1.94, which is the figure against the card colour).

**Where lit squares meet.** Two lit squares of different kinds never touch colour to colour: a line
in the screen's colour runs between them, as it does round every brick of `stack` (decision 4). His
pick on 2026-11-30, option text: "A thin screen-coloured line round lit cells that touch, as the
bricks already have" (decision 13). The tokens measure at least 3.0 to 1 against the screen and not
against each other. In the dark theme the way out against a wall is 2.53 to 1, the player against a
wall 2.96, and `portal`'s cube against its floor 1.79 (`shade-contrast.json`). With the line, each
of those edges is an edge against the screen.

Which sides get the line, and what a kind is, he picked on page 7 (`minigames-page-7`, 2026-11-30),
which drew each reading in both themes at the site's text size. Option text, of where the line goes:
"Only between lit things of different kinds. The walls stay one solid shape, as on page 2. The line
shows only where the way out, you, a portal, the cube or a button meets a wall or another of them."
Option text, of what makes two lit squares different kinds: "What the square is. A wall, the way
out, you, each portal, the cube and a button are each a kind. So a button has the line against the
floor it sits in, and you have it beside the second portal, though each of those pairs is one colour
(1.00 to 1)." So a kind is what a square is and never its colour: a wall, the way out, you, each
portal, the cube, a button. A lit square has the line on each side it shares with a lit square of
another kind, and on no other side. Two squares of one kind join with no line, so the walls stay
solid, as he picked on page 2. The exit and a door are marks on unlit squares and take no line.
`stack` is apart from this rule, by his note on page 3: every square of a brick has the line on all
four sides, whatever it touches (decision 4), and page 7's box said that nothing on it changes
`stack`. That page did not ask about a search's own squares, so these are Claude's calls: a walker's
trail is the same kind as the way out, which it becomes, and a walker's head is a kind of its own,
lit in the foreground colour as page 2 drew it.

A mark on a lit square is in the screen's colour, as the player's character is. Page 7, option text,
of the mark on a button: "The screen's colour. 5.39 to 1 on its square in the dark theme and 3.69 in
the light. One rule for every mark on a lit square."

### 3. `maze`

**Rules.** One maze fills the board. The arrow keys move one square a press, and a held key
repeats. Your steps leave a quiet trail of `··`. You start in the top left cell and leave through
a gap in the right wall at the bottom right. (Claude's calls, shown in page 2's box.)

**Carving.** His requirement, page 3: the mazes "should be generated so they are different each
time", and his question, "Is that possible through an algorithm". It is. The recursive
backtracker starts in the first cell, walks to a random unvisited neighbour and knocks the wall
out, backs up when it is stuck, and stops when every cell is visited. Every run gives a different
maze with exactly one route between any two squares, so every maze can be solved. The checks use
a fixed seed.

**Levels.** His note on page 2: "default is A. setting should be added later for B", where row A
was "Only the size of the maze". The sizes he was shown:

| Level | Cells | Squares | Columns by rows | Smallest window at normal text |
| --- | --- | --- | --- | --- |
| easy | 9 by 5 | 19 by 11 | 38 by 11 | 360 wide, the terminal's narrowest |
| medium | 16 by 8 | 33 by 17 | 66 by 17 | about 630 by 490 |
| hard | 22 by 13 | 45 by 27 | 90 by 27 | about 830 by 680 |

A board needs its rows and two more for the title. Easy also fits a 1280 by 800 window with text
at 200%.

**The solve.** His note on page 2: "I want to have an option to decide between the three". `1`
opens a list in place of the board: `solve with`, then `flood`, `walker`, `dead ends`. Up and down
choose, Enter plays the search on the maze you were in, Escape goes back. After one search has
played, `1` opens the list again and another plays on the same maze, its marks cleared first. A
search runs from where you stand (Claude's call, shown in page 2's box). The three:

- **flood** (breadth-first search). Each tick marks every square one step further from you with
  `··`. It stops on the tick that reaches the exit, then the way out lights from the exit back to
  you.
- **walker** (depth-first search). One lit square walks, taking a turn at random, with its trail lit
  behind it. That square, the walker's head, is a kind of its own (decision 2), so the search
  reports it apart from its trail. At a dead end it backs up and the squares it leaves turn to `··`.
  At the exit, what is still lit is the way out.
- **dead ends** (dead-end filling). Each tick, every open square with one open neighbour, other
  than yours and the exit, is marked `××`. When none is left, the way out lights from you to the
  exit.

A maze has one way out, so all three end on the same path.

**After a search, or after walking out,** the board rests and the arrows do nothing. `1` opens
the list, `2` carves a new maze of the same level, `3` quits. After walking out, a search runs
from the start (Claude's calls).

### 4. `stack`

His words, 2026-11-28, on what the solve does: "It speeds up and each piece falls in its optimal
spot but the lines don't disappear." Two readings were put to him in page 3's box and not
corrected: when he plays it himself a full line clears, and only the solve leaves the lines, so
the well fills into one board with no gaps, the perfect board; and "its optimal spot" is the spot
that leaves no gap under the piece. After playing the build on 2026-12-11 he asked for random pieces
instead, each put in its best place, and for the word fill (decision 16). Full lines still clear
only in his own play, but the fill no longer builds the perfect board: it plays random pieces where
a strong player would put them, and can end with gaps. The parts below say so.

**The well.** 14 squares wide on easy, 12 on medium and 10 on hard, and 18 rows deep at every level,
where the Tetris field is ten wide and twenty tall. His pick of 2026-12-13, option text: "Easy 14,
medium 12, hard 10. All three keep `next` beside the well on a phone." Of the depth, his words the
same day: "yes that would be perfect" (decision 16). With `next` beside it the board is 38, 34 and
30 columns by 18 rows, and with its title it needs 20 rows. At the terminal's text size every level
fits the narrowest window, whose room is 38 columns by 27 rows. Where a board does not fit it draws
smaller, down to half the text size (decision 1, "Fitting"). With text at 200% it draws at about
three quarters of the text size in a 1280 by 800 window, whose room has 15 rows, and smaller still
in a 1280 by 720 window, 13 rows, so `stack` starts there, where until decision 16 it printed
`stack: window too short`. A 360 by 640 window with text at 200% fits it at no size down to half,
and there `stack` prints `stack: window too short`. Its left, right and bottom edges are a line in
the arrows' colour (Claude's call, shown in page 3's box).

**`next` when it fits.** It fits at every size now. Asked on the evening of 2026-11-30 whether
`stack` keeps `next` (decision 7), his words: "Yes should have it when it fits on screen". Asked
then what happens in a room where the well fits and `next` beside it does not, his pick, option
text: "stack plays without next there, and shows it wherever the 34 columns fit" (decision 14).
Until decision 16 such a room had a board of the well alone, played with no preview. Since then a
board too big for the room draws smaller, down to half the text size, and the board with `next` fits
wherever the well alone did, so there is no board of the well alone, and `next` shows beside the
well in your own play at every size (Claude's call, call 29, in place of call 27). His pick of
2026-12-13 says the same of a phone: "All three keep `next` beside the well on a phone." While
`stack` fills itself, and on the filled board, nothing is drawn beside the well, neither the word
nor a piece. The columns `next` had stay part of the board and stay empty, so the well stays where
it is. His pick on 2026-12-01, option text: "Nothing, as page 6's stills of the solve drew it; the
well stays where it is" (decision 15), which holds for the fill (decision 16). `next` is back when
`2` starts a new game (Claude's call, call 28).

**The pieces.** Page 3, option text: "The seven four-square shapes". They are every way to join
four squares edge to edge, a mirror image counting as its own shape.

**How they are drawn.** His note on page 3: "Shades of one color is correct but they should still be
bricks like C". Every square is a lit cell with a line round it in the screen's colour. The shade is
what shows where one piece ends and the next begins. A piece holds one of four shades by number, and
each number is a token: arrow, primary, foreground and muted-foreground. In the dark theme those are
the four greens of the mockups on pages 3 and 4. A piece holds a number and not a colour, so the
theme switch recolours a board with nothing for the game to do. Page 4, option text: "A piece keeps
the shade it falls with. In your own play each new piece takes the next of four shades in turn.
Nothing changes when it lands". So in his own play two touching pieces sometimes share a shade.

In the light theme two of the four look the same. Primary is `#333333` and foreground `#262626`, a
colour difference of 4.1 (CIEDE2000), where the closest two of the dark theme's four are 15.9 apart
and the next closest light pair 12.3. So a light board shows three shades, and two touching pieces
that hold those two numbers read as one. By contrast alone the dark theme is no better: those same
two are 1.20 to 1 in the light theme and 1.17 to 1 in the dark, and no two of the dark theme's
four reach the brief's 3.0 (`shade-contrast.json`). So a shade helps tell two pieces apart and is
never the edge between them. The edge is the line round every brick, which is in the screen's
colour. The brief says "Don't add colour to the light theme,
because he chose it as it is", so the light theme is left as it is (Claude's call; page 6 drew it
and the other way, and he approved the design as written, decision 11).

**Playing.** A piece appears at the top in the middle and falls a row a tick. Left and right move
it, Up turns it a quarter turn if the turned piece fits where it is, and Down moves it down a row,
faster while it is held (below). It lands when it cannot fall on the next tick. A full row clears
and the rows above move down. The next piece shows beside the well under `next`, and each piece is
picked at random. The game ends when a new piece has no room to appear: the board rests, and nothing
fills the well. (Claude's calls; the keys and `next` were in page 3's box.)

Down is his, from decision 16. His words of 2026-12-11: "The down arrow should move it quicker on
press and exponentially speed up on hold." A press moves the piece one row at once. Held, it moves
the next rows 100, 75, 56, 42, 32, 24 and 18 milliseconds apart, each wait three quarters of the
last, and then a row every 16 milliseconds, and letting go stops it at once, the piece falling on at
the level's speed. His pick on page `stack-feedback-page-1`, option text: "A press moves it down one
row at once; held, each row comes sooner than the last", with its numbers his to set by feel. No key
drops a piece straight to where it lands. His pick on the same page, option text: "No: holding Down
gets it there fast", so the bar keeps `↓ drop`. The game hears Down let go, so the timing is exact
(decision 1, "The keys"). A landing ends the hold, so the next piece moves only on a fresh press,
and Left, Right and Up still move and turn a piece while Down is held (Claude's calls, call 31).

**Levels** change the well's width and how fast a piece falls: 14, 12 and 10 squares wide (decision
16), and 800, 500 and 250 milliseconds a row as first values, his to set by feel. Until decision 16
they changed the speed and nothing else (Claude's call, shown in page 3's box). His words on page
`stack-feedback-page-1`, of the well's size: "I think easy should be wider and as it gets harder it
gets more narrow".

**The fill.** `1` starts it. His words of 2026-12-11, after playing the build: "On solve it should
randomly generate just like the regular game and place in the optimal position to fill the board."
Asked then what it should end on, his pick, option text: "Truly random pieces, each placed where a
strong player would put it; no rows clear; it stops when the next piece has no room, so it can end
with gaps" (decision 16). Until then this part was "The solve": a search that chose its own pieces
to fill the well with no gap, finishing your board when it could and emptying the well when it could
not, with each landing spot marked before its piece fell. Decision 16 dropped it. The measurements
of that search stay under "Measurements", as the record of the search that was dropped and of why
random pieces seldom fill a well.

- *Which pieces.* Each is dealt at random, as the game deals in play, one piece after another.
- *Where each goes.* Where a strong player would put it. Of every place the piece can reach by
  turning where it appears, then sliding, then falling straight down, as "What plays" shows it, the
  fill takes the one whose landing leaves the well scoring highest, with no row cleared: its
  aggregate height times -0.51, plus its holes times -0.36, plus its bumpiness times -0.18. A
  column's height runs from the floor to its top filled square, and the aggregate height is the sum
  of them; a hole is an empty square with a filled one above it in its column; bumpiness is the sum
  of how far each column's height is from its neighbour's. The weights are Yiyuan Lee's
  (https://codemyroad.wordpress.com/2013/04/14/tetris-ai-the-near-perfect-player/), whose exact
  values, 0.510066, 0.35663 and 0.184483, are in
  https://github.com/LeeYiyuan/tetrisai/blob/gh-pages/js/game_manager.js, under the MIT licence.
  Only the numbers are used, and no code. His fourth weight, for complete lines, has no use where no
  row clears, and his player looks at the piece after the one it places, where this one does not.
  The page's own stand-in player used "the classic weights for height, holes and bumpiness".
  (Claude's call, call 30; the weights are Zack's to set by feel. He picked the player that looks at
  no piece after the one it places, as built, on 2026-12-23: decision 17.)
- *From your board.* His pick on page `stack-feedback-page-1`, option text: "From your board as it
  stands, holes and all". When `1` is pressed the falling piece is taken away, and the fill plays on
  from your board, its holes kept: no square of yours moves or empties.
- *What plays.* Each piece plays in as yours do, with no mark: it appears where yours do, turns a
  quarter turn a tick, moves across a column a tick, then falls a row a tick until it lands. His
  pick on page `stack-feedback-page-1`, option text: "As a player plays: it comes in at the top,
  turns and slides over, then falls". That a turn takes a tick of its own, as a column and a row do,
  is Claude's call (call 30). The tick starts at 80 milliseconds and shrinks by 0.88 with every
  piece, down to 6, as the solve's did. No row clears. The fill stops on the first piece that has no
  room to appear, which is left out, so the well can end with gaps.
- *Shades.* The fill knows where every piece will land before anything falls, so it gives each piece
  a shade that no piece touching it has. Two pieces touch when a square of one shares a side with a
  square of the other. From an empty well four shades are always enough. From your board, in page
  4's words, "it does the same around your pieces as far as four shades allow": your pieces keep
  their shades, the fill's own never match each other, and one of them matches one of yours only
  when no shade is left for it.

**After a fill** the board rests. `1` fills again from an empty well, shown empty and unmarked for
240 milliseconds first, `2` starts a new game, `3` quits (Claude's call; the 240 milliseconds are
his pick of 2026-12-10, `EMPTIED_WELL_BEAT_MILLISECONDS` in
`projects/resume/components/Terminal/games/stack/stackTiming.ts`). A fill whose first piece has no
room, as on a game you lost it most often has not, plays no piece: `1` leaves the well as it is,
with nothing beside it, and counts as a fill, so `1` again fills from an empty well after the beat
(his pick of 2026-12-23, decision 17).

### 5. `portal`

His words, 2026-11-29: "It's more like the 2D flash version", with a link to Portal: The Flash
Version. That page shows a whole test chamber side on, on one screen: walk and jump, aim with the
mouse, place two portals, with cubes on buttons and a door for the way out.

**How it plays.** Page 4, option text: "A square at a time. Each press is one move, and falls
and flights play out by themselves: you fly out of a portal as far as you fell into the other. It
is a puzzle you think through, with no timing to get right". The row said the rules were Claude's,
made for the page, and he played them there. They are the script at the foot of
`pages/minigames-page-4.html`, and the build keeps them. Where that script and the words below
differ, the words win. They differ in one place. Walking into a wall portal whose partner is in
the floor, the script leaves you standing over the floor portal, which swallows you and sends you
back out of the wall portal, turned round. In the build you come out of the floor portal and step
aside. His pick on 2026-11-30, option text: "You come out of the floor portal and step aside, as
the spec's words say" (decision 13). The rules:

- Left and right walk one square. Walking into a ledge one square high steps up on to it.
- You fall until something is under you.
- Up and Down look up or down. Pressing the same one again looks ahead.
- `z` fires the first portal and `x` the second. Page 4, option text: "you fire the way you face,
  or up at the ceiling over you, or down at the floor just ahead of you, which is how you reach a
  pit from its edge." With a wall straight ahead, down is the floor under you. The portal lands on
  the first wall the shot meets. A portal cannot take the face the other is on.
- Walking into a portal on a wall puts you out of the other. A portal in the floor under you
  swallows you.
- You leave a portal moving the way it faces, and fly as many squares as you fell before going in,
  one at least, then fall. A flight stops at a wall, whether or not the wall holds a portal. Out of
  a ceiling portal you keep falling. Out of a floor portal you rise and then step aside the way you
  face, and a cube the way it was last pushed. With a wall on that side, you or the cube drop back
  into the floor portal, as page 4's script plays it, and the chain's limit of twelve passes ends
  it. His pick on 2026-11-30, option text: "You step the way you face, a cube the way it was last
  pushed; with a wall on that side, back into the portal, as page 4 plays it" (decision 13). A cube
  that nothing has pushed yet steps to the right, the way you start facing. His pick on the evening
  of 2026-11-30, option text: "Right, the way you start facing, as #55 has it" (decision 14).
- A chain through the two portals stops after twelve passes.
- Standing on the exit ends the chamber.

**The cube.** Page 4, option text: "Portals, the fling, and a cube with a button and a door. ...
You push it by walking into it, which is my call." These rules were drawn but not played, so they
are Claude's calls and his to approve by playing the first build:

- A cube takes one square and falls as you do. You and the cube are solid to each other: you can
  stand on it, and it can come to rest on you.
- The cube goes through portals by your rules. Pushed into a portal on a wall, it comes out of the
  other. Falling on to a portal in the floor, it is swallowed and flung as you are. Flying, it stops
  at a wall as you do.
- A portal whose other side is blocked, by you or by the cube, acts as plain wall until that square
  clears.
- Walking into a cube pushes it one square when the square beyond is open, or is a portal it can go
  through. When it is not, you step up on to the cube if there is room above it, and otherwise stay.
  You cannot push a cube you are standing on: walking steps you off it.
- A shot stops at the first solid thing, which the cube and a shut door are. A portal opens only
  where that thing is a wall.
- A button is a floor square. It is down while you or the cube stand on it.
- A door, one square or several, is solid while its button is up and open while it is down. It never
  shuts on you or the cube: it shuts once its squares are clear.
- A portal cannot be put on a button or a door.
- After a move, whichever of you and the cube is lower comes to rest first.
- A chamber has at most one cube, one button and one door.

**How it is drawn.** Side on, in lit cells: walls in the arrows' colour; you as `@>`, `<@`, `@^` or
`@v`; the two portals as `()` on primary and `[]` on foreground, since there is no blue and yellow
here; the exit as `>>`; the cube as `##`; a button as `__`; a door as `||`. In the light theme those
two shades are 1.20 to 1, the pair decision 4 calls alike, so there only the marks tell the portals
apart. (As drawn on page 4, with one change: a mark on a lit square is in the screen's colour,
decision 2. Page 4 drew the portals' marks in black, the dark theme's primary-foreground, and the
button's in the foreground colour, which on its square is 2.96 to 1 in the dark theme and 4.10 in
the light. The change is his pick on page 7, whose row reads "One rule for every mark on a lit
square". That page said the portals' marks do not change to the eye.)

**Levels.** Three chambers, one each for easy, medium and hard, no larger than the maze's board at
that level (Claude's call, shown in page 4's box). Easy has portals and the fling only, and the
chamber he played on page 4 may be it. Medium and hard use the cube. The builder draws them new,
and Zack approves each by playing it.

**The solve.** `1` plays the shortest way out from where you stand. It is the maze's flood again:
a breadth-first search over every position the chamber can be in, which is where you are, the way
you face, the two portals and the cube. In the page's chamber it looks at 680 positions and finds
a way out in 5 moves. It plays a move at a time, 45 milliseconds a square travelled and 260
between moves in the mockup. If the search finds no way out from where you stand, or passes its
limit, the chamber starts again and the solve plays from the start (Claude's call). `2` restarts
the chamber.

### 6. The words

Approved on page 5, 2026-11-29, option text: "Yes, as shown. Every row is approved as written,
and the rows that say 'nothing' print nothing." The drafts were Claude's, kept to labels a game
cannot work without. Arrows left and right are drawn by the browser's fallback font, as the
arrows already on the site are.

| Where | What it says |
| --- | --- |
| The commands | `maze`, `stack`, `portal` |
| Words after a command | `easy`, `medium`, `hard`, `solve` (`fill` for `stack`) |
| Opening menu | the game's name, `easy`, `medium`, `hard` |
| Opening menu, key bar | `↑↓ choose   enter start   esc quit` |
| Over the board | the name and the level, as `maze   medium` |
| When the keyboard leaves the game | `paused` |
| When the window is too small for a game that is up | `paused   3 quit` |
| When the window is too small and the keyboard has also left | `paused` |
| Window too narrow for any level | `maze: window too narrow` |
| Window wide enough for a level and too short for it | `stack: window too short` |
| After quitting | nothing |
| `maze`, key bar | `←↑↓→ move   1 solve   2 new maze   3 quit` |
| `maze`, after `1` | `solve with`, `flood`, `walker`, `dead ends` |
| `maze`, after `1`, key bar | `↑↓ choose   enter watch   esc back` |
| `maze`, walking out or a solve ending | nothing |
| `stack`, key bar | `←→ move   ↑ turn   ↓ drop   1 fill   2 new game   3 quit` |
| `stack`, beside the well in your own play, at every size | `next` |
| `stack`, the well filling to the top or a fill ending | nothing |
| `portal`, key bar | `←→ walk   ↑↓ look   z x portals   1 solve   2 restart   3 quit` |
| `portal`, reaching the exit or a solve ending | nothing |
| `ls /usr/games` | `maze`, `portal`, `stack`, listed with the eggs |
| `hint` | `Try: maze`, the line it already prints |
| `which maze` | `/usr/games/maze`, the line `which` already prints for an egg |
| `references.txt`, for `portal` | `Portal (video game): portal` |
| `references.txt`, for `maze` | nothing: it comes from no work |
| `references.txt`, for `stack` | `Tetris (video game): stack` |

The last row is his pick on page 5, where no recommendation was given. The check that every egg
is in `references.txt` gets a named exception for `maze`.

Four rows were not on page 5. `which maze` is from decision 12, which he let stand on the evening of
2026-11-30 (decision 14). The bar of a game waiting for room, and the bar when the keyboard has also
left it, are his picks of 2026-11-30 (decision 13): their words were already in the table.
`stack: window too short` is his pick of that evening (decision 14). With it the row above it, which
read "Window too small for any level", says too narrow, and the row for `next` says where it shows.
Since 2026-12-01 the row for `next` also says that it shows in your own play (decision 15).

Four rows changed with decision 16, after he played `stack`. The words after a command give `fill`
as `stack`'s, his pick of 2026-12-11 on page `stack-feedback-page-1`, option text: "fill only", and
`solve` stays the word of `maze` and `portal`. The `stack` bar reads `1 fill` where it read
`1 solve`, as the bar on that page's fifth question showed it. The row for `next` says it shows at
every size, where it said where the room has 34 columns (call 29). The row for the well's end says a
fill ending where it said a solve ending.

### 7. Tetris and Portal: what Zack decided, with what in front of him

Page 3 quoted Loeb & Loeb's summary of Tetris Holding, LLC v. Xio Interactive, Inc. (D.N.J. 2012),
https://www.loeb.com/en/insights/publications/2012/06/tetris-holding-llc-v-xio-interactive-inc,
and said that Claude is not a lawyer. In that summary the idea of the game is not protected, and
the court protected, among other things, "the Tetris design, movement, playing field dimensions,
display of 'garbage lines,' appearance of 'ghost' pieces, color changes and automatic fill-in of
the game board at the end of the game", with "four square blocks, each block visually delineated,
attached together to form seven different shapes" among what Tetris said was copied. Page 3 also
quoted this from it: "The style, design, shape and movement of the puzzle pieces were not
inextricably connected to the ideas, rules and functioning of the game and therefore were
protectible elements."

With that in front of him he chose the seven shapes, every square marked off, a mark where a piece
will land during the solve, and a board that fills when asked. He was told the sum of those picks on
2026-11-29. That sum left one thing out: the game also shares the pieces falling from the top,
moving sideways and turning, which the summary lists as "movement". What the game does not share:
one colour family where Tetris's pieces are vivid, wells 14, 12 and 10 squares wide by level and 18
deep, nothing changing as a piece lands, no rows pushed up from below, nothing filling the well when
a game ends, and its name. The command is `stack` (his pick), and `references.txt` names Tetris as
where it comes from (his pick). He chose those wells on 2026-12-13, after playing `stack` (decision
16). Before he answered he had been told, on 2026-12-11, that the well twelve by twelve was one of
the things this list counts and that the court named "the dimensions of the playing field" among
protected expression (below), as his page of that day also said in its row for Tetris's own size,
and on 2026-12-13 that Tetris's field is 10 wide by 20 tall, so hard at 10 by 18 is near it but not
the same. Since decision 16 the game has no mark where a piece will land: the fill plays each piece
in with none.

**What the summary leaves out.** Found on 2026-11-30 (decision 13) and put to him as a choice that
evening (decision 14). He decided with the summary in front of him and not the opinion. The opinion
itself (863 F. Supp. 2d 394; the slip opinion, read on 2026-11-30, is
https://cases.justia.com/federal/district-courts/new-jersey/njdce/3:2009cv06115/235418/61/0.pdf,
where the slip opinion's printed page N is page N+1 of the PDF) says of the pieces, at pages 27 and
28 of the slip opinion: "Xio was also free to design a puzzle game using pieces of different shapes
instead of using the same seven pieces used in Tetris", and "The style, design, shape, and movement
of the pieces are expression; they are not part of the ideas, rules, or functions of the game nor
are they essential or inseparable from the ideas, rules, or functions of the game." Then, at pages
30 and 31, under the heading "Other Discrete Copyrightable Elements of Tetris": "In addition to the
design and movement of the playing pieces as discussed above (including the use of bright colors,
the individually delineated squares within the pieces, and the downward, lateral, and rotating
movement), I find the following elements are also protected expression and further support a finding
of infringement: the dimensions of the playing field, the display of 'garbage' lines, the appearance
of 'ghost' or shadow pieces, the display of the next piece to fall, the change in color of the
pieces when they lock with the accumulated pieces, and the appearance of squares automatically
filling in the game board when the game is over." The summary's list has each of those six but "the
display of the next piece to fall", and `stack` shows the next piece under `next` (decision 4). The
same paragraph goes on: "None of these elements are part of the idea (or the rules or the
functionality) of Tetris, but rather are means of expressing those ideas. I note that standing
alone, these discrete elements might not amount to a finding of infringement, but here in the
context of the two games having such overwhelming similarity, these copied elements do support such
a finding. It is the wholesale copying of the Tetris look that the Court finds troubling more than
the individual similarities each considered in isolation." Of the preview and ghost pieces it says
at page 32: "even if these were rules, it is Xio's copying the same look and feel of these features
that lead me to find it has infringed Tetris Holding's copyright. Xio was free to design other ways
to alter game play, making it more or less difficult, using its own original expression to express
these features, which it has chosen not to do." Of the pieces it had said at page 28: "Without even
considering the other allegedly infringing aspects, courts have found copyright infringement based
on the fact that video game characters or pieces are nearly identical." Claude checked every
sentence quoted here from the opinion against the PDF on 2026-11-30. The summary he read, and the
opinion, also decide a trade-dress claim, which neither page 3 nor this document had mentioned: the
summary says the court "granted summary judgment in favor of plaintiffs on their claim that Xio
infringed the Tetris trade dress". What any of this means for a game that shares some of these
things and not others is a lawyer's question, and nothing here answers it. Whether `stack` keeps
`next` was his to decide. Asked that evening in a box for his own words, with no recommendation, and
with the court's list, its sentences on "standing alone", on "the wholesale copying of the Tetris
look" and on "the same seven pieces", and the trade-dress claim written out before the question, he
answered: "Yes should have it when it fits on screen" (decisions 4 and 14).

The third command is `portal` (his pick on page 4 of the row that said it "is also the title of
Valve's game, and this would be a game made to play like it"). Nothing else of Valve's or of the
Flash version is used: no chamber, drawing, character, place or line.

### 8. Accessibility

- The board is `aria-hidden`, as the prompt and the drawings are. The key bar is ordinary text
  outside any hidden element, so a screen reader reads the keys a game shows, and the way to quit is
  among them whenever the game has the keyboard and no list is open: in play, in the opening menu,
  and while a game waits for room (decision 13). While the keyboard is away the bar reads `paused`
  alone, even in a window too small, since no key reaches the game (decision 1). The prompt row is
  hidden from screen readers today, so the bar is an element of its own shown in that row's place
  (decision 12). Nothing is announced, because an announcement would be a line nobody approved. A
  visitor using a screen reader can start a game and leave it but cannot play it. (Claude's call.)
- Tab always leaves the game, and the game pauses rather than running unseen.
- Reduced motion gets the plain flow, which has no prompt and so no game.
- Every wall, edge and piece is a token that measures at least 3.0 to 1 on the screen in both
  themes. The lowest is the arrows' colour, 3.69 on the light screen and 5.39 on the dark. Against
  each other the tokens fall short, down to 1.17 for the way out against the player in the dark
  theme and 1.20 in the light (`shade-contrast.json`, primary / foreground), so two lit squares of
  different kinds have a line in the screen's colour between them and each edge is an edge against
  the screen (decision 2). The shades of `stack` are not held to 3.0 against each other: no two of
  the dark theme's four reach it, and the line round each brick is the edge (decision 4).

### 9. Checks

Unit (Vitest):

- `maze`: with a fixed seed the carver gives the same maze; every maze has one route between any
  two squares; each level's board is the size in the table; the three searches end on the same
  path; a search started from any square reaches the exit.
- `stack`: from an empty well no two touching pieces of a fill share a shade, and filling your board
  no two of the fill's own do; a full row clears in play and not in a fill.
- `portal`: each rule above has a case; the solver's answer, played through the rules, ends on the
  exit; every chamber is solved from its start within the limit, so none can ship unsolvable.
- The frame: a level that does not fit is passed over; with none fitting the command prints the
  too-narrow line, or the too-short one where only the height is short (decision 14); `solve` with
  no level opens the opening menu and the solve starts once a level is chosen; the words are the
  table in decision 6, word for word, with no em dash or en dash.

The frame alone, in jsdom, driven through a stand-in for the engine as the shell's checks are: the
opening menu and its dimmed levels; `solve` with and without a level; which keys the frame takes and
which it leaves; `paused`, and a solve that loses focus being at its end; the too-narrow line when
the room shrinks; quitting printing nothing.

Browser (Playwright), which is where anything that needs the engine is checked, since the engine
cannot start in jsdom (decision 12): a game's name starts it; the arrows reach the game and not the
scroll; a wheel does nothing; Tab moves focus and the bar reads `paused`; the theme switch leaves a
game paused; a section, `help` and plain view from the terminal's menu each quit the game first;
while a game is up every card set aside carries `hidden="until-found"`, and neither it nor
anything above it up to the terminal's root computes `display: none`, so a find in page that
reaches one quits the game first; `3` and Escape bring back the prompt; after quitting, the output
and the scroll position are what they were; each game's easy board (the maze, the `stack` well
with `next`, and `portal`'s easy chamber) is whole at 360 by 640, and at 200% text in a 1280 by
800 window; at 360 wide with 200% text the command prints the too-narrow line, and `stack` the
too-short one (decision 16); a solve ends on the solved board and a key jumps to it; plain view has
no game; every existing check stays green.

Added on 2026-11-30 by the review, and corrected by its second round the same day (decision 13).
None of these was in the document he approved. He had ruled on none of them when they were added,
and let them stand that evening (decision 14). That the corrections go here was his pick on
2026-11-30, option text: "Into the spec's decision 9, still marked as not ruled by you, and the
tickets follow it". Each is a promise made above that had no check, and the two lines above about
find in page and the easy boards were sharpened then too:

- `maze` (Vitest): two seeds give two different mazes at each level; with the game's own random
  source, `maze easy` then `2` then `2` gives three different mazes, and `maze easy`, `3`,
  `maze easy` gives two different mazes, which the game checks as start, stop and start, since a
  typed line is the shell's and the frame's; a second search clears the first one's marks; after a
  solve or walking out, an arrow changes nothing; `2` gives a new maze of the same size; after
  walking out, a search starts from the start square. A solve's whole time at each level falls
  within one band.
- `stack` (Vitest): filling your board, your pieces keep their shade numbers, and where no match is
  forced no piece of the fill's shares a shade with one of yours that it touches; in play no landing
  mark is drawn at any tick, a landed piece keeps the shade number it fell with, no row enters from
  below, and when a new piece has no room the board at rest is the board of the tick before; a turn
  that does not fit leaves the piece as it was; `1` takes the falling piece away; the fill's tick
  runs 80, 70, 62 and so on down to 6.
- `portal` (Vitest): from each chamber's start the answer has the fewest moves, a count worked out
  by hand for that chamber and written in the check; from a position one move from the exit it has
  one move; from a position with no way out, `1` restarts the chamber and plays the solve from its
  start, ending on the exit; with the limit set just above what the chamber's start needs, from a
  position whose search needs more, `1` restarts the chamber and plays the solve from its start,
  ending on the exit; walking into a wall portal whose partner is in the floor leaves you on the
  square beside the floor portal on the side you face, and a cube pushed into it comes to rest on
  the side it was last pushed; with a wall on that side, you or the cube drop back into the floor
  portal, and the chain stops after twelve passes.
- The frame alone (jsdom): `help` names no game; the typed line joins the history; `maze easy && ls`
  starts the game, and quitting prints nothing from `ls`; the dash check gathers every string the
  games print from one export, asserts how many there are, and then that none holds an em dash or an
  en dash; the references check takes its names from the eggs and the games together, with `stack`
  and `portal` in the references and `maze` the one named exception.
- The lines of decisions 12 and 13. The frame alone (jsdom): the opening menu opens on `medium`, and
  on `easy` when medium does not fit; `3` quits from the opening menu and from the list of searches;
  Up on the first row and Down on the last change nothing; the list opens on `flood`; a bar that
  drops its words keeps its keys in order, three spaces apart, and wraps only between pairs; while
  the room is too small and the game has the keyboard the bar reads `paused   3 quit` and a key
  other than `3` and Escape changes nothing. The shell (Vitest): `which maze` prints
  `/usr/games/maze`; completing `ma` with Tab offers no game; the too-narrow line counts as a
  command that worked. The games (Vitest): in `stack` Up turns clockwise and a piece of odd width
  appears one square left of the middle; in `portal` a key during a move other than `2`, `3` and
  Escape changes nothing, `1` after the exit plays from the start, and a cube's chain stops after
  twelve passes, which the `portal` line above also lists and which is checked once. Browser: a
  section chosen from the terminal's menu while the typed name is still being echoed wins and no
  game starts; with a game up, Space and Page Down do not move the scroll, Home and End leave the
  screen as it was, and `q` then `3` brings back a prompt with nothing typed on it; Tab away, then
  Shift+Tab back on to the terminal: the paused game goes on with no click; with the terminal's menu
  open, an arrow moves nothing in the game, and Escape closes the menu and leaves the game paused;
  holding `1` (keydown with `repeat`) during a maze search does not end it, a fresh `1` does, and
  holding it on does not open the list again.
- Browser (Playwright): in the opening menu, in play, in the list of searches, while the bar reads
  `paused` and while it reads `paused   3 quit`, the key bar has no `aria-hidden` ancestor and is in
  the page's accessibility tree; the board, the opening menu and the title over the board are not;
  Tab during a solve leaves the solved board at once, with the bar reading `paused`; `maze easy` in
  a window 1366 by 768, then the window set to 1366 by 360, shows `maze: window too short` (the
  too-narrow line until decision 14) and the bar `paused   3 quit`, and back at 1366 by 768 the
  board returns as it was and the game goes on; with `maze easy` up at 1366 by 768, set the window
  to 1366 by 360 and Tab away, and the bar reads `paused`; click back, and it reads
  `paused   3 quit` and an arrow moves nothing; then Tab away, set the window back to 1366 by 768,
  and the bar reads `paused` and an arrow moves nothing until a click; at normal and at 200% text
  each row of a board is a whole number of pixels high, 19 at 14 pixel text and 38 at 28, and each
  lit square is as high as its row, so the square below starts where it ends; in `maze`, the way out
  beside a wall and the player beside a wall, and in `portal`, the cube on its floor, each portal
  beside a wall, a button beside the floor it sits in and the player beside the second portal, have
  the screen's colour between them, on the shared side only; two wall squares, beside each other or
  one above the other, have nothing between them; in `stack`, every square of a piece has the line
  on all four sides; in both themes, the character on every lit square (the player in `maze` and
  `portal`, the portals' `()` and `[]`, the cube's `##` and a button's `__`) computes the screen's
  colour; after `maze easy`, a move, `1`, Enter and `3`, the browser's storage and its cookies hold
  what they held before.
- The built site (`test-built-site/`): the pages in `out/` hold none of the games' words, such as
  `solve with`, `new maze`, `dead ends`, `2 restart` and `2 new game`.

Added on the evening of 2026-11-30, for his answers of decision 14. The wording is Claude's, written
after his ruling on the lists above, and he has not read it:

- The frame alone (jsdom): in a room too narrow for the smallest level the line is
  `<name>: window too narrow`; in a room wide enough for the smallest level and too short for it,
  `<name>: window too short`; in a room both too narrow and too short, the too-narrow line; a room
  that shrinks under a game shows the line that fits the level being played, and under the opening
  menu the line judged against every level; the too-short line counts as a command that worked.
- `portal` (Vitest): a cube that nothing has pushed, coming out of a floor portal, comes to rest on
  the right; with a wall on the right it drops back into the portal, as a pushed cube does.

Added on 2026-12-01, for his pick of decision 15. The wording is Claude's, and he has not read it:

- `stack` (Vitest): from the press of `1` until `2` starts a new game, neither the word `next` nor a
  piece is drawn beside the well; on every level's board the columns `next` had are empty and every
  square of the well is where it was; `2` brings `next` back there.

Added on 2026-12-13, for decision 16, in place of the lines above that checked the search that chose
a solve's pieces, a solve's landing mark, the boards of 12 by 12, the well alone, and
`stack: window too short` at 1280 by 720 with text at 200%. Each is carried by a build ticket of
decision 16. The wording is Claude's, and he has not read it:

- `stack` (Vitest): the fill deals its pieces as the game deals them, places each where the player's
  weights score its landing highest, clears no row, draws no mark, plays each piece in from the top
  a turn, a column and a row a tick, starts from your board as it stands, holes kept, and stops on
  the first piece with no room to appear; `1` after a fill shows the empty well for the beat, then
  fills from empty; a fresh Down moves the piece one row at once, a held Down moves a row after 100
  milliseconds and each row after it sooner, down to one every 16, letting Down go stops it at once
  and the piece falls on at the level's speed, a landing ends the hold, and Left, Right and Up still
  move and turn the piece while Down is held; the wells are 14, 12 and 10 wide and 18 deep, on
  boards of 38, 34 and 30 columns by 18 rows; the levels differ in width and fall time; `stack fill`
  opens filling and `stack solve` opens the opening menu.
- The frame and the shell (jsdom and Vitest): the frame passes a key's release to the game in play,
  and releases every key when the game pauses or stops, by Tab, the terminal's menu, a room too
  small or quitting; a `stack` board too big for the room draws at the largest whole-pixel text size
  that fits, down to half, the key bar at the text size, and the shell starts the game wherever the
  frame would draw it; `maze` never shrinks.
- Browser (Playwright), with Issue #53's replanned checks: at 1280 by 800 with text at 200% the
  board is whole at the smaller size; at 1280 by 720 with text at 200% `stack` starts; at 360 by 640
  with text at 200% `stack` prints `stack: window too short`; holding Down moves the piece row after
  row, and letting it go stops it.

Zack's hands, as with the terminal and the shell: no game's pull request merges until he has
played it, and for `portal` until he has approved each chamber.

### 10. Documents to change in each build's pull request

- `projects/resume/README.md`, "The terminal": the games, the frame, and how to add a chamber.
- `projects/resume/DESIGN.md`: a "Games" part under "The terminal direction", the amendment to who
  owns the keys while a game is up, and the words of decision 6 under "New copy". Its rule that
  keeps every prompt symbol, arrow and `[EOF]` inside an `aria-hidden` element gains an exception:
  a key bar's arrows name keys and stay readable, as decision 8 keeps the bar.
- Root `CLAUDE.md`: one bullet under the resume site. In its terminal bullet, "The one exception is
  what a visitor types at the prompt" becomes two exceptions, typed output and a game's words
  (decision 12), and its bullet on prompt symbols gains the key bar's arrows. The sentence about
  that one exception in "The terminal" in `projects/resume/README.md` changes with it.
- `data/terminalEggReferences.ts` and its test, for the two new lines and the exception.

### 11. Approval

Page 6 (`minigames-page-6`, answers in `page-6-answers.json`) showed what approval sets going,
twelve stills of the three games with every pick applied, the calls and the tickets of this document
read from its text, and the whole text. It asked one question, "Is this the design?", with no
recommendation. On 2026-11-29 he ticked "Approved as written" and typed no note. Option text: "The
Status line becomes approved, and the steps in the box at the top begin." Two of the stills drew
what he had not seen before: a full `stack` board in the light theme as designed (S4), and the same
board with a grey of the light theme's own (S5, marked as not in the design). Approved as written
keeps S4.

### 12. After approval: what drafting the tickets found

The build tickets were drafted from this document on 2026-11-29, after page 6, by a drafter that
read it against the code at 554ba02 and reported what it had wrong or left unsaid. Two fresh readers
then went over the two tickets the rest lean on, the frame's and the one where `maze` goes live, and
walked each through real cases by hand. Those tickets were corrected, and a last reader went over
the frame's again. What follows was added then, with the lines of decisions 8 and 9 and of "Left to
the builder" that cite this decision. Zack approved the document before these lines existed, and was
shown them listed before it was committed.

One fact was wrong, one check read two ways, and two lines pulled against each other. Decision 9 put
the frame's checks in jsdom, and the engine cannot start there
(`test/components/Terminal/Terminal.test.tsx`: "jsdom has no layout"), so the frame is checked alone
in jsdom and everything that needs the engine in the browser. Decision 9's "whole at 360 wide and at
200% text" read as one window, where the room is 19 columns by 8 rows and no board fits. It is two
windows, and decision 9 now names them. Decision 1 puts the key bar in the prompt row and decision 8
keeps it outside any hidden element, but that row is `aria-hidden` today
(`components/Terminal/components/Prompt.tsx`),
so the bar is an element of its own shown in the row's place.

The rest was unsaid. Each line is Claude's call. Zack had ruled on none of them when this was
written, and on the evening of 2026-11-30 he let them stand (decision 14). From the drafter:

- The opening menu opens with `medium` chosen, as the stills drew it, or `easy` where medium does
  not fit.
- `3` quits from the opening menu and from the maze's list of searches too, though neither bar shows
  it.
- A bar that drops its words keeps its keys in their order, three spaces apart.
- While a window is too small for a game that is up, the bar reads `paused   3 quit`. It read
  `paused` alone until his pick of 2026-11-30 (decision 13). While the keyboard is away as well, it
  reads `paused`, his pick of the same day (decision 1). Focus coming back by any route, not only a
  click, lets a paused game go on. While the terminal's menu is open the game takes no key, so that
  menu's own Escape only closes it.
- `which maze` answers `/usr/games/maze`, as `which` does for an egg. Tab completion never offers a
  game, as it never offers an egg. The too-narrow line counts as a command that worked, as a
  drawing's does.
- In `maze` you are `@ ` on a lit square, as every maze mockup drew it, and the list of searches
  opens with `flood` chosen.
- In `stack`, Up turns a piece clockwise, and a piece of odd width appears one square left of the
  middle. In its solve a landing spot shows for three ticks at the speed its piece then falls, one
  tick a row.
- In `portal`, a move plays out on the game's own time, and a key pressed meanwhile does nothing,
  except `2`, `3` and Escape. After the exit the chamber rests: `1` plays the solve from the start
  and `2` restarts. A button is one square, where the stand-in room on pages 4 and 6 drew one two
  squares wide. A cube's chain through the portals stops after twelve passes, as yours does.

From the two readers:

- While a game is up, a key goes to the game and to nothing else. A key the game has no use for does
  nothing: it does not scroll, type or leave the section. Tab and a key with Ctrl, Meta or Alt stay
  the browser's and reach nothing of the terminal's either. The key that jumps a solve to its end is
  spent on that.
- A game runs only while it has the keyboard and its board fits. Either alone holds it, with the bar
  reading `paused`, or `paused   3 quit` when the window is too small and the game has the keyboard,
  and it goes on when both are true again, its own timers taking up where they stopped. Held because
  its window is too small, it still has the keyboard, and then only `3` and Escape do anything: they
  quit.
- In the opening menu and the list of searches, Up and Down stop at the ends.
- "As it was", of the screen a game gives back, means as it stood when the game took it: the typed
  line is already echoed, and the scroll has already gone to it.
- A key bar wraps between its pairs of keys and word, never inside one.
- The opening menu and the title over the board are hidden from screen readers with the board. The
  key bar is not.
- A game's words are written by the script, as typed output is, and are in no HTML. The rule that
  every word stays in the HTML (root `CLAUDE.md`, the brief) gains that second exception, and the
  documents of decision 10 say so.

From correcting the tickets, and the last read:

- Only a fresh press jumps a solve to its end, not a key already held down, as a held key does not
  hurry a command today. The press that does it is spent with its repeats: holding it does nothing
  more until it is let go.
- A section chosen from the terminal's menu while a game's typed name is still being echoed wins,
  and the game does not start.

### 13. After approval: what the review found

On 2026-11-30 nine reviewers who had not built it read this document, its pages folder and its pull
request: three who read the scripts line by line, the security, testing, clean-code, documentation
and web-design auditors, and one who checked every outside source against the source itself. They
ran nothing from the repository. None found a blocker. Zack's answer to their report, in his words:
"Please fix all issues found". Five findings needed a choice of his first, because each changes what
a visitor gets or how far a fix goes, and he made them on a picker the same day. When this was
written he had not read the wording that carries any of this out: the picks are his, and the lines
were Claude's until he let them stand that evening (decision 14).

His picks, each the option's own text:

- The search in `stack`: "Say so in the spec: a search that runs out counts as giving up, and the
  well empties" (decision 4).
- `portal`: "You come out of the floor portal and step aside, as the spec's words say"
  (decision 5).
- The bar of a game waiting for room: "paused, with 3 quit beside it" (decisions 1 and 6).
- Lit squares that touch: "A thin screen-coloured line round lit cells that touch, as the bricks
  already have" (decisions 2 and 8).
- The scripts in the pages folder, which named folders of the machine they ran on: "Take the tool
  and folder names out too, and squash-merge so main never holds them".

What was wrong and is corrected:

- The figures for finishing a board in play (decision 4). The script skipped a piece it could not
  land flush, so a board labelled 18 pieces down held 11 to 18, and no full row ever cleared. It now
  counts such a piece and draws again, and every board is one on which exactly as many pieces landed
  as its label says, full rows clearing as in play.
- The recipe for lit cells in decision 2 was the one that leaves a strip between rows. The
  tickets had it right and this document did not.
- Decision 7 said what the summary says and not what it leaves out.
- Decision 8 said every edge measures 3.0 to 1, with each colour measured against the screen
  only.
- "The menu" meant two things, the game's opening menu and the terminal's.
- The Status line read as covering decision 12, and the pages folder said its diff held every
  line changed after approval when it held only decision 12's.
- "Measurements" named no script for the walker's figure, and for page 3's it named
  `falling_pieces.py`, which printed them and kept no file. `maze_measures.py` and `well_filling.py`
  now write both to files, and their figures come out the same, except two things in the decisions
  log's line of 2026-11-27, which are corrected there.
- Decision 6's table missed two lines a visitor reads, and decision 10 missed two document
  changes that decisions 8 and 12 need.

Claude's calls made while correcting it. The first two he has since made his own, on page 7 (below).
He had ruled on none of the others when this was written, and let them stand on the evening of
2026-11-30 (decision 14):

- Which sides get the line in the screen's colour: only a side shared with a lit square of
  another kind, so walls stay solid (decision 2).
- A mark on a lit square is in the screen's colour, which changes the marks of the portals and
  the button from page 4 (decisions 2 and 5).
- In the light theme only the marks tell the two portals apart, their shades being 1.20 to 1 there
  (decision 5, call 22).
- Each square of a board is an inline block as high as its row (decision 2, call 23).
- The checks added to decision 9.

**The second round.** On 2026-11-30 the same nine reviewers read the second commit of the pull
request, which carried the corrections above, and ran nothing from the repository. None found a
blocker. They found wording that said more or less than was true, labels, gaps in decision 9's plan
of checks and small faults in the scripts; no measured figure and no quotation was wrong. Asked
"Which of 1 to 10 do you accept, and what is your answer on A?", Zack answered, his word: "All".
Four findings needed a choice of his first, and he made them on a picker the same day.

His picks, each the option's own text:

- Whether a third round of review follows: "No third round: you rerun the checks and break the
  guards yourself, and the PR body names the commit no reviewer read".
- The bar when the window is too small and the keyboard has also left: "paused alone while the
  keyboard is away, and paused 3 quit once it is back and the window is still too small" (decisions
  1, 6, 8 and 12).
- Out of a floor portal: "You step the way you face, a cube the way it was last pushed; with a wall
  on that side, back into the portal, as page 4 plays it" (decisions 5 and 9).
- Where the corrected checks go: "Into the spec's decision 9, still marked as not ruled by you, and
  the tickets follow it" (decision 9).

What the second round corrected:

- The Status line and the opening said that only decisions 12 and 13 await him, and calls 8 and 20,
  reworded in the first round, sat under the line saying he approved them. Every line written after
  his approval awaits him, and the opening names them by decision. Calls 8 and 20 read as he
  approved them again, and what the first round added to them is calls 22 and 23. Call 21, which was
  in decision 1 of the text he approved, is grouped with the calls he approved.
- Decision 4, and the first round's record above, said its boards hold exactly the pieces named,
  which is false once full rows clear: they are boards on which exactly that many pieces landed.
- Decision 5 said page 4 drew the portals' marks in black, "which is no token": black is the dark
  theme's primary-foreground, and white the light theme's. And "step aside" named no side, which his
  pick above settles.
- Decision 7 quoted the court's list without what it lists "in addition to", and left out the
  court's own words on "the same seven pieces", on the pieces and on the preview piece, the
  sentences either side of "standing alone", and the trade-dress claim the summary and the opinion
  also decide.
- Decision 8 gave 2.53 as the lowest edge between tokens, where primary against foreground is 1.17
  in the dark theme and 1.20 in the light.
- Decision 9 had the key bar's screen-reader check and three lines that live in the engine in the
  jsdom list, where a stand-in cannot show them; they are in the browser list now. The give-up rule,
  a window too small with the keyboard away, keys the game has no use for, the colour of a mark on
  the player and the portals, a square as high as its row, a new maze from one `maze` to the next,
  `portal`'s limit and the side out of a floor portal each gained a case, and the board it gave of a
  search that cannot finish is said to be made up for the check.
- The first round's record above said page 3's figures had no script, where `falling_pieces.py`
  printed them, and that one thing in the decisions log was corrected, where two were.
- "The pages" left page 2 out of the pages that move.

The wording of the lines that carry out his four picks is Claude's, as in the first round, and he
has not read it. On the evening of 2026-11-30 he let the wording of both rounds stand (decision 14).

**Page 7.** The same day he was asked, on a seventh page (`minigames-page-7`), the three things
about lit squares that the first round had written as Claude's calls or left unsaid. The page drew
each answer in both themes, at the site's text size, where the line is one pixel on each square. He
picked the first row of each, 3 of 3 the recommended one, and typed nothing, so each is the row's
own text:

- Where the line goes: "Only between lit things of different kinds. The walls stay one solid shape,
  as on page 2. The line shows only where the way out, you, a portal, the cube or a button meets a
  wall or another of them. This is how the design reads today." The row he passed over: "Round every
  lit square, as the bricks have it".
- What makes two lit squares different kinds: "What the square is. A wall, the way out, you, each
  portal, the cube and a button are each a kind. So a button has the line against the floor it sits
  in, and you have it beside the second portal, though each of those pairs is one colour (1.00 to
  1)." The row he passed over: "Its colour".
- The colour of the mark on a button: "The screen's colour. 5.39 to 1 on its square in the dark
  theme and 3.69 in the light. One rule for every mark on a lit square." The row he passed over:
  "The foreground colour, as page 4 drew it".

Decisions 2, 5 and 9 carry them, in Claude's wording. The page's box said that nothing on it changes
`stack`, where every square of a brick keeps its line. It did not ask about a walker's head or
trail, which decision 2 names as Claude's calls. Building the page found that the button's mark as
page 4 drew it is under the brief's 3.0 only in the dark theme, at 2.96 to 1; in the light it is
4.10.

Still his to decide when this was written, and settled by no line of this decision. He answered each
on the evening of 2026-11-30 (decision 14):

- Whether decision 12 stands, and whether the wording of every line written after his approval does.
- Whether `stack` keeps `next`, now that the court's own list is in front of him, with its sentence
  on "the same seven pieces" and the trade-dress claim (decision 7). What any of it means is a
  lawyer's question.
- Which way a cube steps out of a floor portal when nothing has pushed it yet (decision 5). His pick
  names the way it was last pushed, and says nothing of a cube that has only fallen. The draft
  ticket for the cube takes the way you start facing, as Claude's call.
- `stack: window too narrow` in a window that is too short (decision 4): keep the line, find a
  word that covers height too, or make the well fit 13 rows.
- A floor for the landing mark late in a solve (decision 4).
- Whether to draw `portal`, the opening menu and a dimmed level in the light theme before they
  are built. Only `stack` was drawn light for approval.

### 14. After the merge: his answers to what was left

The pull request that carried this document merged on 2026-11-30 (#42). That evening Zack asked to
be put the questions decision 13 lists as still his, and the three open questions on the ticket for
the `stack` game (#52), which are three of the same six. They went to him as two forms in chat, each
with what the choice rests on written out before it, and the forms as they came back are
`closing-form-1-answers.json` and `closing-form-2-answers.json`. Six questions had rows to pick
from, the recommended row first, and he picked that row each time, so each of those answers is the
row's own text. The question on `next` had a box for his own words and no recommendation.

His answers:

- Decision 12 and every line written after his approval: "They stand as written, and I overrule any
  I dislike when I play each build". The rows he passed over: "Put them on a page, a row each, and I
  rule line by line" and "Leave them awaiting my ruling for now". He had in front of him the size of
  the change (the document he approved was 637 lines, and it was 1,163), a list of the lines a
  player would notice, and a link to decision 12. He was not shown every line.
- `next`, with the court's own list in front of him (decision 7), his words: "Yes should have it
  when it fits on screen". Then, asked what happens in a room where the well fits and `next` beside
  it does not: "stack plays without next there, and shows it wherever the 34 columns fit". The row
  he passed over: "stack prints the too-narrow line there, as designed: next is always part of the
  board" (decision 4). The list he was shown of what `stack` shares with Tetris left out two things
  decision 7 counts, the mark where a piece will land during a solve and the board that fills when
  asked. He was told so afterwards.
- A window wide enough for `stack` and one row too short: "Add a line for height: stack: window too
  short, when it is wide enough but not tall enough". The rows he passed over: "One word for both,
  for the games only: stack: window too small", "Keep stack: window too narrow for both" and "Make
  it fit: in a 13-row room the title loses its empty row". The row he picked was Claude's addition
  to the three ways decision 13 had listed (decisions 1, 4 and 6).
- A floor for the landing mark late in a solve: "No floor now: build it as page 3 played it, and I
  set it by feel when I play the build (#53)". The rows he passed over: a floor of 33 milliseconds,
  which adds 0.27 seconds to a solve, and one of 50, which adds 0.64 (decision 4).
- A cube nothing has pushed, coming out of a floor portal: "Right, the way you start facing, as #55
  has it". The rows he passed over: "The way you are facing when it comes out" and "Each chamber's
  data says which way its cube steps until it is pushed" (decision 5).
- Light-theme stills of `portal`, the opening menu and a dimmed level before they are built: "No
  page: I judge the light theme when I play each build, with the theme switch". The rows he passed
  over: "Yes, one page now: a portal chamber, the opening menu and a dimmed level in the light
  theme" and "Only portal, and only when its tickets come up (#54 to #57), since it is built last".

What his answers leave unsaid, each Claude's call (calls 25 to 27). He was told of them in chat the
same evening and has ruled on none:

- `window too short` is the frame's line, so every game prints it and not `stack` alone:
  `maze: window too short` in a window wide enough for the easy maze and too short for it. It prints
  under the rules of the too-narrow line: no game starts, it counts as a command that worked, and a
  running game gives way to it and is paused.
- A window both too narrow and too short gets the too-narrow line. The smallest level is the one
  with the narrowest board. A game that is up is judged against the level being played, and the
  opening menu against every level.
- A `stack` game that is running when the room narrows under 34 columns drops `next` and plays on,
  and shows it again when the room is back. The pieces dealt are the same whether `next` shows or
  not.

What this changed in the document, in Claude's wording, which he has not read: the Status line and
the opening; "Fitting" in decision 1; "The well", the new part "`next` when it fits", "Playing" and
"What plays" in decision 4; the side a cube steps to in decision 5; three rows of decision 6's table
and the lines under it; two sentences of decision 7; decision 9, where three lines changed and a
list was added; a sentence of decision 12 and four of decision 13; "Claude's calls"; "The pages" and
"Related issues".

Not asked that evening, because it is no part of the design: whether three of the scripts that drew
the pages are split further, which the pull request's body listed.

### 15. After the answers: `next` during a solve, and four lines put right

On the morning of 2026-12-01, with his answers of decision 14 on `main` and in the tickets, one
question more went to him on a form in chat, and the form as it came back is
`closing-form-3-answers.json`. Writing his answers into the tickets had found that this document did
not say whether `next` is drawn while `stack` solves itself. What he had been told of it, the night
before, in Claude's words: "The spec does not say whether next is drawn during a stack solve. Page
6's stills of the solve draw nothing beside the well; the still of your own play draws next."
Nothing more was written out beside the form.

Asked: "While stack solves itself, and on the solved board, what is drawn beside the well?" His
pick, the first row and the one marked recommended, option text: "Nothing, as page 6's stills of the
solve drew it; the well stays where it is". The rows he passed over: "next stays, showing the piece
the solver will drop next" and "The word next stays, with nothing under it".

The stills are S2 and S3 of page 6, the solve under way and its end, which draw the well with
nothing beside it, where S1, his own play, draws `next`. "The well stays where it is" was Claude's
addition to the row: three separate stills do not show whether a well moves. He picked the row with
those words in it. Decisions 4, 6 and 9 carry the pick, in Claude's wording, which he has not read.
That `next` is back when `2` starts a new game is Claude's call (call 28), and he has not ruled on
it.

Since decision 16, `1` in `stack` fills the well rather than solving it, and this pick holds for the
fill: from the press of `1` until `2` starts a new game, nothing is drawn beside the well. Where
this decision says that `stack` solves itself, it now fills itself. One line below reads differently
for the fill: `stack`'s solve was the same at every level, and the fill is not, since a wider well
takes more pieces.

The same change puts right four lines that the pass correcting the drafted tickets had found wrong
on 2026-11-30, after the second review round, and that were left as they stood. He was told of them
on 2026-12-01 in these words: "Four small inconsistencies in the spec's list of checks (decision 9),
found during the second review round and never fixed." Asked whether to prepare the change, his
word: "sure". Three of the four are in decision 9, and the fourth is between decisions 2 and 3,
which those words did not say. He has not read them:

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

No ticket changes for these four. The tickets already held each.

### 16. After playing it: Zack's notes on stack

On 2026-12-11 Zack played `stack` from the branch of #76 (Issue #53), not yet merged, with
`yarn dev`. His notes, in chat that day, his words: "This looks pretty good. The well is a bit
shallow and narrow. The down arrow should move it quicker on press and exponentially speed up on
hold. Lines should disappear when user is playing like regular tetris. On solve it should randomly
generate just like the regular game and place in the optimal position to fill the board. I think
"fill" is more appropriate than "solve" for this game."

Before he answered anything more he was told, in chat: that full rows already clear in his own play,
which a check holds ("clears a full row in play, and draws no landing mark at any tick" in
`projects/resume/test/components/Terminal/games/stack/stackGame.test.ts`); that the well twelve by
twelve is one of the things decision 7 lists as setting `stack` apart from Tetris, whose field is 10
wide by 20 tall; and that the court named "the dimensions of the playing field" among protected
expression (decision 7). His call. Nothing changed for his note on lines: full rows already clear in
his own play, and none clears in the fill, by his pick below.

Asked whether to merge #76 now and build these as follow-ups, or hold it, his words in chat that
day: "hold until built" ("Order of work").

Asked on a picker the same day, "When 1 fills the well with random pieces, what should it end on?
Random shapes can't always fill a 12 by 12 well with no gaps.", he picked the second row, option
text: "Truly random pieces, each placed where a strong player would put it; no rows clear; it stops
when the next piece has no room, so it can end with gaps". The first row, a fill that always left a
full well, showed as the recommendation, and he passed over it; the log of that sitting keeps no
more of its words.

Six questions went to him the same day on a page, `stack-feedback-page-1`, which drew its boards
with the site's own classes and stylesheet and played a sketch of the fill by a stand-in player
("the classic weights for height, holes and bumpiness") on a well 12 by 12. His answers, submitted
by 14:38 EST, are `stack-feedback-page-1-answers.json` in the pages folder; the page itself and the
log of that sitting are in a folder git ignores. He typed one answer, ticked five rows, four of them
the recommended row, and wrote no note. Each question, his answer and the rows he passed over:

- q1, "How big should the well be?", Other, his words: "I think easy should be wider and as it gets
  harder it gets more narrow". He passed over every size drawn: "12 wide, 12 deep: as it is"; "14
  wide, 13 deep: the most that fits every window measured"; "14 wide, 18 deep"; "10 wide, 20 deep:
  Tetris's own size", whose row named the court's list and decision 7; and the recommended row, "14
  wide, as deep as the window allows, from 13 up to 20". His answer named no size and said nothing
  of depth, so both went to him again on 2026-12-13 (below).
- q2, "In the fill, how does each piece get to its spot?", the recommended row, option text: "As a
  player plays: it comes in at the top, turns and slides over, then falls", whose body began: "No
  mark: the piece appears where yours do, turns, moves across a column a tick, then falls a row a
  tick. It reads as someone playing." He passed over "As now: its spot is marked, then it drops
  straight in".
- q3, "Where does the fill start?", the recommended row, option text: "From your board as it stands,
  holes and all", body: "The strong player takes over your game where you left it. `1` after a fill
  starts again from an empty well." He passed over "Always from an empty well".
- q4, "Down, pressed and held: is this the feel?", whose subtitle read "The numbers are yours to set
  by feel when you play the build, in `stackTiming.ts`.", the recommended row, option text: "A press
  moves it down one row at once; held, each row comes sooner than the last", body: "Held, it moves a
  row every 100 ms, then 75, 56, 42 and so on, each wait three quarters of the last, down to a row
  every 16 ms. Letting go stops it, and the piece falls on at the level's speed." He passed over "A
  press moves it down one row; held, it falls at one steady fast speed".
- q5, "Is there still a way to drop a piece straight to the bottom?", the recommended row, option
  text: "No: holding Down gets it there fast", body: "The bar keeps its words:
  `←→ move   ↑ turn   ↓ drop   1 fill   2 new game   3 quit`." He passed over "Space drops it
  straight to its landing, as Tetris does".
- q6, "Where does the word fill replace solve?", whose subtitle read "`maze` keeps `solve` either
  way.", the second row and not the recommended one, option text: "fill only", body: "`stack solve`
  opens the game's menu, as any word the shell does not know for a game does." He passed over the
  recommended row, "The bar reads `1 fill`, and `stack fill` opens straight into a fill;
  `stack solve` does too", and "Only the bar changes".

On 2026-12-13, in chat, the well's size went to him again. Of the widths, he picked the first of
three numbered rows, the recommended one, option text: "Easy 14, medium 12, hard 10. All three keep
`next` beside the well on a phone." The log of that sitting keeps neither of the two rows he passed
over. Of the depth, offered as deep as the room allows, 13 rows, 18, or his own, he asked: "Can we
have a set size of something like 18 and just resize the render on smaller screens? What depth is
the normal Tetris?" He was told that Tetris is 10 wide by 20 tall, so hard at 10 by 18 is near it
but not the same, and shown: 18 rows at every level; a board that does not fit draws at a smaller
text size chosen so the whole board fits, each row a whole pixel; about three quarters of the text
size at 1280 by 800 with text doubled; no smaller than half size, below which the too-narrow or
too-short line shows as now; the key bar keeps the text size; and the frame learns this for `stack`
only, `maze` unchanged. Asked "Shall I go with 18 rows at every level, shrinking to fit smaller
windows down to half size?", he answered, his words: "yes that would be perfect".

The same day he was told that on key repeats alone a held Down's second row comes at the system's
first repeat, 225 milliseconds after the press on his Mac, rather than 100, and that exact timing
needs the key's release passed from the terminal's input handling through the game frame. Asked
"Should Down work on key repeats alone, or should I add the release so the timing is exact?", his
words: "Release so timing is exact". So while a game is up the engine listens for a key's release
and the frame passes it to the game in play, and decision 1's line on who owns the keys gains the
release. Issue #79 builds it, with an optional `handleKeyUp` and `releaseKeys` on `TerminalGame`
(`projects/resume/components/Terminal/games/types.ts`). A press of Down moves the piece one row at
once; held, the next rows come 100, 75, 56, 42, 32, 24 and 18 milliseconds apart, then one every 16,
and letting go stops it at once (decision 4, "Playing").

What stays as it was: the fill's tick, 80 milliseconds times 0.88 a piece down to 6 (decision 4);
`1` after a fill starting again from an empty well, as q3's row said, shown empty and unmarked for
240 milliseconds first, his pick of 2026-12-10 (`EMPTIED_WELL_BEAT_MILLISECONDS` in
`projects/resume/components/Terminal/games/stack/stackTiming.ts`); nothing drawn beside the well
from `1` until `2` (decision 15, whose "solves itself" now reads as the fill); full rows clearing in
his own play, which was already built; and the rule of decision 4's "Shades" for the fill's own
pieces.

Two earlier picks no longer apply. With the search gone, so is its way of giving up, his pick of
2026-11-30: "Say so in the spec: a search that runs out counts as giving up, and the well empties"
(decision 13). With no landing mark, so is the question of its floor, his pick of that evening: "No
floor now: build it as page 3 played it, and I set it by feel when I play the build (#53)" (decision
14).

What his answers leave unsaid, each Claude's call (calls 29 to 31). Zack may overrule any of them,
and he had ruled on none when this was written. On 2026-12-23 he picked as built the fill's player
that call 30 sets out, looking at no piece after the one it places (decision 17):

- The narrow board, the well alone with no `next`, is dropped (call 29). With a board drawn smaller
  where it does not fit, the board with `next` fits wherever the well alone did: in a room of 24
  columns at 28-pixel text, about 404 pixels across, the medium board's 34 columns fit at 19 pixels,
  easy's 38 at 17 and hard's 30 at 22, all above half. So `next` shows beside the well at every
  size, as his pick of the widths says of a phone, and call 27 gives way to it.
- The fill's player (call 30), as decision 4's "The fill" sets it out: aggregate height times -0.51,
  holes times -0.36 and bumpiness times -0.18, the weights of Yiyuan Lee
  (https://codemyroad.wordpress.com/2013/04/14/tetris-ai-the-near-perfect-player/; the exact values
  0.510066, 0.35663 and 0.184483 are in
  https://github.com/LeeYiyuan/tetrisai/blob/gh-pages/js/game_manager.js, under the MIT licence).
  His fourth weight, complete lines, has no use where no row clears. The player looks only at the
  piece it places, and a quarter turn takes a tick of its own, as a column and a row do.
- Down's hold (call 31): a landing ends it, so the next piece moves only on a fresh press and one
  long hold never drops piece after piece; Left, Right and Up still move and turn a piece while Down
  is held; and the frame releases every key for a game that pauses or stops, by Tab, the terminal's
  menu, a room too small or quitting, since a release made then never reaches it.

How long a fill lasts on the new wells was measured only on a port of these rules in Python, run
over 200 seeds while drafting the build tickets and not kept: about 53, 46 and 38 pieces in about
14, 13 and 12 seconds on easy, medium and hard, against about 8 seconds for the solve of a well 12
by 12, and so longer than the few seconds decision 1 gives a solve. Its times stay his to set by
feel.

What this changed in the document, in Claude's wording, which he has not read: the Status line and
the opening; in decision 1, "`solve` after the name", "The keys" and "Fitting"; in decision 4, its
first paragraph, "The well", "`next` when it fits", "Playing", "Levels", "The solve", now "The
fill", and "After a solve", now "After a fill"; in decision 6, four rows of the table and the lines
under it; in decision 7, the list of what the game does not share and two sentences after it; in
decision 9, the `stack` lines that checked the search, a solve's landing mark, the boards of 12 by
12, the well alone and `stack: window too short` at 1280 by 720 with text at 200%, the browser line
on 360 wide with text at 200%, and a list added; a paragraph of decision 15; "Order of work";
"Claude's calls", its opening, calls 7, 18 and 27, and calls 29 to 31; "Measurements", where the
figures of the search moved from decision 4; and "The pages". In the pages folder
`stack-feedback-page-1-answers.json` was added, a copy byte for byte of the page's saved answers,
and the folder's README lists it.

Left as they stood, as the record of what was decided before: the line of "Goals" that names each
landing spot marked in `stack`; the two rows of "Approaches" on `stack`'s solve; decisions 12 to 14,
which say what was found and picked when each was written, among them a solve's landing spot shown
for three ticks (decision 12), the search giving up (decision 13) and `stack` playing without `next`
where only the well fits (decision 14); and the line of "Left to the builder" on the limits of two
searches, of which only `portal`'s is left. Where any of them and this decision disagree, this
decision holds.

### 17. After the fill was built: his picks on `stack-fill-page-1`

On 2026-12-23 the fill was built (#78), and four of its calls went to him on a page,
`stack-fill-page-1`, whose boards were frames the built `playFill` and `fillFrames` made, drawn with
the site's own classes and stylesheet at their real times. The rows the page tagged as prototypes,
written for it alone, were the second of question 2, the first of question 3, and the faster and
slower rows of question 4. His answers, submitted at 23:10 EST, are
`stack-fill-page-1-answers.json` in the pages folder; the page itself and the log of that sitting
are in a folder git ignores. He ticked four rows, two of them the recommended row of the three
questions that had one, and wrote no note. Each question, his answer and the rows he passed over:

- q1, "Does the fill play as you asked?", the recommended row, option text: "Yes, as built", body:
  "What your three picks of 2026-12-11 asked for: random pieces where a strong player would put
  them, played in from the top, from your board as it stands."
- q2, "How strong should the fill's player be?", the recommended row, option text: "As built: it
  weighs the piece in hand only". He passed over "It looks one piece ahead, as Lee's own player
  does", which over 200 seeds from an empty well 12 by 12 left the well fuller: 86% full in the
  middle case against 75%, and 69% at worst against 47%. So call 30's player, looking at no piece
  after the one it places, is his pick.
- q3, "What should 1 do on a game you lost?", the second row and not the recommended one, option
  text: "As built: the first press changes nothing, the second fills from empty", body: "The fill
  plays from your board as it stands, and on a lost board that is usually no piece at all, so the
  board stays as it is. The second `1` plays row A's animation." He passed over the recommended
  row, "One press: a fill with no room for its first piece empties the well and fills from empty".
  The row he picked was wrong in one thing, found by the review after he answered: the first press
  takes `next` and its piece from beside the well, as decision 15 says, and the page drew the lost
  game without them. Now and then the fill's first piece has room on a lost board, and then it
  plays. His pick stands unless he says otherwise ("After a fill", decision 4).
- q4, "Is the fill's speed right?", which had no recommended row, option text: "As built", body:
  "80 ms a step for the first piece, then 0.88 times the last, down to 6." He passed over "1.5
  times as fast" and "Two thirds the speed".

The build's own figures, from an empty well 12 by 12 over 200 seeds: a fill plays a median 27
pieces (17 to 32) in about 8.1 seconds and leaves the well a median 75% full (47% at least). The
Python port the tickets were drafted from gave a median 28 pieces (18 to 34), 8.2 seconds and 78%
(50% at least).

What this changed in the document, in Claude's wording, which he has not read: the Status line and
the opening; in decision 4, "Where each goes", which said the fill takes the best of every place a
piece can reach "by turning, sliding and falling as your pieces do", wider than the turn, then
slide, then fall that "What plays" and his q2-b of 2026-12-11 allow, and "After a fill"; decision
16's line on calls 29 to 31; "Claude's calls", its opening and the line over calls 29 to 31; and
"The pages". In the pages folder `stack-fill-page-1-answers.json` was added, a copy byte for byte of
the page's saved answers, and the folder's README lists it.

## Order of work

Page 5, option text: "maze, then stack, then portal". Whichever goes first carries the frame, so the
build tickets are:

| Order | Ticket | Needs |
| --- | --- | --- |
| 1 | The frame (decisions 1 and 2) and `maze` | nothing |
| 2 | `stack` | ticket 1 |
| 3 | `portal` and its three chambers | ticket 1 |
| later | `maze`: seeing only where you have been, as a setting | ticket 1 |

One ticket for each game at least. The project-manager breakdown decides whether the frame is split
from `maze`. Each is drafted after he approves this document, and none is filed without his word.

On 2026-12-11 Zack played `stack` from the branch of #76 (Issue #53) with `yarn dev`, and was asked
whether to merge #76 now and build his notes as follow-ups, or hold it. His words: "hold until
built" (decision 16). So #76 waits until decision 16 is built, by tickets filed on 2026-12-13 under
#43: the fill (#78), Down held and released (#79), the wells by level (#80), a board drawn smaller
to fit the room (#81) and the word `fill` (#82). Issue #77 writes decision 16 into this document.

## Later

- `maze`: seeing only where you have been. His note: "setting should be added later for B", where
  row B was "The size, and on hard you see only where you have been". A setting of its own, not a
  property of hard. Where a setting sits on the opening menu is decided in its ticket.

## Left to the builder

- The module layout under `components/Terminal/games/`, and the surface the engine gives it:
  setting the output aside and bringing it back, the size of the space, the keys, the clock.
- How a game is entered in the shell's data, within decision 1.
- How the opening menu and the list of searches are laid out on the screen.
- How a dimmed level is drawn.
- The limits on the two searches, within what "Measurements" reports.
- The chambers of `portal`, within decision 5.
- Each game's times and speeds, as constants of the games and never in
  `components/Terminal/constants.ts`. The values here come from the mockups, and they are Zack's to
  set by feel.
- How a scroll is made to do nothing. Today's wheel and touch listeners are passive
  (`engine/wireTerminalInput.ts`), so they cannot cancel the browser's own scroll: the scroller must
  not scroll while a game is up.
- When to measure again after a resize. `TerminalLayout.measure()` shows every scene to measure it,
  so it waits until the game is quit.
- The two checks that pin `hint`'s candidates exactly
  (`test/components/Terminal/shell/eggCommands.test.ts`), which change once a game joins them.

## Claude's calls

He approved the document with calls 1 to 21 in it and overruled none (decision 11). The first group
he had seen in a page's box and left alone. The second he first saw in this document and on page 6.
Call 21 below was in decision 1 of the text he approved, and was left off this list until
2026-11-30. Calls 13 and 16 have called the two menus "the opening menu" and "the terminal's menu"
since 2026-11-30, where the text he approved said "the menu" for both; nothing else in them changed.
The calls made after his approval are in decisions 12 and 13. He had ruled on none of those until
the evening of 2026-11-30, when he let them stand: "They stand as written, and I overrule any I
dislike when I play each build" (option text, decision 14). Calls 22 and 23 below are two of
decision 13's, made from calls 8 and 20, call 24 came of writing in his answers on page 7, and calls
25 to 27 of writing in his answers of that evening. Call 28 came of writing in his pick of
2026-12-01 (decision 15), and he has not ruled on it. Calls 29 to 31 came of writing in his answers
of 2026-12-11 and 2026-12-13 (decision 16), and he has ruled on none of them but the fill's player
of call 30, looking at no piece after the one it places, which he picked as built on 2026-12-23
(decision 17); calls 7, 18 and 27 say what decision 16 changed in them.

Shown on a page and not corrected:

1. A game is a new kind of entry, listed in `/usr/games`, offered by `hint`, never in `help`.
2. Tab leaves the game and pauses it. Escape quits without being shown in the bar.
3. `solve` after the name opens the game already solving.
4. A solve takes about the same few seconds at every level, and a key or a click jumps to its end.
5. The board sits in the middle of the screen. Walls are in the arrows' colour.
6. `maze`: a quiet trail, in at the top left and out at the bottom right, a search runs from
   where you stand, the board rests afterwards.
7. `stack`: the well twelve by twelve; levels change only the speed; the keys; `next`; one colour
   family, nothing changing on landing, no landing mark in play, no rows pushed up, nothing filling
   the well when a game ends. Since decision 16 the wells are his, 14, 12 and 10 wide by level and
   18 deep, the levels change the width as well as the speed, Down is his, and `next` shows at every
   size (call 29).
8. `portal`: three chambers, one a level; the two portals told apart by shade and mark; nothing
   taken from Valve's game or the Flash version.
9. A key bar too long for the window drops its words and keeps its keys.

New in this document:

10. **In the light theme a `stack` board shows three shades, not four**, because two of the brief's
    greys look the same there. Two touching pieces that hold those two read as one, in the light
    theme only. The other way is a grey of the light theme's own for one of the four, which the
    brief's "Don't add colour to the light theme" rules out unless he says otherwise.
11. **The cube's rules in `portal`**, every one of them (decision 5). He saw a cube drawn, not
    moving.
12. **A screen reader can start and leave a game but not play it** (decision 8).
13. A level word that does not fit opens the opening menu; an unknown word is ignored; what follows
    `&&` is dropped; `solve` with no level opens the opening menu, and the solve starts once a
    level is chosen.
14. A window that shrinks under a game pauses it behind the too-narrow line.
15. The key or click that skips a solve does nothing else. A solve does not pause: one that loses
    focus jumps to its end, and only a game's own time stops.
16. The terminal's menu: its theme switch leaves a game paused; a section, `help` and plain view
    each quit it first, and so does a find in page that reaches a card set aside.
17. `maze`: after walking out a search runs from the start; the list of searches takes the board's
    place.
18. `stack`: a piece appears at the top in the middle; a turn that does not fit does not happen;
    each piece is picked at random; no speeding up within a game; the falling piece is taken away
    when a solve starts; after a solve, `1` solves again from an empty well; the first speeds of
    800, 500 and 250 milliseconds a row; a piece holds its shade by number, so the theme switch
    recolours a board. Since decision 16 these hold for the fill: the falling piece is taken away
    when a fill starts, and after a fill `1` fills again from an empty well, shown empty first.
19. `portal`: when no way out is found from where you stand, the chamber starts again and the solve
    plays from the start; a chamber is no larger than the maze's board at its level.
20. A board's row is the text size times 1.35, rounded to a whole pixel.

In decision 1 of the text he approved, and left off this list until 2026-11-30:

21. A key pressed with Ctrl, Meta or Alt stays the browser's while a game is up, as Tab does.

Made after his approval, on 2026-11-30, from calls 8 and 20 (decision 13). He let both stand that
evening (decision 14):

22. `portal`: in the light theme, where the two portals' shades are 1.20 to 1, only the marks tell
    them apart; in the dark theme the shades do as well (decision 5).
23. Each square of a board is an inline block as high as its row, so lit cells leave no strip
    between rows (decision 2).

Made on 2026-11-30, while writing his answers on page 7 into decision 2. The page did not ask it. He
let it stand that evening (decision 14):

24. `maze`: a walker's trail is the same kind of lit square as the way out, which it becomes, so no
    line runs between them; a walker's head is a kind of its own, lit in the foreground colour as
    page 2 drew it (decision 2).

Made on the evening of 2026-11-30, while writing his answers of decision 14 into this document. He
was told of them in chat and has ruled on none:

25. The frame: `<name>: window too short` is every game's line and not `stack`'s alone, under the
    rules of the too-narrow line (decisions 1 and 14).
26. The frame: a window both too narrow and too short gets the too-narrow line. The smallest level
    is the one with the narrowest board, a game that is up is judged against the level being played,
    and the opening menu against every level (decisions 1 and 14).
27. `stack`: a game running when the room narrows under 34 columns drops `next` and plays on, and
    shows it again when the room is back (decisions 4 and 14). Superseded on 2026-12-13 by call 29:
    no board leaves `next` out (decision 16).

Made on 2026-12-01, while writing his pick of decision 15 into this document. He has not ruled on
it:

28. `stack`: after a solve, `next` is back when `2` starts a new game (decisions 4 and 15).

Made on 2026-12-13, while writing his answers of decision 16 into this document. He has not ruled on
them, but for call 30's player, which he picked as built on 2026-12-23 (decision 17):

29. `stack`: the narrow board, the well alone with no `next`, is dropped. A board too big for the
    room draws smaller, down to half the text size, and the board with `next` fits wherever the well
    alone did, so `next` shows beside the well in your own play at every size (decisions 1, 4 and
    16). Call 27 gives way to it.
30. `stack`: the fill's player scores each landing by aggregate height, holes and bumpiness,
    weighted -0.51, -0.36 and -0.18 after Yiyuan Lee, and takes the highest, looking at no piece
    after the one it places; a turn in the fill takes a tick of its own, as a column and a row do
    (decisions 4 and 16).
31. `stack`: a landing ends a held Down, so the next piece moves only on a fresh press, and Left,
    Right and Up still move and turn a piece while Down is held; when a game pauses or stops, the
    frame releases every key for it (decisions 1, 4 and 16).

## Measurements

Each is in the pages folder with the script that made it, unless its line says it has none.

- The font: 229 characters, no block or line-drawing character, arrows up and down only
  (`font_coverage.py`, `font-coverage.json`, read from the file's character table).
- The room on screen at sixteen window sizes, five of them with text at 200%
  (`screen-measurements.json`, read from the live site in Chrome; the reading was done in the
  browser and no script for it is kept). A character is 8.41 pixels wide at the site's 14 pixel
  text (`CHARACTER_PIXELS` in `build_page2.py`; the JSON does not hold it).
- Block characters leave seams. Lit cells leave none when each square is an inline block of a
  whole-pixel row, and leave a strip between rows with a line height alone (`shot-seams.png`, a
  screenshot with no script).
- The walker: over 400 mazes of 14 by 6 cells, a median 21% of its moves are backing up, a
  quarter of the mazes under 10% and a quarter over 30% (`maze_measures.py`,
  `maze-measures.json`). `check_maze.py` holds the maze and its searches to five known answers
  first.
- Random orders rarely fill a well. Of 300 orders dealt from shuffled bags of the seven shapes, 20
  could fill a well 6 by 6 exactly, 88 a well 8 by 6, and 84 a well 8 by 8; of 300 picked a piece at
  a time with no memory, which is how the game deals, 23, 50 and 59 could. The search that chose its
  pieces filled a well 12 by 12 in a median 127 steps over 200 tries, the slowest taking 167,321
  (`well_filling.py`, `well-filling.json`).
- With limits on the search: how often it started over on an empty well, and how often it could
  finish a board in play (`solver_limits.py`, `solver-limits.json`). With a limit of 20,000 steps,
  197 of 200 tries on an empty well finished inside it, half of them in 124 steps or fewer, and 3
  had to start over. Given three tries of 4,000 steps on boards with no gap on which exactly 6, 12,
  18 or 24 pieces had landed, it finished all 40 boards with 6 or 12 pieces down, 34 of 40 with 18
  down, and 25 of 40 with 24 down. `check_solver.py` holds the search to seven known answers, and
  both scripts run it before they measure.
- Those two are the record of the search that chose a solve's pieces, which decision 4 described
  until decision 16 dropped it, and of why the fill that took its place can end with gaps: random
  pieces seldom fill a well exactly. The main figures of decision 4's account of the search moved
  into them on 2026-12-13; the rest are in the files they name.
- Four shades always do for touching pieces never to match, by the four colour theorem; three did
  not do for the board on page 3 (`tones` in `well_drawing.py`).
- The shades against each other and against the screen in both themes: contrast, lightness and
  colour difference, read from the site's stylesheet (`shade_contrast.py`, `shade-contrast.json`).
- The page's chamber: 680 positions, 5 moves, under a tenth of a second in Chrome. Read off the
  page in a browser and typed into `build_page4.py`; no script checks it.
- The seven pages still come out of their scripts byte for byte (`check_pages.py`).
- Page 7's ratios are computed from the site's tokens by `build_page7.py`, which stops unless they
  are the figures decision 2 states. The foreground colour on the walls' colour, a button's mark as
  page 4 drew it, is 2.96 to 1 in the dark theme and 4.10 in the light (`shade-contrast.json`, arrow
  / foreground).

Not measured: how many positions a chamber with a cube has, how long either search takes in a
browser on a slow machine, and anything in a browser other than Chrome on one Mac.

## The pages

`docs/superpowers/brainstorm/2026-11-29-minigames/` holds the seven pages as he saw them, his
answers to each, his answers on the two forms of the evening of 2026-11-30
(`closing-form-1-answers.json` and `closing-form-2-answers.json`) and on a third the next morning
(`closing-form-3-answers.json`), his answers on page `stack-feedback-page-1` of 2026-12-11
(`stack-feedback-page-1-answers.json`, without the page) and on page `stack-fill-page-1` of
2026-12-23 (`stack-fill-page-1-answers.json`, without the page), the decisions log in the order
things were said, the scripts that drew the mockups and made the measurements, and a README saying
how to open a page again and how to check that the scripts still draw it. Some of the mockups move:
the three searches on page 2 and the solves of `stack` on page 3 replay, the three-key maze on page
3 and the maze's key bar and list on page 4 work by buttons, the real-time run on page 4 loops, and
the `portal` chamber on page 4 is played with the keys. Pages 1 to 4 start moving when they load
and have no pause. The playable chamber has no name for a screen reader, and the line under it that
answers your moves is not announced. Page 7 does not move. They are kept as he saw them, and the
README says so.

A reviewer read this document cold on 2026-11-29, as someone about to plan the build. Its five
questions were about a solve losing focus, `solve` with no level, what the terminal's menu does to a
game, the
shades, and the cube. The answers are in decisions 1, 4, 5 and 9, and the questions themselves are
in the decisions log.

## Related issues

- #32: this design, closed on 2026-11-30.
- #27: typed commands on phones, deferred, so the games are too.
- #28: the eggs beyond the shell, of which #32 is a child.
- #43: the build of the three games, in fifteen tickets, #44 to #58. It is a child of #28 too.
- #77 to #82: decision 16's build, filed under #43 on 2026-12-13. #76, the pull request of Issue #53,
  waits on them.
