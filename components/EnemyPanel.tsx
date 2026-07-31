'use client';

import { GameState } from '@/lib/game/types';
import { takeAllLoot, moveGridItem, placeSelectedItemAt } from '@/lib/game/engine';
import { SelectedItem } from './EquipmentCard';
import { GridContainer } from './GridContainer';
import { GridItemCard } from './GridItemCard';

export interface EnemyPanelProps {
  state: GameState;
  selectedItem: SelectedItem | null;
  setSelectedItem: (item: SelectedItem | null) => void;
  doAction: (actionFn: (s: GameState) => void) => void;
}

export function EnemyPanel({
  state,
  selectedItem,
  setSelectedItem,
  doAction,
}: EnemyPanelProps) {
  const enemy = state.enemy;
  const pendingGrid = state.pendingLootGrid || [];
  const hasLoot =
    state.phase === 'RAID_ROOM_END' &&
    (pendingGrid.length > 0 || state.pendingLootDice.length > 0 || state.pendingLootItems.length > 0);

  const handleCellClick = (x: number, y: number) => {
    if (selectedItem) {
      let placedSuccess = false;
      doAction((s) => {
        placedSuccess = placeSelectedItemAt(s, selectedItem, 'pending', x, y);
      });
      if (placedSuccess) {
        setSelectedItem(null);
      } else {
        const targetIndex = pendingGrid.findIndex((g) => {
          const w = g.rotated ? g.height : g.width;
          const h = g.rotated ? g.width : g.height;
          return x >= g.x && x < g.x + w && y >= g.y && y < g.y + h;
        });
        if (targetIndex !== -1) {
          const gItem = pendingGrid[targetIndex];
          setSelectedItem({
            type: gItem.itemType === 'die' ? 'die' : 'item',
            source: 'pending',
            containerId: 'pending',
            index: targetIndex,
          });
        } else {
          setSelectedItem(null);
        }
      }
    } else {
      const targetIndex = pendingGrid.findIndex((g) => {
        const w = g.rotated ? g.height : g.width;
        const h = g.rotated ? g.width : g.height;
        return x >= g.x && x < g.x + w && y >= g.y && y < g.y + h;
      });
      if (targetIndex !== -1) {
        const gItem = pendingGrid[targetIndex];
        setSelectedItem({
          type: gItem.itemType === 'die' ? 'die' : 'item',
          source: 'pending',
          containerId: 'pending',
          index: targetIndex,
        });
      }
    }
  };

  const handleDropItem = (x: number, y: number, dataStr: string) => {
    try {
      const data = JSON.parse(dataStr);
      if (data.type === 'grid_item') {
        const srcContainerId = data.gridSource === 'stash' ? 'stash' : data.containerId;
        let newIndex = -1;
        doAction((s) => {
          moveGridItem(s, srcContainerId, data.gridIndex, 'pending', x, y, data.rotated);
          newIndex = (s.pendingLootGrid || []).length - 1;
        });
        if (newIndex !== -1) {
          setSelectedItem({
            type: data.isDie ? 'die' : 'item',
            source: 'pending',
            containerId: 'pending',
            index: newIndex,
          });
        }
      } else if (data.source) {
        let newIndex = -1;
        doAction((s) => {
          const placed = placeSelectedItemAt(s, data, 'pending', x, y);
          if (placed) {
            newIndex = (s.pendingLootGrid || []).length - 1;
          }
        });
        if (newIndex !== -1) {
          setSelectedItem({
            type: data.type,
            source: 'pending',
            containerId: 'pending',
            index: newIndex,
          });
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div
      className="paper-sheet sheet-encounter"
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
        ENCOUNTER SHEET
      </div>

      <div
        style={{
          fontSize: '1.1rem',
          fontWeight: 'bold',
          marginBottom: '8px',
          textAlign: 'center',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          color: '#9e2a2b',
        }}
      >
        {enemy ? enemy.name : 'NO ENEMY DETECTED'}
      </div>

      {enemy ? (
        <div style={{ marginBottom: '12px' }}>
          <div className="paper-label" style={{ fontSize: '0.8rem', color: '#1f1e1b' }}>
            <span>ENEMY HP</span>
            <div>
              <span>
                {enemy.hp} / {enemy.maxHp}
              </span>
              {state.enemyDamageTaken !== null && state.enemyDamageTaken > 0 && (
                <span style={{ color: 'var(--paper-accent-red)', fontWeight: 'bold', marginLeft: '6px', fontSize: '0.85rem' }}>
                  -{state.enemyDamageTaken}
                </span>
              )}
            </div>
          </div>
          <div className="paper-progress-container">
            <div
              style={{
                width: `${Math.max(0, (enemy.hp / enemy.maxHp) * 100)}%`,
                height: '100%',
                background: 'var(--paper-accent-red)',
              }}
            />
          </div>

          <div style={{ fontSize: '0.8rem', marginTop: '6px' }}>
            <div className="paper-label">
              ATTACK DAMAGE: {enemy.minDamage} - {enemy.maxDamage} HP
            </div>
          </div>
        </div>
      ) : (
        <div
          style={{
            textAlign: 'center',
            marginTop: '12px',
            color: 'var(--paper-border-muted)',
            fontSize: '0.85rem',
            fontStyle: 'italic',
          }}
        >
          -- Room Clear / No Hostiles --
        </div>
      )}

      {hasLoot && (
        <div
          className="paper-inset"
          style={{
            marginTop: '12px',
            fontSize: '0.8rem',
            padding: '8px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          <div
            className="paper-label"
            style={{
              marginBottom: '8px',
              width: '100%',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <span>[DISCOVERED LOOT]</span>
            <button
              onClick={() => doAction(takeAllLoot)}
              className="paper-button-small"
            >
              Take All Loot
            </button>
          </div>
          <GridContainer
            gridSize={state.pendingLootSize || { w: 4, h: 4 }}
            items={pendingGrid}
            cellSize={44}
            onCellClick={handleCellClick}
            onDropItem={handleDropItem}
            renderItem={(item) => (
              <GridItemCard
                gridItem={item}
                gridSource="pending"
                gridIndex={pendingGrid.findIndex((i) => i.id === item.id)}
                containerId="pending"
                doAction={doAction}
                selectedItem={selectedItem}
                setSelectedItem={setSelectedItem}
                onRotate={() => {
                  const index = pendingGrid.findIndex((i) => i.id === item.id);
                  if (index !== -1) {
                    doAction((s) => {
                      const iToMove = (s.pendingLootGrid || [])[index];
                      if (iToMove) {
                        moveGridItem(
                          s,
                          'pending',
                          index,
                          'pending',
                          iToMove.x,
                          iToMove.y,
                          !iToMove.rotated
                        );
                      }
                    });
                  }
                }}
              />
            )}
          />
        </div>
      )}
    </div>
  );
}

