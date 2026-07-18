const fs = require('fs');
let code = fs.readFileSync('app/page.tsx', 'utf8');

if (code.includes('state.equippedHands')) {
  console.log('Exists');
}
