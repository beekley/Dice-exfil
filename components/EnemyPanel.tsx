'use client';

import { GameState } from '@/lib/game/types';
import { takeAllLoot, takeLootItem } from '@/lib/game/engine';
import { EquipmentCard, SelectedItem } from './EquipmentCard';
import { getElementColor } from '@/lib/game/utils/colors';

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
    state.pendingLootDice.length > 0 || state.pendingLootItems.length > 0;

  return (
    <>
      <div
        style={{
          fontSize: '1.25rem',
          fontWeight: 'bold',
          marginBottom: '8px',
          textAlign: 'center',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          color: '#f44336',
        }}
      >
        {enemy ? enemy.name : 'ENEMY'}
      </div>

      {enemy ? (
        <div style={{ marginBottom: '16px' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              marginBottom: '4px',
              fontWeight: 'bold',
            }}
          >
            <span>HP</span>
            <span>
              {enemy.hp}/{enemy.maxHp}
            </span>
          </div>
          <div
            style={{
              height: '32px',
              background: '#333',
              border: '2px solid #555',
              borderRadius: '4px',
              overflow: 'hidden',
              position: 'relative',
            }}
          >
            <div
              style={{
                width: `${Math.max(0, (enemy.hp / enemy.maxHp) * 100)}%`,
                height: '100%',
                background: '#f44336',
                transition: 'width 0.3s',
              }}
            />
            {state.enemyDamageTaken !== null && state.enemyDamageTaken > 0 && (
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: '8px',
                  bottom: 0,
                  display: 'flex',
                  alignItems: 'center',
                  color: 'white',
                  fontWeight: 'bold',
                  textShadow: '1px 1px 0 #000, -1px -1px 0 #000',
                  fontSize: '1.25rem',
                }}
              >
                -{state.enemyDamageTaken}
              </div>
            )}
          </div>

          <div style={{ fontSize: '0.85rem', marginTop: '8px' }}>
            <div
              style={{
                color: '#aaa',
                fontSize: '0.75rem',
                textTransform: 'uppercase',
              }}
            >
              Atk Dmg: {enemy.minDamage} - {enemy.maxDamage}
            </div>
          </div>
        </div>
      ) : (
        <div
          style={{
            textAlign: 'center',
            marginTop: '16px',
            color: '#aaa',
            fontSize: '0.85rem',
          }}
        >
          Enemy Defeated
        </div>
      )}

      {hasLoot && (
        <div
          style={{
            marginTop: '16px',
            fontSize: '0.85rem',
            background: 'rgba(255, 255, 255, 0.05)',
            padding: '8px',
            borderRadius: '4px',
            border: '1px solid rgba(255, 255, 255, 0.1)',
          }}
        >
          <div
            style={{
              fontWeight: 'bold',
              color: '#fff',
              marginBottom: '8px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <span>LOOT</span>
            <button
              onClick={() => doAction(takeAllLoot)}
              style={{
                padding: '2px 8px',
                fontSize: '0.75rem',
                background: '#333',
                border: '1px solid #555',
                borderRadius: '4px',
                cursor: 'pointer',
                color: '#fff',
              }}
            >
              Take All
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
                  style={{
                    padding: '2px 4px',
                    border: isSelected ? '2px solid #ffeb3b' : '1px solid #555',
                    borderRadius: '4px',
                    background: isSelected
                      ? 'rgba(255,235,59,0.2)'
                      : 'rgba(255,255,255,0.1)',
                    cursor: 'pointer',
                    fontSize: '0.75rem',
                    color:
                      die.element === 'none' ? '#fff' : getElementColor(die.element),
                    display: 'inline-block',
                  }}
                >
                  {die.type}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
