export type DieType = 'd4' | 'd6' | 'd6+1' | 'd8' | 'd10' | 'd12' | 'd20';

export type Rarity = 'Common' | 'Uncommon' | 'Rare' | 'Mythic';

export interface StaffSlot {
  type: DieType | 'Any';
  slotted: DieType | null;
}

export interface Staff {
  id: string;
  name: string;
  slots: StaffSlot[];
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
  
  equippedStaff: Staff | null;
  
  stashStaves: Staff[];
  stashDice: DieType[];
  
  inventoryStaves: Staff[];
  inventoryDice: DieType[];
  
  roomNum: number;
  enemy: Enemy | null;
  
  enemiesDefeated: string[];
  lastExtraction: {
    enemies: string[];
    staves: Staff[];
  } | null;
  
  pendingLootStaves: Staff[];
  pendingLootDice: DieType[]; // Dice dropped by enemy in current room

  logs: string[];
}

export const INITIAL_STATE: GameState = {
  phase: 'STASH',
  hp: 20,
  maxHp: 20,
  playerDamageTaken: null,
  enemyDamageTaken: null,
  equippedStaff: null,
  stashStaves: [
    { id: 'staff_novice', name: 'Novice Staff', slots: [{ type: 'd6', slotted: null }], rarity: 'Common' }
  ],
  stashDice: ['d6'],
  inventoryStaves: [],
  inventoryDice: [],
  roomNum: 0,
  enemy: null,
  enemiesDefeated: [],
  lastExtraction: null,
  pendingLootStaves: [],
  pendingLootDice: [],
  logs: ['Welcome to the Stash. Prepare for the raid.']
};

