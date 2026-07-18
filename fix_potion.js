const fs = require('fs');
let code = fs.readFileSync('app/page.tsx', 'utf8');

code = code.replace(
`  const getPotionInfo = (s: GameState) => {
    if (s.equippedHands?.itemType === 'potion' && s.equippedHands.slots[0].slotted) {
      return { source: 'hands' as const, die: s.equippedHands.slots[0].slotted };
    }
    if (s.equippedBelt?.itemType === 'potion' && s.equippedBelt.slots[0].slotted) {
      return { source: 'belt' as const, die: s.equippedBelt.slots[0].slotted };
    }
    return null;
  };`,
`  const getPotionInfo = (s: GameState, preferredSource?: 'hands' | 'belt') => {
    if (preferredSource === 'hands' && s.equippedHands?.itemType === 'potion' && s.equippedHands.slots[0].slotted) {
      return { source: 'hands' as const, die: s.equippedHands.slots[0].slotted };
    }
    if (preferredSource === 'belt' && s.equippedBelt?.itemType === 'potion' && s.equippedBelt.slots[0].slotted) {
      return { source: 'belt' as const, die: s.equippedBelt.slots[0].slotted };
    }
    // Fallback if no preferred source provided
    if (s.equippedHands?.itemType === 'potion' && s.equippedHands.slots[0].slotted) {
      return { source: 'hands' as const, die: s.equippedHands.slots[0].slotted };
    }
    if (s.equippedBelt?.itemType === 'potion' && s.equippedBelt.slots[0].slotted) {
      return { source: 'belt' as const, die: s.equippedBelt.slots[0].slotted };
    }
    return null;
  };`
);

code = code.replace(
`      const potion = getPotionInfo(state);`,
`      const potion = getPotionInfo(state, source);`
);

fs.writeFileSync('app/page.tsx', code);
