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
- Later: the police add drawing pins, a helicopter and an inspector who remembers where you drove. Unlocks through clever wins, a daily job, single jobs with fewer cars, saving the film as a video.
- Left out: online play, long story scenes, driving around without a job.

Order: **three nights first** (built, waiting for the owner to play), then the whole week with rough tables, then final quality everywhere, then extra modes.

### The three nights, as built

- 24 matches. Night 1 is the Via Sette job with a fixed crew, to teach the idea. Nights 2 and 3 offer the bar or the workbench.
- A job leaves its loot minus 10 (thousand) for every car used. Loot is 70, 80 and 100.
- Tricks: Nonna's ramp 20, the Professor's coffee 20, Pip on two wheels 30, the Sergeant (a sixth driver with a siren) 30. Each works once per run.
- Restarting a car within its first second costs nothing.
- Each table has its own light and its own song. The rules are in `src/week.ts`, `src/core/crew.ts` and `src/core/tables.ts`.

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
2. Driving: done. The owner chose Loose handling. Camera over the table and gas by itself are the defaults.
3. One complete job at final quality: done, live on flwe.nl/decoy/ at the owner's request. Newer work stays on its own branch until the owner says it can go live.
4. The full game: plan approved. The first three nights are built and wait for the owner to play them.

## Learned while making the driving

- In a slide, steering sets how far the tail hangs out, not how fast the car turns. That makes a slide something you hold. Without it, flicking from side to side spun the car.
- A slide gives back most of the speed it costs. A slide that brakes is never worth doing.
- With gas by itself, a car that hits a corner must free itself. It turns on the spot to the open side after 0.2 seconds; before that it could stand still for eleven.
- Loose things on the table make driving without a goal worth it: dominoes, sugar, beans, a ruler to jump.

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

## Open

Is 24 (and later 40) the right number of matches for a person? So far only the computer player has been counted: a careful one finishes the three nights 7 times out of 9, a very careless one 4 out of 9. Also open: the title, the other four tables, and how the week ends.
