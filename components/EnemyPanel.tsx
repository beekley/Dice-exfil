'use client';

import { GameState } from '@/lib/game/types';
import { takeAllLoot, takeLootItem } from '@/lib/game/engine';
import { EquipmentCard, SelectedItem } from './EquipmentCard';
import { getElementColor } from '@/lib/game/utils/colors';
import { Dices } from 'lucide-react';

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
  const hasLoot =
    state.phase === 'RAID_ROOM_END' &&
    (state.pendingLootDice.length > 0 || state.pendingLootItems.length > 0);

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
            flex: 1,
          }}
        >
          <div className="paper-label" style={{ marginBottom: '8px' }}>
            <span>[DISCOVERED LOOT]</span>
            <button
              onClick={() => doAction(takeAllLoot)}
              className="paper-button-small"
            >
              Take All Loot
            </button>
          </div>
          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
            {state.pendingLootItems.map((item, i) => (
              <EquipmentCard
                key={`loot-st-${i}`}
                item={item}
                source="pending"
                index={i}
                isEquipped={false}
                doAction={doAction}
                onDoubleClick={() => doAction((s) => takeLootItem(s, i, 'item'))}
                selectedItem={selectedItem}
                setSelectedItem={setSelectedItem}
              />
            ))}
            {state.pendingLootDice.map((die, idx) => {
              const isSelected =
                selectedItem?.type === 'die' &&
                selectedItem.source === 'pending' &&
                selectedItem.index === idx;
              return (
                <div
                  key={`loot-die-${idx}`}
                  draggable
                  onDragStart={(e) =>
                    e.dataTransfer.setData(
                      'application/json',
                      JSON.stringify({ type: 'die', source: 'pending', index: idx })
                    )
                  }
                  onDoubleClick={() => doAction((s) => takeLootItem(s, idx, 'die'))}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedItem(
                      isSelected ? null : { type: 'die', source: 'pending', index: idx }
                    );
                  }}
                  className={`paper-die-chip ${isSelected ? 'paper-die-chip-selected' : ''}`}
                  style={{
                    color:
                      die.element === 'none' ? 'var(--paper-accent-gold)' : getElementColor(die.element),
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '2px',
                  }}
                >
                  <Dices size={12} />
                  <span>{die.type}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
