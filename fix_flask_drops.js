const fs = require('fs');
let code = fs.readFileSync('app/page.tsx', 'utf8');

const regex = /if \((data|selectedItem)\.source === 'flask'\) \{[\s\S]*?(?=\s+if \(\1\.source === 'item_slot'\))/g;
const newCode = code.replace(regex, '');

if (newCode !== code) {
    fs.writeFileSync('app/page.tsx', newCode, 'utf8');
    console.log('Replaced flask logic successfully.');
} else {
    console.log('No replacement made.');
}
