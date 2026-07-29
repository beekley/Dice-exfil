'use client';

import { Equipment, EquipSlotType, GameState, Die } from '@/lib/game/types';
import { slotDie } from '@/lib/game/engine';
import { getRarityColor, getElementColor } from '@/lib/game/utils/colors';
import { FlaskConical, Wand2, Backpack, Shirt, HardHat, Dices } from 'lucide-react';

export type SelectedItem = {
  type: 'item' | 'die';
  source: EquipSlotType | 'stash' | 'storage' | 'pending' | 'item_slot';
  index: number;
  containerId?: string;
  itemSource?: string;
  itemIndex?: number;
  itemContainerId?: string;
};

export interface EquipmentCardProps {
  item: Equipment;
  source: EquipSlotType | 'stash' | 'storage' | 'pending';
  index: number;
  containerId?: string;
  isEquipped: boolean;
  doAction: (actionFn: (s: GameState) => void) => void;
  onDoubleClick?: () => void;
  selectedItem: SelectedItem | null;
  selectedItemObj?: Equipment | Die | null;
  setSelectedItem: (item: SelectedItem | null) => void;
  isGridItem?: boolean;
  rotated?: boolean;
}

export function EquipmentCard({
  item,
  source,
  index,
  containerId,
  doAction,
  onDoubleClick,
  selectedItem,
  selectedItemObj,
  setSelectedItem,
  isGridItem,
  rotated,
}: EquipmentCardProps) {
  const isSelected =
    selectedItem?.type === 'item' &&
    selectedItem.source === source &&
    selectedItem.index === index &&
    selectedItem.containerId === containerId;

  const getItemIcon = () => {
    if (item.itemType === 'potion') return <FlaskConical size={14} />;
    if (item.itemType === 'bag' || item.slotType === 'shoulder') return <Backpack size={14} />;
    if (item.slotType === 'chest') return <Shirt size={14} />;
    if (item.slotType === 'head') return <HardHat size={14} />;
    return <Wand2 size={14} />;
  };

  return (
    <div
      draggable
      onDragStart={(e) =>
        e.dataTransfer.setData(
          'application/json',
          JSON.stringify(
            isGridItem 
            ? { type: 'grid_item', gridSource: source, gridIndex: index, containerId }
            : { type: 'item', source, index, containerId }
          )
        )
      }
      onDoubleClick={onDoubleClick}
      onClick={(e) => {
        if (selectedItem && (selectedItem.source !== source || selectedItem.index !== index || selectedItem.containerId !== containerId)) {
          // Allow click to bubble to cell click in GridContainer
          return;
        }
        e.stopPropagation();
        if (!selectedItem || selectedItem.type !== 'die') {
          setSelectedItem(isSelected ? null : { type: 'item', source, index, containerId });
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
        {getItemIcon()}
        <span>{item.name}</span>
        {item.storageGrid && (
          <span style={{ fontSize: '0.65rem', color: '#59554d', marginLeft: 'auto' }}>
            [{item.storageSize?.w}×{item.storageSize?.h}]
          </span>
        )}
      </div>
      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
        {item.slots.map((slot, i) => {
          const isSlotDieSelected =
            selectedItem?.type === 'die' &&
            selectedItem.source === 'item_slot' &&
            selectedItem.index === i &&
            selectedItem.itemSource === source &&
            selectedItem.itemIndex === index &&
            selectedItem.itemContainerId === containerId;

          const isInvalidTarget = selectedItem && (
            selectedItem.type === 'item' ||
            (selectedItem.type === 'die' && slot.type !== 'Any' && selectedItemObj && (selectedItemObj as Die).type !== slot.type)
          );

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
                  if (data.type === 'die' && (slot.type === 'Any' || slot.type === data.dieType)) {
                    doAction((s) =>
                      slotDie(
                        s,
                        data.index,
                        i,
                        data.source,
                        source,
                        index,
                        containerId,
                        data.itemSource,
                        data.itemIndex,
                        data.itemContainerId
                      )
                    );
                  }
                } catch {}
              }}
              onClick={(e) => {
                e.stopPropagation();
                if (isInvalidTarget) return;

                if (selectedItem && selectedItem.type === 'die') {
                  doAction((s) =>
                    slotDie(
                      s,
                      selectedItem.index,
                      i,
                      selectedItem.source as any,
                      source,
                      index,
                      containerId,
                      selectedItem.itemSource as any,
                      selectedItem.itemIndex,
                      selectedItem.itemContainerId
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
                          itemContainerId: containerId,
                        }
                  );
                }
              }}
              style={{
                width: '40px',
                height: '40px',
                border: isSlotDieSelected ? '2px solid #b45309' : '1px dashed rgba(80, 130, 160, 0.5)',
                borderRadius: '0px',
                background: slot.slotted ? (isSlotDieSelected ? '#faedd0' : '#ede8dc') : 'transparent',
                opacity: isInvalidTarget ? 0.3 : 1,
                pointerEvents: isInvalidTarget ? 'none' : 'auto',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                boxSizing: 'border-box',
                position: 'relative',
              }}
            >
              {slot.slotted ? (
                <div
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
                        itemContainerId: containerId,
                      })
                    );
                  }}
                  style={{
                    color: slot.slotted.element === 'none' ? '#b45309' : getElementColor(slot.slotted.element),
                    fontWeight: 'bold',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '2px',
                    fontSize: '0.8rem',
                    width: '100%',
                    height: '100%',
                  }}
                >
                  {slot.slotted.type}
                </div>
              ) : (
                <div style={{ color: 'rgba(80, 130, 160, 0.4)', fontSize: '0.6rem', textAlign: 'center', lineHeight: '1' }}>
                  {slot.type}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

