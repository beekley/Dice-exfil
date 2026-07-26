'use client';

import { GameState, Equipment } from '@/lib/game/types';
import { moveAllToStash, moveGridItem, takeLootItem, placeSelectedItemAt } from '@/lib/game/engine';
import { EquipmentCard, SelectedItem } from './EquipmentCard';
import { GridContainer } from './GridContainer';
import { GridItemCard } from './GridItemCard';

export interface PlayerPanelProps {
  state: GameState;
  selectedItem: SelectedItem | null;
  setSelectedItem: (item: SelectedItem | null) => void;
  doAction: (actionFn: (s: GameState) => void) => void;
}

export function PlayerPanel({
  state,
  selectedItem,
  setSelectedItem,
  doAction,
}: PlayerPanelProps) {
  const isStashOrExtracted = state.phase === 'STASH' || state.phase === 'EXTRACTED';

  const handleEquipDrop = (
    e: React.DragEvent<HTMLDivElement>,
    targetSlot: 'hands' | 'belt'
  ) => {
    e.preventDefault();
    const dataStr = e.dataTransfer.getData('application/json');
    if (!dataStr) return;
    try {
      const data = JSON.parse(dataStr);
      if (data.type === 'grid_item' && isStashOrExtracted) {
        equipGridItem(data.gridSource, data.gridIndex, targetSlot);
      }
    } catch {}
  };

  const handleEquipClick = (targetSlot: 'hands' | 'belt') => {
    if (selectedItem && selectedItem.type === 'item' && isStashOrExtracted) {
      if (selectedItem.source === 'stash' || selectedItem.source === 'inventory') {
        equipGridItem(selectedItem.source, selectedItem.index, targetSlot);
        setSelectedItem({ type: 'item', source: targetSlot, index: 0 });
      }
    }
  };

  const equipGridItem = (
    source: 'stash' | 'inventory',
    index: number,
    targetSlot: 'hands' | 'belt'
  ) => {
    doAction((s) => {
      const sourceGrid = source === 'stash' ? s.stashGrid : s.inventoryGrid;
      const gItem = sourceGrid[index];
      if (!gItem || gItem.itemType !== 'equipment') return;
      
      const itemToEquip = gItem.item as Equipment;
      
      if (targetSlot === 'hands') {
        if (s.equippedHands) {
          sourceGrid[index] = { ...gItem, item: s.equippedHands };
        } else {
          sourceGrid.splice(index, 1);
        }
        s.equippedHands = itemToEquip;
      } else {
        if (s.equippedBelt) {
          sourceGrid[index] = { ...gItem, item: s.equippedBelt };
        } else {
          sourceGrid.splice(index, 1);
        }
        s.equippedBelt = itemToEquip;
      }
      
      s.logs.push(`Equipped ${itemToEquip.name} in ${targetSlot}.`);
    });
  };

  const handleInventoryCellClick = (x: number, y: number) => {
    if (selectedItem) {
      let newIndex = -1;
      doAction((s) => {
        const placed = placeSelectedItemAt(s, selectedItem, 'inventory', x, y);
        if (placed) {
          newIndex = s.inventoryGrid.length - 1;
        }
      });
      if (newIndex !== -1) {
        setSelectedItem({
          type: selectedItem.type,
          source: 'inventory',
          index: newIndex,
        });
      } else {
        const targetIndex = state.inventoryGrid.findIndex((g) => {
          const w = g.rotated ? g.height : g.width;
          const h = g.rotated ? g.width : g.height;
          return x >= g.x && x < g.x + w && y >= g.y && y < g.y + h;
        });
        if (targetIndex !== -1) {
          const gItem = state.inventoryGrid[targetIndex];
          setSelectedItem({
            type: gItem.itemType === 'die' ? 'die' : 'item',
            source: 'inventory',
            index: targetIndex,
          });
        } else {
          setSelectedItem(null);
        }
      }
    } else {
      const targetIndex = state.inventoryGrid.findIndex((g) => {
        const w = g.rotated ? g.height : g.width;
        const h = g.rotated ? g.width : g.height;
        return x >= g.x && x < g.x + w && y >= g.y && y < g.y + h;
      });
      if (targetIndex !== -1) {
        const gItem = state.inventoryGrid[targetIndex];
        setSelectedItem({
          type: gItem.itemType === 'die' ? 'die' : 'item',
          source: 'inventory',
          index: targetIndex,
        });
      }
    }
  };

  return (
    <div
      className="paper-sheet sheet-character"
      style={{
        flex: 1,
        padding: '12px',
        display: 'flex',
        flexDirection: 'column',
        overflowY: 'auto',
        height: '100%',
        boxSizing: 'border-box',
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
        CHARACTER SHEET
      </div>

      {/* HP Bar */}
      <div style={{ marginBottom: '10px' }}>
        <div className="paper-label" style={{ fontSize: '0.8rem', color: '#1f1e1b' }}>
          <span>HEALTH</span>
          <div>
            <span>
              {state.hp} / {state.maxHp}
            </span>
            {state.playerDamageTaken !== null && state.playerDamageTaken > 0 && (
              <span style={{ color: 'var(--paper-accent-red)', fontWeight: 'bold', marginLeft: '6px', fontSize: '0.85rem' }}>
                -{state.playerDamageTaken}
              </span>
            )}
            {state.playerHealAmount !== null && state.playerHealAmount > 0 && (
              <span style={{ color: 'var(--paper-accent-green)', fontWeight: 'bold', marginLeft: '6px', fontSize: '0.85rem' }}>
                +{state.playerHealAmount}
              </span>
            )}
          </div>
        </div>
        <div className="paper-progress-container">
          <div
            style={{
              width: `${Math.max(0, (state.hp / state.maxHp) * 100)}%`,
              height: '100%',
              background: state.hp > state.maxHp * 0.3 ? 'var(--paper-accent-green)' : 'var(--paper-accent-red)',
            }}
          />
        </div>
      </div>



      <div style={{ fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
        {/* Equipment: Hands */}
        <div>
          <div className="paper-label">
            [EQUIPMENT: HANDS]
          </div>
          <div
            className="paper-inset"
            style={{
              minHeight: '52px',
              padding: '6px',
              borderRadius: '2px',
              cursor: selectedItem && selectedItem.type === 'item' && isStashOrExtracted ? 'pointer' : 'default',
            }}
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onDrop={(e) => handleEquipDrop(e, 'hands')}
            onClick={() => handleEquipClick('hands')}
          >
            {state.equippedHands ? (
              <div>
                <EquipmentCard
                  item={state.equippedHands}
                  source="hands"
                  index={0}
                  isEquipped={true}
                  doAction={doAction}
                  selectedItem={selectedItem}
                  setSelectedItem={setSelectedItem}
                />
              </div>
            ) : (
              <div style={{ color: '#7a7365', textAlign: 'center', padding: '10px 0', fontSize: '0.75rem' }}>
                -- Empty Hand Slot --
              </div>
            )}
          </div>
        </div>

        {/* Equipment: Belt */}
        <div>
          <div
            style={{
              color: '#59554d',
              marginBottom: '2px',
              textTransform: 'uppercase',
              fontSize: '0.7rem',
              fontWeight: 'bold',
            }}
          >
            [EQUIPMENT: BELT]
          </div>
          <div
            className="paper-inset"
            style={{
              minHeight: '52px',
              padding: '6px',
              borderRadius: '2px',
              cursor: selectedItem && selectedItem.type === 'item' && isStashOrExtracted ? 'pointer' : 'default',
            }}
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onDrop={(e) => handleEquipDrop(e, 'belt')}
            onClick={() => handleEquipClick('belt')}
          >
            {state.equippedBelt ? (
              <div>
                <EquipmentCard
                  item={state.equippedBelt}
                  source="belt"
                  index={0}
                  isEquipped={true}
                  doAction={doAction}
                  selectedItem={selectedItem}
                  setSelectedItem={setSelectedItem}
                />
              </div>
            ) : (
              <div style={{ color: '#7a7365', textAlign: 'center', padding: '10px 0', fontSize: '0.75rem' }}>
                -- Empty Belt Slot --
              </div>
            )}
          </div>
        </div>

        {/* Inventory Section */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: '4px' }}>
          <div className="paper-label" style={{ alignSelf: 'flex-start', marginBottom: '6px', width: '100%' }}>
            <span>[PACK INVENTORY]</span>
            {state.phase === 'STASH' && state.inventoryGrid.length > 0 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    doAction(moveAllToStash);
                  }}
                  className="paper-button-small"
                >
                  Unload to Stash
                </button>
            )}
          </div>
          
          <GridContainer
            gridSize={state.inventorySize}
            items={state.inventoryGrid}
            onCellClick={handleInventoryCellClick}
            onDropItem={(x, y, dataStr) => {
              try {
                const data = JSON.parse(dataStr);
                if (data.type === 'grid_item') {
                  let newIndex = -1;
                  doAction((s) => {
                    moveGridItem(s, data.gridSource, data.gridIndex, 'inventory', x, y, data.rotated);
                    newIndex = s.inventoryGrid.length - 1;
                  });
                  if (newIndex !== -1) {
                    setSelectedItem({
                      type: data.isDie ? 'die' : 'item',
                      source: 'inventory',
                      index: newIndex,
                    });
                  }
                } else if (data.source === 'pending') {
                  let newIndex = -1;
                  doAction((s) => {
                    takeLootItem(s, data.index, data.type);
                    newIndex = s.inventoryGrid.length - 1;
                  });
                  if (newIndex !== -1) {
                    setSelectedItem({
                      type: data.type,
                      source: 'inventory',
                      index: newIndex,
                    });
                  }
                } else if (data.source) {
                  let newIndex = -1;
                  doAction((s) => {
                    const placed = placeSelectedItemAt(s, data, 'inventory', x, y);
                    if (placed) {
                      newIndex = s.inventoryGrid.length - 1;
                    }
                  });
                  if (newIndex !== -1) {
                    setSelectedItem({
                      type: data.type,
                      source: 'inventory',
                      index: newIndex,
                    });
                  }
                }
              } catch {}
            }}
            renderItem={(item) => (
              <GridItemCard
                gridItem={item}
                gridSource="inventory"
                gridIndex={state.inventoryGrid.findIndex(i => i.id === item.id)}
                doAction={doAction}
                selectedItem={selectedItem}
                setSelectedItem={setSelectedItem}
                onRotate={() => {
                  const index = state.inventoryGrid.findIndex(i => i.id === item.id);
                  if (index !== -1) {
                    let newIndex = -1;
                    doAction((s) => {
                      const iToMove = s.inventoryGrid[index];
                      if (iToMove) {
                         moveGridItem(s, 'inventory', index, 'inventory', iToMove.x, iToMove.y, !iToMove.rotated);
                         newIndex = s.inventoryGrid.length - 1;
                      }
                    });
                    if (newIndex !== -1) {
                      setSelectedItem({
                        type: item.itemType === 'die' ? 'die' : 'item',
                        source: 'inventory',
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
    </div>
  );
}
