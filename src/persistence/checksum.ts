import { hashString } from '../engine/random/hashSeed';
export const checksum = (text: string) => hashString(text).toString(16).padStart(8, '0');
