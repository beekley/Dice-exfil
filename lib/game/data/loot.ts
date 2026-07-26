import { DieType, Rarity } from '../types';

export interface LootData {
  name: string;
  slots: (DieType | null)[];
  rarity: Rarity;
  weight: number;
  itemType: 'weapon' | 'potion';
  width: number;
  height: number;
}

export const LOOT_DATA: LootData[] = [
  { name: 'Apprentice Twig', slots: ['d4', null], rarity: 'Common', weight: 100, itemType: 'weapon', width: 1, height: 2 },
  { name: 'Small Potion Flask', slots: [null], rarity: 'Common', weight: 100, itemType: 'potion', width: 1, height: 1 },
  { name: 'Oak Staff', slots: ['d6', 'd6'], rarity: 'Common', weight: 80, itemType: 'weapon', width: 1, height: 3 },
  { name: 'Adept Cane', slots: ['d6', 'd8', null], rarity: 'Uncommon', weight: 40, itemType: 'weapon', width: 1, height: 3 },
  { name: 'Medium Potion Flask', slots: [null, null], rarity: 'Uncommon', weight: 30, itemType: 'potion', width: 1, height: 2 },
  { name: 'Crystal Rod', slots: ['d8', 'd10'], rarity: 'Rare', weight: 20, itemType: 'weapon', width: 1, height: 2 },
  { name: 'Stormcaller', slots: ['d8', 'd10', 'd10'], rarity: 'Rare', weight: 15, itemType: 'weapon', width: 1, height: 3 },
  { name: 'Large Potion Flask', slots: [null, null, null], rarity: 'Rare', weight: 10, itemType: 'potion', width: 2, height: 2 },
  { name: 'Dragonbone Staff', slots: ['d10', 'd12', 'd20', null], rarity: 'Mythic', weight: 5, itemType: 'weapon', width: 2, height: 3 },
  { name: 'Wand of the Archmagus', slots: ['d20', 'd20', 'd20', 'd20'], rarity: 'Mythic', weight: 1, itemType: 'weapon', width: 1, height: 4 },
];
