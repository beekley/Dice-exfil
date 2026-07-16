import { GameState, DieType, Staff } from './types';
import { addLog, getInventoryWeight, ITEM_WEIGHTS, MAX_WEIGHT } from './engine';

export function equipStaff(state: GameState, staffId: string) {
  if (state.phase !== 'STASH') return;
  const staffIndex = state.stashStaves.findIndex(s => s.id === staffId);
  if (staffIndex === -1) return;

  const staff = state.stashStaves[staffIndex];
  
  const currentWeight = getInventoryWeight(state);
  const oldStaffWeight = state.equippedStaff ? ITEM_WEIGHTS.staff + state.equippedStaff.slots.filter(s => s.slotted !== null).length * ITEM_WEIGHTS.die : 0;
  const newStaffWeight = ITEM_WEIGHTS.staff + staff.slots.filter(s => s.slotted !== null).length * ITEM_WEIGHTS.die;
  
  if (currentWeight - oldStaffWeight + newStaffWeight > MAX_WEIGHT) {
    addLog(state, 'Cannot equip this staff, it is too heavy!');
    return;
  }
  
  // return currently equipped to stash
  if (state.equippedStaff) {
    state.stashStaves.push(state.equippedStaff);
  }

  state.equippedStaff = staff;
  state.stashStaves.splice(staffIndex, 1);
  addLog(state, `Equipped ${staff.name}.`);
}

export function unequipStaff(state: GameState) {
  if (state.phase !== 'STASH' || !state.equippedStaff) return;
  
  state.stashStaves.push(state.equippedStaff);
  addLog(state, `Unequipped ${state.equippedStaff.name}.`);
  state.equippedStaff = null;
}
