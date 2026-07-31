'use client';

import { GridItem, GameState, Equipment, Die, EquipSlotType } from '@/lib/game/types';
import { EquipmentCard, SelectedItem } from './EquipmentCard';
import { getElementColor } from '@/lib/game/utils/colors';
import { Dices } from 'lucide-react';

interface GridItemCardProps {
  gridItem: GridItem;
  gridSource: EquipSlotType | 'stash' | 'storage' | 'pending';
  gridIndex: number;
  containerId?: string;
  doAction: (actionFn: (s: GameState) => void) => void;
  selectedItem: SelectedItem | null;
  setSelectedItem: (item: SelectedItem | null) => void;
  onRotate: () => void;
}

export function GridItemCard({
  gridItem,
  gridSource,
  gridIndex,
  containerId,
  doAction,
  selectedItem,
  setSelectedItem,
  onRotate
}: GridItemCardProps) {
  
  const handleDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onRotate();
  };

  if (gridItem.itemType === 'die') {
    const die = gridItem.item as Die;
    const isSelected = selectedItem?.type === 'die' && selectedItem.source === gridSource && selectedItem.index === gridIndex && selectedItem.containerId === containerId;
    return (
      <div
        draggable
        onDragStart={e => {
          e.dataTransfer.setData('application/json', JSON.stringify({
             type: 'grid_item',
             gridSource,
             gridIndex,
             containerId,
             rotated: gridItem.rotated,
             isDie: true
          }));
        }}
        onDoubleClick={handleDoubleClick}
        onClick={(e) => {
          if (selectedItem && (selectedItem.source !== gridSource || selectedItem.index !== gridIndex || selectedItem.containerId !== containerId)) {
            // Allow click to bubble to cell click in GridContainer
            return;
          }
          e.stopPropagation();
          setSelectedItem(isSelected ? null : { type: 'die', source: gridSource, index: gridIndex, containerId });
        }}
        style={{
          width: '100%', height: '100%',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '2px',
          background: isSelected ? '#faedd0' : '#ede8dc',
          border: isSelected ? '2px solid #b45309' : '1px solid #7a7365',
          cursor: 'pointer',
          color: die.element === 'none' ? '#b45309' : getElementColor(die.element),
          fontWeight: 'bold',
          boxSizing: 'border-box',
          fontSize: '0.7rem'
        }}
      >
        <Dices size={12} />
        <span>{die.type}</span>
      </div>
    );
  }

  // Equipment
  return (
    <div 
      style={{ width: '100%', height: '100%' }}
      onDoubleClick={handleDoubleClick}
    >
      <EquipmentCard
        item={gridItem.item as Equipment}
        source={gridSource}
        index={gridIndex}
        containerId={containerId}
        isEquipped={false}
        doAction={doAction}
        selectedItem={selectedItem}
        setSelectedItem={setSelectedItem}
        isGridItem={true}
        rotated={gridItem.rotated}
      />
    </div>
  );
}

