'use client';

export function GuidePanel() {
  return (
    <div
      className="paper-sheet sheet-guide"
      style={{
        flex: 1,
        padding: '12px',
        display: 'flex',
        flexDirection: 'column',
        overflowY: 'auto',
        height: '100%',
        boxSizing: 'border-box',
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
        HOW TO PLAY
      </div>

      <div style={{ fontSize: '0.85rem', lineHeight: '1.5', padding: '0 8px' }}>
        <p style={{ marginBottom: '12px' }}>
          Welcome to <strong>Dice Exfil</strong>! Your goal is to raid encounters, collect valuable loot, and extract before you lose your health.
        </p>

        <h3 style={{ fontWeight: 'bold', textDecoration: 'underline', marginBottom: '4px' }}>1. Preparation (Character & Stash)</h3>
        <p style={{ marginBottom: '12px' }}>
          Use the <strong>Character</strong> sheet to equip items into your Hands or Belt from your Pack Inventory.
          <br/>
          Use the <strong>Stash</strong> sheet to move items between your persistent Stash and your Pack Inventory before a raid.
        </p>

        <h3 style={{ fontWeight: 'bold', textDecoration: 'underline', marginBottom: '4px' }}>2. Encounters (Combat)</h3>
        <p style={{ marginBottom: '12px' }}>
          When ready, click <strong>[R] Enter Raid</strong>. You will face a series of enemies.
          <br/>
          Click <strong>[A] Attack</strong> to roll the dice equipped in your Hands. 
          <br/>
          <em>Tip: Click a die while it is rolling to &quot;Tap&quot; it, guaranteeing a max roll! You can only do this once per attack.</em>
        </p>

        <h3 style={{ fontWeight: 'bold', textDecoration: 'underline', marginBottom: '4px' }}>3. Loot & Extraction</h3>
        <p style={{ marginBottom: '12px' }}>
          Defeating an enemy grants loot which goes into your Pack Inventory. 
          You can choose to proceed to the <strong>[N] Next Room</strong> for more loot, or <strong>[X] Extract</strong> to escape with what you have.
        </p>

        <h3 style={{ fontWeight: 'bold', textDecoration: 'underline', marginBottom: '4px' }}>4. Death</h3>
        <p>
          If your Health reaches 0, you die. You will lose all items currently equipped and in your Pack Inventory. Items in your Stash are safe.
        </p>
      </div>
    </div>
  );
}
