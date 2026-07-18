const fs = require('fs');
let code = fs.readFileSync('lib/game/engine.ts', 'utf8');
console.log(code.includes('ensureNoviceEquipment'));
