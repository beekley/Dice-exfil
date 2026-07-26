'use client';

import { GameState } from '@/lib/game/types';
import { takeStashItem } from '@/lib/game/engine';
import { EquipmentCard, SelectedItem } from './EquipmentCard';
import { getElementColor } from '@/lib/game/utils/colors';

export interface StashPanelProps {
  state: GameState;
  selectedItem: SelectedItem | null;
  setSelectedItem: (item: SelectedItem | null) => void;
  doAction: (actionFn: (s: GameState) => void) => void;
}

export function StashPanel({
  state,
  selectedItem,
  setSelectedItem,
  doAction,
}: StashPanelProps) {
  return (
    <div
      className="paper-sheet"
      style={{
        flex: 1,
        padding: '12px',
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        boxSizing: 'border-box',
        overflowY: 'auto',
        cursor: selectedItem && selectedItem.source !== 'stash' ? 'pointer' : 'default',
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onDrop={(e) => {
        e.preventDefault();
        const dataStr = e.dataTransfer.getData('application/json');
        if (!dataStr) return;
        try {
          const data = JSON.parse(dataStr);
          doAction((s) => {
            if (data.source === 'stash') return;

            if (data.type === 'die') {
              if (data.source === 'item_slot') {
                let sourceEquipment = null;
                if (data.itemSource === 'hands') sourceEquipment = s.equippedHands;
                else if (data.itemSource === 'belt') sourceEquipment = s.equippedBelt;
                else if (data.itemSource === 'inventory')
                  sourceEquipment = s.inventoryItems[data.itemIndex];
                else if (data.itemSource === 'stash')
                  sourceEquipment = s.stashItems[data.itemIndex];
                else if (data.itemSource === 'pending')
                  sourceEquipment = s.pendingLootItems[data.itemIndex];

                if (!sourceEquipment) return;
                const die = sourceEquipment.slots[data.index].slotted;
                sourceEquipment.slots[data.index].slotted = null;
                if (die) s.stashDice.push(die);
                return;
              }
              const sourceArr =
                data.source === 'inventory' ? s.inventoryDice : null;
              if (sourceArr) {
                s.stashDice.push(sourceArr.splice(data.index, 1)[0]);
              }
            } else if (data.type === 'item') {
              if (data.source === 'hands') {
                const st = s.equippedHands!;
                s.equippedHands = null;
                s.stashItems.push(st);
                return;
              }
              if (data.source === 'belt') {
                const st = s.equippedBelt!;
                s.equippedBelt = null;
                s.stashItems.push(st);
                return;
              }
              const sourceArr =
                data.source === 'inventory' ? s.inventoryItems : null;
              if (sourceArr) {
                s.stashItems.push(sourceArr.splice(data.index, 1)[0]);
              }
            }
          });
        } catch {}
      }}
      onClick={() => {
        if (selectedItem && selectedItem.source !== 'stash') {
          doAction((s) => {
            if (selectedItem.type === 'die') {
              if (selectedItem.source === 'item_slot') {
                let sourceEquipment = null;
                if (selectedItem.itemSource === 'hands') sourceEquipment = s.equippedHands;
                else if (selectedItem.itemSource === 'belt') sourceEquipment = s.equippedBelt;
                else if (selectedItem.itemSource === 'inventory')
                  sourceEquipment = s.inventoryItems[selectedItem.itemIndex!];
                else if (selectedItem.itemSource === 'stash')
                  sourceEquipment = s.stashItems[selectedItem.itemIndex!];
                else if (selectedItem.itemSource === 'pending')
                  sourceEquipment = s.pendingLootItems[selectedItem.itemIndex!];

                if (!sourceEquipment) return;
                const die = sourceEquipment.slots[selectedItem.index].slotted;
                sourceEquipment.slots[selectedItem.index].slotted = null;
                if (die) s.stashDice.push(die);
                return;
              }
              const sourceArr =
                selectedItem.source === 'inventory' ? s.inventoryDice : null;
              if (sourceArr) {
                s.stashDice.push(sourceArr.splice(selectedItem.index, 1)[0]);
              }
            } else if (selectedItem.type === 'item') {
              if (selectedItem.source === 'hands') {
                const st = s.equippedHands!;
                s.equippedHands = null;
                s.stashItems.push(st);
                return;
              }
              if (selectedItem.source === 'belt') {
                const st = s.equippedBelt!;
                s.equippedBelt = null;
                s.stashItems.push(st);
                return;
              }
              const sourceArr =
                selectedItem.source === 'inventory' ? s.inventoryItems : null;
              if (sourceArr) {
                s.stashItems.push(sourceArr.splice(selectedItem.index, 1)[0]);
              }
            }
          });
          setSelectedItem(null);
        }
      }}
    >
      <div
        className="paper-sheet-header"
        style={{
          fontSize: '1.15rem',
          fontWeight: 'bold',
          marginBottom: '10px',
          textAlign: 'center',
          paddingBottom: '4px',
          color: '#1f1e1b',
        }}
      >
        STASH MANIFEST
      </div>
      <div style={{ fontSize: '0.8rem', flex: 1, display: 'flex', flexDirection: 'column' }}>
        <div className="paper-label">
          [STORED ITEMS & DICE]
        </div>
        <div
          className="paper-inset"
          style={{
            display: 'flex',
            gap: '6px',
            flexWrap: 'wrap',
            padding: '8px',
            flex: 1,
            alignContent: 'flex-start',
            overflowY: 'auto',
          }}
        >
          {state.stashItems.map((item, i) => (
            <EquipmentCard
              key={`stash-item-${i}`}
              item={item}
              source="stash"
              index={i}
              isEquipped={false}
              doAction={doAction}
              onDoubleClick={() => doAction((st) => takeStashItem(st, i, 'item'))}
              selectedItem={selectedItem}
              setSelectedItem={setSelectedItem}
            />
          ))}
          {state.stashDice.map((die, i) => {
            const isSelected =
              selectedItem?.type === 'die' &&
              selectedItem.source === 'stash' &&
              selectedItem.index === i;
            return (
              <div
                key={`stash-die-${i}`}
                draggable
                onDragStart={(e) =>
                  e.dataTransfer.setData(
                    'application/json',
                    JSON.stringify({ type: 'die', source: 'stash', index: i })
                  )
                }
                onDoubleClick={() => doAction((st) => takeStashItem(st, i, 'die'))}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedItem(
                    isSelected ? null : { type: 'die', source: 'stash', index: i }
                  );
                }}
                className={`paper-die-chip ${isSelected ? 'paper-die-chip-selected' : ''}`}
                style={{
                  color:
                    die.element === 'none' ? 'var(--paper-accent-gold)' : getElementColor(die.element),
                }}
              >
                {die.type}
              </div>
            );
          })}
          {state.stashItems.length === 0 && state.stashDice.length === 0 && (
            <div style={{ color: '#7a7365', width: '100%', textAlign: 'center', padding: '20px 0' }}>
              Stash is empty
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
