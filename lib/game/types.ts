export type DieType = 'd4' | 'd6' | 'd6+1' | 'd8' | 'd10' | 'd12' | 'd20';

export type Rarity = 'Common' | 'Uncommon' | 'Rare' | 'Mythic';

export type ElementType = 'none' | 'fire' | 'lightning' | 'ice';

export type EquipSlotType = 'head' | 'chest' | 'legs' | 'shoulder' | 'hands';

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
  itemType?: 'weapon' | 'potion' | 'armor' | 'bag';
  slotType?: EquipSlotType;
  name: string;
  slots: EquipmentSlot[];
  rarity: Rarity;
  width: number;
  height: number;
  storageGrid?: GridItem[];
  storageSize?: { w: number; h: number };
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
  
  equippedHead: Equipment | null;
  equippedChest: Equipment | null;
  equippedHands: Equipment | null;
  equippedLegs: Equipment | null;
  equippedShoulder: Equipment | null;
  
  stashGrid: GridItem[];
  stashSize: { w: number; h: number };
  
  roomNum: number;
  enemy: Enemy | null;
  
  enemiesDefeated: string[];
  lastExtraction: {
    enemies: string[];
    items: Equipment[];
  } | null;
  
  pendingLootGrid: GridItem[];
  pendingLootSize: { w: number; h: number };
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
  equippedHead: {
    id: 'head_hat',
    slotType: 'head',
    name: 'Simple Hat',
    slots: [],
    rarity: 'Common',
    width: 2,
    height: 2,
  },
  equippedChest: {
    id: 'chest_shirt',
    slotType: 'chest',
    name: 'Chest Shirt',
    slots: [],
    rarity: 'Common',
    width: 2,
    height: 2,
    storageGrid: [],
    storageSize: { w: 2, h: 2 },
  },
  equippedHands: {
    id: 'item_novice',
    slotType: 'hands',
    itemType: 'weapon',
    name: 'Novice Staff',
    slots: [{ type: 'd6', slotted: { type: 'd6', element: 'none' } }],
    rarity: 'Common',
    width: 1,
    height: 3,
  },
  equippedLegs: {
    id: 'legs_pants',
    slotType: 'legs',
    name: 'Legs Pants',
    slots: [],
    rarity: 'Common',
    width: 2,
    height: 3,
    storageGrid: [],
    storageSize: { w: 3, h: 1 },
  },
  equippedShoulder: {
    id: 'shoulder_bag',
    slotType: 'shoulder',
    itemType: 'bag',
    name: 'Simple Shoulder Bag',
    slots: [],
    rarity: 'Common',
    width: 2,
    height: 2,
    storageGrid: [],
    storageSize: { w: 4, h: 4 },
  },
  stashGrid: [],
  stashSize: { w: 10, h: 10 },
  pendingLootGrid: [],
  pendingLootSize: { w: 4, h: 4 },
  roomNum: 0,
  enemy: null,
  enemiesDefeated: [],
  lastExtraction: null,
  pendingLootItems: [],
  pendingLootDice: [],
  logs: ['Welcome to the Stash. Prepare for the raid.']
};



