export function getRarityColor(rarity: string): string {
  switch (rarity) {
    case 'Common': return '#4a4740';
    case 'Uncommon': return '#1b7a3e';
    case 'Rare': return '#1d4e89';
    case 'Mythic': return '#6b21a8';
    default: return '#4a4740';
  }
}

export function getElementColor(el: string): string {
  switch (el) {
    case 'fire': return '#b91c1c';
    case 'ice': return '#0369a1';
    case 'lightning': return '#b45309';
    default: return '#1f1e1b';
  }
}

