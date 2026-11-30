# Three terminal minigames: design

Date: 2026-11-29 · Issue #32 · Read against `origin/main` @ 554ba02

**Status: approved by Zack on 2026-11-29, on page 6 (`minigames-page-6`).**

Decided with Zack between 2026-11-27 and 2026-11-29, in chat and on five decision pages, and
approved by him on a sixth. His words are quoted. Where he ticked a row and typed nothing, the row
is quoted and called "option text". The calls that are Claude's are marked "Claude's call" and
listed again near the end. The pages, his answers and the measurements are in
`docs/superpowers/brainstorm/2026-11-29-minigames/` (see "The pages").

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
| Choosing a level | A menu on the first screen; a question at the prompt; only a word after the command | The menu, and the word skips it (picker, 2026-11-27) |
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

**The level.** Picked on 2026-11-27, option text: "Menu on the game's first screen (arrows +
Enter); `maze hard` skips it". The menu shows the game's name and `easy`, `medium`, `hard`. A
level whose board does not fit the window is dimmed, with no words, and the arrows pass over it.
A level word after the name skips the menu. If that level does not fit, the menu opens instead
(Claude's call). A word that is not a level or `solve` is ignored and the menu opens, so no usage
line is needed (Claude's call).

**`solve` after the name.** `maze solve`, `stack hard solve` and the like open the game already
solving, so "solves itself on command" is also true at the prompt (Claude's own addition, shown in
page 2's box, not corrected). With no level word, or with one that does not fit, the menu opens
first and the solve starts once a level is chosen (Claude's call). In `maze` it then opens the list
of searches.

**The whole screen.** Page 1, option text: "It takes the whole screen, and quitting puts
everything back. What vim, less and top do in a real terminal: the cards go while the game runs,
and on quitting the screen comes back exactly as it was, scroll position included. It is the same
terminal, not a window, so it keeps 'no window inside the terminal'." The title bar, the prompt
row and the footer stay where they are. The output between them is set aside, not removed, and
the board sits in the middle of that space (Claude's call).

**The keys.** While a game is up it has every key except Tab, which still moves focus off it, and
any key pressed with Ctrl, Meta or Alt, which stays the browser's (Claude's calls). The page never
traps the keyboard.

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

**The menu.** Opening it takes focus, so it pauses the game. Its theme switch changes the theme and
leaves the game paused under it. Everything else in it leaves the game. Choosing a section quits the
game and then types that section's command, as it does today. `help` and plain view each quit the
game first, so the output is back as it was, and then do what they do today. Plain view started by
find in page does the same. The cards a game sets aside stay findable, as a section off screen is
(`hidden="until-found"`, never `display: none`), because the brief keeps every word findable, so a
find in page can reach them and end a game. (Claude's calls.)

**Pausing.** When focus leaves the game (Tab, the menu opening), the game stops and the bar reads
`paused`. A click on the terminal puts focus back, as it does today, and the game goes on. What
stops is the game's own time: a piece falling in `stack` runs on a timer of the game's, which can
stop. A solve is different. It runs on the terminal's clock, which has no pause and is not given
one, so a solve that loses focus jumps to its end first, as it does for any key or click, and the
bar then reads `paused` over the solved board (Claude's call).

**Fitting.** A game never scrolls and never shows part of a board. If no level fits, the command
prints `<name>: window too narrow`, the line a drawing already prints, and no game starts. If the
window shrinks under a running game, the board gives way to that line and the game is paused until
it fits again (Claude's call).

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
cells leave none when a row is a whole number of pixels high, so a board's row is the text size
times 1.35, rounded to a whole pixel (Claude's call). No font file is added.

Colours are the brief's tokens, so the light theme gains none:

| What | Token | Dark | Light |
| --- | --- | --- | --- |
| Walls, the well's edge, marks | arrow | `#07a007` | `#858585` |
| The way out, a walker's trail | primary | `#00ff00` | `#333333` |
| The player | foreground, with the screen's colour for its character | `#b3ffb3` | `#262626` |

Walls are not in the border colour: `#004d00` measures 1.84 to 1 on the dark screen, under the
3.0 the brief asks of an edge that means something (Claude's call, shown in page 2's box; that
page said 1.94, which is the figure against the card colour).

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
- **walker** (depth-first search). One lit square walks, taking a turn at random, with its trail
  lit behind it. At a dead end it backs up and the squares it leaves turn to `··`. At the exit,
  what is still lit is the way out.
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
that leaves no gap under the piece.

**The well.** Twelve squares wide and twelve tall, one size everywhere: a square, where the
Tetris field is ten wide and twenty tall. With `next` beside it that is 34 columns by 12 rows,
which fits the narrowest window and a 1280 by 800 window with text at 200%. Its left, right and
bottom edges are a line in the arrows' colour. (Claude's calls, shown in page 3's box.)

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
that hold those two numbers read as one. The brief says "Don't add colour to the light theme,
because he chose it as it is", so the light theme is left as it is (Claude's call; page 6 drew it
and the other way, and he approved the design as written, decision 11).

**Playing.** A piece appears at the top in the middle and falls a row a tick. Left and right move
it, Up turns it a quarter turn if the turned piece fits where it is, Down drops it to where it
lands. It lands when it cannot fall on the next tick. A full row clears and the rows above move
down. The next piece shows beside the well under `next`, and each piece is picked at random. The
game ends when a new piece has no room to appear: the board rests, and nothing fills the well.
(Claude's calls; the keys and `next` were in page 3's box.)

**Levels** change how fast a piece falls and nothing else (Claude's call, shown in page 3's box):
800, 500 and 250 milliseconds a row as first values, his to set by feel.

**The solve.** `1` starts it. Page 3, option text: "The same, with each spot marked before the
piece falls", and "The solver finishes your board when it can, and empties the well when it
cannot."

- *Which pieces.* The solver chooses each piece. With pieces arriving in a random order a perfect
  board is usually out of reach: of 300 random orders, 20 could fill a well 6 by 6 exactly, 88 a
  well 8 by 6, and 84 a well 8 by 8.
- *The search.* A piece may only land flush: every column it covers meets the stack with no gap
  under it, since a gap under a piece can never be filled once lines stay. The search always
  fills the lowest, leftmost open square. It tries each shape, turn and column that lands flush
  and covers that square, the shape used least so far first, and backs up when a choice cannot be
  finished. It has a limit of steps, and starts over with a fresh random order when it passes it.
  With a limit of 20,000 steps, 197 of 200 tries on an empty well finished inside it, half of them
  in 124 steps or fewer, and 3 had to start over.
- *Your board.* When `1` is pressed the falling piece is taken away. If no open square has a
  filled one above it, the search runs from your board. The open squares always divide by four in
  a well twelve wide. If your board has a gap under a piece, or the search gives up, the well
  empties and the solve builds from the floor. The fuller the well, the more often that happens:
  given three tries of 4,000 steps, the search finished all 40 boards tried with 6 or 12 pieces
  down, 33 of 40 with 18 down, and 21 of 40 with 24 down. (Claude's calls on the details.)
- *What plays.* For each piece: its landing squares show `··` for three ticks, then the piece
  falls straight down from the top into them. The tick starts at 80 milliseconds a row and
  shrinks by 0.88 with every piece, down to 6. No line clears. It ends on the full well. In the
  mockup the 36 pieces of a whole well take about 8 seconds.
- *Shades.* The solver knows where every piece will land, so before anything falls it gives each
  piece a shade that no piece touching it has. Two pieces touch when a square of one shares a side
  with a square of the other. From an empty well four shades are always enough. Finishing your
  board, in page 4's words, "it does the same around your pieces as far as four shades allow": your
  pieces keep their shades, the solver's own never match each other, and one of them matches one of
  yours only when no shade is left for it.

**After a solve** the board rests. `1` solves again from an empty well, `2` starts a new game,
`3` quits (Claude's call).

### 5. `portal`

His words, 2026-11-29: "It's more like the 2D flash version", with a link to Portal: The Flash
Version. That page shows a whole test chamber side on, on one screen: walk and jump, aim with the
mouse, place two portals, with cubes on buttons and a door for the way out.

**How it plays.** Page 4, option text: "A square at a time. Each press is one move, and falls
and flights play out by themselves: you fly out of a portal as far as you fell into the other. It
is a puzzle you think through, with no timing to get right". The row said the rules were Claude's,
made for the page, and he played them there. They are the script at the foot of
`pages/minigames-page-4.html`, and the build keeps them:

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
  a ceiling portal you keep falling. Out of a floor portal you rise and then step aside.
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

**How it is drawn.** Side on, in lit cells: walls in the arrows' colour; you as `@>`, `<@`, `@^`
or `@v`; the two portals as `()` and `[]` on two different shades, since there is no blue and
yellow here; the exit as `>>`; the cube as `##`; a button as `__`; a door as `||`. (As drawn on
page 4; Claude's calls.)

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
| Words after a command | `easy`, `medium`, `hard`, `solve` |
| Opening menu | the game's name, `easy`, `medium`, `hard` |
| Opening menu, key bar | `↑↓ choose   enter start   esc quit` |
| Over the board | the name and the level, as `maze   medium` |
| When the keyboard leaves the game | `paused` |
| Window too small for any level | `maze: window too narrow` |
| After quitting | nothing |
| `maze`, key bar | `←↑↓→ move   1 solve   2 new maze   3 quit` |
| `maze`, after `1` | `solve with`, `flood`, `walker`, `dead ends` |
| `maze`, after `1`, key bar | `↑↓ choose   enter watch   esc back` |
| `maze`, walking out or a solve ending | nothing |
| `stack`, key bar | `←→ move   ↑ turn   ↓ drop   1 solve   2 new game   3 quit` |
| `stack`, beside the well | `next` |
| `stack`, the well filling to the top or a solve ending | nothing |
| `portal`, key bar | `←→ walk   ↑↓ look   z x portals   1 solve   2 restart   3 quit` |
| `portal`, reaching the exit or a solve ending | nothing |
| `ls /usr/games` | `maze`, `portal`, `stack`, listed with the eggs |
| `hint` | `Try: maze`, the line it already prints |
| `references.txt`, for `portal` | `Portal (video game): portal` |
| `references.txt`, for `maze` | nothing: it comes from no work |
| `references.txt`, for `stack` | `Tetris (video game): stack` |

The last row is his pick on page 5, where no recommendation was given. The check that every egg
is in `references.txt` gets a named exception for `maze`.

### 7. Tetris and Portal: what Zack decided, with what in front of him

Page 3 quoted Loeb & Loeb's summary of Tetris Holding, LLC v. Xio Interactive, Inc. (D.N.J. 2012),
https://www.loeb.com/en/insights/publications/2012/06/tetris-holding-llc-v-xio-interactive-inc,
and said that Claude is not a lawyer. In that summary the idea of the game is not protected, and
the court protected, among other things, "the Tetris design, movement, playing field dimensions,
display of 'garbage lines,' appearance of 'ghost' pieces, color changes and automatic fill-in of
the game board at the end of the game", with "four square blocks, each block visually delineated,
attached together to form seven different shapes" among what Tetris said was copied.

With that in front of him he chose the seven shapes, every square marked off, a mark where a piece
will land during the solve, and a board that fills when asked. He was told the sum of those picks
on 2026-11-29. What the game does not share: one colour family where Tetris's pieces are vivid, a
well twelve by twelve, nothing changing as a piece lands, no rows pushed up from below, nothing
filling the well when a game ends, and its name. The command is `stack` (his pick), and
`references.txt` names Tetris as where it comes from (his pick).

The third command is `portal` (his pick on page 4 of the row that said it "is also the title of
Valve's game, and this would be a game made to play like it"). Nothing else of Valve's or of the
Flash version is used: no chamber, drawing, character, place or line.

### 8. Accessibility

- The board is `aria-hidden`, as the prompt and the drawings are. The key bar is ordinary text
  outside any hidden element, so the way to quit is always readable. The prompt row is hidden from
  screen readers today, so the bar is an element of its own shown in that row's place (decision 12).
  Nothing is announced, because an announcement would be a line nobody approved. A visitor using a
  screen reader can start a game and leave it but cannot play it. (Claude's call.)
- Tab always leaves the game, and the game pauses rather than running unseen.
- Reduced motion gets the plain flow, which has no prompt and so no game.
- Every wall, edge and piece is a token that measures at least 3.0 to 1 on the screen in both
  themes.

### 9. Checks

Unit (Vitest):

- `maze`: with a fixed seed the carver gives the same maze; every maze has one route between any
  two squares; each level's board is the size in the table; the three searches end on the same
  path; a search started from any square reaches the exit.
- `stack`: a landing is refused when it would leave a gap; the search fills an empty well and every
  piece of its answer lands flush; it starts over past its limit; it finishes a board with no gaps
  under its pieces and empties one that has a gap; from an empty well no two touching pieces of a
  solve share a shade, and finishing a board no two of the solver's own do; a full row clears in
  play and not in a solve.
- `portal`: each rule above has a case; the solver's answer, played through the rules, ends on the
  exit; every chamber is solved from its start within the limit, so none can ship unsolvable.
- The frame: a level that does not fit is passed over; with none fitting the command prints the
  too-narrow line; `solve` with no level opens the menu and the solve starts once a level is chosen;
  the words are the table in decision 6, word for word, with no em dash or en dash.

The frame alone, in jsdom, driven through a stand-in for the engine as the shell's checks are: the
opening menu and its dimmed levels; `solve` with and without a level; which keys the frame takes and
which it leaves; `paused`, and a solve that loses focus being at its end; the too-narrow line when
the room shrinks; quitting printing nothing.

Browser (Playwright), which is where anything that needs the engine is checked, since the engine
cannot start in jsdom (decision 12): a game's name starts it; the arrows reach the game and not the
scroll; a wheel does nothing; Tab moves focus and the bar reads `paused`; the theme switch leaves a
game paused; a section, `help` and plain view from the menu each quit the game first, and so does
find in page reaching a card set aside; `3` and Escape bring back the prompt; after quitting, the
output and the scroll position are what they were; the easy board is whole at 360 wide, and at 200%
text in a 1280 by 800 window; at 360 wide with 200% text the command prints the too-narrow line; a
solve ends on the solved board and a key jumps to it; plain view has no game; every existing check
stays green.

Zack's hands, as with the terminal and the shell: no game's pull request merges until he has
played it, and for `portal` until he has approved each chamber.

### 10. Documents to change in each build's pull request

- `projects/resume/README.md`, "The terminal": the games, the frame, and how to add a chamber.
- `projects/resume/DESIGN.md`: a "Games" part under "The terminal direction", the amendment to who
  owns the keys while a game is up, and the words of decision 6 under "New copy".
- Root `CLAUDE.md`: one bullet under the resume site.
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
keeps it outside any hidden element, but that row is `aria-hidden` today (`components/Prompt.tsx`),
so the bar is an element of its own shown in the row's place.

The rest was unsaid. Each line is Claude's call and stands unless Zack overrules it. From the
drafter:

- The opening menu opens with `medium` chosen, as the stills drew it, or `easy` where medium does
  not fit.
- `3` quits from the opening menu and from the maze's list of searches too, though neither bar shows
  it.
- A bar that drops its words keeps its keys in their order, three spaces apart.
- While a window is too small for a game that is up, the bar reads `paused`. Focus coming back by
  any route, not only a click, lets a paused game go on. While the menu is open the game takes no
  key, so the menu's own Escape only closes the menu.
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
  reading `paused`, and it goes on when both are true again, its own timers taking up where they
  stopped. Held because its window is too small, it still has the keyboard, and then only `3` and
  Escape do anything: they quit.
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
- A section chosen from the menu while a game's typed name is still being echoed wins, and the game
  does not start.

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

He approved the document with these in it and overruled none (decision 11). The first group he had
seen in a page's box and left alone. The second he first saw in this document and on page 6. The
calls made after his approval are in decision 12.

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
   the well when a game ends.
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
13. A level word that does not fit opens the menu; an unknown word is ignored; what follows `&&` is
    dropped; `solve` with no level opens the menu, and the solve starts once a level is chosen.
14. A window that shrinks under a game pauses it behind the too-narrow line.
15. The key or click that skips a solve does nothing else. A solve does not pause: one that loses
    focus jumps to its end, and only a game's own time stops.
16. The menu: its theme switch leaves a game paused; a section, `help` and plain view each quit it
    first, and so does a find in page that reaches a card set aside.
17. `maze`: after walking out a search runs from the start; the list of searches takes the board's
    place.
18. `stack`: a piece appears at the top in the middle; a turn that does not fit does not happen;
    each piece is picked at random; no speeding up within a game; the falling piece is taken away
    when a solve starts; after a solve, `1` solves again from an empty well; the first speeds of
    800, 500 and 250 milliseconds a row; a piece holds its shade by number, so the theme switch
    recolours a board.
19. `portal`: when no way out is found from where you stand, the chamber starts again and the solve
    plays from the start; a chamber is no larger than the maze's board at its level.
20. A board's row is the text size times 1.35, rounded to a whole pixel.

## Measurements

All in the pages folder, with the scripts that made them.

- The font: 229 characters, no block or line-drawing character, arrows up and down only
  (`font-coverage.json`, read from the file's character table).
- The room on screen at sixteen window sizes, five of them with text at 200%
  (`screen-measurements.json`, read from the live site in Chrome). A character is 8.41 pixels wide
  at the site's 14 pixel text.
- Block characters leave gaps and lit cells do not (`shot-seams.png`).
- The walker: over 400 mazes of 14 by 6 cells, a median 21% of its moves are backing up.
- Random orders rarely fill a well, and the search that chooses its pieces fills a well 12 by 12 in
  a median 127 steps over 200 tries, the slowest taking 167,321 (`falling_pieces.py`).
- With limits on the search: how often it starts over on an empty well, and how often it can finish
  a board someone was playing (`solver_limits.py`, `solver-limits.json`).
- A full well 12 by 12 needs four shades for touching pieces never to match; three did not do for
  the board on page 3.
- The shades against each other and against the screen in both themes: contrast, lightness and
  colour difference, read from the site's stylesheet (`shade_contrast.py`, `shade-contrast.json`).
- The page's chamber: 680 positions, 5 moves, under a tenth of a second in Chrome.

Not measured: how many positions a chamber with a cube has, how long either search takes in a
browser on a slow machine, and anything in a browser other than Chrome on one Mac.

## The pages

`docs/superpowers/brainstorm/2026-11-29-minigames/` holds the six pages as he saw them, his answers
to each, the decisions log in the order things were said, the scripts that drew the mockups and made
the measurements, and a README saying how to open a page again. Three of the mockups move: the
maze's key bar and list on page 4 work by buttons, the solve of `stack` on page 3 replays, and the
`portal` chamber on page 4 is played with the keys.

A reviewer read this document cold on 2026-11-29, as someone about to plan the build. Its five
questions were about a solve losing focus, `solve` with no level, what the menu does to a game, the
shades, and the cube. The answers are in decisions 1, 4, 5 and 9, and the questions themselves are
in the decisions log.

## Related issues

- #32: this design.
- #27: typed commands on phones, deferred, so the games are too.
- #28: the eggs beyond the shell, of which #32 is a child.
