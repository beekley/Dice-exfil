import { describe, it, expect } from 'vitest';
import {
  INITIAL_STATE,
  GameState,
  Die,
  Equipment,
} from '../types';
import {
  enterRaid,
  attackEnemy,
  drinkPotion,
  slotDie,
  takeAllLoot,
  moveAllToStash,
  extract,
  acknowledgeExtract,
  acknowledgeDeath,
} from '../engine';

function createFreshState(): GameState {
  return JSON.parse(JSON.stringify(INITIAL_STATE));
}

describe('Game Engine - Raid Lifecycle', () => {
  it('prevents entering raid without any equipped items', () => {
    const state = createFreshState();
    state.equippedHands = null;
    state.equippedChest = null;
    state.equippedLegs = null;
    state.equippedShoulder = null;
    state.equippedHead = null;

    enterRaid(state);

    expect(state.phase).toBe('STASH');
    expect(state.logs[state.logs.length - 1]).toContain('You need to equip an item first.');
  });

  it('starts raid room 1 and spawns an enemy when equipment is equipped', () => {
    const state = createFreshState();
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

    expect(state.enemyDamageTaken).toBe(10);
    expect(state.enemy?.hp).toBe(10);
  });
});

describe('Game Engine - Potions and Healing', () => {
  it('restores HP when drinking a potion held in hands', () => {
    const state = createFreshState();
    state.hp = 10;
    state.maxHp = 20;
    state.equippedHands = {
      id: 'flask_1',
      itemType: 'potion',
      slotType: 'hands',
      name: 'Potion Flask',
      slots: [{ type: 'Any', slotted: { type: 'd6', element: 'none' } }],
      rarity: 'Common',
      width: 1,
      height: 2,
    };

    drinkPotion(state, 6);

    expect(state.hp).toBe(16);
    expect(state.equippedHands.slots[0].slotted).toBeNull();
  });
});

describe('Game Engine - Slotting and Inventory', () => {
  it('slots dice into compatible equipment slots', () => {
    const state = createFreshState();
    state.equippedHands = {
      id: 'staff_1',
      slotType: 'hands',
      name: 'Staff',
      slots: [{ type: 'd6', slotted: null }],
      rarity: 'Common',
      width: 1,
      height: 3,
    };
    state.stashGrid = [
      {
        id: 'die_1',
        itemType: 'die',
        item: { type: 'd6', element: 'none' },
        x: 0,
        y: 0,
        width: 1,
        height: 1,
        rotated: false,
      },
    ];

    slotDie(state, 0, 0, 'stash', 'hands', 0);

    expect(state.equippedHands.slots[0].slotted).toEqual({ type: 'd6', element: 'none' });
    expect(state.stashGrid.length).toBe(0);
  });

  it('transfers pending loot into equipped storage containers in forward order', () => {
    const state = createFreshState();
    state.phase = 'RAID_ROOM_END';
    state.pendingLootItems = [
      { id: 'wand1', name: 'First Wand', slots: [], rarity: 'Uncommon', width: 1, height: 1 },
      { id: 'wand2', name: 'Second Wand', slots: [], rarity: 'Common', width: 1, height: 1 },
    ];
    state.pendingLootDice = [
      { type: 'd8', element: 'fire' },
      { type: 'd4', element: 'none' },
    ];

    takeAllLoot(state);

    expect(state.pendingLootDice.length).toBe(0);
    expect(state.pendingLootItems.length).toBe(0);
    expect(state.equippedShoulder?.storageGrid?.length).toBe(4);
    expect((state.equippedShoulder?.storageGrid?.[0].item as Equipment).name).toBe('First Wand');
    expect((state.equippedShoulder?.storageGrid?.[1].item as Equipment).name).toBe('Second Wand');
  });
});

describe('Game Engine - Death Reset', () => {
  it('resets player HP and gives starter equipment upon death', () => {
    const state = createFreshState();
    state.phase = 'GAME_OVER';
    state.hp = 0;
    state.equippedHands = null;

    acknowledgeDeath(state);

    expect(state.phase).toBe('STASH');
    expect(state.hp).toBe(state.maxHp);
    expect(state.equippedHands?.name).toBe('Novice Staff');
    expect(state.equippedShoulder?.name).toBe('Simple Shoulder Bag');
  });
});
