import { GameState } from '../lib/game/types';
import { takeAllLoot } from '../lib/game/engine';

const state: any = {
  phase: 'RAID_ROOM_END',
  logs: [],
  inventoryGrid: [],
  inventorySize: { w: 5, h: 4 },
  pendingLootItems: [
    { name: 'Item 1', width: 2, height: 1 },
    { name: 'Item 2', width: 1, height: 2 },
    { name: 'Item 3', width: 2, height: 2 },
  ],
  pendingLootDice: [],
  equippedHands: null,
  equippedBelt: null
};

takeAllLoot(state as GameState);

console.log('pendingLootItems:', state.pendingLootItems.length);
console.log('inventoryGrid:', state.inventoryGrid.length);
console.log('logs:', state.logs);
