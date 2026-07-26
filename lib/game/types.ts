export type DieType = 'd4' | 'd6' | 'd6+1' | 'd8' | 'd10' | 'd12' | 'd20';

export type Rarity = 'Common' | 'Uncommon' | 'Rare' | 'Mythic';

export type ElementType = 'none' | 'fire' | 'lightning' | 'ice';

export interface Die {
  type: DieType;
  element: ElementType;
}

export interface EquipmentSlot {
  type: DieType | 'Any';
  slotted: Die | null;
}

export interface Equipment {
  id: string;
  itemType?: 'weapon' | 'potion';
  name: string;
  slots: EquipmentSlot[];
  rarity: Rarity;
  width: number;
  height: number;
}

export interface GridItem {
  id: string;
  itemType: 'die' | 'equipment';
  item: Die | Equipment;
  x: number;
  y: number;
  width: number;
  height: number;
  rotated?: boolean;
}

export interface Enemy {
  name: string;
  hp: number;
  maxHp: number;
  minDamage: number;
  maxDamage: number;
  weakness?: ElementType;
  resistance?: ElementType;
}

export type GamePhase = 
  | 'STASH'
  | 'EQUIP_STAFF'
  | 'RAID_BATTLE'
  | 'RAID_ROOM_END'
  | 'GAME_OVER' 
  | 'EXTRACTED';

export interface GameState {
  phase: GamePhase;
  hp: number;
  maxHp: number;
  
  playerDamageTaken: number | null;
  playerHealAmount: number | null;
  enemyDamageTaken: number | null;
  
  equippedHands: Equipment | null;
  equippedBelt: Equipment | null;
  
  stashGrid: GridItem[];
  stashSize: { w: number; h: number };
  
  inventoryGrid: GridItem[];
  inventorySize: { w: number; h: number };
  
  roomNum: number;
  enemy: Enemy | null;
  
  enemiesDefeated: string[];
  lastExtraction: {
    enemies: string[];
    items: Equipment[];
  } | null;
  
  pendingLootItems: Equipment[];
  pendingLootDice: Die[]; // Dice dropped by enemy in current room

  logs: string[];
}

export const INITIAL_STATE: GameState = {
  phase: 'STASH',
  hp: 20,
  maxHp: 20,
  playerDamageTaken: null,
  playerHealAmount: null,
  enemyDamageTaken: null,
  equippedHands: {
    id: 'item_novice',
    itemType: 'weapon',
    name: 'Novice Equipment',
    slots: [{ type: 'd6', slotted: { type: 'd6', element: 'none' } }],
    rarity: 'Common',
    width: 1,
    height: 3,
  },
  equippedBelt: { id: 'flask_1', itemType: 'potion', name: 'Potion Flask', slots: [{ type: 'Any', slotted: null }], rarity: 'Common', width: 1, height: 2 },
  stashGrid: [],
  stashSize: { w: 10, h: 10 },
  inventoryGrid: [],
  inventorySize: { w: 10, h: 4 },
  roomNum: 0,
  enemy: null,
  enemiesDefeated: [],
  lastExtraction: null,
  pendingLootItems: [],
  pendingLootDice: [],
  logs: ['Welcome to the Stash. Prepare for the raid.']
};

