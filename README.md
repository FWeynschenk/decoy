# Decoy

One bank, one boat, 15 seconds, five getaway cars. You drive all of them, one after another, and every run you have already driven happens again around you.

Working title. The whole week can be played: seven nights, twelve jobs on seven tables, 40 matches, nine drivers and seven tricks. Every table has its own art and music. Every driver has a face, a car and an engine of their own. Early version; https://flwe.nl/decoy/ may be older than this code.

    npm install
    npm run dev      # play
    npm test         # the rules: can be won, can be lost, never by one car, repeats exactly; four jobs at a time
    npm run build    # one file: dist/index.html, opens by double-clicking

A push to `main` runs the tests and publishes the game (`.github/workflows/publish.yml`).

- `BRIEF.md`: what the game is, what is decided, what is open
- `src/core/`: the town, the cars, the rules and the computer player. No drawing, no clock, no random numbers, so a run always repeats exactly
- `src/view/`: how it looks, always drawn from recorded frames. `src/hud.ts`: everything written over it
- `src/view/props.ts`: the things on the four newest tables, and everything that moves by itself
- `src/instruments.ts`, `src/score.ts`, `src/music.ts`, `src/audio.ts`: the instruments, the music note by note, who plays when, and all other sound
- `src/main.ts`: the flow, from map to film
- `src/week.ts`: nights, matches, money, and what is saved
- `test/live.mjs`: the built page, in three parts: `hands` (keys, mouse, a pretend gamepad), `choices` (crew and shop), `weeks` (a whole week). `test/weeks.ts`: plays whole weeks without a screen and counts the matches, `node --experimental-strip-types test/weeks.ts <clumsiness> <first> <how many>`. `test/open.mjs`: every way of opening the file. `test/shoot.mjs`: pictures

| | Keyboard | Gamepad | Mouse |
|---|---|---|---|
| Steer | A D or arrows | stick | point |
| Slide | Space | A, or RT | left button |
| Brake, then reverse | S | B or LT | right button |
| Trick | E or Shift | X | wheel button |
| Choose who drives | Q E | LB RB | click the arrows |
| Drive the car once more | R | Y | click its number |
| The map, before a drive | Tab | Back | click "the map" |
| Look around the map | W A S D, X for all of it | stick, X for all of it | drag, wheel |
| Watch the run again | V | X | click |
| Go on, skip | Enter or Space | A | |
| Pause and settings | Esc | Start | |

The driving keys can be changed under Settings.

1 to 5 goes back to that car. M sound, L light, P frame rate.
