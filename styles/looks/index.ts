import type { Look } from '../common.ts'; import { superLook } from './super.ts'; import { tableLook } from './table.ts'; import { heatLook } from './heat.ts'; import { paintLook } from './paint.ts';
export const looks: Look[] = [superLook, tableLook, heatLook, paintLook];
