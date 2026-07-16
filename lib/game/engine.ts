import { GameState, DieType, Staff, Rarity } from './types';
import lootParams from './loot-table.json';

export function rollDice(max: number): number {
  return Math.floor(Math.random() * max) + 1;
}

export const ITEM_WEIGHTS = {
  die: 0.1,
  staff: 2.0
};
export const MAX_WEIGHT = 10.0;

export function getInventoryWeight(state: GameState): number {
  let weight = state.inventoryDice.length * ITEM_WEIGHTS.die + state.inventoryStaves.length * ITEM_WEIGHTS.staff;
  if (state.equippedStaff) {
    weight += ITEM_WEIGHTS.staff;
    weight += state.equippedStaff.slots.filter(s => s.slotted !== null).length * ITEM_WEIGHTS.die;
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
  if (!state.equippedStaff) {
    addLog(state, 'You need to equip a staff first.');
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
  if (state.phase !== 'RAID_BATTLE' || !state.enemy || !state.equippedStaff) return;
  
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
    addLog(state, `You have died! You lost your staff.`);
    state.phase = 'GAME_OVER';
  }
}

export function generateLoot(state: GameState) {
  const rand = Math.random();
  const dtypes: DieType[] = ['d6', 'd8', 'd10', 'd12', 'd20'];
  
  // Clear any old pending loot conceptually
  state.pendingLootDice = [];
  state.pendingLootStaves = [];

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

  // Maybe loot a staff
  if (rand < (0.2 + state.roomNum * 0.05)) {
    const rawStaves = lootParams.staves;
    const staffTemplate = rawStaves[Math.floor(Math.random() * Math.min(rawStaves.length, Math.ceil(state.roomNum / 3) + 1))];
    const newStaff: Staff = { 
       id: 'staff_' + Date.now() + Math.floor(Math.random() * 1000),
       name: staffTemplate.name,
       slots: staffTemplate.slots.map(s => ({ type: s === null ? 'Any' : s, slotted: null })) as any,
       rarity: staffTemplate.rarity as Rarity
    };
    state.pendingLootStaves.push(newStaff);
    addLog(state, `Loot dropped: [${newStaff.rarity}] ${newStaff.name}`);
  }
}

export function slotDie(
  state: GameState, 
  dieIndex: number, 
  slotIndex: number, 
  source: 'pending' | 'inventory' | 'stash' | 'staff_slot',
  targetStaffSource: 'equipped' | 'inventory' | 'stash' | 'pending' = 'equipped',
  targetStaffIndex: number = 0,
  sourceStaffSource?: 'equipped' | 'inventory' | 'stash' | 'pending',
  sourceStaffIndex?: number
) {
  let targetStaff: Staff | null = null;
  if (targetStaffSource === 'equipped') {
    targetStaff = state.equippedStaff;
  } else if (targetStaffSource === 'inventory') {
    targetStaff = state.inventoryStaves[targetStaffIndex];
  } else if (targetStaffSource === 'stash') {
    targetStaff = state.stashStaves[targetStaffIndex];
  } else if (targetStaffSource === 'pending') {
    targetStaff = state.pendingLootStaves[targetStaffIndex];
  }
  
  if (!targetStaff) return;
  
  if (source === 'staff_slot') {
    let sourceStaff: Staff | null = null;
    if (sourceStaffSource === 'equipped') sourceStaff = state.equippedStaff;
    else if (sourceStaffSource === 'inventory') sourceStaff = state.inventoryStaves[sourceStaffIndex!];
    else if (sourceStaffSource === 'stash') sourceStaff = state.stashStaves[sourceStaffIndex!];
    else if (sourceStaffSource === 'pending') sourceStaff = state.pendingLootStaves[sourceStaffIndex!];
    
    if (!sourceStaff) return;
    
    if (sourceStaff === targetStaff && dieIndex === slotIndex) return;
    
    const sourceSlot = sourceStaff.slots[dieIndex];
    const targetSlot = targetStaff.slots[slotIndex];
    if (!sourceSlot || !sourceSlot.slotted) return;
    
    const die = sourceSlot.slotted;
    if (targetSlot.type !== 'Any' && targetSlot.type !== die && !(targetSlot.type === 'd6' && die === 'd6+1')) {
      addLog(state, `Cannot slot a ${die} into a ${targetSlot.type} slot.`);
      return;
    }
    
    const targetSlotted = targetSlot.slotted;
    
    // Check weight if moving across boundaries
    const isTargetLocal = targetStaffSource === 'equipped' || targetStaffSource === 'inventory';
    const isSourceLocal = sourceStaffSource === 'equipped' || sourceStaffSource === 'inventory';
    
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
    
    sourceSlot.slotted = targetSlotted;
    targetSlot.slotted = die;
    addLog(state, `Swapped dice.`);
    return;
  }

  const arr = source === 'pending' ? state.pendingLootDice : source === 'stash' ? state.stashDice : state.inventoryDice;
  
  if (dieIndex < 0 || dieIndex >= arr.length) return;
  if (slotIndex < 0 || slotIndex >= targetStaff.slots.length) return;
  
  const die = arr[dieIndex];
  const slot = targetStaff.slots[slotIndex];
  
  // Weights only matter if the targetStaff is equipped or inventory, and source is pending or stash.
  // Actually, weight is overall inventory + equipped. Stash is separate.
  // This gets complex, we can simplify: if moving from stash/pending to inventory/equipped, check weight.
  const isTargetLocal = targetStaffSource === 'equipped' || targetStaffSource === 'inventory';
  const isSourceExternal = source === 'pending' || source === 'stash';
  
  if (isTargetLocal && isSourceExternal && !slot.slotted && getInventoryWeight(state) + ITEM_WEIGHTS.die > MAX_WEIGHT) {
     addLog(state, 'Cannot slot, inventory is too heavy!');
     return;
  }
  
  // Conversely, if moving from inventory to stash/pending, we don't care about weight.
  if (slot.type !== 'Any' && slot.type !== die && !(slot.type === 'd6' && die === 'd6+1')) {
    addLog(state, `Cannot slot a ${die} into a ${slot.type} slot.`);
    return;
  }
  
  const oldSlotted = slot.slotted;
  slot.slotted = die;
  if (oldSlotted) {
    arr[dieIndex] = oldSlotted;
    addLog(state, `Swapped ${die} with ${oldSlotted}.`);
  } else {
    arr.splice(dieIndex, 1);
    addLog(state, `You slotted a ${die} into your ${targetStaff.name}.`);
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

export function takeStaves(state: GameState) {
  if (state.phase !== 'RAID_ROOM_END') return;
  
  for (let i = state.pendingLootStaves.length - 1; i >= 0; i--) {
     if (getInventoryWeight(state) + ITEM_WEIGHTS.staff > MAX_WEIGHT) {
        addLog(state, 'Inventory is too heavy!');
        break;
     }
     const st = state.pendingLootStaves.splice(i, 1)[0];
     state.inventoryStaves.push(st);
     addLog(state, `You picked up ${st.name}.`);
  }
}

export function takeAllLoot(state: GameState) {
  if (state.phase !== 'RAID_ROOM_END') return;
  
  for (let i = state.pendingLootStaves.length - 1; i >= 0; i--) {
     if (getInventoryWeight(state) + ITEM_WEIGHTS.staff > MAX_WEIGHT) {
        addLog(state, 'Inventory is too heavy!');
        break;
     }
     const st = state.pendingLootStaves.splice(i, 1)[0];
     state.inventoryStaves.push(st);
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
  for (const st of state.inventoryStaves) {
     state.stashStaves.push(st);
  }
  state.inventoryStaves = [];
  for (const die of state.inventoryDice) {
     state.stashDice.push(die);
  }
  state.inventoryDice = [];
}

export function takeStashItem(state: GameState, itemIndex: number, type: 'staff' | 'die') {
  if (state.phase !== 'STASH') return;
  if (type === 'staff') {
     if (getInventoryWeight(state) + ITEM_WEIGHTS.staff > MAX_WEIGHT) return;
     if (itemIndex >= 0 && itemIndex < state.stashStaves.length) {
       state.inventoryStaves.push(state.stashStaves.splice(itemIndex, 1)[0]);
     }
  } else {
     if (getInventoryWeight(state) + ITEM_WEIGHTS.die > MAX_WEIGHT) return;
     if (itemIndex >= 0 && itemIndex < state.stashDice.length) {
       state.inventoryDice.push(state.stashDice.splice(itemIndex, 1)[0]);
     }
  }
}

export function takeLootItem(state: GameState, itemIndex: number, type: 'staff' | 'die') {
  if (state.phase !== 'RAID_ROOM_END') return;
  if (type === 'staff') {
     if (getInventoryWeight(state) + ITEM_WEIGHTS.staff > MAX_WEIGHT) return;
     if (itemIndex >= 0 && itemIndex < state.pendingLootStaves.length) {
       state.inventoryStaves.push(state.pendingLootStaves.splice(itemIndex, 1)[0]);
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
      addLog(state, `You have died! You lost your staff.`);
      state.phase = 'GAME_OVER';
      return;
    }
  }
  
  addLog(state, 'You successfully extracted with your loot!');
  
  state.lastExtraction = {
    enemies: [...state.enemiesDefeated],
    staves: [...state.inventoryStaves]
  };
  
  // Keep equipped staff on player
  // if (state.equippedStaff) {
  //   state.stashStaves.push(state.equippedStaff);
  //   state.equippedStaff = null;
  // }
  
  // Save all found staves to stash
  for (const staff of state.inventoryStaves) {
    state.stashStaves.push(staff);
  }
  for (const die of state.inventoryDice) {
    state.stashDice.push(die);
  }
  state.inventoryStaves = [];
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
  
  // Lose equipped staff and raid loot
  state.equippedStaff = null;
  state.inventoryStaves = [];
  state.inventoryDice = [];
  state.hp = state.maxHp;
  state.playerDamageTaken = null;
  state.enemyDamageTaken = null;
  
  addLog(state, 'You wake up in your Stash, bruised and empty-handed.');
  state.phase = 'STASH';
}

export function acknowledgeExtract(state: GameState) {
  if (state.phase !== 'EXTRACTED') return;
  
  state.hp = state.maxHp;
  state.playerDamageTaken = null;
  state.enemyDamageTaken = null;
  addLog(state, 'You are back in your Stash.');
  state.phase = 'STASH';
}
