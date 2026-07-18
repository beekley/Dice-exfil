const fs = require('fs');
let code = fs.readFileSync('lib/game/engine.ts', 'utf8');

const ensureFunc = `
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
`;

code = code.replace('export function acknowledgeDeath(state: GameState) {\n  if (state.phase !== \'GAME_OVER\') return;', 'export function acknowledgeDeath(state: GameState) {\n  if (state.phase !== \'GAME_OVER\') return;\n');
code = code.replace('  state.phase = \'STASH\';\n}', '  state.phase = \'STASH\';\n  ensureNoviceEquipment(state);\n}');

code = code.replace('export function acknowledgeExtract(state: GameState) {\n  if (state.phase !== \'EXTRACTED\') return;\n', 'export function acknowledgeExtract(state: GameState) {\n  if (state.phase !== \'EXTRACTED\') return;\n');
code = code.replace('  addLog(state, \'You are back in your Stash.\');\n  state.phase = \'STASH\';\n}', '  addLog(state, \'You are back in your Stash.\');\n  state.phase = \'STASH\';\n  ensureNoviceEquipment(state);\n}');

fs.writeFileSync('lib/game/engine.ts', code + '\n' + ensureFunc);
