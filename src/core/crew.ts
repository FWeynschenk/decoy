// Who drives. Everybody handles a little differently, and four of them can learn one trick.
import { COP, LOOSE, type Tune } from './car.ts';

export type Kind = 'coupe' | 'sedan' | 'van' | 'mini' | 'muscle' | 'police' | 'truck' | 'roadster' | 'wagon';
export type TrickId = 'ramp' | 'thin' | 'coffee' | 'siren' | 'throw' | 'plow' | 'bang';
export interface Driver { name: string; kind: Kind; /** paint and crayon */ color: string; wax: string; line: string; /** when they bring the money home, and when it goes wrong */ won: string; lost: string; tune: Tune; trick?: TrickId; /** not in the crew until somebody pays */ hired?: boolean }
export const DRIVERS: Driver[] = [
  { name: 'Rosa', kind: 'coupe', color: '#d8281c', wax: '#c4241a', line: 'Slides like butter.', won: 'I never even changed gear.', lost: 'Somebody put a wall there.', tune: LOOSE },
  { name: 'Duke', kind: 'muscle', color: '#2467b8', wax: '#1f56a0', line: 'Fast. Hates corners.', won: 'Please say you saw that.', lost: 'The car did that. Not me.', tune: { ...LOOSE, top: 36.5, gas: 27, rear: .8, angle: .9, nose: .95 } },
  { name: 'Nonna', kind: 'van', color: '#e9a514', wax: '#d98a00', line: 'Slow, and never lifts her foot.', won: 'Slow, he said. Ha.', lost: 'Walls used to be further apart.', tune: { ...LOOSE, top: 32, gas: 25, grip: 58, angle: .72, hold: .85 }, trick: 'ramp' },
  { name: 'Pip', kind: 'mini', color: '#2c8a4b', wax: '#1f7a3f', line: 'Turns on a coin.', won: 'Nobody asked for my licence!', lost: 'I can hardly see over the wheel.', tune: { ...LOOSE, top: 33, gas: 28, grip: 58, hands: 13, nose: 1.12 }, trick: 'thin' },
  { name: 'The Professor', kind: 'sedan', color: '#e6e0d0', wax: '#6b3f86', line: 'Steady hands, hot coffee.', won: 'Exactly as calculated. Nearly.', lost: 'I spilled nothing. That is what counts.', tune: { ...LOOSE, grip: 60, rear: .88, angle: .7, hold: .7 }, trick: 'coffee' },
  { name: 'The Sergeant', kind: 'police', color: '#1fa3a6', wax: '#137a80', line: 'Not a real policeman.', won: 'I let myself off with a warning.', lost: 'I should like to report a theft.', tune: { ...LOOSE, top: 33.5, grip: 58, rear: .88 }, trick: 'siren', hired: true },
  { name: 'Lola', kind: 'roadster', color: '#e0558f', wax: '#cf3f7c', line: 'Used to pitch for Havana.', won: 'And the crowd goes wild.', lost: 'I throw, darling. You catch.', tune: { ...LOOSE, top: 35, gas: 26, rear: .82, angle: .86 }, trick: 'throw', hired: true },
  { name: 'Otto', kind: 'truck', color: '#7b4b2a', wax: '#6a3d1e', line: 'Does not go around things.', won: 'There was something in the way. Was.', lost: 'Hm.', tune: { ...LOOSE, top: 31.5, gas: 27, grip: 58, angle: .66, hold: .7, nose: .94 }, trick: 'plow', hired: true },
  { name: 'Uncle Boris', kind: 'wagon', color: '#9db52c', wax: '#7f9414', line: 'Do not smoke in his car.', won: 'Is it supposed to tick?', lost: 'It was only a small explosion.', tune: { ...LOOSE, top: 33.5, gas: 26, grip: 56, rear: .86 }, trick: 'bang', hired: true },
];
export interface Trick { id: TrickId; driver: number; name: string; /** what it does, in the words of the crook */ what: string; price: number }
export const TRICKS: Trick[] = [
  { id: 'ramp', driver: 2, name: 'A ramp in the back', what: 'Nonna leaves a ramp behind her. Whoever comes next, flies.', price: 20 },
  { id: 'coffee', driver: 4, name: 'A full pot of coffee', what: 'The Professor pours it over the road. Police cars spin.', price: 20 },
  { id: 'thin', driver: 3, name: 'Up on two wheels', what: 'Pip slips through gaps, even between the cars of a roadblock.', price: 30 },
  { id: 'siren', driver: 5, name: 'The Sergeant', what: 'A sixth driver. Turn on the siren and the police follow, roadblock and all.', price: 30 },
  { id: 'bang', driver: 8, name: 'Uncle Boris', what: 'Rolls a firecracker ahead. Police cars and roadblocks fly up. So do you, if you follow it.', price: 40 },
  { id: 'throw', driver: 6, name: 'Lola', what: 'Throws the money far ahead, even over the river. Somebody has to catch it.', price: 40 },
  { id: 'plow', driver: 7, name: 'Otto', what: 'For a moment nothing stops his truck. He rams a roadblock and drives on. The money would fall off.', price: 50 },
];
/** A car that drives on by itself. */
export const AUTO: Tune = COP;
