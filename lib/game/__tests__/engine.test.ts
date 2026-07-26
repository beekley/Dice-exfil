import { describe, it, expect } from 'vitest';
import {
  INITIAL_STATE,
  GameState,
  Die,
  Equipment,
} from '../types';
import {
  getInventoryWeight,
  enterRaid,
  attackEnemy,
  drinkPotion,
  slotDie,
  takeAllLoot,
  moveAllToStash,
  extract,
  acknowledgeExtract,
  acknowledgeDeath,
  ITEM_WEIGHTS,
  MAX_WEIGHT,
} from '../engine';

function createFreshState(): GameState {
  return JSON.parse(JSON.stringify(INITIAL_STATE));
}

describe('Game Engine - Weight Calculations', () => {
  it('calculates inventory weight accurately based on items and dice', () => {
    const state = createFreshState();
    // Default initial state has belt potion flask (empty slot) and 1 item + 1 die in stash
    state.inventoryItems = [
      { id: '1', name: 'Test Staff', slots: [{ type: 'd6', slotted: null }], rarity: 'Common' }
    ];
    state.inventoryDice = [{ type: 'd6', element: 'none' }];
    
    // Weight = equipped Novice Equipment with slotted d6 (2.1) + belt potion flask (2.0) + 1 inventory item (2.0) + 1 inventory die (0.1) = 6.2
    const weight = getInventoryWeight(state);
    expect(weight).toBeCloseTo(6.2);
  });
});

describe('Game Engine - Raid Lifecycle', () => {
  it('prevents entering raid without any equipped items', () => {
    const state = createFreshState();
    state.equippedHands = null;
    state.equippedBelt = null;

    enterRaid(state);

    expect(state.phase).toBe('STASH');
    expect(state.logs[state.logs.length - 1]).toContain('You need to equip an item first.');
  });

  it('starts raid room 1 and spawns an enemy when equipment is equipped', () => {
    const state = createFreshState();
    state.equippedHands = {
      id: 'staff1',
      name: 'Novice Staff',
      slots: [{ type: 'd6', slotted: { type: 'd6', element: 'none' } }],
      rarity: 'Common',
    };

    enterRaid(state);

    expect(state.phase).toBe('RAID_BATTLE');
    expect(state.roomNum).toBe(1);
    expect(state.enemy).not.toBeNull();
    expect(state.enemy?.hp).toBe(state.enemy?.maxHp);
  });
});

describe('Game Engine - Combat Mechanics', () => {
  it('damages enemy and advances to RAID_ROOM_END on defeat', () => {
    const state = createFreshState();
    state.phase = 'RAID_BATTLE';
    state.enemy = {
      name: 'Training Dummy',
      hp: 5,
      maxHp: 5,
      minDamage: 1,
      maxDamage: 1,
    };

    const die: Die = { type: 'd6', element: 'none' };
    attackEnemy(state, [{ die, damage: 10 }]);

    expect(state.enemy).toBeNull();
    expect(state.phase).toBe('RAID_ROOM_END');
    expect(state.enemiesDefeated).toContain('Training Dummy');
  });

  it('applies elemental weakness multipliers', () => {
    const state = createFreshState();
    state.phase = 'RAID_BATTLE';
    state.enemy = {
      name: 'Ice Monster',
      hp: 20,
      maxHp: 20,
      minDamage: 0,
      maxDamage: 0,
      weakness: 'fire',
    };

    const fireDie: Die = { type: 'd6', element: 'fire' };
    attackEnemy(state, [{ die: fireDie, damage: 5 }]);

    // Base damage 5 * 2x multiplier = 10 total damage applied to 20 hp = 10 hp remaining
    expect(state.enemyDamageTaken).toBe(10);
    expect(state.enemy?.hp).toBe(10);
  });
});

describe('Game Engine - Potions and Healing', () => {
  it('restores HP when drinking a potion flask with slotted dice', () => {
    const state = createFreshState();
    state.hp = 10;
    state.maxHp = 20;
    state.equippedBelt = {
      id: 'flask_1',
      itemType: 'potion',
      name: 'Potion Flask',
      slots: [{ type: 'Any', slotted: { type: 'd6', element: 'none' } }],
      rarity: 'Common',
    };

    drinkPotion(state, 6, 'belt');

    expect(state.hp).toBe(16);
    expect(state.equippedBelt.slots[0].slotted).toBeNull();
  });
});

describe('Game Engine - Slotting and Inventory', () => {
  it('slots dice into compatible equipment slots', () => {
    const state = createFreshState();
    state.equippedHands = {
      id: 'staff_1',
      name: 'Staff',
      slots: [{ type: 'd6', slotted: null }],
      rarity: 'Common',
    };
    state.inventoryDice = [{ type: 'd6', element: 'none' }];

    slotDie(state, 0, 0, 'inventory', 'hands', 0);

    expect(state.equippedHands.slots[0].slotted).toEqual({ type: 'd6', element: 'none' });
    expect(state.inventoryDice.length).toBe(0);
  });

  it('prevents slotting when die type does not match slot requirements', () => {
    const state = createFreshState();
    state.equippedHands = {
      id: 'staff_1',
      name: 'Staff',
      slots: [{ type: 'd4', slotted: null }],
      rarity: 'Common',
    };
    state.inventoryDice = [{ type: 'd20', element: 'none' }];

    slotDie(state, 0, 0, 'inventory', 'hands', 0);

    expect(state.equippedHands.slots[0].slotted).toBeNull();
    expect(state.logs[state.logs.length - 1]).toContain('Cannot slot a d20 into a d4 slot');
  });

  it('transfers pending loot into inventory when space is available', () => {
    const state = createFreshState();
    state.phase = 'RAID_ROOM_END';
    state.pendingLootDice = [{ type: 'd8', element: 'fire' }];
    state.pendingLootItems = [
      { id: 'wand1', name: 'Magic Wand', slots: [], rarity: 'Uncommon' },
    ];

    takeAllLoot(state);

    expect(state.pendingLootDice.length).toBe(0);
    expect(state.pendingLootItems.length).toBe(0);
    expect(state.inventoryDice.length).toBe(1);
    expect(state.inventoryItems.length).toBe(1);
  });
});

describe('Game Engine - Extraction & Death Reset', () => {
  it('retains inventory upon successful extraction', () => {
    const state = createFreshState();
    state.phase = 'RAID_ROOM_END';
    state.inventoryGrid = [
      {
        id: 'inv_1',
        itemType: 'equipment',
        item: { id: 'loot_1', name: 'Dragon Horn', slots: [], rarity: 'Mythic' },
        x: 0,
        y: 0,
        width: 1,
        height: 1,
        rotated: false,
      },
    ];

    extract(state);

    expect(state.phase).toBe('EXTRACTED');
    expect(state.inventoryGrid.length).toBe(1);
    expect(state.stashGrid.length).toBe(0);

    acknowledgeExtract(state);
    expect(state.phase).toBe('STASH');
    expect(state.inventoryGrid.length).toBe(1);
  });

  it('resets player HP and ensures Novice Staff fallback upon death', () => {
    const state = createFreshState();
    state.phase = 'GAME_OVER';
    state.hp = 0;
    state.stashItems = [];
    state.equippedHands = null;

    acknowledgeDeath(state);

    expect(state.phase).toBe('STASH');
    expect(state.hp).toBe(state.maxHp);
    expect(state.stashItems.some((i) => i.name === 'Novice Staff')).toBe(true);
  });
});
