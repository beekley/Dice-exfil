'use client';

import { Equipment, GameState } from '@/lib/game/types';
import { slotDie } from '@/lib/game/engine';
import { getRarityColor, getElementColor } from '@/lib/game/utils/colors';
import { FlaskConical, Wand2, Dices } from 'lucide-react';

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
  isGridItem?: boolean;
  rotated?: boolean;
}

export function EquipmentCard({
  item,
  source,
  index,
  doAction,
  onDoubleClick,
  selectedItem,
  setSelectedItem,
  isGridItem,
  rotated,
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
          JSON.stringify(
            isGridItem 
            ? { type: 'grid_item', gridSource: source, gridIndex: index }
            : { type: 'item', source, index }
          )
        )
      }
      onDoubleClick={onDoubleClick}
      onClick={(e) => {
        if (selectedItem && (selectedItem.source !== source || selectedItem.index !== index)) {
          // Allow click to bubble to cell click in GridContainer
          return;
        }
        e.stopPropagation();
        if (!selectedItem || selectedItem.type !== 'die') {
          setSelectedItem(isSelected ? null : { type: 'item', source, index });
        }
      }}
      style={{
        padding: '6px 8px',
        border: isSelected ? '2px solid #b45309' : '1px solid #7a7365',
        borderRadius: '2px',
        background: isSelected ? '#faedd0' : '#ede8dc',
        color: '#1f1e1b',
        cursor: 'pointer',
        fontSize: '0.75rem',
        display: isGridItem ? 'flex' : 'inline-block',
        flexDirection: rotated ? 'row' : 'column',
        width: isGridItem ? '100%' : 'auto',
        height: isGridItem ? '100%' : 'auto',
        minWidth: isGridItem ? '0' : '140px',
        boxShadow: isSelected ? '0 0 4px rgba(180,83,9,0.4)' : 'none',
        boxSizing: 'border-box',
        overflow: 'hidden'
      }}
    >
      <div style={{ color: getRarityColor(item.rarity), marginBottom: rotated ? '0' : '6px', marginRight: rotated ? '6px' : '0', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '4px' }}>
        {item.itemType === 'potion' ? <FlaskConical size={14} /> : <Wand2 size={14} />}
        <span>{item.name}</span>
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
                padding: '2px 6px',
                border: isSlotDieSelected ? '2px solid #b45309' : '1px dashed #8c8375',
                borderRadius: '2px',
                background: slot.slotted ? '#ffffff' : '#ede8dc',
                fontSize: '0.75rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px',
              }}
            >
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
                        ? '#b45309'
                        : getElementColor(slot.slotted.element),
                    fontWeight: 'bold',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '2px',
                  }}
                >
                  <Dices size={12} />
                  {slot.slotted.type}
                </span>
              ) : (
                <span style={{ color: '#7a7365' }}>[{slot.type === 'Any' ? 'Any' : slot.type} slot]</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
