'use client';

import { useState } from 'react';
import { GameState, Equipment, EquipSlotType, GridItem } from '@/lib/game/types';
import { moveGridItem, takeLootItem, placeSelectedItemAt, getEquippedSlotItem, setEquippedSlotItem, findEquipmentById, canEquipInSlot, addLog, getSelectedItemObj } from '@/lib/game/engine';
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
  const selectedItemObj = getSelectedItemObj(state, selectedItem);



  const handleEquipClick = (targetSlot: EquipSlotType) => {
    if (!isStashOrExtracted) return;

    if (selectedItem && selectedItem.type === 'item') {
      let success = false;
      doAction((s) => {
        let itemToEquip: Equipment | null = null;

        if (['head', 'chest', 'hands', 'legs', 'shoulder'].includes(selectedItem.source as string)) {
          const srcSlot = selectedItem.source as EquipSlotType;
          itemToEquip = getEquippedSlotItem(s, srcSlot);
          if (!itemToEquip) return;
          if (!canEquipInSlot(itemToEquip, targetSlot)) {
            addLog(s, `${itemToEquip.name} cannot be equipped in ${targetSlot.toUpperCase()} slot.`);
            return;
          }
          const targetItem = getEquippedSlotItem(s, targetSlot);
          if (targetItem && !canEquipInSlot(targetItem, srcSlot)) {
            addLog(s, `${targetItem.name} cannot be swapped into ${srcSlot.toUpperCase()} slot.`);
            return;
          }
          setEquippedSlotItem(s, srcSlot, targetItem);
          setEquippedSlotItem(s, targetSlot, itemToEquip);
          s.logs.push(`Swapped equipped items between ${srcSlot} and ${targetSlot}.`);
          success = true;
          return;
        }

        if (selectedItem.source === 'stash') {
          const gItem = s.stashGrid[selectedItem.index];
          if (!gItem || gItem.itemType !== 'equipment') return;
          itemToEquip = gItem.item as Equipment;
          if (!canEquipInSlot(itemToEquip, targetSlot)) {
            addLog(s, `${itemToEquip.name} cannot be equipped in ${targetSlot.toUpperCase()} slot.`);
            return;
          }

          const currentlyEquipped = getEquippedSlotItem(s, targetSlot);
          if (currentlyEquipped) {
            s.stashGrid[selectedItem.index] = { ...gItem, item: currentlyEquipped };
          } else {
            s.stashGrid.splice(selectedItem.index, 1);
          }
          setEquippedSlotItem(s, targetSlot, itemToEquip);
          s.logs.push(`Equipped ${itemToEquip.name} in ${targetSlot}.`);
          success = true;
          return;
        }

        if (selectedItem.source === 'storage' && selectedItem.containerId) {
          const parentContainer = findEquipmentById(s, selectedItem.containerId);
          if (!parentContainer || !parentContainer.storageGrid) return;
          const gItem = parentContainer.storageGrid[selectedItem.index];
          if (!gItem || gItem.itemType !== 'equipment') return;
          itemToEquip = gItem.item as Equipment;
          if (!canEquipInSlot(itemToEquip, targetSlot)) {
            addLog(s, `${itemToEquip.name} cannot be equipped in ${targetSlot.toUpperCase()} slot.`);
            return;
          }

          const currentlyEquipped = getEquippedSlotItem(s, targetSlot);
          if (currentlyEquipped) {
            parentContainer.storageGrid[selectedItem.index] = { ...gItem, item: currentlyEquipped };
          } else {
            parentContainer.storageGrid.splice(selectedItem.index, 1);
          }
          setEquippedSlotItem(s, targetSlot, itemToEquip);
          s.logs.push(`Equipped ${itemToEquip.name} in ${targetSlot}.`);
          success = true;
          return;
        }
      });
      if (success) {
        setSelectedItem(null);
      }
    }
  };

  const handleEquipDrop = (e: React.DragEvent<HTMLDivElement>, targetSlot: EquipSlotType) => {
    e.preventDefault();
    const dataStr = e.dataTransfer.getData('application/json');
    if (!dataStr || !isStashOrExtracted) return;
    try {
      const data = JSON.parse(dataStr);
      if (data.type === 'grid_item') {
        const sourceContainerId = data.gridSource === 'stash' ? 'stash' : data.containerId;
        doAction((s) => {
          let itemToEquip: Equipment | null = null;
          if (sourceContainerId === 'stash') {
            const gItem = s.stashGrid[data.gridIndex];
            if (!gItem || gItem.itemType !== 'equipment') return;
            itemToEquip = gItem.item as Equipment;
            if (!canEquipInSlot(itemToEquip, targetSlot)) {
              addLog(s, `${itemToEquip.name} cannot be equipped in ${targetSlot.toUpperCase()} slot.`);
              return;
            }
            const current = getEquippedSlotItem(s, targetSlot);
            if (current) s.stashGrid[data.gridIndex] = { ...gItem, item: current };
            else s.stashGrid.splice(data.gridIndex, 1);
          } else if (sourceContainerId) {
            const eq = findEquipmentById(s, sourceContainerId);
            if (!eq || !eq.storageGrid) return;
            const gItem = eq.storageGrid[data.gridIndex];
            if (!gItem || gItem.itemType !== 'equipment') return;
            itemToEquip = gItem.item as Equipment;
            if (!canEquipInSlot(itemToEquip, targetSlot)) {
              addLog(s, `${itemToEquip.name} cannot be equipped in ${targetSlot.toUpperCase()} slot.`);
              return;
            }
            const current = getEquippedSlotItem(s, targetSlot);
            if (current) eq.storageGrid[data.gridIndex] = { ...gItem, item: current };
            else eq.storageGrid.splice(data.gridIndex, 1);
          }
          if (itemToEquip) {
            setEquippedSlotItem(s, targetSlot, itemToEquip);
            s.logs.push(`Equipped ${itemToEquip.name} in ${targetSlot}.`);
          }
        });
      } else if (data.type === 'item' && ['head', 'chest', 'hands', 'legs', 'shoulder'].includes(data.source)) {
        const srcSlot = data.source as EquipSlotType;
        doAction((s) => {
          const itemToEquip = getEquippedSlotItem(s, srcSlot);
          if (!itemToEquip) return;
          if (!canEquipInSlot(itemToEquip, targetSlot)) {
            addLog(s, `${itemToEquip.name} cannot be equipped in ${targetSlot.toUpperCase()} slot.`);
            return;
          }
          const targetItem = getEquippedSlotItem(s, targetSlot);
          if (targetItem && !canEquipInSlot(targetItem, srcSlot)) {
            addLog(s, `${targetItem.name} cannot be swapped into ${srcSlot.toUpperCase()} slot.`);
            return;
          }
          setEquippedSlotItem(s, srcSlot, targetItem);
          setEquippedSlotItem(s, targetSlot, itemToEquip);
          s.logs.push(`Equipped ${itemToEquip.name} in ${targetSlot}.`);
        });
      }
    } catch {}
  };

  const handleStorageCellClickInline = (containerId: string, grid: GridItem[], x: number, y: number) => {
    if (selectedItem) {
      let placedSuccess = false;
      doAction((s) => {
        placedSuccess = placeSelectedItemAt(s, selectedItem, containerId, x, y);
      });
      if (placedSuccess) {
        setSelectedItem(null);
      } else {
        const targetIndex = grid.findIndex((g) => {
          const w = g.rotated ? g.height : g.width;
          const h = g.rotated ? g.width : g.height;
          return x >= g.x && x < g.x + w && y >= g.y && y < g.y + h;
        });
        if (targetIndex !== -1) {
          const gItem = grid[targetIndex];
          setSelectedItem({
            type: gItem.itemType === 'die' ? 'die' : 'item',
            source: 'storage',
            containerId: containerId,
            index: targetIndex,
          });
        } else {
          setSelectedItem(null);
        }
      }
    } else {
      const targetIndex = grid.findIndex((g) => {
        const w = g.rotated ? g.height : g.width;
        const h = g.rotated ? g.width : g.height;
        return x >= g.x && x < g.x + w && y >= g.y && y < g.y + h;
      });
      if (targetIndex !== -1) {
        const gItem = grid[targetIndex];
        setSelectedItem({
          type: gItem.itemType === 'die' ? 'die' : 'item',
          source: 'storage',
          containerId: containerId,
          index: targetIndex,
        });
      }
    }
  };

  const handleStorageDropInline = (containerId: string, x: number, y: number, dataStr: string) => {
    try {
      const data = JSON.parse(dataStr);
      if (data.type === 'grid_item') {
        const srcContainerId = data.gridSource === 'stash' ? 'stash' : data.containerId;
        doAction((s) => {
          moveGridItem(s, srcContainerId, data.gridIndex, containerId, x, y, data.rotated);
        });
      } else if (data.source === 'pending') {
        doAction((s) => {
          takeLootItem(s, data.index, data.type, containerId);
        });
      } else if (data.source) {
        doAction((s) => {
          placeSelectedItemAt(s, data, containerId, x, y);
        });
      }
    } catch {}
  };

  const renderSlotBox = (slot: EquipSlotType, label: string) => {
    const item = getEquippedSlotItem(state, slot);
    
    const isInvalidEquipSlot = !!selectedItem && (
      selectedItem.type === 'die' || 
      (selectedItem.type === 'item' && selectedItemObj && !canEquipInSlot(selectedItemObj as Equipment, slot))
    );

    const isInvalidStorage = selectedItem?.type === 'item' && (selectedItemObj as Equipment)?.id === item?.id;

    return (
      <div style={{ flex: 1, marginBottom: '8px' }}>
        <div className="paper-label" style={{ fontSize: '0.7rem', marginBottom: '2px' }}>
          [{label}]
        </div>
        <div
          className="paper-inset"
          style={{
            minHeight: '48px',
            padding: '8px',
            borderRadius: '2px',
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: '12px',
            cursor: selectedItem && selectedItem.type === 'item' && isStashOrExtracted && !isInvalidEquipSlot ? 'pointer' : 'default',
          }}
          onDragOver={(e) => {
            if (isInvalidEquipSlot) return;
            e.preventDefault();
            e.stopPropagation();
          }}
          onDrop={(e) => {
            if (!isInvalidEquipSlot) handleEquipDrop(e, slot);
          }}
          onClick={(e) => {
            if (!isInvalidEquipSlot) handleEquipClick(slot);
          }}
        >
          {item ? (
            <>
              <div style={{ flexShrink: 0, opacity: isInvalidEquipSlot ? 0.3 : 1 }}>
                <EquipmentCard
                  item={item}
                  source={slot}
                  index={0}
                  isEquipped={true}
                  doAction={doAction}
                  selectedItem={selectedItem}
                  selectedItemObj={selectedItemObj}
                  setSelectedItem={setSelectedItem}
                />
              </div>
              {item.storageSize && (
                <div style={{ 
                  borderLeft: '1px dashed rgba(80, 130, 160, 0.3)', 
                  paddingLeft: '12px',
                  opacity: isInvalidStorage ? 0.3 : 1,
                  pointerEvents: isInvalidStorage ? 'none' : 'auto'
                }}>
                  <GridContainer
                    gridSize={item.storageSize}
                    items={item.storageGrid || []}
                    cellSize={44}
                    onCellClick={(x, y) => handleStorageCellClickInline(item.id, item.storageGrid || [], x, y)}
                    onDropItem={(x, y, dataStr) => handleStorageDropInline(item.id, x, y, dataStr)}
                    renderItem={(gItem) => (
                      <GridItemCard
                        gridItem={gItem}
                        gridSource="storage"
                        gridIndex={(item.storageGrid || []).findIndex(i => i.id === gItem.id)}
                        containerId={item.id}
                        doAction={doAction}
                        selectedItem={selectedItem}
                        setSelectedItem={setSelectedItem}
                        onRotate={() => {
                          const index = (item.storageGrid || []).findIndex(i => i.id === gItem.id);
                          if (index !== -1) {
                            doAction((s) => {
                              const container = findEquipmentById(s, item.id);
                              if (container && container.storageGrid && container.storageGrid[index]) {
                                const iToMove = container.storageGrid[index];
                                moveGridItem(s, item.id, index, item.id, iToMove.x, iToMove.y, !iToMove.rotated);
                              }
                            });
                          }
                        }}
                      />
                    )}
                  />
                </div>
              )}
            </>
          ) : (
            <div style={{ 
              color: '#7a7365', textAlign: 'center', padding: '8px 0', fontSize: '0.7rem', width: '100%',
              opacity: isInvalidEquipSlot ? 0.3 : 1
            }}>
              -- Empty {label} --
            </div>
          )}
        </div>
      </div>
    );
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

      {/* Equipment Slots Grid */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '12px' }}>
        <div style={{ display: 'flex', gap: '6px', flexDirection: 'column' }}>
          {renderSlotBox('head', 'HEAD')}
          {renderSlotBox('shoulder', 'SHOULDER')}
        </div>
        <div style={{ display: 'flex', gap: '6px', flexDirection: 'column' }}>
          {renderSlotBox('chest', 'CHEST')}
          {renderSlotBox('legs', 'LEGS')}
        </div>
        <div style={{ display: 'flex', gap: '6px', flexDirection: 'column' }}>
          {renderSlotBox('hands', 'HANDS (ACTIONS ONLY)')}
        </div>
      </div>
    </div>
  );
}
