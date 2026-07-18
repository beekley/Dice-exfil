const fs = require('fs');
let code = fs.readFileSync('app/page.tsx', 'utf8');

const regex = /(if \((data|selectedItem)\.itemSource === 'hands'\) sourceEquipment = s\.equippedHands;)/g;

code = code.replace(regex, (match) => {
    const varName = match.includes('data') ? 'data' : 'selectedItem';
    return match + `\n                         else if (${varName}.itemSource === 'belt') sourceEquipment = s.equippedBelt;`;
});

fs.writeFileSync('app/page.tsx', code, 'utf8');
console.log('Fixed belt dice drops');
