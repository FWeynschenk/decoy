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

## Rules in the sketch that work

- Police chase the nearest car, whether or not it has the money. That is what makes a decoy.
- Ramming takes out both cars, so opening a road always costs a driver.
- Money falls where its car was stopped, and any later car can pick it up.
- An earlier car plays back its recorded path. If it lives past the moment it was stopped, it drives itself to the exit.
- Police are simulated anew in every run. They react to the new car, so earlier runs can end differently.
- 15 seconds, five cars, a clock everyone shares.

The sketch's own demo player loses with three cars and wins with the fourth, using only these rules.

## Around it (a proposal, not decided)

- A crew robs its way through a city in a week. Every night you pick one of a few jobs of three to five minutes. A failed job ends the week.
- Money buys drivers, cars and tricks: oil slick, ramp truck, fake police car, a tunnel only you know. They should combine in surprising ways.
- The more you take, the more the police bring: roadblocks, helicopter, spikes.
- Finishing with fewer cars pays more.
- The film can be saved and shared.

## Known problems

- The first minute has to teach an unusual idea without a wall of text.
- Driving must feel great by itself before the trick starts. In the sketch it is only acceptable.
- From straight above, the cars look small and it reads as a small web game. A lower, closer camera is probably needed, but the player must still see enough of town to plan.
- It must always be clear which car is yours, which has the money, and why an earlier run now goes differently.
- *Does Not Commute* (2015) also layers your earlier drives. There you avoid them; here you work together with them. Keep that difference obvious.

## Look

The sketch borrows 1960s cut-paper film titles. That is a first idea and not a decision. Two styles are taken: Tektonika is a constructivist poster, Wendingen uses woodcut and other print techniques.

## Steps

1. Art style: four playable styles on one page (`styles/`). The owner wants to go on with **The plan** (toy cars on the crook's table), with real light. Not final until they have played the lit version.
2. Driving: one car, one street, until sliding around is fun.
3. One complete job at final quality.
4. The full game, after a plan.

## Learned while making the styles

- One good ram has to open the whole roadblock. When it took two, opening a road cost too much and the trick did not read.
- Everything on screen is drawn from the recording at a given time, so rewind, slow motion and split screen come for free. Keep that in the real game.
- The road each car has driven should stay visible, and so should the road an earlier car is about to drive. That is what lets you plan.
- A low camera behind the car looks best and hides the town, so it needs a map. A high slanted camera shows two to three crossings and needs none.
- Police cars must differ from the crew in more than colour, because every crew car already has its own.
- Light in The plan tells the story. The lamp is on while the crew plans and goes out when the clock starts; then headlights, police beacons and fires light the table. A crash strikes a match. When the job works, the lamp comes back on.
- Small lights go into one light map of the table that every material reads (`styles/looks/tablelight.ts`), and things that never move share one shadow caster. Do not add real lights per car.
- There are three kinds of light to choose from (key L): Lights out, Neon sign, Swinging lamp. They could become different nights or different jobs.

## Open

Art style, camera, title, setting and city, the shape of a whole playthrough, music.
