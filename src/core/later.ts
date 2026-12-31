// The tables of the later nights. From here on the police bring more: drawing pins, a helicopter, and in the end the inspector.
import { box, disc, type Ramp, type River, type Town } from './world.ts';
import { arc, litter } from './litter.ts';
import { PI, block, job, quay, rails } from './lay.ts';

type Lanes = Town['lanes']; type Notes = Town['notes'];
const PINS = 'Drawing pins! The first car over them takes them along, in its tyres.', HELI = 'A helicopter. Every police car goes for whoever is in its light.';
const flat = (x: number, y: number, rot = 0): Ramp => ({ x, y, len: 42, w: 15, h: .8, rot, flat: 12 }), up = (x: number, y: number, rot = 0): Ramp => ({ x, y, len: 15, w: 13, h: 3.4, rot, cut: true });

// ---------- Nonna's kitchen: a river of spaghetti ----------
const pasta: River = { left: [[118, -40], [118, 14], [94, 52], [90, 84], [104, 120], [106, 180]], right: [[134, -40], [134, 14], [111, 52], [107, 84], [120, 120], [122, 180]] };
const k1 = flat(100.5, 66), k2 = flat(111, 117), k3 = up(109, 13), LK = litter();
LK.dominoes([[20, 57.5], [52, 57.5]]); LK.dominoes(arc(60, 92, 21, 3.4, 4.6, 9)); LK.dominoes([[142, 58], [180, 58]]); LK.heap('bean', 82, 28, 4, 40, 15); LK.heap('bean', 138, 84, 3, 24, 40); LK.heap('sugar', 184, 114, 4, 8, 63); LK.heap('sugar', 14, 104, 3, 6, 27); LK.wall(144, 118, 5, 4);
LK.put('cork', [[86, 46], [50, 14], [136, 36], [210, 50], [30, 118], [174, 72]]); LK.put('cap', [[70, 64], [126, 100], [206, 24], [88, 118], [150, 12]]); LK.put('match', [[44, 66, .4], [130, 58, 1.1], [200, 60, 2]]);
const KITCHEN = {
  look: 'kitchen' as const, river: pasta, ramps: [k1, k2, k3], things: LK.things,
  solids: [
    box('apron', 52, -4.5, 96, 17, 3, .003), box('news', 176, -5, 84, 17, 4, -.004), box('peel', 70, 136.6, 128, 17, 4, -.003), box('menu2', 186, 136.6, 58, 17, 3, .006),
    disc('pot', 33, 37, 14, 14), box('flour', 66, 36, 24, 28, 12, .03), disc('tomato', 94, 27, 5, 7), box('grater', 27, 92, 16, 28, 13, -.03), disc('plate', 60, 92, 15, 6),
    box('cookbook', 158, 36, 32, 27, 5, -.04), disc('jar', 193, 36, 11, 13), box('bread', 152, 92, 40, 22, 6, .02), disc('lemon', 188, 92, 7, 8), disc('onion', 208, 80, 5, 7),
    ...rails(k1), ...rails(k2), ...quay('grissini', pasta, [[21.4, 57.6], [74.4, 108.6]]),
  ],
  lanes: [[8, 13, 100, 13], [140, 13, 214, 13], [10, 66, 80, 66], [122, 66, 214, 64], [12, 118, 92, 118], [132, 116, 214, 114], [49, 18, 49, 60], [12, 20, 12, 112], [80, 20, 80, 110], [140, 20, 138, 108], [174, 20, 172, 112], [212, 22, 212, 110]] as Lanes,
  notes: [['Via Spaghetti', 52, 69, 60, 0, false], ['Al Dente', 178, 62, 60, .02, false], ['Forno', 28, 14.5, 56, 0, false]] as Notes,
};
export const KITCHEN1 = job(KITCHEN, {
  id: 'kitchen1', name: 'Too many cooks', line: 'Her sister keeps the money with the biscuits.', pay: 90, sea: 1, bank: box('biscuits', 0, 66, 15, 32, 9), boat: [212, 14, 8.5], warn: PINS,
  starts: [[17, 66, 0], [80, 92, -PI / 2], [212, 104, -PI / 2], [30, 13, 0], [60, 117, 0]],
  cops: [...block(100, 66, 0, 1), ...block(111, 117, 0, 2), { x: 95, y: 13, a: PI / 2, post: 3 }, { x: 139, y: 74, a: -PI / 2, wait: 4.4 }, { x: 176, y: 57, a: PI / 2, wait: 4 }, { x: 212, y: 50, a: PI / 2, wait: 4.6 }],
  pins: [{ x: 78, y: 66, a: 0 }], notes: [['biscuits', 26, 57, 80, -.1, true], ['boat!', 192, 8, 78, -.03, true], ['fly?', 88, 21, 80, -.08, true], ['pins!', 72, 76, 66, .06, true]],
});
export const KITCHEN2 = job(KITCHEN, {
  id: 'kitchen2', name: 'Thicker than water', line: 'The money goes home. So does everybody else.', pay: 130, sea: -1, bank: box('biscuits', 221, 60, 15, 34, 9), boat: [8, 14, 8.5], warn: 'A helicopter and drawing pins. They take you seriously now.', ramps: [k1, k2, up(143, 13, PI)],
  starts: [[204, 62, PI], [80, 96, -PI / 2], [12, 80, -PI / 2], [174, 112, PI], [196, 13, PI]],
  cops: [...block(100, 66, 0, 1), ...block(111, 117, 0, 2), { x: 156, y: 13, a: PI / 2, post: 3 }, { x: 80, y: 30, a: PI / 2, wait: 4.8 }, { x: 49, y: 50, a: -PI / 2, wait: 4.6 }, { x: 12, y: 44, a: PI / 2, wait: 5.6 }, { x: 178, y: 76, a: -PI / 2, wait: 4.6 }],
  pins: [{ x: 146, y: 64, a: 0 }], heli: [20, 120], notes: [['pins!', 142, 74, 66, .06, true], ['biscuits', 196, 50, 80, .1, true], ['boat!', 22, 8, 78, .03, true], ['fly?', 158, 22, 80, .08, true]],
});

// ---------- the card table: a feather boa from end to end ----------
const boa: River = { turn: true, left: [[60, -40], [60, 20], [64, 60], [56, 112], [57, 150], [63, 200], [62, 270]], right: [[76, -40], [76, 20], [80, 60], [72, 112], [73, 150], [79, 200], [78, 270]] };
const f1 = flat(46, 70.6, PI / 2), f2 = flat(118, 64.3, PI / 2), f3 = flat(188, 69.8, PI / 2), LF = litter();
LF.dominoes([[66, 53.5], [104, 50]]); LF.dominoes(arc(146, 31, 20, .5, 1.8, 11)); LF.dominoes([[60, 85], [92, 85]]); LF.heap('bean', 82, 14, 3, 26, 11); LF.heap('bean', 156, 84, 3.4, 34, 55); LF.heap('sugar', 164, 52, 3, 5, 8); LF.heap('sugar', 20, 86, 4, 8, 35); LF.wall(118, 120, 5, 4);
LF.put('cork', [[18, 14], [130, 12], [206, 50], [56, 120], [184, 88], [94, 120]]); LF.put('cap', [[46, 50], [120, 46], [208, 90], [30, 52], [150, 120], [16, 112]]); LF.put('match', [[84, 50, .2], [170, 14, 2], [130, 86, .5]]);
const FELT = {
  look: 'felt' as const, river: boa, ramps: [f1, f2, f3], things: LF.things,
  solids: [
    box('rim', 60, -5, 130, 17, 6, 0), box('rim', 184, -5, 116, 17, 6, 0), box('rim', 62, 136.8, 130, 17, 6, 0), box('rim', 186, 136.8, 116, 17, 6, 0),
    disc('chips', 27, 32, 11, 9), box('cards', 62, 33, 22, 27, 3, .05), box('cards2', 100, 32, 26, 17, 5, -.04), disc('roulette', 146, 31, 15, 8), box('cigs', 190, 32, 19, 27, 7, .03),
    disc('ashtray', 34, 104, 12, 5), box('matchbox3', 74, 103, 30, 19, 6, -.03), disc('whisky', 112, 102, 10, 13), box('cards', 145, 103, 20, 25, 3, -.06), disc('chips', 172, 103, 8, 11), box('cigs3', 200, 104, 21, 17, 6, .04),
    ...rails(f1), ...rails(f2), ...rails(f3), ...quay('ciggie', boa, [[0, 37.6], [54.4, 109.6], [126.4, 179.6], [196.4, 220]]),
  ],
  lanes: [[8, 13, 214, 13], [8, 52, 36, 52], [56, 53, 108, 48], [128, 48, 212, 54], [10, 86, 214, 86], [10, 121, 214, 121], [45, 16, 45, 48], [81, 16, 81, 48], [122, 16, 122, 48], [170, 16, 172, 48], [210, 16, 210, 50], [52, 90, 52, 118], [96, 88, 96, 118], [128, 88, 128, 118], [159, 88, 159, 118], [184, 88, 184, 118], [12, 88, 12, 118]] as Lanes,
  notes: [['Rue de la Chance', 84, 55, 58, -.05, false], ['Faites vos jeux', 124, 124.5, 58, 0, false], ['Rien ne va plus', 142, 88, 54, 0, false]] as Notes,
};
export const FELT1 = job(FELT, {
  id: 'felt1', name: 'The house always wins', line: 'Three bridges. The house has read about you.', pay: 90, sea: -1, bank: box('bank', 221, 32, 15, 32, 7), boat: [8, 116, 8.5], warn: PINS,
  starts: [[204, 14, PI], [96, 112, -PI / 2], [14, 86, 0], [122, 18, PI / 2], [184, 118, PI]],
  cops: [...block(46, 70.6, PI / 2, 1), ...block(118, 64.3, PI / 2, 2), ...block(188, 69.8, PI / 2, 3), { x: 54, y: 104, a: PI / 2, wait: 5.6 }, { x: 128, y: 112, a: -PI / 2, wait: 5.8 }, { x: 20, y: 121, a: 0, wait: 6.6 }],
  pins: [{ x: 118, y: 46, a: PI / 2 }], notes: [['bank', 202, 48, 84, .08, true], ['boat!', 22, 107, 78, -.03, true], ['pins!', 134, 47, 66, .05, true], ['police?', 62, 91, 56, .06, true]],
});
export const FELT2 = job(FELT, {
  id: 'felt2', name: 'All in', line: 'Everything on red. Red is car 1.', pay: 130, sea: 1, bank: box('bank', 0, 104, 15, 34, 7), boat: [212, 14, 8.5], warn: 'A helicopter and drawing pins. They take you seriously now.',
  starts: [[16, 104, -PI / 2], [122, 20, PI / 2], [210, 48, -PI / 2], [96, 112, -PI / 2], [60, 13, 0]],
  cops: [...block(46, 70.6, PI / 2, 1), ...block(118, 64.3, PI / 2, 2), ...block(188, 69.8, PI / 2, 3), { x: 81, y: 30, a: PI / 2, wait: 4.8 }, { x: 170, y: 26, a: PI / 2, wait: 4.6 }, { x: 196, y: 13, a: PI, wait: 5.2 }],
  pins: [{ x: 78, y: 86, a: 0 }, { x: 172, y: 53, a: 0 }], heli: [110, 124], notes: [['bank', 26, 119, 84, -.1, true], ['boat!', 193, 7, 78, -.03, true], ['pins!', 72, 94, 66, .05, true], ['pins!', 166, 45, 66, -.05, true]],
});

// ---------- the concert grand: the lid does not quite close ----------
const wires: River = { left: [[60, -40], [62, 12], [71, 52], [86, 92], [94, 124], [96, 180]], right: [[76, -40], [78, 12], [87, 52], [102, 92], [110, 124], [112, 180]] };
const p1 = flat(79, 52), p2 = flat(98.4, 106), LP = litter();
LP.dominoes([[108, 60], [146, 60]]); LP.dominoes(arc(33, 84, 20, 4.9, 6.1, 9)); LP.dominoes([[186, 57], [186, 74]]); LP.dominoes([[126, 116], [160, 116]]); LP.heap('bean', 98, 20, 4, 40, 19); LP.heap('bean', 60, 100, 2.6, 20, 71); LP.heap('sugar', 204, 100, 4, 8, 13); LP.heap('sugar', 12, 104, 3, 5, 44); LP.wall(148, 118, 5, 4);
LP.put('cork', [[50, 52], [112, 84], [152, 12], [30, 114], [206, 60], [182, 104]]); LP.put('cap', [[56, 34], [120, 54], [170, 56], [84, 118], [212, 84], [12, 30]]); LP.put('match', [[40, 56, .3], [138, 104, 2.1], [200, 12, .6]]);
const PIANO = {
  look: 'piano' as const, river: wires, ramps: [p1, p2], things: LP.things,
  solids: [
    box('keys', 110, -5, 236, 17, 5, 0), box('score', 62, 136.6, 100, 17, 3, .003), box('program', 178, 136.6, 82, 17, 3, -.004),
    box('metronome', 31, 30, 24, 23, 16, .04), disc('vase', 33, 84, 13, 14), box('gloves', 62, 80, 13, 22, 3, -.05),
    box('sheet', 128, 33, 42, 28, 2.6, -.03), disc('candle', 172, 33, 11, 15), box('perfume', 201, 34, 15, 22, 12, .04), box('violin', 144, 85, 56, 21, 8, .03), disc('candle', 196, 84, 9, 12),
    ...rails(p1), ...rails(p2), ...quay('baton', wires, [[20.4, 43.6], [60.4, 97.6], [114.4, 130]]),
  ],
  lanes: [[8, 12, 54, 12], [84, 12, 214, 12], [10, 52, 62, 52], [98, 53, 214, 56], [12, 108, 82, 106], [116, 106, 214, 106], [12, 18, 12, 110], [50, 18, 50, 104], [98, 18, 110, 100], [156, 18, 156, 50], [186, 18, 186, 104], [213, 18, 213, 100]] as Lanes,
  notes: [['Allegro', 32, 54.5, 58, 0, false], ['Fuga in A', 158, 57.5, 58, .02, false], ['Con brio', 176, 109, 58, 0, false]] as Notes,
};
export const PIANO1 = job(PIANO, {
  id: 'piano1', name: 'Quiet in the second row', line: 'She sings until eleven. The safe is behind her.', pay: 110, sea: 1, bank: box('jewels', 0, 56, 15, 32, 9), boat: [212, 112, 8.5], warn: HELI, ramps: [p1, p2, up(53, 13)],
  starts: [[17, 56, 0], [50, 96, -PI / 2], [213, 22, PI / 2], [30, 109, 0], [110, 84, -PI / 2]],
  cops: [...block(79, 52, 0, 1), ...block(98.4, 106, 0, 2), { x: 39, y: 11, a: PI / 2, post: 3 }, { x: 156, y: 56, a: PI, wait: 5.2 }, { x: 134, y: 106, a: 0, wait: 6 }, { x: 213, y: 76, a: PI / 2, wait: 5.6 }],
  heli: [213, 110], notes: [['jewels', 24, 66, 80, -.1, true], ['boat!', 193, 118, 78, -.03, true], ['fly?', 44, 21, 76, -.08, true]],
});
export const PIANO2 = job(PIANO, {
  id: 'piano2', name: 'Encore', line: 'They want to hear it again. All of them.', pay: 130, sea: -1, bank: box('jewels', 221, 58, 15, 32, 9), boat: [8, 14, 8.5], warn: 'A helicopter and drawing pins. They take you seriously now.', ramps: [p1, p2, up(87.5, 13, PI)],
  starts: [[203, 58, PI], [50, 100, -PI / 2], [12, 60, -PI / 2], [140, 106, PI], [186, 20, PI / 2]],
  cops: [...block(79, 52, 0, 1), ...block(98.4, 106, 0, 2), { x: 101, y: 12, a: PI / 2, post: 3 }, { x: 50, y: 30, a: PI / 2, wait: 3.4 }, { x: 12, y: 94, a: -PI / 2, wait: 4 }, { x: 34, y: 52, a: 0, wait: 4 }, { x: 108, y: 80, a: -PI / 2, wait: 3 }],
  pins: [{ x: 122, y: 55, a: 0 }], heli: [30, 118], notes: [['jewels', 197, 47, 80, .1, true], ['boat!', 24, 6, 74, .03, true], ['fly?', 102, 22, 76, .08, true], ['pins!', 122, 65, 66, .05, true]],
});

// ---------- the police chief's own desk, and his telephone ----------
const cord: River = { turn: true, left: [[58, -40], [58, 20], [63, 70], [69, 120], [62, 170], [57, 220], [57, 270]], right: [[74, -40], [74, 20], [79, 70], [85, 120], [78, 170], [73, 220], [73, 270]] };
const d1 = flat(44, 68.4, PI / 2), d2 = flat(142, 74, PI / 2), d3 = up(202, 82.6, -PI / 2), LD = litter();
LD.dominoes([[62, 50.5], [100, 53.5]]); LD.dominoes([[160, 88], [186, 88]]); LD.dominoes(arc(180, 30, 17, .6, 2.2, 10)); LD.heap('bean', 118, 96, 3.6, 34, 21); LD.heap('bean', 126, 13, 3, 26, 64); LD.heap('sugar', 164, 52, 3, 6, 31); LD.heap('sugar', 24, 48, 3, 5, 80); LD.wall(60, 120, 5, 4);
LD.put('cork', [[72, 88], [128, 50], [210, 56], [106, 121], [176, 118], [14, 14]]); LD.put('cap', [[30, 50], [98, 90], [152, 14], [210, 104], [84, 14]]); LD.put('match', [[56, 84, .4], [186, 52, 1.8], [140, 118, .2]]);
export const DESK = job({
  look: 'desk', river: cord, ramps: [d1, d2, d3], things: LD.things,
  solids: [
    box('files', 60, -5, 126, 17, 7, .003), box('paper', 178, -4.6, 90, 17, 4, -.004), box('blotter', 62, 136.6, 130, 17, 3, -.002), box('files', 184, 136.6, 74, 17, 7, .005),
    disc('cup', 26, 30, 13, 12), box('mugs', 66, 31, 36, 25, 2.8, .04), box('phone', 107, 32, 24, 28, 11, -.03), box('badge', 146, 30, 26, 22, 4, .03), disc('stamp', 180, 30, 10, 14),
    box('typewriter', 78, 105, 46, 21, 13, -.02), disc('inkwell', 122, 107, 8, 9), box('handcuffs', 156, 106, 30, 17, 4, .03), disc('ashtray', 188, 108, 9, 5),
    ...rails(d1), ...rails(d2), ...quay('pencil', cord, [[0, 35.6], [52.4, 133.6], [150.4, 193], [211, 220]]),
  ],
  lanes: [[8, 13, 214, 13], [8, 49, 34, 49], [54, 50, 132, 55], [152, 54, 212, 49], [10, 86, 34, 86], [54, 88, 196, 92], [10, 121, 214, 121], [44, 16, 44, 48], [90, 16, 90, 48], [126, 16, 126, 52], [165, 16, 165, 50], [207, 16, 207, 50], [44, 88, 44, 118], [108, 92, 108, 118], [134, 92, 134, 118], [176, 92, 174, 118]] as Lanes,
  notes: [['Internal Affairs', 84, 57.5, 56, .05, false], ['Do Not Touch', 92, 124.5, 58, 0, false]] as Notes,
}, {
  id: 'desk', name: 'The chief\'s own desk', line: 'All seven nights are in one drawer. Get it.', pay: 200, sea: 1, bank: box('evidence', 0, 104, 15, 34, 9), boat: [212, 14, 8.5], warn: 'The inspector follows no decoy. He waits where the money was stopped last time.',
  starts: [[16, 104, -PI / 2], [165, 18, PI / 2], [108, 112, -PI / 2], [207, 40, PI / 2], [20, 13, 0]],
  cops: [...block(44, 68.4, PI / 2, 1), ...block(142, 74, PI / 2, 2), { x: 203, y: 97, a: 0, post: 3 }, { x: 90, y: 24, a: PI / 2, wait: 6.2 }, { x: 165, y: 50, a: 0, wait: 6.6 }, { x: 134, y: 112, a: -PI / 2, wait: 6 }, { x: 104, y: 52, a: PI, chief: true }],
  pins: [{ x: 74, y: 89, a: 0 }, { x: 186, y: 51, a: 0 }], heli: [210, 124], notes: [['evidence', 30, 119, 80, -.08, true], ['boat!', 193, 7, 78, -.03, true], ['fly?', 184, 82, 76, -.08, true], ['pins!', 66, 93, 66, .05, true], ['him', 112, 60, 84, -.06, true]],
});
