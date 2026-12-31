# Decoy

One bank, one boat, 15 seconds, five getaway cars. You drive all of them, one after another, and every run you have already driven happens again around you.

Working title. Now at step 3: one complete job, "The Via Sette job". Early version, live at https://flwe.nl/decoy/

    npm install
    npm run dev      # play
    npm test         # the rules: can be won, can be lost, never by one car, repeats exactly
    npm run build    # one file: dist/index.html, opens by double-clicking
    npm run styles   # the four art styles from step 1

A push to `main` runs the tests and publishes the game (`.github/workflows/publish.yml`).

- `BRIEF.md`: what the game is, what is decided, what is open
- `src/core/`: the town, the cars, the rules and the computer player. No drawing, no clock, no random numbers, so a run always repeats exactly
- `src/view/`: how it looks, always drawn from recorded frames. `src/hud.ts`: everything written over it
- `src/score.ts`, `src/music.ts`, `src/audio.ts`: the music note by note, who plays when, and all other sound
- `src/main.ts`: the flow, from plan to film
- `styles/`: the art styles from step 1. Can go when step 3 is approved
- `test/live.mjs`: the built page with real key presses, mouse and a pretend gamepad. `test/open.mjs`: every way of opening the file. `test/shoot.mjs`: pictures

| | Keyboard | Gamepad | Mouse |
|---|---|---|---|
| Steer | A D or arrows | stick | point |
| Slide | Space | A, or RT | left button |
| Brake, then reverse | S | B or LT | right button |
| Drive the car once more | R | Y | click its number |
| Go on, skip | Enter or Space | A | |
| Pause and settings | Esc | Start | |

1 to 5 goes back to that car. M sound, L light, P frame rate.
