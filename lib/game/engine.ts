import { GameState, DieType, Equipment, Rarity, EquipmentSlot } from './types';
import lootParams from './loot-table.json';

export function rollDice(max: number): number {
  return Math.floor(Math.random() * max) + 1;
}

export const ITEM_WEIGHTS = {
  die: 0.1,
  item: 2.0
};
export const MAX_WEIGHT = 10.0;

export function getInventoryWeight(state: GameState): number {
  let weight = state.inventoryDice.length * ITEM_WEIGHTS.die + state.inventoryItems.length * ITEM_WEIGHTS.item;
  if (state.equippedHands) {
    weight += ITEM_WEIGHTS.item;
    weight += state.equippedHands.slots.filter(s => s.slotted !== null).length * ITEM_WEIGHTS.die;
  }
  if (state.equippedBelt) {
    weight += ITEM_WEIGHTS.item;
    weight += state.equippedBelt.slots.filter(s => s.slotted !== null).length * ITEM_WEIGHTS.die;
  }
  return weight;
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

export const enemiesByRoom = (roomNum: number) => {
  if (roomNum < 3) {
    return { name: 'Goblin', maxHp: 6, minDamage: 1, maxDamage: 3 };
  } else if (roomNum < 6) {
    return { name: 'Orc', maxHp: 15, minDamage: 2, maxDamage: 5 };
  } else {
    return { name: 'Troll', maxHp: 25, minDamage: 4, maxDamage: 8 };
  }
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

export function attackEnemy(state: GameState, attacks: {die: DieType, damage: number}[]) {
  if (state.phase !== 'RAID_BATTLE' || !state.enemy) return;
  
  state.playerDamageTaken = null;
  state.enemyDamageTaken = null;

  let totalEnemyDamage = 0;

  for (const {die, damage} of attacks) {
    addLog(state, `You rolled a ${die} for ${damage} damage!`);
    state.enemy.hp -= damage;
    totalEnemyDamage += damage;
    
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
  if (!item || item.itemType !== 'potion' || !item.slots[0].slotted) {
    addLog(state, `Your flask is empty.`);
    return;
  }
  
  // If in combat, enemy attacks first
  if (state.phase === 'RAID_BATTLE' && state.enemy) {
    const enemyDmg = Math.floor(Math.random() * (state.enemy.maxDamage - state.enemy.minDamage + 1)) + state.enemy.minDamage;
    state.hp -= enemyDmg;
    state.playerDamageTaken = enemyDmg;
    addLog(state, `The ${state.enemy.name} hits you for ${enemyDmg} damage!`);

    if (state.hp <= 0) {
      addLog(state, `You have died!`);
      state.phase = 'GAME_OVER';
      return; // Can't heal if dead
    }
  }

  const oldHp = state.hp;
  state.hp = Math.min(state.maxHp, state.hp + healAmount);
  item.slots[0].slotted = null; // consume die
  
  const healed = state.hp - oldHp;
  addLog(state, `You drank the potion and healed for ${healed} HP!`);
}

export function generateLoot(state: GameState) {
  const rand = Math.random();
  const dtypes: DieType[] = ['d6', 'd8', 'd10', 'd12', 'd20'];
  
  // Clear any old pending loot conceptually
  state.pendingLootDice = [];
  state.pendingLootItems = [];

  // Loot some dice
  const type = dtypes[Math.floor(Math.random() * Math.min(dtypes.length, Math.ceil(state.roomNum / 2)))];
  const count = Math.floor(Math.random() * 2) + 1;
  for (let i = 0; i < count; i++) {
    if (state.enemy?.name === 'Orc' && Math.random() < 0.3) {
      state.pendingLootDice.push('d6+1');
      addLog(state, `Loot dropped: 1x d6+1`);
    } else {
      state.pendingLootDice.push(type);
      addLog(state, `Loot dropped: 1x ${type}`);
    }
  }

  // Maybe loot a item
  if (rand < (0.2 + state.roomNum * 0.05)) {
    const rawItems = lootParams.items;
    const itemTemplate = rawItems[Math.floor(Math.random() * Math.min(rawItems.length, Math.ceil(state.roomNum / 3) + 1))];
    const newEquipment: Equipment = { 
       id: 'item_' + Date.now() + Math.floor(Math.random() * 1000),
       itemType: itemTemplate.name.toLowerCase().includes('potion') || itemTemplate.name.toLowerCase().includes('flask') ? 'potion' : 'weapon',
       name: itemTemplate.name,
       slots: itemTemplate.slots.map(s => ({ type: s === null ? 'Any' : s, slotted: null })) as any,
       rarity: itemTemplate.rarity as Rarity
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
    targetEquipment = state.inventoryItems[targetEquipmentIndex];
  } else if (targetEquipmentSource === 'stash') {
    targetEquipment = state.stashItems[targetEquipmentIndex];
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
    else if (sourceEquipmentSource === 'inventory') sourceEquipment = state.inventoryItems[sourceEquipmentIndex!];
    else if (sourceEquipmentSource === 'stash') sourceEquipment = state.stashItems[sourceEquipmentIndex!];
    else if (sourceEquipmentSource === 'pending') sourceEquipment = state.pendingLootItems[sourceEquipmentIndex!];
    
    if (!sourceEquipment) return;
    if (sourceEquipmentSource === targetEquipmentSource && dieIndex === slotIndex && sourceEquipmentIndex === targetEquipmentIndex) return;
    
    sourceSlot = sourceEquipment.slots[dieIndex];
    
    if (!sourceSlot || !sourceSlot.slotted) return;
    
    const die = sourceSlot.slotted;
    if (targetSlot.type !== 'Any' && targetSlot.type !== die && !(targetSlot.type === 'd6' && die === 'd6+1')) {
      addLog(state, `Cannot slot a ${die} into a ${targetSlot.type} slot.`);
      return;
    }
    
    const targetSlotted = targetSlot.slotted;
    
    // Check weight if moving across boundaries
    const isTargetLocal = targetEquipmentSource === 'hands' || targetEquipmentSource === 'belt' || targetEquipmentSource === 'inventory';
    const isSourceLocal = sourceEquipmentSource === 'hands' || sourceEquipmentSource === 'belt' || sourceEquipmentSource === 'inventory';
    
    let weightIncrease = 0;
    if (isTargetLocal && !isSourceLocal && !targetSlotted) {
      weightIncrease = ITEM_WEIGHTS.die;
    } else if (!isTargetLocal && isSourceLocal && targetSlotted) {
      weightIncrease = ITEM_WEIGHTS.die;
    }

    if (weightIncrease > 0 && getInventoryWeight(state) + weightIncrease > MAX_WEIGHT) {
      addLog(state, 'Cannot swap, inventory is too heavy!');
      return;
    }

    if (targetSlotted) {
      if (sourceSlot.type !== 'Any' && sourceSlot.type !== targetSlotted && !(sourceSlot.type === 'd6' && targetSlotted === 'd6+1')) {
        addLog(state, `Cannot swap, ${targetSlotted} doesn't fit in ${sourceSlot.type} slot.`);
        return;
      }
    }
    
    sourceEquipment.slots[dieIndex].slotted = targetSlotted;
    targetEquipment.slots[slotIndex].slotted = die;
    
    addLog(state, `Swapped dice.`);
    return;
  }

  const arr = source === 'pending' ? state.pendingLootDice : source === 'stash' ? state.stashDice : state.inventoryDice;
  
  if (dieIndex < 0 || dieIndex >= arr.length) return;
  
  const die = arr[dieIndex];
  
  const isTargetLocal = targetEquipmentSource === 'hands' || targetEquipmentSource === 'belt' || targetEquipmentSource === 'inventory';
  const isSourceExternal = source === 'pending' || source === 'stash';
  
  if (isTargetLocal && isSourceExternal && !targetSlot.slotted && getInventoryWeight(state) + ITEM_WEIGHTS.die > MAX_WEIGHT) {
     addLog(state, 'Cannot slot, inventory is too heavy!');
     return;
  }
  
  if (targetSlot.type !== 'Any' && targetSlot.type !== die && !(targetSlot.type === 'd6' && die === 'd6+1')) {
    addLog(state, `Cannot slot a ${die} into a ${targetSlot.type} slot.`);
    return;
  }
  
  const oldSlotted = targetSlot.slotted;
  if (oldSlotted) {
    arr[dieIndex] = oldSlotted;
  } else {
    arr.splice(dieIndex, 1);
  }
  
  targetEquipment.slots[slotIndex].slotted = die;
  
  if (oldSlotted) {
    addLog(state, `Swapped ${die} with ${oldSlotted}.`);
  } else {
    addLog(state, `You slotted a ${die} into your ${targetEquipmentName}.`);
  }
}

export function takeDie(state: GameState, dieIndex: number) {
  if (state.phase !== 'RAID_ROOM_END') return;
  if (getInventoryWeight(state) + ITEM_WEIGHTS.die > MAX_WEIGHT) {
     addLog(state, 'Inventory is too heavy!');
     return;
  }
  if (dieIndex >= 0 && dieIndex < state.pendingLootDice.length) {
     const die = state.pendingLootDice.splice(dieIndex, 1)[0];
     state.inventoryDice.push(die);
     addLog(state, `You put a ${die} in your inventory.`);
  }
}

export function takeItems(state: GameState) {
  if (state.phase !== 'RAID_ROOM_END') return;
  
  for (let i = state.pendingLootItems.length - 1; i >= 0; i--) {
     if (getInventoryWeight(state) + ITEM_WEIGHTS.item > MAX_WEIGHT) {
        addLog(state, 'Inventory is too heavy!');
        break;
     }
     const st = state.pendingLootItems.splice(i, 1)[0];
     state.inventoryItems.push(st);
     addLog(state, `You picked up ${st.name}.`);
  }
}

export function takeAllLoot(state: GameState) {
  if (state.phase !== 'RAID_ROOM_END') return;
  
  for (let i = state.pendingLootItems.length - 1; i >= 0; i--) {
     if (getInventoryWeight(state) + ITEM_WEIGHTS.item > MAX_WEIGHT) {
        addLog(state, 'Inventory is too heavy!');
        break;
     }
     const st = state.pendingLootItems.splice(i, 1)[0];
     state.inventoryItems.push(st);
     addLog(state, `You picked up ${st.name}.`);
  }
  
  for (let i = state.pendingLootDice.length - 1; i >= 0; i--) {
     if (getInventoryWeight(state) + ITEM_WEIGHTS.die > MAX_WEIGHT) {
        addLog(state, 'Inventory is too heavy!');
        break;
     }
     const die = state.pendingLootDice.splice(i, 1)[0];
     state.inventoryDice.push(die);
     addLog(state, `You put a ${die} in your inventory.`);
  }
}

export function moveAllToStash(state: GameState) {
  if (state.phase !== 'STASH') return;
  for (const st of state.inventoryItems) {
     state.stashItems.push(st);
  }
  state.inventoryItems = [];
  for (const die of state.inventoryDice) {
     state.stashDice.push(die);
  }
  state.inventoryDice = [];
}

export function takeStashItem(state: GameState, itemIndex: number, type: 'item' | 'die') {
  if (state.phase !== 'STASH') return;
  if (type === 'item') {
     if (getInventoryWeight(state) + ITEM_WEIGHTS.item > MAX_WEIGHT) return;
     if (itemIndex >= 0 && itemIndex < state.stashItems.length) {
       state.inventoryItems.push(state.stashItems.splice(itemIndex, 1)[0]);
     }
  } else {
     if (getInventoryWeight(state) + ITEM_WEIGHTS.die > MAX_WEIGHT) return;
     if (itemIndex >= 0 && itemIndex < state.stashDice.length) {
       state.inventoryDice.push(state.stashDice.splice(itemIndex, 1)[0]);
     }
  }
}

export function takeLootItem(state: GameState, itemIndex: number, type: 'item' | 'die') {
  if (state.phase !== 'RAID_ROOM_END') return;
  if (type === 'item') {
     if (getInventoryWeight(state) + ITEM_WEIGHTS.item > MAX_WEIGHT) return;
     if (itemIndex >= 0 && itemIndex < state.pendingLootItems.length) {
       state.inventoryItems.push(state.pendingLootItems.splice(itemIndex, 1)[0]);
     }
  } else {
     if (getInventoryWeight(state) + ITEM_WEIGHTS.die > MAX_WEIGHT) return;
     if (itemIndex >= 0 && itemIndex < state.pendingLootDice.length) {
       state.inventoryDice.push(state.pendingLootDice.splice(itemIndex, 1)[0]);
     }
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
    items: [...state.inventoryItems]
  };
  
  // Keep equipped item on player
  // if (state.equippedHands) {
  //   state.stashItems.push(state.equippedHands);
  //   state.equippedHands = null;
  // }
  
  // Save all found items to stash
  for (const item of state.inventoryItems) {
    state.stashItems.push(item);
  }
  for (const die of state.inventoryDice) {
    state.stashDice.push(die);
  }
  state.inventoryItems = [];
  state.inventoryDice = [];
  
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
  state.enemyDamageTaken = null;
  state.logs = [];
  addLog(state, `You proceed deeper... You enter room ${state.roomNum}. A ${state.enemy.name} appears!`);
}

export function acknowledgeDeath(state: GameState) {
  if (state.phase !== 'GAME_OVER') return;

  
  // Lose equipped item and raid loot
  state.equippedHands = null;
  state.inventoryItems = [];
  state.inventoryDice = [];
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
    ...state.stashItems,
    ...state.inventoryItems,
  ].filter(i => i !== null) as Equipment[];

  const hasStaff = allItems.some(i => i.itemType !== 'potion' && !i.name.toLowerCase().includes('potion') && !i.name.toLowerCase().includes('flask'));

  if (!hasStaff) {
    state.stashItems.push({
      id: 'novice_staff_' + Date.now(),
      itemType: 'weapon',
      name: 'Novice Staff',
      slots: [{ type: 'd6', slotted: 'd6' }],
      rarity: 'Common'
    });
    addLog(state, 'A Novice Staff with a slotted d6 has been added to your stash.');
  }
}
