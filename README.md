# Decoy

One bank, one boat, 15 seconds, five getaway cars. You drive all of them, one after another, and every run you have already driven happens again around you.

Working title. Now at step 2: the driving. One toy car, one street on the crook's table, no goals.

    npm install
    npm run dev      # drive
    npm test         # the driving, and the rules of the job
    npm run build    # the same as one file: dist/index.html, opens by double-clicking
    npm run styles   # the four art styles from step 1

- `BRIEF.md`: what the game is, what is decided, what is open
- `src/core/`: the street, the car and the toys. No drawing, no clock, no random numbers, so a drive always repeats exactly
- `src/view/`: how it looks. `src/audio.ts`: how it sounds. `src/input.ts`: keyboard, gamepad and mouse
- `styles/`: the art styles. Stays until the first real job has taken over its rules (`styles/sim.ts`)
- `test/live-drive.mjs`: the built page with real key presses, mouse and a pretend gamepad. `test/open.mjs`: every way of opening the file. `test/shoot-drive.mjs`: pictures

| | Keyboard | Gamepad | Mouse |
|---|---|---|---|
| Steer | A D or arrows | stick | point |
| Slide | Space | A, or RT | left button |
| Brake, then reverse | S | B or LT | right button |

H handling, C camera, G gas, L light, M sound, R tidies the table, P frame rate, Esc gives the car back to the computer. T makes the gamepad stick point the way instead of turning the wheel.
