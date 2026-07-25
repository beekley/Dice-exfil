import { DieType, Rarity, Die, ElementType } from '../types';

export interface DiceData {
  type: DieType;
  rarity: Rarity;
  weight: number;
}

export const DICE_DATA: DiceData[] = [
  { type: 'd4', rarity: 'Common', weight: 100 },
  { type: 'd6', rarity: 'Common', weight: 80 },
  { type: 'd6+1', rarity: 'Uncommon', weight: 40 },
  { type: 'd8', rarity: 'Uncommon', weight: 40 },
  { type: 'd10', rarity: 'Rare', weight: 20 },
  { type: 'd12', rarity: 'Rare', weight: 10 },
  { type: 'd20', rarity: 'Mythic', weight: 2 },
];

export function generateRandomElement(): ElementType {
  const rand = Math.random();
  if (rand < 0.7) return 'none';
  if (rand < 0.8) return 'fire';
  if (rand < 0.9) return 'lightning';
  return 'ice';
}

