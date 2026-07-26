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
          marginBottom: '12px',
          textAlign: 'center',
          paddingBottom: '4px',
          color: '#2b6e3b',
        }}
      >
        EXTRACTION SUCCESSFUL
      </div>

      <div style={{ fontSize: '0.8rem', flex: 1, display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div className="paper-inset" style={{ padding: '8px' }}>
          <div
            className="paper-label"
            style={{
              borderBottom: '1px solid var(--paper-slot-border)',
              paddingBottom: '2px',
              marginBottom: '6px',
            }}
          >
            [ENEMIES DEFEATED]
          </div>
          {enemies.length === 0 && (
            <div style={{ color: 'var(--paper-border-muted)', fontStyle: 'italic' }}>None</div>
          )}
          {enemies.map((e, i) => (
            <div key={i} style={{ marginBottom: '2px', color: 'var(--paper-ink)' }}>
              - {e}
            </div>
          ))}
        </div>

        <div className="paper-inset" style={{ padding: '8px', flex: 1 }}>
          <div
            className="paper-label"
            style={{
              color: 'var(--paper-accent-gold)',
              borderBottom: '1px solid var(--paper-slot-border)',
              paddingBottom: '2px',
              marginBottom: '6px',
            }}
          >
            [SECURED LOOT]
          </div>
          {items.length === 0 && <div style={{ color: 'var(--paper-border-muted)', fontStyle: 'italic' }}>None</div>}

          {items.map((st, i) => (
            <div
              key={`st-${i}`}
              style={{ color: getRarityColor(st.rarity), marginBottom: '2px', fontWeight: 'bold' }}
            >
              - {st.name}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
