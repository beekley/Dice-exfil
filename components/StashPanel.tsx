'use client';

import { GameState } from '@/lib/game/types';
import { moveGridItem, placeSelectedItemAt } from '@/lib/game/engine';
import { SelectedItem } from './EquipmentCard';
import { GridContainer } from './GridContainer';
import { GridItemCard } from './GridItemCard';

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
  const handleCellClick = (x: number, y: number) => {
    if (selectedItem) {
      let newIndex = -1;
      doAction((s) => {
        const placed = placeSelectedItemAt(s, selectedItem, 'stash', x, y);
        if (placed) {
          newIndex = s.stashGrid.length - 1;
        }
      });
      if (newIndex !== -1) {
        setSelectedItem({
          type: selectedItem.type,
          source: 'stash',
          index: newIndex,
        });
      } else {
        const targetIndex = state.stashGrid.findIndex((g) => {
          const w = g.rotated ? g.height : g.width;
          const h = g.rotated ? g.width : g.height;
          return x >= g.x && x < g.x + w && y >= g.y && y < g.y + h;
        });
        if (targetIndex !== -1) {
          const gItem = state.stashGrid[targetIndex];
          setSelectedItem({
            type: gItem.itemType === 'die' ? 'die' : 'item',
            source: 'stash',
            index: targetIndex,
          });
        } else {
          setSelectedItem(null);
        }
      }
    } else {
      const targetIndex = state.stashGrid.findIndex((g) => {
        const w = g.rotated ? g.height : g.width;
        const h = g.rotated ? g.width : g.height;
        return x >= g.x && x < g.x + w && y >= g.y && y < g.y + h;
      });
      if (targetIndex !== -1) {
        const gItem = state.stashGrid[targetIndex];
        setSelectedItem({
          type: gItem.itemType === 'die' ? 'die' : 'item',
          source: 'stash',
          index: targetIndex,
        });
      }
    }
  };

  return (
    <div
      className="paper-sheet sheet-stash"
      style={{
        flex: 1,
        padding: '12px',
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        boxSizing: 'border-box',
        overflowY: 'auto',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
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
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div className="paper-label" style={{ alignSelf: 'flex-start', marginBottom: '8px' }}>
          [STORED ITEMS & DICE]
        </div>
        <GridContainer
          gridSize={state.stashSize}
          items={state.stashGrid}
          onCellClick={handleCellClick}
          onDropItem={(x, y, dataStr) => {
            try {
              const data = JSON.parse(dataStr);
              if (data.type === 'grid_item') {
                let newIndex = -1;
                doAction((s) => {
                  moveGridItem(s, data.gridSource, data.gridIndex, 'stash', x, y, data.rotated);
                  newIndex = s.stashGrid.length - 1;
                });
                if (newIndex !== -1) {
                  setSelectedItem({
                    type: data.isDie ? 'die' : 'item',
                    source: 'stash',
                    index: newIndex,
                  });
                }
              } else if (data.source) {
                let newIndex = -1;
                doAction((s) => {
                  const placed = placeSelectedItemAt(s, data, 'stash', x, y);
                  if (placed) {
                    newIndex = s.stashGrid.length - 1;
                  }
                });
                if (newIndex !== -1) {
                  setSelectedItem({
                    type: data.type,
                    source: 'stash',
                    index: newIndex,
                  });
                }
              }
            } catch (e) {
              console.error(e);
            }
          }}
          renderItem={(item) => (
            <GridItemCard
              gridItem={item}
              gridSource="stash"
              gridIndex={state.stashGrid.findIndex((i) => i.id === item.id)}
              doAction={doAction}
              selectedItem={selectedItem}
              setSelectedItem={setSelectedItem}
              onRotate={() => {
                const index = state.stashGrid.findIndex((i) => i.id === item.id);
                if (index !== -1) {
                  let newIndex = -1;
                  doAction((s) => {
                    const iToMove = s.stashGrid[index];
                    if (iToMove) {
                      moveGridItem(
                        s,
                        'stash',
                        index,
                        'stash',
                        iToMove.x,
                        iToMove.y,
                        !iToMove.rotated
                      );
                      newIndex = s.stashGrid.length - 1;
                    }
                  });
                  if (newIndex !== -1) {
                    setSelectedItem({
                      type: item.itemType === 'die' ? 'die' : 'item',
                      source: 'stash',
                      index: newIndex,
                    });
                  }
                }
              }}
            />
          )}
        />
      </div>
    </div>
  );
}
