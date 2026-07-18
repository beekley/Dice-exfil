const fs = require('fs');
let code = fs.readFileSync('app/page.tsx', 'utf8');

const handsRegex = /if \((data|selectedItem)\.source === 'hands'\) \{\s*const st = s\.equippedHands!;\s*s\.equippedHands = null;\s*s\.(inventoryItems|stashItems)\.push\(st\);\s*return;\s*\}/g;

code = code.replace(handsRegex, (match, varName, destArray) => {
    return match + `\n                       if (${varName}.source === 'belt') {\n                         const st = s.equippedBelt!;\n                         s.equippedBelt = null;\n                         s.${destArray}.push(st);\n                         return;\n                       }`;
});

fs.writeFileSync('app/page.tsx', code, 'utf8');
console.log('Fixed belt drops');
