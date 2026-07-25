import { Rarity, ElementType } from '../types';

export interface MonsterData {
  name: string;
  maxHp: number;
  minDamage: number;
  maxDamage: number;
  rarity: Rarity;
  weight: number;
  minRoom: number;
  weakness?: ElementType;
  resistance?: ElementType;
}

export const MONSTER_DATA: MonsterData[] = [
  { name: 'Goblin', maxHp: 6, minDamage: 1, maxDamage: 3, rarity: 'Common', weight: 100, minRoom: 1 },
  { name: 'Slime', maxHp: 10, minDamage: 1, maxDamage: 2, rarity: 'Common', weight: 80, minRoom: 1, weakness: 'lightning', resistance: 'none' },
  { name: 'Ice Slime', maxHp: 12, minDamage: 1, maxDamage: 3, rarity: 'Uncommon', weight: 40, minRoom: 2, weakness: 'fire', resistance: 'ice' },
  { name: 'Orc', maxHp: 15, minDamage: 2, maxDamage: 5, rarity: 'Uncommon', weight: 50, minRoom: 3 },
  { name: 'Skeleton', maxHp: 12, minDamage: 3, maxDamage: 6, rarity: 'Uncommon', weight: 60, minRoom: 3, weakness: 'lightning', resistance: 'ice' },
  { name: 'Troll', maxHp: 25, minDamage: 4, maxDamage: 8, rarity: 'Rare', weight: 20, minRoom: 6, weakness: 'fire' },
  { name: 'Golem', maxHp: 40, minDamage: 3, maxDamage: 6, rarity: 'Rare', weight: 15, minRoom: 7, resistance: 'lightning' },
  { name: 'Ice Dragon', maxHp: 50, minDamage: 8, maxDamage: 15, rarity: 'Mythic', weight: 2, minRoom: 10, weakness: 'fire', resistance: 'ice' },
  { name: 'Fire Dragon', maxHp: 50, minDamage: 8, maxDamage: 15, rarity: 'Mythic', weight: 2, minRoom: 10, weakness: 'ice', resistance: 'fire' },
  { name: 'Lich', maxHp: 45, minDamage: 10, maxDamage: 20, rarity: 'Mythic', weight: 3, minRoom: 10, weakness: 'lightning', resistance: 'ice' },
];
