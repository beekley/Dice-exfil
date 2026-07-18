const fs = require('fs');
let code = fs.readFileSync('app/page.tsx', 'utf8');

const startStr = `<div style={{ color: '#aaa', marginBottom: '2px', textTransform: 'uppercase', fontSize: '0.75rem' }}>Potion Flask</div>`;
const endStr = `            </div>

            <div 
              style={{ marginTop: '16px', border: '1px dashed #444'`;

const startIndex = code.indexOf(startStr);
const endIndex = code.indexOf(endStr);

if (startIndex === -1 || endIndex === -1) {
  console.log("Could not find start or end string.");
  process.exit(1);
}

const replacement = `
            {/* Equipment: Hands */}
            <div style={{ color: '#aaa', marginBottom: '2px', textTransform: 'uppercase', fontSize: '0.75rem' }}>Equipment: Hands</div>
            <div 
              style={{ minHeight: '60px', border: '1px dashed #444', padding: '8px', borderRadius: '4px', marginBottom: '16px', cursor: (selectedItem && selectedItem.type === 'item' && (state.phase === 'STASH' || state.phase === 'EXTRACTED')) ? 'pointer' : 'default' }}
              onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
              onDrop={(e) => {
                e.preventDefault();
                const dataStr = e.dataTransfer.getData('application/json');
                if (!dataStr) return;
                try {
                  const data = JSON.parse(dataStr);
                  if (data.type === 'item' && (state.phase === 'STASH' || state.phase === 'EXTRACTED')) {
                    doAction(s => {
                       const sourceArr = data.source === 'stash' ? s.stashItems : data.source === 'inventory' ? s.inventoryItems : data.source === 'pending' ? s.pendingLootItems : null;
                       if (!sourceArr) return;
                       
                       const st = sourceArr[data.index];
                       const currentWeight = getInventoryWeight(s);
                       const oldEquipmentWeight = s.equippedHands ? ITEM_WEIGHTS.item + s.equippedHands.slots.filter(sl => sl.slotted !== null).length * ITEM_WEIGHTS.die : 0;
                       const newEquipmentWeight = ITEM_WEIGHTS.item + st.slots.filter(sl => sl.slotted !== null).length * ITEM_WEIGHTS.die;
                       
                       if (currentWeight - oldEquipmentWeight + newEquipmentWeight > MAX_WEIGHT) {
                         s.logs.push('Cannot equip this item, it is too heavy!');
                         return;
                       }
                       
                       if (s.equippedHands) {
                         sourceArr.push(s.equippedHands);
                       }
                       s.equippedHands = st;
                       sourceArr.splice(data.index, 1);
                       s.logs.push(\`Equipped \${st.name} in hands.\`);
                    });
                  }
                } catch(err) {}
              }}
              onClick={() => {
                if (selectedItem && selectedItem.type === 'item' && (state.phase === 'STASH' || state.phase === 'EXTRACTED') && selectedItem.source !== 'hands' && selectedItem.source !== 'belt') {
                  doAction(s => {
                     const sourceArr = selectedItem.source === 'stash' ? s.stashItems : selectedItem.source === 'inventory' ? s.inventoryItems : selectedItem.source === 'pending' ? s.pendingLootItems : null;
                     if (!sourceArr) return;
                     
                     const st = sourceArr[selectedItem.index];
                     const currentWeight = getInventoryWeight(s);
                     const oldEquipmentWeight = s.equippedHands ? ITEM_WEIGHTS.item + s.equippedHands.slots.filter(sl => sl.slotted !== null).length * ITEM_WEIGHTS.die : 0;
                     const newEquipmentWeight = ITEM_WEIGHTS.item + st.slots.filter(sl => sl.slotted !== null).length * ITEM_WEIGHTS.die;
                     
                     if (currentWeight - oldEquipmentWeight + newEquipmentWeight > MAX_WEIGHT) {
                       s.logs.push('Cannot equip this item, it is too heavy!');
                       return;
                     }
                     
                     if (s.equippedHands) {
                       sourceArr.push(s.equippedHands);
                     }
                     s.equippedHands = st;
                     sourceArr.splice(selectedItem.index, 1);
                     s.logs.push(\`Equipped \${st.name} in hands.\`);
                  });
                  setSelectedItem(null);
                }
              }}
            >
              {state.equippedHands ? (
                <div style={{ marginBottom: '8px' }}>
                  <EquipmentCard item={state.equippedHands} source="hands" index={0} isEquipped={true} doAction={doAction} selectedItem={selectedItem} setSelectedItem={setSelectedItem} />
                </div>
              ) : (
                <div style={{ color: '#555', textAlign: 'center', marginTop: '16px' }}>Nothing equipped</div>
              )}
            </div>

            {/* Equipment: Belt */}
            <div style={{ color: '#aaa', marginBottom: '2px', textTransform: 'uppercase', fontSize: '0.75rem' }}>Equipment: Belt</div>
            <div 
              style={{ minHeight: '60px', border: '1px dashed #444', padding: '8px', borderRadius: '4px', marginBottom: '16px', cursor: (selectedItem && selectedItem.type === 'item' && (state.phase === 'STASH' || state.phase === 'EXTRACTED')) ? 'pointer' : 'default' }}
              onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
              onDrop={(e) => {
                e.preventDefault();
                const dataStr = e.dataTransfer.getData('application/json');
                if (!dataStr) return;
                try {
                  const data = JSON.parse(dataStr);
                  if (data.type === 'item' && (state.phase === 'STASH' || state.phase === 'EXTRACTED')) {
                    doAction(s => {
                       const sourceArr = data.source === 'stash' ? s.stashItems : data.source === 'inventory' ? s.inventoryItems : data.source === 'pending' ? s.pendingLootItems : null;
                       if (!sourceArr) return;
                       
                       const st = sourceArr[data.index];
                       const currentWeight = getInventoryWeight(s);
                       const oldEquipmentWeight = s.equippedBelt ? ITEM_WEIGHTS.item + s.equippedBelt.slots.filter(sl => sl.slotted !== null).length * ITEM_WEIGHTS.die : 0;
                       const newEquipmentWeight = ITEM_WEIGHTS.item + st.slots.filter(sl => sl.slotted !== null).length * ITEM_WEIGHTS.die;
                       
                       if (currentWeight - oldEquipmentWeight + newEquipmentWeight > MAX_WEIGHT) {
                         s.logs.push('Cannot equip this item, it is too heavy!');
                         return;
                       }
                       
                       if (s.equippedBelt) {
                         sourceArr.push(s.equippedBelt);
                       }
                       s.equippedBelt = st;
                       sourceArr.splice(data.index, 1);
                       s.logs.push(\`Equipped \${st.name} in belt.\`);
                    });
                  }
                } catch(err) {}
              }}
              onClick={() => {
                if (selectedItem && selectedItem.type === 'item' && (state.phase === 'STASH' || state.phase === 'EXTRACTED') && selectedItem.source !== 'hands' && selectedItem.source !== 'belt') {
                  doAction(s => {
                     const sourceArr = selectedItem.source === 'stash' ? s.stashItems : selectedItem.source === 'inventory' ? s.inventoryItems : selectedItem.source === 'pending' ? s.pendingLootItems : null;
                     if (!sourceArr) return;
                     
                     const st = sourceArr[selectedItem.index];
                     const currentWeight = getInventoryWeight(s);
                     const oldEquipmentWeight = s.equippedBelt ? ITEM_WEIGHTS.item + s.equippedBelt.slots.filter(sl => sl.slotted !== null).length * ITEM_WEIGHTS.die : 0;
                     const newEquipmentWeight = ITEM_WEIGHTS.item + st.slots.filter(sl => sl.slotted !== null).length * ITEM_WEIGHTS.die;
                     
                     if (currentWeight - oldEquipmentWeight + newEquipmentWeight > MAX_WEIGHT) {
                       s.logs.push('Cannot equip this item, it is too heavy!');
                       return;
                     }
                     
                     if (s.equippedBelt) {
                       sourceArr.push(s.equippedBelt);
                     }
                     s.equippedBelt = st;
                     sourceArr.splice(selectedItem.index, 1);
                     s.logs.push(\`Equipped \${st.name} in belt.\`);
                  });
                  setSelectedItem(null);
                }
              }}
            >
              {state.equippedBelt ? (
                <div style={{ marginBottom: '8px' }}>
                  <EquipmentCard item={state.equippedBelt} source="belt" index={0} isEquipped={true} doAction={doAction} selectedItem={selectedItem} setSelectedItem={setSelectedItem} />
                </div>
              ) : (
                <div style={{ color: '#555', textAlign: 'center', marginTop: '16px' }}>Nothing equipped</div>
              )}
`;

code = code.substring(0, startIndex) + replacement + code.substring(endIndex);
fs.writeFileSync('app/page.tsx', code, 'utf8');
console.log("Done");
