# Decoy: brief

## What it has to be

A game good enough to sell, with an art style of its own that people remember. PC first (gamepad, keyboard, mouse); it runs in a browser during development. Cool and stylish, like being the star of a crime film, and hard to put down. Quick: a run lasts seconds and a retry is instant.

The owner has thirteen earlier browser games and calls them "fine, not great". They mostly put many systems around an ordinary core action and laid a style over regular 3D. Do the opposite: one trick that is superb, and a look that belongs to it. Do not copy how those games are built.

## The trick

1. Car 1 has the money. It races for the boat, the police have blocked the bridges, and it is caught or crashes.
2. The clock goes back to zero. Car 1 drives again by itself, exactly as it was driven. The player is now in car 2.
3. Car 2 rams a roadblock (both cars are wrecked, the road is open), or lures a police car away.
4. Car 1 arrives where it was stopped, nobody stops it, and it drives on.
5. The money reaches the boat, and the player sees the film: every car at once, in one chase they directed themselves.

## Rules that work

- Police chase the nearest car, whether or not it has the money. That is what makes a decoy.
- Ramming takes out both cars, so opening a road always costs a driver.
- Money falls where its car was stopped, and any later car can pick it up.
- An earlier car plays back its recorded path. If it lives past the moment it was stopped, it drives itself to the exit.
- Police are simulated anew in every run. They react to the new car, so earlier runs can end differently.
- 15 seconds, five cars, a clock everyone shares.

- The clock waits until the player touches the controls.
- The money is split between the cars used, so fewer cars means a bigger share.

The real rules are in `src/core/job.ts`.

## The full game (decided)

**One week, seven nights, one box of 40 matches.** Every drive burns a match, because the clock is one. Matches saved tonight are extra tries later. When the box is empty, the week is over. There is an option for endless matches, and the game saves after every drive.

- Each night you pick one of two or three jobs, choose who drives, and rob the place. Every table has its own river.
- Fewer cars leave more money. Money buys drivers and tricks, never "5% faster".
- Drivers handle differently, and most have one trick. Tricks should combine: car 2 leaves a ramp, and car 1 flies over it.
- Menus lie on the table: the map, photos of the crew, the matchbox.
- The drivers are painted wooden pegs, as if from a board game, photographed with their own car (`src/view/people.ts`). Each has a face, an engine sound and a last word when the job is won or lost.
- The cars are die-cast toys. Every car can be told apart from above by its own things: a ramp on the roof, logs, a coffee pot, an open top.
- Every table has things that live: the stopwatch on the map runs the 15 seconds, the radio in the bar and the bulb on the workbench follow the music, coffee steams. All of it follows the clock or the beat, so rewind and film need nothing extra.
- Later: unlocks through clever wins, about nine more jobs and three more drivers.
- Left out: online play, long story scenes, driving around without a job.

Order: **three nights first** (done), then **the whole week with rough tables** (done and live), then **final quality everywhere** (done: seven tables, all the music and nine drivers; live), then **extra modes** (built, see below).

### The three nights, as built

- 24 matches. Night 1 is the Via Sette job with a fixed crew, to teach the idea. Nights 2 and 3 offer the bar or the workbench.
- A job leaves its loot minus 10 (thousand) for every car used. Loot is 70, 80 and 100.
- Tricks: Nonna's ramp 20, the Professor's coffee 20, Pip on two wheels 30, the Sergeant (a sixth driver with a siren) 30. Each works once per run.
- Restarting a car within its first second costs nothing.
- Each table has its own light and its own song. The rules are in `src/week.ts`, `src/core/crew.ts` and `src/core/tables.ts`.

### The whole week, as built

- 40 matches for seven nights: via; cafe1 or bench1; kitchen1 or felt1; cafe2 or piano1; bench2 or kitchen2; felt2 or piano2; desk. Eight more matches cost 20.
- Four new tables, each with its own river: an Italian kitchen (spaghetti), a casino (feather boa), a grand piano (the strings), the police chief's desk (the phone cord).
- Drawing pins puncture the first car over them, once; a flat car is slow and cannot make a jump. The helicopter sends police cars near it after whoever is in its light. The inspector follows no decoy and waits where the money was stopped last time.
- New drivers: Lola throws the money 40, Uncle Boris rolls a firecracker 40, Otto's truck goes through a roadblock but cannot carry the money through it 50.
- Loot goes from 70 on the first night to 200 on the last. The rules are in `src/core/later.ts`, `src/core/job.ts` and `src/week.ts`.
- Each of the four new tables has its own band and song, its own things, and something that moves with the job or the music: the sauce simmers, the roulette wheel spins with the clock, the piano keys play the tune while the metronome keeps time, the typewriter types the drum part and the phone rings.
- What moves on a table is worked out from the clock or the beat (`onBeat` in `src/view/props.ts`), never remembered, so it also runs backwards in a rewind.
- Opened as a file, a browser can hand out an old save right after a reload. The title therefore keeps looking for the save.

## Known problems

- The first minute has to teach an unusual idea without a wall of text.
- Driving must feel great by itself before the trick starts.
- From straight above, the cars look small and it reads as a small web game. A lower, closer camera is probably needed, but the player must still see enough of town to plan.
- It must always be clear which car is yours, which has the money, and why an earlier run now goes differently.
- *Does Not Commute* (2015) also layers your earlier drives. There you avoid them; here you work together with them. Keep that difference obvious.

## Look (decided)

**The plan.** The town is a crook's table: toy cars on a hand-drawn map, among matchboxes, cigarette packs, books and a coffee cup, with a necktie for a river. Every route is a crayon line. The lamp is on while the crew plans and goes out when the clock starts; then headlights, police beacons and burning wrecks light the table.

It explains the trick by itself: a crook goes over the plan again and again, so of course the runs repeat.

## Steps

1. Art style: done. The owner chose The plan, with light.
2. Driving: done, then rebuilt after the owner had played the whole week (see below). Camera over the table and gas by itself are the defaults.
3. One complete job at final quality: done.
4. The full game: plan approved. The first three nights are built and live on flwe.nl/decoy/ since 31 December 2026, at the owner's request. Newer work stays on its own branch until the owner says it can go live. The whole week followed on the same day, also at the owner's request.

## Learned while making the driving

- The owner played the whole week and found corners hard, too much spin, and the cars a little too fast. The first handling needed 23 units to turn in streets 14 wide, and a slide went on for as long as you steered. Now:
  - Steering sets the path of the car, not its spin. A full turn eases off the gas by itself.
  - The tail only comes out while the slide button is down, and lines up again by itself when you let go.
  - A slide turns as tightly as steering alone, but at a higher speed (31 against 25), so it stays worth doing.
  - Walls push the car along instead of spinning it. A wreck in the way is shoved aside.
  - Top speed went down by about 12%, and that was too slow: in town the cars lost 15%, mostly in the corners and after them. Since 1 January 2027 they pull away in 0.8 seconds instead of 1.25, take corners at 23 to 25 instead of 18 to 20, and are 18% quicker through town. The police went up with them. Corners by steering alone are as tight as before.
- The engine was grating: the gas is down nearly all the time, so it was always at its loudest and sharpest. Now it is lower and warmer, and it steps back at a steady speed. Judge engine sounds over a real drive, not at one speed.
- `RIDE` in `src/week.ts` goes up whenever the cars drive differently. A job that was begun before then starts again and gets its matches back.
- With gas by itself, a car that hits a corner must free itself. It turns on the spot to the open side after 0.2 seconds; before that it could stand still for eleven.
- Loose things on the table make driving without a goal worth it: dominoes, sugar, beans, a ruler to jump.

## Between the runs

The owner wanted more control between the action: to see the map before taking car 1, and a moment to decide after every car. So:

- A job opens on the map: the whole table with the lamp on, with the roadblocks, patrols, pins, the boat and the starting places marked. Looking around is free and nothing starts until the player takes the wheel. Tab brings the map back before every car.
- After every car the game stops on a card. It says whether the run helped and what stops the money now. Then: on to the next car, this car again, or watch it back. Only driving burns a match.
- The next car is always the first button, so somebody in a hurry presses one key. The card ignores keys for 0.6 seconds, because people are still hitting the slide button when a run ends.
- A job that was left halfway comes back on that card.

## Outside the week

- **Doing better:** after a win the paper offers the same job again with one car fewer. In the week that puts the night and its money back; the matches stay burned.
- **Single jobs:** every job from a night the player has reached, with all drivers and tricks and endless matches. Three stamps each: for winning, and two more for small crews (`FEW` in `src/week.ts`). `test/few.test.ts` proves that every third stamp can be earned.
- **Job of the day:** the same job and the same five drivers for everybody on that date, all tricks, 12 matches. The result can be copied as text. No server and no ranking.
- **The film as a video:** the film plays once more and is recorded with its sound, black bars and the name (`src/video.ts`). MP4 where the browser can, otherwise WebM.
- **Settings:** sound and music apart, own keys, numbers over the cars for players who cannot tell the colours apart.
- Letters on menu buttons must not be W, A, S or D: those move the choice.

## Learned while making the styles

- One good ram has to open the whole roadblock. When it took two, opening a road cost too much and the trick did not read.
- Everything on screen is drawn from the recording at a given time, so rewind, slow motion and split screen come for free. Keep that in the real game.
- The road each car has driven should stay visible, and so should the road an earlier car is about to drive. That is what lets you plan.
- A low camera behind the car looks best and hides the town, so it needs a map. A high slanted camera shows two to three crossings and needs none.
- Police cars must differ from the crew in more than colour, because every crew car already has its own.
- Light in The plan tells the story. The lamp is on while the crew plans and goes out when the clock starts; then headlights, police beacons and fires light the table. A crash strikes a match. When the job works, the lamp comes back on.
- Small lights go into one light map of the table that every material reads (`src/view/light.ts`), and things that never move share one shadow caster. Do not add real lights per car.
- There are three kinds of light to choose from (key L): Lights out, Neon sign, Swinging lamp. Now every table has its own.

## Learned while making the first job

- Every way across the river must be blocked. With the jump open, one car did the job alone and there was no trick.
- When a car drives on by itself it must take the jump it was lined up for. That is the best moment in town.
- The music is exactly as long as a job, 15 seconds. Every car brings an instrument and takes it along when it is stopped.
- Film shots last whole beats, so every cut falls on the music.

## Learned while making the three nights

- What the player did is saved as steering and pedals, not as places, and driven again when the game is loaded. Steering is rounded before it is used, so the saved run is exactly the run.
- A roadblock is two cars with a gap that is only wide enough on two wheels.
- The last jobs may punish the obvious road, as long as another road works without tricks.
- An empty-handed car cannot board the boat in the first five seconds, or a start near the boat ends the run at once.
- On a pale table the car lights must be weaker, or everything near a roadblock turns white.

## Learned while making the whole week

- A driver who reads the notes must be told the first cause. "You fell in the river" was useless when flat tyres were why.
- Every road must work for somebody who follows the notes. The jump on the desk was too short for its run-up and quietly ended half of all weeks.
- What costs matches is roadblocks, pins and head-on patrols, not how early the patrols wake.

## Open

Is 40 the right number of matches for a person? So far only the computer player has been counted, see `test/weeks.ts`: it finishes 12 of 24 weeks, 5 of 12 when fairly careful and 7 of 12 when clumsier, so luck still weighs more than care. Also open: the title, nine more jobs, about three more drivers, and how the week ends.
