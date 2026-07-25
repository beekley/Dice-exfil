'use client';

export interface GameMenuModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
  onLoad: () => void;
  onNewGame: () => void;
}

export function GameMenuModal({
  isOpen,
  onClose,
  onSave,
  onLoad,
  onNewGame,
}: GameMenuModalProps) {
  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(0,0,0,0.8)',
        zIndex: 1000,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <div
        style={{
          background: '#222',
          padding: '24px',
          borderRadius: '8px',
          border: '1px solid #444',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
          minWidth: '200px',
        }}
      >
        <h2 style={{ margin: 0, textAlign: 'center' }}>Menu</h2>
        <button
          onClick={onLoad}
          style={{
            padding: '8px',
            background: '#333',
            color: 'white',
            border: '1px solid #555',
            cursor: 'pointer',
          }}
        >
          Load Game
        </button>
        <button
          onClick={() => {
            onSave();
            onClose();
          }}
          style={{
            padding: '8px',
            background: '#333',
            color: 'white',
            border: '1px solid #555',
            cursor: 'pointer',
          }}
        >
          Save Game
        </button>
        <button
          onClick={onNewGame}
          style={{
            padding: '8px',
            background: '#333',
            color: 'white',
            border: '1px solid #555',
            cursor: 'pointer',
          }}
        >
          New Game
        </button>
        <button
          onClick={onClose}
          style={{
            padding: '8px',
            background: 'transparent',
            color: '#aaa',
            border: '1px solid #444',
            cursor: 'pointer',
          }}
        >
          Close
        </button>
      </div>
    </div>
  );
}
