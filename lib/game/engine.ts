import { GameState, DieType, Equipment, Rarity, EquipmentSlot, Die, ElementType, GridItem } from './types';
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
  if (!state.equippedHands && !state.equippedBelt) {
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

export function drinkPotion(state: GameState, healAmount: number, equipmentSource: 'hands' | 'belt') {
  const item = equipmentSource === 'hands' ? state.equippedHands : state.equippedBelt;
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
  state.hp = Math.min(state.maxHp, state.hp + healAmount);
  for (const slot of item.slots) {
    slot.slotted = null;
  }
  
  const healed = state.hp - oldHp;
  state.playerHealAmount = healed > 0 ? healed : null;
  state.playerDamageTaken = null;
  addLog(state, `You drank the potion and healed for ${healed} HP!`);
}

export function generateLoot(state: GameState) {
  const rand = Math.random();
  
  state.pendingLootDice = [];
  state.pendingLootItems = [];

  const count = Math.floor(Math.random() * 2) + 1;
  for (let i = 0; i < count; i++) {
    const diceData = getWeightedRandom(DICE_DATA);
    const newDie: Die = { type: diceData.type, element: generateRandomElement() };
    state.pendingLootDice.push(newDie);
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
    state.pendingLootItems.push(newEquipment);
    addLog(state, `Loot dropped: [${newEquipment.rarity}] ${newEquipment.name}`);
  }
}

export function slotDie(
  state: GameState, 
  dieIndex: number, 
  slotIndex: number, 
  source: 'pending' | 'inventory' | 'stash' | 'item_slot',
  targetEquipmentSource: 'hands' | 'belt' | 'inventory' | 'stash' | 'pending' = 'hands',
  targetEquipmentIndex: number = 0,
  sourceEquipmentSource?: 'hands' | 'belt' | 'inventory' | 'stash' | 'pending',
  sourceEquipmentIndex?: number
) {
  let targetSlot: EquipmentSlot | null = null;
  let targetEquipmentName = '';
  let targetEquipment: Equipment | null = null;
  if (targetEquipmentSource === 'hands') {
    targetEquipment = state.equippedHands;
  } else if (targetEquipmentSource === 'belt') {
    targetEquipment = state.equippedBelt;
  } else if (targetEquipmentSource === 'inventory') {
    targetEquipment = state.inventoryGrid[targetEquipmentIndex]?.item as Equipment;
  } else if (targetEquipmentSource === 'stash') {
    targetEquipment = state.stashGrid[targetEquipmentIndex]?.item as Equipment;
  } else if (targetEquipmentSource === 'pending') {
    targetEquipment = state.pendingLootItems[targetEquipmentIndex];
  }
  if (!targetEquipment) return;
  targetSlot = targetEquipment.slots[slotIndex];
  targetEquipmentName = targetEquipment.name;
  
  if (source === 'item_slot') {
    let sourceSlot: EquipmentSlot | null = null;
    let sourceEquipment: Equipment | null = null;
    if (sourceEquipmentSource === 'hands') sourceEquipment = state.equippedHands;
    else if (sourceEquipmentSource === 'belt') sourceEquipment = state.equippedBelt;
    else if (sourceEquipmentSource === 'inventory') sourceEquipment = state.inventoryGrid[sourceEquipmentIndex!]?.item as Equipment;
    else if (sourceEquipmentSource === 'stash') sourceEquipment = state.stashGrid[sourceEquipmentIndex!]?.item as Equipment;
    else if (sourceEquipmentSource === 'pending') sourceEquipment = state.pendingLootItems[sourceEquipmentIndex!];
    
    if (!sourceEquipment) return;
    if (sourceEquipmentSource === targetEquipmentSource && dieIndex === slotIndex && sourceEquipmentIndex === targetEquipmentIndex) return;
    
    sourceSlot = sourceEquipment.slots[dieIndex];
    
    if (!sourceSlot || !sourceSlot.slotted) return;
    
    const die = sourceSlot.slotted;
    if (targetSlot.type !== 'Any' && targetSlot.type !== die.type && !(targetSlot.type === 'd6' && die.type === 'd6+1')) {
      addLog(state, `Cannot slot a ${die.type} into a ${targetSlot.type} slot.`);
      return;
    }
    
    const targetSlotted = targetSlot.slotted;
    
    const isTargetLocal = targetEquipmentSource === 'hands' || targetEquipmentSource === 'belt' || targetEquipmentSource === 'inventory';
    const isSourceLocal = sourceEquipmentSource === 'hands' || sourceEquipmentSource === 'belt' || sourceEquipmentSource === 'inventory';
    
    let weightIncrease = 0;
    if (isTargetLocal && !isSourceLocal && !targetSlotted) {
      weightIncrease = ITEM_WEIGHTS.die;
    } else if (!isTargetLocal && isSourceLocal && targetSlotted) {
      weightIncrease = ITEM_WEIGHTS.die;
    }



    if (targetSlotted) {
      if (sourceSlot.type !== 'Any' && sourceSlot.type !== targetSlotted.type && !(sourceSlot.type === 'd6' && targetSlotted.type === 'd6+1')) {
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
    die = state.pendingLootDice[dieIndex];
  } else if (source === 'stash') {
    sourceGrid = state.stashGrid;
    die = sourceGrid[dieIndex]?.item as Die;
  } else if (source === 'inventory') {
    sourceGrid = state.inventoryGrid;
    die = sourceGrid[dieIndex]?.item as Die;
  }

  if (!die) return;
  
  const isTargetLocal = targetEquipmentSource === 'hands' || targetEquipmentSource === 'belt' || targetEquipmentSource === 'inventory';
  const isSourceExternal = source === 'pending' || source === 'stash';
  

  
  if (targetSlot.type !== 'Any' && targetSlot.type !== die.type && !(targetSlot.type === 'd6' && die.type === 'd6+1')) {
    addLog(state, `Cannot slot a ${die.type} into a ${targetSlot.type} slot.`);
    return;
  }
  
  const oldSlotted = targetSlot.slotted;
  if (oldSlotted) {
    if (source === 'pending') {
      state.pendingLootDice[dieIndex] = oldSlotted;
    } else if (sourceGrid) {
      sourceGrid[dieIndex].item = oldSlotted;
    }
  } else {
    if (source === 'pending') {
      state.pendingLootDice.splice(dieIndex, 1);
    } else if (sourceGrid) {
      sourceGrid.splice(dieIndex, 1);
    }
  }
  
  targetEquipment.slots[slotIndex].slotted = die;
  
  if (oldSlotted) {
    addLog(state, `Swapped ${die.type} with ${oldSlotted.type}.`);
  } else {
    addLog(state, `You slotted a ${die.type} into your ${targetEquipmentName}.`);
  }
}

export function moveGridItem(
  state: GameState, 
  source: 'stash' | 'inventory', 
  sourceIndex: number, 
  target: 'stash' | 'inventory', 
  targetX: number, 
  targetY: number, 
  rotated: boolean
) {
  const sourceGrid = source === 'stash' ? state.stashGrid : state.inventoryGrid;
  const targetGrid = target === 'stash' ? state.stashGrid : state.inventoryGrid;
  const targetSize = target === 'stash' ? state.stashSize : state.inventorySize;
  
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
}

export function takeAllLoot(state: GameState) {
  if (state.phase !== 'RAID_ROOM_END') return;
  
  // Loot items
  for (let i = state.pendingLootItems.length - 1; i >= 0; i--) {
     const st = state.pendingLootItems[i];
     const itemW = st.width || 1;
     const itemH = st.height || 1;



     const space = findAvailableSpace(state.inventoryGrid, itemW, itemH, state.inventorySize.w, state.inventorySize.h);
     if (!space) {
        addLog(state, `No grid space for ${st.name}!`);
        continue;
     }

     state.pendingLootItems.splice(i, 1);
     state.inventoryGrid.push({
       id: 'inv_' + Date.now() + '_' + Math.random().toString(36).substring(2),
       itemType: 'equipment',
       item: st,
       x: space.x,
       y: space.y,
       width: itemW,
       height: itemH,
       rotated: space.rotated
     });
     addLog(state, `You picked up ${st.name}.`);
  }
  
  // Loot dice
  for (let i = state.pendingLootDice.length - 1; i >= 0; i--) {

     const die = state.pendingLootDice[i];
     const space = findAvailableSpace(state.inventoryGrid, 1, 1, state.inventorySize.w, state.inventorySize.h);
     if (!space) {
        addLog(state, `No grid space for ${die.type} die!`);
        continue;
     }
     state.pendingLootDice.splice(i, 1);
     state.inventoryGrid.push({
       id: 'inv_die_' + Date.now() + '_' + Math.random().toString(36).substring(2),
       itemType: 'die',
       item: die,
       x: space.x,
       y: space.y,
       width: 1,
       height: 1,
       rotated: false
     });
     addLog(state, `You put a ${die.type} die in your inventory.`);
  }
}

export function moveAllToStash(state: GameState) {
  if (state.phase !== 'STASH') return;
  
  const toMove = [...state.inventoryGrid];
  state.inventoryGrid = [];

  for (const gItem of toMove) {
    const space = findAvailableSpace(state.stashGrid, gItem.width, gItem.height, state.stashSize.w, state.stashSize.h, gItem.rotated);
    if (!space) {
      addLog(state, 'Stash grid is full! Dropping item.');
      continue;
    }
    gItem.x = space.x;
    gItem.y = space.y;
    state.stashGrid.push(gItem);
  }
}

export function takeStashItem(state: GameState, itemIndex: number) {
  if (state.phase !== 'STASH') return;
  const gItem = state.stashGrid[itemIndex];
  if (!gItem) return;
  

  
  const space = findAvailableSpace(state.inventoryGrid, gItem.width, gItem.height, state.inventorySize.w, state.inventorySize.h, gItem.rotated);
  if (!space) {
    addLog(state, 'Inventory grid is full!');
    return;
  }
  
  state.stashGrid.splice(itemIndex, 1);
  gItem.x = space.x;
  gItem.y = space.y;
  state.inventoryGrid.push(gItem);
}

export function takeLootItem(state: GameState, itemIndex: number, type: 'item' | 'die') {
  if (state.phase !== 'RAID_ROOM_END') return;
  if (type === 'item') {

     const st = state.pendingLootItems[itemIndex];
     if (!st) return;
     const itemW = st.width || 1;
     const itemH = st.height || 1;
     const space = findAvailableSpace(state.inventoryGrid, itemW, itemH, state.inventorySize.w, state.inventorySize.h);
     if (!space) {
       addLog(state, 'Inventory grid is full!');
       return;
     }
     state.pendingLootItems.splice(itemIndex, 1);
     state.inventoryGrid.push({
       id: 'inv_' + Date.now() + '_' + Math.random().toString(36).substring(2),
       itemType: 'equipment',
       item: st,
       x: space.x,
       y: space.y,
       width: itemW,
       height: itemH,
       rotated: space.rotated
     });
     addLog(state, `You picked up ${st.name}.`);
  } else {

     const die = state.pendingLootDice[itemIndex];
     if (!die) return;
     const space = findAvailableSpace(state.inventoryGrid, 1, 1, state.inventorySize.w, state.inventorySize.h);
     if (!space) {
       addLog(state, 'Inventory grid is full!');
       return;
     }
     state.pendingLootDice.splice(itemIndex, 1);
     state.inventoryGrid.push({
       id: 'inv_die_' + Date.now() + '_' + Math.random().toString(36).substring(2),
       itemType: 'die',
       item: die,
       x: space.x,
       y: space.y,
       width: 1,
       height: 1,
       rotated: false
     });
     addLog(state, `You put a ${die.type} die in your inventory.`);
  }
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
    items: state.inventoryGrid.filter(g => g.itemType === 'equipment').map(g => g.item as Equipment)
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
  state.pendingLootItems = [];
  state.pendingLootDice = [];
  state.logs = [];
  addLog(state, `You proceed deeper... You enter room ${state.roomNum}. A ${state.enemy.name} appears!`);
}

export function acknowledgeDeath(state: GameState) {
  if (state.phase !== 'GAME_OVER') return;
  
  state.equippedHands = null;
  state.inventoryGrid = [];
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
  const allItems = [
    state.equippedHands,
    state.equippedBelt,
    ...state.stashGrid.filter(g => g.itemType === 'equipment').map(g => g.item as Equipment),
    ...state.inventoryGrid.filter(g => g.itemType === 'equipment').map(g => g.item as Equipment),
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
    source: 'hands' | 'belt' | 'inventory' | 'stash' | 'pending' | 'item_slot';
    index: number;
    itemSource?: 'hands' | 'belt' | 'inventory' | 'stash' | 'pending';
    itemIndex?: number;
  },
  targetGridName: 'stash' | 'inventory',
  targetX: number,
  targetY: number
): boolean {
  const targetGrid = targetGridName === 'stash' ? state.stashGrid : state.inventoryGrid;
  const targetSize = targetGridName === 'stash' ? state.stashSize : state.inventorySize;

  // Case 1: Item or die is already in stashGrid or inventoryGrid
  if (selectedItem.source === 'stash' || selectedItem.source === 'inventory') {
    const sourceGrid = selectedItem.source === 'stash' ? state.stashGrid : state.inventoryGrid;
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
    return true;
  }

  // Case 2: Equipped item in hands or belt
  if (selectedItem.source === 'hands' || selectedItem.source === 'belt') {
    const item = selectedItem.source === 'hands' ? state.equippedHands : state.equippedBelt;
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

    if (selectedItem.source === 'hands') state.equippedHands = null;
    else state.equippedBelt = null;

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
    return true;
  }

  // Case 3: Pending loot
  if (selectedItem.source === 'pending') {
    if (selectedItem.type === 'item') {
      const item = state.pendingLootItems[selectedItem.index];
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



      state.pendingLootItems.splice(selectedItem.index, 1);
      targetGrid.push({
        id: 'grid_pending_' + Date.now() + Math.random(),
        itemType: 'equipment',
        item,
        x: targetX,
        y: targetY,
        width: w,
        height: h,
        rotated: false,
      });
      addLog(state, `Picked up ${item.name}.`);
      return true;
    } else {
      const die = state.pendingLootDice[selectedItem.index];
      if (!die) return false;

      if (targetX < 0 || targetY < 0 || targetX + 1 > targetSize.w || targetY + 1 > targetSize.h) {
        return false;
      }

      if (checkOverlap(targetX, targetY, 1, 1, targetGrid)) {
        addLog(state, 'Target grid space is occupied.');
        return false;
      }



      state.pendingLootDice.splice(selectedItem.index, 1);
      targetGrid.push({
        id: 'grid_die_' + Date.now() + Math.random(),
        itemType: 'die',
        item: die,
        x: targetX,
        y: targetY,
        width: 1,
        height: 1,
        rotated: false,
      });
      addLog(state, `Put ${die.type} die in ${targetGridName}.`);
      return true;
    }
  }

  // Case 4: Slotted die in equipment slot
  if (selectedItem.source === 'item_slot') {
    let sourceEquipment: Equipment | null = null;
    if (selectedItem.itemSource === 'hands') sourceEquipment = state.equippedHands;
    else if (selectedItem.itemSource === 'belt') sourceEquipment = state.equippedBelt;
    else if (selectedItem.itemSource === 'inventory') sourceEquipment = state.inventoryGrid[selectedItem.itemIndex!]?.item as Equipment;
    else if (selectedItem.itemSource === 'stash') sourceEquipment = state.stashGrid[selectedItem.itemIndex!]?.item as Equipment;
    else if (selectedItem.itemSource === 'pending') sourceEquipment = state.pendingLootItems[selectedItem.itemIndex!];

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
    return true;
  }

  return false;
}

