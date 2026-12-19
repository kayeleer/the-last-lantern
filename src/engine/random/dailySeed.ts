import { hashSeed } from './hashSeed';
import type { ClassId } from '../types';

const DAILY_CLASSES: readonly ClassId[] = ['warden', 'pugilist', 'apothecary', 'cutpurse', 'hexblade', 'gambler'];
export function dailySeed(date = new Date()) {
  return date.toISOString().slice(0, 10);
}
export function dailyDescentClass(seed: string): ClassId {
  return DAILY_CLASSES[hashSeed(seed + '|daily-class') % DAILY_CLASSES.length];
}
export const getDailySeed = dailySeed;
