'use client';

import { GameState } from '@/lib/game/types';
import { getRarityColor } from '@/lib/game/utils/colors';

export interface ExtractedPanelProps {
  state: GameState;
}

export function ExtractedPanel({ state }: ExtractedPanelProps) {
  const enemies = state.lastExtraction?.enemies || [];
  const items = state.lastExtraction?.items || [];

  return (
    <>
      <div
        style={{
          fontSize: '1.25rem',
          fontWeight: 'bold',
          marginBottom: '16px',
          textAlign: 'center',
          color: '#4caf50',
        }}
      >
        RAID SUCCESSFUL
      </div>

      <div style={{ fontSize: '0.85rem' }}>
        <div
          style={{
            color: '#aaa',
            marginBottom: '8px',
            textTransform: 'uppercase',
            fontSize: '0.75rem',
            borderBottom: '1px solid #444',
            paddingBottom: '4px',
          }}
        >
          Enemies Defeated
        </div>
        {enemies.length === 0 && (
          <div style={{ color: '#555', marginBottom: '12px' }}>None</div>
        )}
        {enemies.map((e, i) => (
          <div key={i} style={{ marginBottom: '4px' }}>
            - {e}
          </div>
        ))}

        <div
          style={{
            color: '#ffd700',
            marginTop: '16px',
            marginBottom: '8px',
            textTransform: 'uppercase',
            fontSize: '0.75rem',
            borderBottom: '1px solid rgba(255, 215, 0, 0.3)',
            paddingBottom: '4px',
          }}
        >
          Loot Picked Up
        </div>
        {items.length === 0 && <div style={{ color: '#555' }}>None</div>}

        {items.map((st, i) => (
          <div
            key={`st-${i}`}
            style={{ color: getRarityColor(st.rarity), marginBottom: '4px' }}
          >
            - {st.name}
          </div>
        ))}
      </div>
    </>
  );
}
