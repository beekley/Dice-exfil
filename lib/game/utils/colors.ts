export function getRarityColor(rarity: string): string {
  switch (rarity) {
    case 'Common': return '#aaa';
    case 'Uncommon': return '#4ade80';
    case 'Rare': return '#60a5fa';
    case 'Mythic': return '#c084fc';
    default: return '#aaa';
  }
}

export function getElementColor(el: string): string {
  switch (el) {
    case 'fire': return '#fca5a5';
    case 'ice': return '#bfdbfe';
    case 'lightning': return '#fef08a';
    default: return '#fff';
  }
}
