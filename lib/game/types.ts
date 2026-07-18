export type DieType = 'd4' | 'd6' | 'd6+1' | 'd8' | 'd10' | 'd12' | 'd20';

export type Rarity = 'Common' | 'Uncommon' | 'Rare' | 'Mythic';

export interface EquipmentSlot {
  type: DieType | 'Any';
  slotted: DieType | null;
}

export interface Equipment {
  id: string;
  itemType?: 'weapon' | 'potion';
  name: string;
  slots: EquipmentSlot[];
  rarity: Rarity;
}

export interface Enemy {
  name: string;
  hp: number;
  maxHp: number;
  minDamage: number;
  maxDamage: number;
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
  enemyDamageTaken: number | null;
  
  equippedHands: Equipment | null;
  equippedBelt: Equipment | null;
  
  stashItems: Equipment[];
  stashDice: DieType[];
  
  inventoryItems: Equipment[];
  inventoryDice: DieType[];
  
  roomNum: number;
  enemy: Enemy | null;
  
  enemiesDefeated: string[];
  lastExtraction: {
    enemies: string[];
    items: Equipment[];
  } | null;
  
  pendingLootItems: Equipment[];
  pendingLootDice: DieType[]; // Dice dropped by enemy in current room

  logs: string[];
}

export const INITIAL_STATE: GameState = {
  phase: 'STASH',
  hp: 20,
  maxHp: 20,
  playerDamageTaken: null,
  enemyDamageTaken: null,
  equippedHands: null,
  equippedBelt: { id: 'flask_1', itemType: 'potion', name: 'Potion Flask', slots: [{ type: 'Any', slotted: null }], rarity: 'Common' },
  stashItems: [
    { id: 'item_novice', name: 'Novice Equipment', slots: [{ type: 'd6', slotted: null }], rarity: 'Common' }
  ],
  stashDice: ['d6'],
  inventoryItems: [],
  inventoryDice: [],
  roomNum: 0,
  enemy: null,
  enemiesDefeated: [],
  lastExtraction: null,
  pendingLootItems: [],
  pendingLootDice: [],
  logs: ['Welcome to the Stash. Prepare for the raid.']
};

