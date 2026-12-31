// Who drives. Everybody handles a little differently, and four of them can learn one trick.
import { COP, LOOSE, type Tune } from './car.ts';

export type Kind = 'coupe' | 'sedan' | 'van' | 'mini' | 'muscle' | 'police';
export type TrickId = 'ramp' | 'thin' | 'coffee' | 'siren';
export interface Driver { name: string; kind: Kind; /** paint and crayon */ color: string; wax: string; line: string; tune: Tune; trick?: TrickId; /** not in the crew until somebody pays */ hired?: boolean }
export const DRIVERS: Driver[] = [
  { name: 'Rosa', kind: 'coupe', color: '#d8281c', wax: '#c4241a', line: 'Slides like butter.', tune: LOOSE },
  { name: 'Duke', kind: 'muscle', color: '#2467b8', wax: '#1f56a0', line: 'Fast. Hates corners.', tune: { ...LOOSE, top: 36.5, gas: 27, rear: .8, angle: .9, nose: .95 } },
  { name: 'Nonna', kind: 'van', color: '#e9a514', wax: '#d98a00', line: 'Slow, and never lifts her foot.', tune: { ...LOOSE, top: 32, gas: 25, grip: 58, angle: .72, hold: .85 }, trick: 'ramp' },
  { name: 'Pip', kind: 'mini', color: '#2c8a4b', wax: '#1f7a3f', line: 'Turns on a coin.', tune: { ...LOOSE, top: 33, gas: 28, grip: 58, hands: 13, nose: 1.12 }, trick: 'thin' },
  { name: 'The Professor', kind: 'sedan', color: '#e6e0d0', wax: '#6b3f86', line: 'Steady hands, hot coffee.', tune: { ...LOOSE, grip: 60, rear: .88, angle: .7, hold: .7 }, trick: 'coffee' },
  { name: 'The Sergeant', kind: 'police', color: '#1fa3a6', wax: '#137a80', line: 'Not a real policeman.', tune: { ...LOOSE, top: 33.5, grip: 58, rear: .88 }, trick: 'siren', hired: true },
];
export interface Trick { id: TrickId; driver: number; name: string; /** what it does, in the words of the crook */ what: string; price: number }
export const TRICKS: Trick[] = [
  { id: 'ramp', driver: 2, name: 'A ramp in the back', what: 'Nonna leaves a ramp behind her. Whoever comes next, flies.', price: 20 },
  { id: 'coffee', driver: 4, name: 'A full pot of coffee', what: 'The Professor pours it over the road. Police cars spin.', price: 20 },
  { id: 'thin', driver: 3, name: 'Up on two wheels', what: 'Pip slips through gaps, even between the cars of a roadblock.', price: 30 },
  { id: 'siren', driver: 5, name: 'The Sergeant', what: 'A sixth driver. Turn on the siren and the police follow, roadblock and all.', price: 30 },
];
/** A car that drives on by itself. */
export const AUTO: Tune = COP;
