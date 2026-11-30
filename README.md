# Marquoir Basket

Basketball scoreboard + game clock + 24-second shot clock, in **a single file** (`marquoir.html`).
Runs offline on Windows and Mac with Chrome or Edge. Nothing to install.

## Getting started
1. Copy `marquoir.html` onto the laptop (USB stick, download…).
2. Open it with **Chrome** or **Edge** (right-click → Open with).
3. Click **📺 Ouvrir le marquoir** (allow pop-ups if the browser asks).
   Drag the window onto the TV / projector / LED screen and **double-click** it for full screen.
   On Windows: `Win` + `Shift` + `→` sends the window to the next screen.
4. If you have extra screens: **⏱ Écran 24 s n°1 / n°2** for the shot clocks.
5. **⚙ Réglages / équipes**: preset (seniors, youth, mini), team names, colours and **logos**, players (`4 Dupont`, one per line).
   The players appear in two columns (number + fouls) on either side of the scoreboard, like FIBA scoreboards.

Keep the table window open: it runs the clocks. The game is saved continuously;
after a crash, reopen the file and the game picks up where it left off (clocks stopped).

## Keyboard
| Key | Action |
|---|---|
| Space | start / stop the game clock (the 24 follows) |
| V / B | shot clock 24 / 14 |
| N | 24 on its own on/off |
| A Z E / Q | home +1 +2 +3 / −1 |
| I O P / M | away +1 +2 +3 / −1 |
| ← → | possession arrow |
| H | horn |
| Ctrl+Z | undo |

Player fouls: click = +1 (also counts as a team foul), right-click = −1.
Exclusion at the 5th foul, team penalty from the 4th team foul (adjustable).

## Rules built in (FIBA, adjustable)
- 4 × 10 min, 5-min overtimes, tenths of a second under 1 min, horn at the end of each period.
- 24 / 14 s, tenths under 5 s, automatically switched off when less game time remains than shot-clock time.
- Timeouts: 2 in the 1st half, 3 in the 2nd (max 2 in the last 2 min), 1 per overtime; 60 s with a signal at 50 s.
- Team fouls per period (overtime = continuation of the 4th period).
- Game clock stopped automatically after a basket in the last 2 minutes (option).
- Breaks of 2 min / 15 min shown on the scoreboard.
- "Fill the whole screen" mode for LED screens with an unusual format.
