'use client';

import { Equipment, GameState } from '@/lib/game/types';
import { slotDie } from '@/lib/game/engine';
import { getRarityColor, getElementColor } from '@/lib/game/utils/colors';

export type SelectedItem = {
  type: 'item' | 'die';
  source: 'hands' | 'belt' | 'inventory' | 'stash' | 'pending' | 'item_slot';
  index: number;
  itemSource?: 'hands' | 'belt' | 'inventory' | 'stash' | 'pending';
  itemIndex?: number;
};

export interface EquipmentCardProps {
  item: Equipment;
  source: 'hands' | 'belt' | 'inventory' | 'stash' | 'pending';
  index: number;
  isEquipped: boolean;
  doAction: (actionFn: (s: GameState) => void) => void;
  onDoubleClick?: () => void;
  selectedItem: SelectedItem | null;
  setSelectedItem: (item: SelectedItem | null) => void;
}

export function EquipmentCard({
  item,
  source,
  index,
  doAction,
  onDoubleClick,
  selectedItem,
  setSelectedItem,
}: EquipmentCardProps) {
  const isSelected =
    selectedItem?.type === 'item' &&
    selectedItem.source === source &&
    selectedItem.index === index;

  return (
    <div
      draggable
      onDragStart={(e) =>
        e.dataTransfer.setData(
          'application/json',
          JSON.stringify({ type: 'item', source, index })
        )
      }
      onDoubleClick={onDoubleClick}
      onClick={(e) => {
        e.stopPropagation();
        if (!selectedItem || selectedItem.type !== 'die') {
          setSelectedItem(isSelected ? null : { type: 'item', source, index });
        }
      }}
      style={{
        padding: '8px',
        border: isSelected ? '2px solid #ffeb3b' : '1px solid #555',
        borderRadius: '4px',
        background: isSelected ? 'rgba(255,235,59,0.2)' : 'rgba(255,255,255,0.1)',
        cursor: 'pointer',
        fontSize: '0.75rem',
        display: 'inline-block',
        minWidth: '150px',
      }}
    >
      <div style={{ color: getRarityColor(item.rarity), marginBottom: '8px' }}>
        {item.name}
      </div>
      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
        {item.slots.map((slot, i) => {
          const isSlotDieSelected =
            selectedItem?.type === 'die' &&
            selectedItem.source === 'item_slot' &&
            selectedItem.index === i &&
            selectedItem.itemSource === source &&
            selectedItem.itemIndex === index;

          return (
            <div
              key={i}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const dataStr = e.dataTransfer.getData('application/json');
                if (!dataStr) return;
                try {
                  const data = JSON.parse(dataStr);
                  if (data.type === 'die') {
                    doAction((s) =>
                      slotDie(
                        s,
                        data.index,
                        i,
                        data.source,
                        source,
                        index,
                        data.itemSource,
                        data.itemIndex
                      )
                    );
                  }
                } catch {}
              }}
              onClick={(e) => {
                e.stopPropagation();
                if (selectedItem && selectedItem.type === 'die') {
                  doAction((s) =>
                    slotDie(
                      s,
                      selectedItem.index,
                      i,
                      selectedItem.source as any,
                      source,
                      index,
                      selectedItem.itemSource as any,
                      selectedItem.itemIndex
                    )
                  );
                  setSelectedItem(null);
                } else if (slot.slotted) {
                  setSelectedItem(
                    isSlotDieSelected
                      ? null
                      : {
                          type: 'die',
                          source: 'item_slot',
                          index: i,
                          itemSource: source,
                          itemIndex: index,
                        }
                  );
                }
              }}
              style={{
                padding: '4px 8px',
                border: isSlotDieSelected ? '2px solid #ffeb3b' : '1px solid #555',
                borderRadius: '4px',
                background: 'rgba(255,255,255,0.05)',
                fontSize: '0.75rem',
                cursor: 'pointer',
              }}
            >
              {slot.type === 'Any' ? 'Any' : slot.type}:{' '}
              {slot.slotted ? (
                <span
                  draggable={true}
                  onDragStart={(e) => {
                    e.stopPropagation();
                    e.dataTransfer.setData(
                      'application/json',
                      JSON.stringify({
                        type: 'die',
                        source: 'item_slot',
                        index: i,
                        itemSource: source,
                        itemIndex: index,
                      })
                    );
                  }}
                  style={{
                    color:
                      slot.slotted.element === 'none'
                        ? '#ffd700'
                        : getElementColor(slot.slotted.element),
                    fontWeight: 'bold',
                  }}
                >
                  {slot.slotted.type}
                </span>
              ) : (
                <span style={{ color: '#555' }}>Empty</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
