import { GameState, DieType, Equipment, Rarity, EquipmentSlot, Die, ElementType, GridItem, EquipSlotType } from './types';
import { DICE_DATA, generateRandomElement } from './data/dice';
import { MONSTER_DATA } from './data/monsters';
import { LOOT_DATA } from './data/loot';

export function rollDice(max: number): number {
  return Math.floor(Math.random() * max) + 1;
}

export const ITEM_WEIGHTS = {
  die: 0.1,
  item: 2.0
};
export const MAX_WEIGHT = 10.0;

export function getInventoryWeight(state: GameState): number {
  return 0; // Disabled weight system in favor of grid system
}

export const DICE_MAX: Record<DieType, number> = {
  d4: 4, d6: 6, 'd6+1': 6, d8: 8, d10: 10, d12: 12, d20: 20
};

export function addLog(state: GameState, message: string) {
  state.logs.push(message);
  console.log(message);
  if (state.logs.length > 20) {
    state.logs.shift();
  }
}

export function checkOverlap(itemX: number, itemY: number, itemW: number, itemH: number, grid: GridItem[], ignoreId?: string): boolean {
  for (const item of grid) {
    if (ignoreId && item.id === ignoreId) continue;
    const itemWVal = item.width || (item.item && (item.item as Equipment).width) || 1;
    const itemHVal = item.height || (item.item && (item.item as Equipment).height) || 1;
    const w = item.rotated ? itemHVal : itemWVal;
    const h = item.rotated ? itemWVal : itemHVal;
    if (
      itemX < item.x + w &&
      itemX + itemW > item.x &&
      itemY < item.y + h &&
      itemY + itemH > item.y
    ) {
      return true;
    }
  }
  return false;
}

export function findAvailableSpace(
  grid: GridItem[],
  itemW: number,
  itemH: number,
  gridW: number,
  gridH: number,
  initialRotated: boolean = false
): { x: number; y: number; rotated: boolean } | null {
  const safeW = (itemW && itemW > 0) ? itemW : 1;
  const safeH = (itemH && itemH > 0) ? itemH : 1;

  // 1. Try initial orientation
  let w = initialRotated ? safeH : safeW;
  let h = initialRotated ? safeW : safeH;
  for (let y = 0; y <= gridH - h; y++) {
    for (let x = 0; x <= gridW - w; x++) {
      if (!checkOverlap(x, y, w, h, grid)) {
        return { x, y, rotated: initialRotated };
      }
    }
  }

  // 2. Try rotated orientation if item is not square
  if (safeW !== safeH) {
    const altRotated = !initialRotated;
    w = altRotated ? safeH : safeW;
    h = altRotated ? safeW : safeH;
    for (let y = 0; y <= gridH - h; y++) {
      for (let x = 0; x <= gridW - w; x++) {
        if (!checkOverlap(x, y, w, h, grid)) {
          return { x, y, rotated: altRotated };
        }
      }
    }
  }

  return null;
}

function getWeightedRandom<T extends { weight: number }>(items: T[]): T {
  const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
  let random = Math.random() * totalWeight;
  for (const item of items) {
    if (random < item.weight) return item;
    random -= item.weight;
  }
  return items[0];
}

export const enemiesByRoom = (roomNum: number) => {
  const availableMonsters = MONSTER_DATA.filter(m => m.minRoom <= roomNum);
  const monster = getWeightedRandom(availableMonsters);
  return { name: monster.name, maxHp: monster.maxHp, minDamage: monster.minDamage, maxDamage: monster.maxDamage };
};

export function enterRaid(state: GameState) {
  if (!state.equippedHands) {
    addLog(state, 'You need to equip an item first.');
    return;
  }
  
  state.phase = 'RAID_BATTLE';
  state.roomNum = 1;
  state.enemiesDefeated = [];
  state.lastExtraction = null;
  state.logs = [];
  state.playerDamageTaken = null;
  state.enemyDamageTaken = null;
  const enemyTpl = enemiesByRoom(state.roomNum);
  state.enemy = { ...enemyTpl, hp: enemyTpl.maxHp };
  addLog(state, `--- RAID STARTED ---`);
  addLog(state, `You enter room ${state.roomNum}. A ${state.enemy.name} approaches!`);
}

export function attackEnemy(state: GameState, attacks: {die: Die, damage: number}[]) {
  if (state.phase !== 'RAID_BATTLE' || !state.enemy) return;
  
  state.playerDamageTaken = null;
  state.enemyDamageTaken = null;

  let totalEnemyDamage = 0;

  for (const {die, damage} of attacks) {
    let actualDamage = damage;
    let effectStr = '';
    
    if (die.element !== 'none') {
      if (state.enemy.weakness === die.element) {
        actualDamage *= 2;
        effectStr = ' (Weakness! 2x DMG)';
      } else if (state.enemy.resistance === die.element) {
        actualDamage = Math.max(1, Math.floor(actualDamage / 2));
        effectStr = ' (Resisted! 0.5x DMG)';
      }
    }

    const elemStr = die.element !== 'none' ? ` (${die.element})` : '';
    addLog(state, `You rolled a ${die.type}${elemStr} for ${actualDamage} damage!${effectStr}`);
    state.enemy.hp -= actualDamage;
    totalEnemyDamage += actualDamage;
    
    if (state.enemy.hp <= 0) break;
  }
  
  state.enemyDamageTaken = totalEnemyDamage;

  if (state.enemy.hp <= 0) {
    state.enemiesDefeated.push(state.enemy.name);
    addLog(state, `You defeated the ${state.enemy.name}!`);
    generateLoot(state);
    state.phase = 'RAID_ROOM_END';
    state.enemy = null;
    return;
  }

  // Enemy counter attack
  const enemyDmg = Math.floor(Math.random() * (state.enemy.maxDamage - state.enemy.minDamage + 1)) + state.enemy.minDamage;
  state.hp -= enemyDmg;
  state.playerDamageTaken = enemyDmg;
  addLog(state, `The ${state.enemy.name} hits you for ${enemyDmg} damage!`);

  if (state.hp <= 0) {
    addLog(state, `You have died! You lost your items.`);
    state.phase = 'GAME_OVER';
  }
}

export function drinkPotion(state: GameState, healAmount: number) {
  const item = state.equippedHands;
  if (!item || item.itemType !== 'potion' || !item.slots.some(s => s.slotted)) {
    addLog(state, `Your flask is empty.`);
    return;
  }
  
  if (state.phase === 'RAID_BATTLE' && state.enemy) {
    const enemyDmg = Math.floor(Math.random() * (state.enemy.maxDamage - state.enemy.minDamage + 1)) + state.enemy.minDamage;
    state.hp -= enemyDmg;
    state.playerDamageTaken = enemyDmg;
    addLog(state, `The ${state.enemy.name} hits you for ${enemyDmg} damage!`);

    if (state.hp <= 0) {
      addLog(state, `You have died!`);
      state.phase = 'GAME_OVER';
      return;
    }
  }

  const oldHp = state.hp;
  const healed = Math.min(state.maxHp - state.hp, healAmount);
  state.hp += healed;
  for (const slot of item.slots) {
    slot.slotted = null;
  }
  
  state.playerHealAmount = healed > 0 ? healed : null;
  state.playerDamageTaken = null;
  addLog(state, `You drank the potion and healed for ${healed} HP!`);
}

export function updatePendingLootLists(state: GameState) {
  if (!state.pendingLootGrid) {
    state.pendingLootGrid = [];
  }
  state.pendingLootItems = state.pendingLootGrid
    .filter((g) => g.itemType === 'equipment')
    .map((g) => g.item as Equipment);
  state.pendingLootDice = state.pendingLootGrid
    .filter((g) => g.itemType === 'die')
    .map((g) => g.item as Die);
}

export function syncPendingLoot(state: GameState) {
  if (!state.pendingLootSize) {
    state.pendingLootSize = { w: 4, h: 4 };
  }
  if (!state.pendingLootGrid) {
    state.pendingLootGrid = [];
  }

  if (
    state.pendingLootGrid.length === 0 &&
    (state.pendingLootItems.length > 0 || state.pendingLootDice.length > 0)
  ) {
    for (const item of state.pendingLootItems) {
      const w = item.width || 1;
      const h = item.height || 1;
      const space = findAvailableSpace(
        state.pendingLootGrid,
        w,
        h,
        state.pendingLootSize.w,
        state.pendingLootSize.h
      );
      if (space) {
        state.pendingLootGrid.push({
          id: 'loot_item_' + Date.now() + '_' + Math.random().toString(36).substring(2),
          itemType: 'equipment',
          item,
          x: space.x,
          y: space.y,
          width: w,
          height: h,
          rotated: space.rotated,
        });
      }
    }

    for (const die of state.pendingLootDice) {
      const space = findAvailableSpace(
        state.pendingLootGrid,
        1,
        1,
        state.pendingLootSize.w,
        state.pendingLootSize.h
      );
      if (space) {
        state.pendingLootGrid.push({
          id: 'loot_die_' + Date.now() + '_' + Math.random().toString(36).substring(2),
          itemType: 'die',
          item: die,
          x: space.x,
          y: space.y,
          width: 1,
          height: 1,
          rotated: false,
        });
      }
    }
  }

  updatePendingLootLists(state);
}

export function getAllAvailableEquipmentContainers(state: GameState): Equipment[] {
  const result: Equipment[] = [];
  const addContainer = (eq: Equipment | null) => {
    if (!eq) return;
    if (eq.storageGrid && eq.storageSize) {
      result.push(eq);
      for (const gItem of eq.storageGrid) {
        if (gItem.itemType === 'equipment') {
          addContainer(gItem.item as Equipment);
        }
      }
    }
  };

  const slots: EquipSlotType[] = ['shoulder', 'chest', 'legs', 'head', 'hands'];
  for (const slot of slots) {
    const eq = getEquippedSlotItem(state, slot);
    addContainer(eq);
  }
  return result;
}

export function generateLoot(state: GameState) {
  const rand = Math.random();
  
  state.pendingLootGrid = [];
  state.pendingLootSize = { w: 4, h: 4 };
  state.pendingLootDice = [];
  state.pendingLootItems = [];

  const count = Math.floor(Math.random() * 2) + 1;
  for (let i = 0; i < count; i++) {
    const diceData = getWeightedRandom(DICE_DATA);
    const newDie: Die = { type: diceData.type, element: generateRandomElement() };
    const space = findAvailableSpace(
      state.pendingLootGrid,
      1,
      1,
      state.pendingLootSize.w,
      state.pendingLootSize.h
    );
    if (space) {
      state.pendingLootGrid.push({
        id: 'loot_die_' + Date.now() + '_' + Math.random().toString(36).substring(2),
        itemType: 'die',
        item: newDie,
        x: space.x,
        y: space.y,
        width: 1,
        height: 1,
        rotated: false,
      });
    }
    const elementStr = newDie.element !== 'none' ? ` (${newDie.element})` : '';
    addLog(state, `Loot dropped: 1x ${newDie.type}${elementStr}`);
  }

  if (rand < (0.2 + state.roomNum * 0.05)) {
    const itemTemplate = getWeightedRandom(LOOT_DATA);
    const newEquipment: Equipment = { 
       id: 'item_' + Date.now() + Math.floor(Math.random() * 1000),
       itemType: itemTemplate.itemType,
       name: itemTemplate.name,
       slots: itemTemplate.slots.map((s): EquipmentSlot => ({ type: s === null ? 'Any' : s, slotted: null })),
       rarity: itemTemplate.rarity,
       width: itemTemplate.width,
       height: itemTemplate.height
    };
    const space = findAvailableSpace(
      state.pendingLootGrid,
      newEquipment.width,
      newEquipment.height,
      state.pendingLootSize.w,
      state.pendingLootSize.h
    );
    if (space) {
      state.pendingLootGrid.push({
        id: 'loot_item_' + Date.now() + '_' + Math.random().toString(36).substring(2),
        itemType: 'equipment',
        item: newEquipment,
        x: space.x,
        y: space.y,
        width: newEquipment.width,
        height: newEquipment.height,
        rotated: space.rotated,
      });
    }
    addLog(state, `Loot dropped: [${newEquipment.rarity}] ${newEquipment.name}`);
  }

  updatePendingLootLists(state);
}

export function slotDie(
  state: GameState, 
  dieIndex: number, 
  slotIndex: number, 
  source: string,
  targetEquipmentSource: string,
  targetEquipmentIndex: number = 0,
  targetContainerId?: string,
  sourceEquipmentSource?: string,
  sourceEquipmentIndex?: number,
  sourceContainerId?: string
) {
  const getEquipmentAt = (src: string, idx: number, cid?: string): Equipment | null => {
    if (['head', 'chest', 'hands', 'legs', 'shoulder'].includes(src)) {
      return getEquippedSlotItem(state, src as EquipSlotType);
    }
    if (src === 'stash') return state.stashGrid[idx]?.item as Equipment;
    if (src === 'storage' && cid) {
      const eq = findEquipmentById(state, cid);
      if (eq && eq.storageGrid) return eq.storageGrid[idx]?.item as Equipment;
    }
    if (src === 'pending') {
      syncPendingLoot(state);
      return state.pendingLootGrid[idx]?.item as Equipment;
    }
    return null;
  };

  const targetEquipment = getEquipmentAt(targetEquipmentSource, targetEquipmentIndex, targetContainerId);
  if (!targetEquipment) return;
  const targetSlot = targetEquipment.slots[slotIndex];
  if (!targetSlot) return;

  if (source === 'item_slot') {
    if (!sourceEquipmentSource) return;
    const sourceEquipment = getEquipmentAt(sourceEquipmentSource, sourceEquipmentIndex || 0, sourceContainerId);
    if (!sourceEquipment) return;
    
    if (sourceEquipmentSource === targetEquipmentSource && dieIndex === slotIndex && sourceEquipmentIndex === targetEquipmentIndex && sourceContainerId === targetContainerId) return;
    
    const sourceSlot = sourceEquipment.slots[dieIndex];
    if (!sourceSlot || !sourceSlot.slotted) return;
    
    const die = sourceSlot.slotted;
    if (targetSlot.type !== 'Any' && targetSlot.type !== die.type) {
      addLog(state, `Cannot slot a ${die.type} into a ${targetSlot.type} slot.`);
      return;
    }
    
    const targetSlotted = targetSlot.slotted;
    if (targetSlotted) {
      if (sourceSlot.type !== 'Any' && sourceSlot.type !== targetSlotted.type) {
        addLog(state, `Cannot swap, ${targetSlotted.type} doesn't fit in ${sourceSlot.type} slot.`);
        return;
      }
    }
    
    sourceEquipment.slots[dieIndex].slotted = targetSlotted;
    targetEquipment.slots[slotIndex].slotted = die;
    addLog(state, `Swapped dice.`);
    return;
  }

  // Handle slotting loose dice from grid/pending
  let die: Die | null = null;
  let sourceGrid: GridItem[] | null = null;
  
  if (source === 'pending') {
    syncPendingLoot(state);
    sourceGrid = state.pendingLootGrid;
    die = sourceGrid[dieIndex]?.item as Die;
  } else if (source === 'stash') {
    sourceGrid = state.stashGrid;
    die = sourceGrid[dieIndex]?.item as Die;
  } else if (source === 'storage' && sourceContainerId) {
    const eq = findEquipmentById(state, sourceContainerId);
    if (eq && eq.storageGrid) {
      sourceGrid = eq.storageGrid;
      die = sourceGrid[dieIndex]?.item as Die;
    }
  }

  if (!die) return;
  
  if (targetSlot.type !== 'Any' && targetSlot.type !== die.type) {
    addLog(state, `Cannot slot a ${die.type} into a ${targetSlot.type} slot.`);
    return;
  }
  
  const oldSlotted = targetSlot.slotted;
  if (oldSlotted) {
    if (sourceGrid) {
      sourceGrid[dieIndex].item = oldSlotted;
    }
  } else {
    if (sourceGrid) {
      sourceGrid.splice(dieIndex, 1);
    }
  }
  
  targetEquipment.slots[slotIndex].slotted = die;
  if (oldSlotted) {
    addLog(state, `Swapped ${die.type} with ${oldSlotted.type}.`);
  } else {
    addLog(state, `You slotted a ${die.type} into your ${targetEquipment.name}.`);
  }

  if (source === 'pending') {
    updatePendingLootLists(state);
  }
}

export function moveGridItem(
  state: GameState, 
  source: string, 
  sourceIndex: number, 
  target: string, 
  targetX: number, 
  targetY: number, 
  rotated: boolean
) {
  let sourceGrid: GridItem[] | null = null;
  if (source === 'stash') sourceGrid = state.stashGrid;
  else if (source === 'pending') {
    syncPendingLoot(state);
    sourceGrid = state.pendingLootGrid;
  } else {
    const eq = findEquipmentById(state, source);
    if (eq && eq.storageGrid) sourceGrid = eq.storageGrid;
  }

  let targetGrid: GridItem[] | null = null;
  let targetSize: { w: number, h: number } | null = null;
  if (target === 'stash') {
    targetGrid = state.stashGrid;
    targetSize = state.stashSize;
  } else if (target === 'pending') {
    syncPendingLoot(state);
    targetGrid = state.pendingLootGrid;
    targetSize = state.pendingLootSize;
  } else {
    const eq = findEquipmentById(state, target);
    if (eq && eq.storageGrid && eq.storageSize) {
      targetGrid = eq.storageGrid;
      targetSize = eq.storageSize;
    }
  }

  if (!sourceGrid || !targetGrid || !targetSize) return;
  
  const itemToMove = sourceGrid[sourceIndex];
  if (!itemToMove) return;

  const w = rotated ? itemToMove.height : itemToMove.width;
  const h = rotated ? itemToMove.width : itemToMove.height;

  // Check bounds
  if (targetX < 0 || targetY < 0 || targetX + w > targetSize.w || targetY + h > targetSize.h) {
    return; // out of bounds
  }

  // Check overlap (ignore itself)
  if (checkOverlap(targetX, targetY, w, h, targetGrid, itemToMove.id)) {
    return; // overlap
  }

  // Move
  sourceGrid.splice(sourceIndex, 1);
  itemToMove.x = targetX;
  itemToMove.y = targetY;
  itemToMove.rotated = rotated;
  targetGrid.push(itemToMove);

  if (source === 'pending' || target === 'pending') {
    updatePendingLootLists(state);
  }
}

export function takeAllLoot(state: GameState) {
  if (state.phase !== 'RAID_ROOM_END') return;
  
  syncPendingLoot(state);

  const containers = getAllAvailableEquipmentContainers(state);

  for (let i = 0; i < state.pendingLootGrid.length; i++) {
     const gridItem = state.pendingLootGrid[i];
     const w = gridItem.width;
     const h = gridItem.height;

     let placed = false;
     for (const container of containers) {
       if (!container.storageGrid || !container.storageSize) continue;
       const space = findAvailableSpace(
         container.storageGrid,
         w,
         h,
         container.storageSize.w,
         container.storageSize.h,
         gridItem.rotated
       );
       if (space) {
         state.pendingLootGrid.splice(i, 1);
         i--;

         container.storageGrid.push({
           id: gridItem.id,
           itemType: gridItem.itemType,
           item: gridItem.item,
           x: space.x,
           y: space.y,
           width: w,
           height: h,
           rotated: space.rotated
         });

         const name = gridItem.itemType === 'equipment' ? (gridItem.item as Equipment).name : `${(gridItem.item as Die).type} die`;
         addLog(state, `You picked up ${name}.`);
         placed = true;
         break;
       }
     }

     if (!placed) {
        const name = gridItem.itemType === 'equipment' ? (gridItem.item as Equipment).name : `${(gridItem.item as Die).type} die`;
        addLog(state, `No space in equipment for ${name}!`);
     }
  }

  updatePendingLootLists(state);
}

export function takeLootItem(state: GameState, itemIndex: number, type: 'item' | 'die', containerId?: string) {
  if (state.phase !== 'RAID_ROOM_END') return;

  syncPendingLoot(state);

  const gItem = state.pendingLootGrid[itemIndex];
  if (!gItem) return;

  const w = gItem.width;
  const h = gItem.height;

  let targetGrid: GridItem[] | null = null;
  let targetSize: { w: number, h: number } | null = null;

  if (containerId && containerId !== 'stash' && containerId !== 'pending') {
    const eq = findEquipmentById(state, containerId);
    if (eq && eq.storageGrid && eq.storageSize) {
      targetGrid = eq.storageGrid;
      targetSize = eq.storageSize;
    }
  }

  if (!targetGrid || !targetSize) {
    const containers = getAllAvailableEquipmentContainers(state);
    for (const container of containers) {
      if (!container.storageGrid || !container.storageSize) continue;
      const space = findAvailableSpace(container.storageGrid, w, h, container.storageSize.w, container.storageSize.h, gItem.rotated);
      if (space) {
        targetGrid = container.storageGrid;
        targetSize = container.storageSize;
        break;
      }
    }
  }

  if (!targetGrid || !targetSize) {
    addLog(state, 'Target grid is full!');
    return;
  }

  const space = findAvailableSpace(targetGrid, w, h, targetSize.w, targetSize.h, gItem.rotated);
  if (!space) {
    addLog(state, 'Target grid is full!');
    return;
  }

  state.pendingLootGrid.splice(itemIndex, 1);
  gItem.x = space.x;
  gItem.y = space.y;
  gItem.rotated = space.rotated;
  targetGrid.push(gItem);

  const name = gItem.itemType === 'equipment' ? (gItem.item as Equipment).name : `${(gItem.item as Die).type} die`;
  addLog(state, `You picked up ${name}.`);

  updatePendingLootLists(state);
}

export function extract(state: GameState) {
  if (state.phase !== 'RAID_ROOM_END' && state.phase !== 'RAID_BATTLE') return;
  
  if (state.phase === 'RAID_BATTLE' && state.enemy) {
    addLog(state, `You attempt to extract, but the ${state.enemy.name} gets a free hit!`);
    const enemyDmg = Math.floor(Math.random() * (state.enemy.maxDamage - state.enemy.minDamage + 1)) + state.enemy.minDamage;
    state.hp -= enemyDmg;
    state.playerDamageTaken = enemyDmg;
    addLog(state, `The ${state.enemy.name} hit you for ${enemyDmg} damage!`);
    
    if (state.hp <= 0) {
      addLog(state, `You have died! You lost your item.`);
      state.phase = 'GAME_OVER';
      return;
    }
  }
  
  addLog(state, 'You successfully extracted with your loot!');
  
  state.lastExtraction = {
    enemies: [...state.enemiesDefeated],
    items: []
  };
  
  state.phase = 'EXTRACTED';
  state.enemy = null;
  state.playerDamageTaken = null;
  state.enemyDamageTaken = null;
}

export function nextRoom(state: GameState) {
  if (state.phase !== 'RAID_ROOM_END') return;
  
  state.roomNum++;
  state.phase = 'RAID_BATTLE';
  const enemyTpl = enemiesByRoom(state.roomNum);
  state.enemy = { ...enemyTpl, hp: enemyTpl.maxHp };
  state.playerDamageTaken = null;
  state.playerHealAmount = null;
  state.enemyDamageTaken = null;
  state.pendingLootGrid = [];
  state.pendingLootItems = [];
  state.pendingLootDice = [];
  state.logs = [];
  addLog(state, `You proceed deeper... You enter room ${state.roomNum}. A ${state.enemy.name} appears!`);
}

export function acknowledgeDeath(state: GameState) {
  if (state.phase !== 'GAME_OVER') return;
  
  state.equippedHands = null;
  state.equippedChest = null;
  state.equippedLegs = null;
  state.equippedHead = null;
  state.equippedShoulder = null;
  state.hp = state.maxHp;
  state.playerDamageTaken = null;
  state.enemyDamageTaken = null;
  
  addLog(state, 'You wake up in your Stash, bruised and empty-handed.');
  state.phase = 'STASH';
  ensureNoviceEquipment(state);
}

export function acknowledgeExtract(state: GameState) {
  if (state.phase !== 'EXTRACTED') return;
  
  state.hp = state.maxHp;
  state.playerDamageTaken = null;
  state.enemyDamageTaken = null;
  addLog(state, 'You are back in your Stash.');
  state.phase = 'STASH';
  ensureNoviceEquipment(state);
}

function ensureNoviceEquipment(state: GameState) {
  if (!state.equippedHands) {
    state.equippedHands = {
      id: 'item_novice_' + Date.now(),
      slotType: 'hands',
      itemType: 'weapon',
      name: 'Novice Staff',
      slots: [{ type: 'd6', slotted: { type: 'd6', element: 'none' } }],
      rarity: 'Common',
      width: 1,
      height: 3,
    };
  }

  if (!state.equippedShoulder) {
    state.equippedShoulder = {
      id: 'shoulder_bag_' + Date.now(),
      slotType: 'shoulder',
      itemType: 'bag',
      name: 'Simple Shoulder Bag',
      slots: [],
      rarity: 'Common',
      width: 2,
      height: 2,
      storageGrid: [],
      storageSize: { w: 4, h: 4 },
    };
  }

  const allItems = [
    state.equippedHands,
    state.equippedChest,
    state.equippedLegs,
    state.equippedHead,
    state.equippedShoulder,
    ...state.stashGrid.filter(g => g.itemType === 'equipment').map(g => g.item as Equipment),
  ].filter(i => i !== null);

  const hasStaff = allItems.some(i => i.itemType !== 'potion' && !i.name.toLowerCase().includes('potion') && !i.name.toLowerCase().includes('flask'));

  if (!hasStaff) {
    const space = findAvailableSpace(state.stashGrid, 1, 3, state.stashSize.w, state.stashSize.h);
    if (space) {
      state.stashGrid.push({
        id: 'novice_staff_' + Date.now(),
        itemType: 'equipment',
        item: {
          id: 'ns_' + Date.now(),
          itemType: 'weapon',
          name: 'Novice Staff',
          slots: [{ type: 'd6', slotted: { type: 'd6', element: 'none' } }],
          rarity: 'Common',
          width: 1,
          height: 3
        },
        x: space.x,
        y: space.y,
        width: 1,
        height: 3,
        rotated: false
      });
      addLog(state, 'A Novice Staff with a slotted d6 has been added to your stash.');
    }
  }
}

export function placeSelectedItemAt(
  state: GameState,
  selectedItem: {
    type: 'item' | 'die';
    source: string;
    index: number;
    containerId?: string;
    itemSource?: string;
    itemIndex?: number;
    itemContainerId?: string;
  },
  targetContainerId: string,
  targetX: number,
  targetY: number
): boolean {
  if (state.phase !== 'STASH' && state.phase !== 'EXTRACTED' && state.phase !== 'RAID_ROOM_END') return false;

  let targetGrid: GridItem[] | null = null;
  let targetSize: { w: number, h: number } | null = null;
  let targetGridName = '';

  if (targetContainerId === 'stash') {
    targetGrid = state.stashGrid;
    targetSize = state.stashSize;
    targetGridName = 'stash';
  } else if (targetContainerId === 'pending') {
    syncPendingLoot(state);
    targetGrid = state.pendingLootGrid;
    targetSize = state.pendingLootSize;
    targetGridName = 'Encounter Loot';
  } else {
    const eq = findEquipmentById(state, targetContainerId);
    if (eq && eq.storageGrid && eq.storageSize) {
      targetGrid = eq.storageGrid;
      targetSize = eq.storageSize;
      targetGridName = eq.name;
    }
  }

  if (!targetGrid || !targetSize) return false;

  // Case 1: Item or die is already in stashGrid or a storage grid
  if (selectedItem.source === 'stash' || selectedItem.source === 'storage') {
    let sourceGrid: GridItem[] | null = null;
    if (selectedItem.source === 'stash') sourceGrid = state.stashGrid;
    else if (selectedItem.containerId) {
      const eq = findEquipmentById(state, selectedItem.containerId);
      if (eq && eq.storageGrid) sourceGrid = eq.storageGrid;
    }
    
    if (!sourceGrid) return false;
    const gItem = sourceGrid[selectedItem.index];
    if (!gItem) return false;

    const w = gItem.rotated ? gItem.height : gItem.width;
    const h = gItem.rotated ? gItem.width : gItem.height;

    // Check bounds
    if (targetX < 0 || targetY < 0 || targetX + w > targetSize.w || targetY + h > targetSize.h) {
      addLog(state, 'Item does not fit in those grid bounds.');
      return false;
    }

    // Check overlap ignoring itself
    if (checkOverlap(targetX, targetY, w, h, targetGrid, gItem.id)) {
      addLog(state, 'Target grid space is occupied.');
      return false;
    }

    // Perform move
    sourceGrid.splice(selectedItem.index, 1);
    gItem.x = targetX;
    gItem.y = targetY;
    targetGrid.push(gItem);

    if (targetContainerId === 'pending') {
      updatePendingLootLists(state);
    }
    return true;
  }

  // Case 2: Unequipping an item
  if (['head', 'chest', 'hands', 'legs', 'shoulder'].includes(selectedItem.source)) {
    const slot = selectedItem.source as EquipSlotType;
    const item = getEquippedSlotItem(state, slot);
    if (!item) return false;

    const w = item.width || 1;
    const h = item.height || 1;

    if (targetX < 0 || targetY < 0 || targetX + w > targetSize.w || targetY + h > targetSize.h) {
      addLog(state, 'Item does not fit in those grid bounds.');
      return false;
    }

    if (checkOverlap(targetX, targetY, w, h, targetGrid)) {
      addLog(state, 'Target grid space is occupied.');
      return false;
    }

    setEquippedSlotItem(state, slot, null);

    targetGrid.push({
      id: 'grid_eq_' + Date.now() + Math.random(),
      itemType: 'equipment',
      item,
      x: targetX,
      y: targetY,
      width: w,
      height: h,
      rotated: false,
    });
    addLog(state, `Moved ${item.name} to ${targetGridName}.`);

    if (targetContainerId === 'pending') {
      updatePendingLootLists(state);
    }
    return true;
  }

  // Case 3: Pending loot
  if (selectedItem.source === 'pending') {
    syncPendingLoot(state);
    const sourceGrid = state.pendingLootGrid;
    const gItem = sourceGrid ? sourceGrid[selectedItem.index] : null;
    if (gItem) {
      const w = gItem.rotated ? gItem.height : gItem.width;
      const h = gItem.rotated ? gItem.width : gItem.height;

      if (targetX < 0 || targetY < 0 || targetX + w > targetSize.w || targetY + h > targetSize.h) {
        addLog(state, 'Item does not fit in those grid bounds.');
        return false;
      }

      if (checkOverlap(targetX, targetY, w, h, targetGrid, gItem.id)) {
        addLog(state, 'Target grid space is occupied.');
        return false;
      }

      sourceGrid.splice(selectedItem.index, 1);
      gItem.x = targetX;
      gItem.y = targetY;
      targetGrid.push(gItem);
      addLog(
        state,
        `Moved ${gItem.itemType === 'equipment' ? (gItem.item as Equipment).name : (gItem.item as Die).type + ' die'} to ${targetGridName}.`
      );
      updatePendingLootLists(state);
      return true;
    }
  }

  // Case 4: Slotted die in equipment slot
  if (selectedItem.source === 'item_slot' && selectedItem.itemContainerId) {
    const sourceEquipment = findEquipmentById(state, selectedItem.itemContainerId);
    if (!sourceEquipment) return false;
    const slot = sourceEquipment.slots[selectedItem.index];
    if (!slot || !slot.slotted) return false;

    if (targetX < 0 || targetY < 0 || targetX + 1 > targetSize.w || targetY + 1 > targetSize.h) return false;
    if (checkOverlap(targetX, targetY, 1, 1, targetGrid)) {
      addLog(state, 'Target grid space is occupied.');
      return false;
    }

    const die = slot.slotted;
    slot.slotted = null;

    targetGrid.push({
      id: 'grid_unslot_' + Date.now() + Math.random(),
      itemType: 'die',
      item: die,
      x: targetX,
      y: targetY,
      width: 1,
      height: 1,
      rotated: false,
    });
    addLog(state, `Unslotted ${die.type} die into ${targetGridName}.`);

    if (targetContainerId === 'pending') {
      updatePendingLootLists(state);
    }
    return true;
  }

  return false;
}

export function canEquipInSlot(item: Equipment, slot: EquipSlotType): boolean {
  if (item.slotType !== slot) return false;
  if (slot === 'hands' && item.itemType !== 'weapon' && item.itemType !== 'potion') return false;
  return true;
}

export function getSelectedItemObj(
  state: GameState,
  selectedItem: {
    type: 'item' | 'die';
    source: string;
    index: number;
    containerId?: string;
  } | null
): Equipment | Die | null {
  if (!selectedItem) return null;
  if (selectedItem.source === 'pending') {
    syncPendingLoot(state);
    if (state.pendingLootGrid && state.pendingLootGrid[selectedItem.index]) {
      return state.pendingLootGrid[selectedItem.index].item;
    }
    if (selectedItem.type === 'item') return state.pendingLootItems[selectedItem.index];
    if (selectedItem.type === 'die') return state.pendingLootDice[selectedItem.index];
  }
  if (selectedItem.source === 'stash') {
    const gItem = state.stashGrid[selectedItem.index];
    return gItem ? gItem.item : null;
  }
  if (selectedItem.source === 'storage' && selectedItem.containerId) {
    const eq = findEquipmentById(state, selectedItem.containerId);
    if (eq && eq.storageGrid) {
      const gItem = eq.storageGrid[selectedItem.index];
      return gItem ? gItem.item : null;
    }
  }
  if (selectedItem.source === 'item_slot' && selectedItem.containerId) {
    const eq = findEquipmentById(state, selectedItem.containerId);
    if (eq && eq.slots[selectedItem.index]) {
      return eq.slots[selectedItem.index].slotted;
    }
  }
  if (['head', 'chest', 'hands', 'legs', 'shoulder'].includes(selectedItem.source)) {
    return getEquippedSlotItem(state, selectedItem.source as EquipSlotType);
  }
  return null;
}

export function getEquippedSlotItem(state: GameState, slot: EquipSlotType): Equipment | null {
  if (slot === 'head') return state.equippedHead;
  if (slot === 'chest') return state.equippedChest;
  if (slot === 'hands') return state.equippedHands;
  if (slot === 'legs') return state.equippedLegs;
  if (slot === 'shoulder') return state.equippedShoulder;
  return null;
}

export function setEquippedSlotItem(state: GameState, slot: EquipSlotType, item: Equipment | null) {
  if (slot === 'head') state.equippedHead = item;
  else if (slot === 'chest') state.equippedChest = item;
  else if (slot === 'hands') state.equippedHands = item;
  else if (slot === 'legs') state.equippedLegs = item;
  else if (slot === 'shoulder') state.equippedShoulder = item;
}

export function findEquipmentById(state: GameState, id: string): Equipment | null {
  const searchInEquipment = (eq: Equipment | null): Equipment | null => {
    if (!eq) return null;
    if (eq.id === id) return eq;
    if (eq.storageGrid) {
      for (const gItem of eq.storageGrid) {
        if (gItem.itemType === 'equipment') {
          const res = searchInEquipment(gItem.item as Equipment);
          if (res) return res;
        }
      }
    }
    return null;
  };

  const slots: EquipSlotType[] = ['head', 'chest', 'hands', 'legs', 'shoulder'];
  for (const slot of slots) {
    const eq = getEquippedSlotItem(state, slot);
    const res = searchInEquipment(eq);
    if (res) return res;
  }

  for (const gItem of state.stashGrid) {
    if (gItem.itemType === 'equipment') {
      const res = searchInEquipment(gItem.item as Equipment);
      if (res) return res;
    }
  }

  return null;
}

