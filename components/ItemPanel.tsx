'use client';

import { GameState, Equipment, Die, GridItem, EquipSlotType } from '@/lib/game/types';
import { getEquippedSlotItem, findEquipmentById } from '@/lib/game/engine';
import { SelectedItem } from './EquipmentCard';
import { getRarityColor, getElementColor } from '@/lib/game/utils/colors';
import { FlaskConical, Wand2, Dices, Backpack, Shirt, HardHat } from 'lucide-react';

export interface ItemPanelProps {
  state: GameState;
  selectedItem: SelectedItem | null;
}

export function ItemPanel({ state, selectedItem }: ItemPanelProps) {
  if (!selectedItem) {
    return (
      <div className="paper-sheet sheet-item" style={{ padding: '20px', textAlign: 'center' }}>
        <div className="paper-sheet-header">ITEM DETAILS</div>
        <p style={{ color: '#59554d', fontSize: '0.9rem', marginTop: '20px' }}>
          No item currently selected. Click on an item or die in your Stash, Character, or Storage to view details.
        </p>
      </div>
    );
  }

  // Resolve target item from state
  let itemObj: Equipment | Die | null = null;
  let isEquipment = false;
  let isDie = false;
  let gridWidth = 1;
  let gridHeight = 1;

  if (selectedItem.type === 'item') {
    isEquipment = true;
    if (['head', 'chest', 'hands', 'legs', 'shoulder'].includes(selectedItem.source as string)) {
      itemObj = getEquippedSlotItem(state, selectedItem.source as EquipSlotType);
    } else if (selectedItem.source === 'storage' && selectedItem.containerId) {
      const container = findEquipmentById(state, selectedItem.containerId);
      if (container && container.storageGrid) {
        const gItem = container.storageGrid[selectedItem.index];
        if (gItem && gItem.itemType === 'equipment') {
          itemObj = gItem.item as Equipment;
          gridWidth = gItem.width;
          gridHeight = gItem.height;
        }
      }
    } else if (selectedItem.source === 'stash') {
      const gItem = state.stashGrid[selectedItem.index];
      if (gItem && gItem.itemType === 'equipment') {
        itemObj = gItem.item as Equipment;
        gridWidth = gItem.width;
        gridHeight = gItem.height;
      }
    } else if (selectedItem.source === 'pending') {
      const gItem = (state.pendingLootGrid || [])[selectedItem.index];
      if (gItem && gItem.itemType === 'equipment') {
        itemObj = gItem.item as Equipment;
        gridWidth = gItem.width;
        gridHeight = gItem.height;
      } else {
        itemObj = state.pendingLootItems[selectedItem.index];
      }
    }
  } else if (selectedItem.type === 'die') {
    isDie = true;
    if (selectedItem.source === 'storage' && selectedItem.containerId) {
      const container = findEquipmentById(state, selectedItem.containerId);
      if (container && container.storageGrid) {
        const gItem = container.storageGrid[selectedItem.index];
        if (gItem && gItem.itemType === 'die') {
          itemObj = gItem.item as Die;
          gridWidth = gItem.width;
          gridHeight = gItem.height;
        }
      }
    } else if (selectedItem.source === 'stash') {
      const gItem = state.stashGrid[selectedItem.index];
      if (gItem && gItem.itemType === 'die') {
        itemObj = gItem.item as Die;
        gridWidth = gItem.width;
        gridHeight = gItem.height;
      }
    } else if (selectedItem.source === 'pending') {
      const gItem = (state.pendingLootGrid || [])[selectedItem.index];
      if (gItem && gItem.itemType === 'die') {
        itemObj = gItem.item as Die;
        gridWidth = gItem.width;
        gridHeight = gItem.height;
      } else {
        itemObj = state.pendingLootDice[selectedItem.index];
      }
    } else if (selectedItem.source === 'item_slot') {
      let parentEquipment: Equipment | null = null;
      if (['head', 'chest', 'hands', 'legs', 'shoulder'].includes(selectedItem.itemSource as string)) {
        parentEquipment = getEquippedSlotItem(state, selectedItem.itemSource as EquipSlotType);
      } else if (selectedItem.itemSource === 'storage' && selectedItem.itemContainerId) {
        const container = findEquipmentById(state, selectedItem.itemContainerId);
        if (container && container.storageGrid) {
          const gItem = container.storageGrid[selectedItem.itemIndex!];
          if (gItem && gItem.itemType === 'equipment') parentEquipment = gItem.item as Equipment;
        }
      } else if (selectedItem.itemSource === 'stash') {
        const gItem = state.stashGrid[selectedItem.itemIndex!];
        if (gItem && gItem.itemType === 'equipment') parentEquipment = gItem.item as Equipment;
      }
      if (parentEquipment && parentEquipment.slots[selectedItem.index]) {
        itemObj = parentEquipment.slots[selectedItem.index].slotted;
      }
    }
  }

  if (!itemObj) {
    return (
      <div className="paper-sheet sheet-item" style={{ padding: '20px', textAlign: 'center' }}>
        <div className="paper-sheet-header">ITEM DETAILS</div>
        <p style={{ color: '#59554d', fontSize: '0.9rem', marginTop: '20px' }}>
          Selected item details unavailable.
        </p>
      </div>
    );
  }

  const eq = isEquipment ? (itemObj as Equipment) : null;
  const die = isDie ? (itemObj as Die) : null;

  if (eq && ['head', 'chest', 'hands', 'legs', 'shoulder', 'pending'].includes(selectedItem.source as string)) {
    gridWidth = eq.width;
    gridHeight = eq.height;
  }

  const getItemTypeLabel = () => {
    if (isDie) return 'Die Object';
    if (eq?.itemType === 'potion') return 'Flask / Potion';
    if (eq?.itemType === 'bag' || eq?.slotType === 'shoulder') return 'Backpack / Bag';
    if (eq?.slotType === 'chest') return 'Chest Armor / Shirt';
    if (eq?.slotType === 'legs') return 'Leg Armor / Pants';
    if (eq?.slotType === 'head') return 'Headwear / Hat';
    return 'Staff / Weapon';
  };


  const getPlaceholderDescription = () => {
    if (isDie) {
      return `A polyhedral ${die?.type} die infused with ${die?.element || 'none'} power. Used by placing it into compatible equipment slots to roll for damage or healing during encounters.`;
    }
    if (eq?.itemType === 'potion') {
      return `A alchemy flask designed to hold restoration dice. Drinking from this flask consumes slotted dice to heal the player's health.`;
    }
    return `A crafted combat staff designed for channeling elemental die rolls. Equip in your hand slot to perform attacks during raids.`;
  };

  return (
    <div
      className="paper-sheet sheet-item"
      style={{
        flex: 1,
        padding: '16px',
        display: 'flex',
        flexDirection: 'column',
        overflowY: 'auto',
        height: '100%',
        boxSizing: 'border-box',
      }}
    >
      <div className="paper-sheet-header">ITEM INSPECTION</div>

      {/* Header card info */}
      <div
        className="paper-inset"
        style={{
          padding: '12px',
          marginBottom: '16px',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          background: '#f0f9f1',
          borderColor: '#98d4a0',
        }}
      >
        <div
          style={{
            width: '44px',
            height: '44px',
            borderRadius: '4px',
            background: '#ffffff',
            border: '2px solid #7a7365',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: eq ? getRarityColor(eq.rarity) : (die?.element === 'none' ? '#b45309' : getElementColor(die?.element || 'none')),
          }}
        >
          {isDie && <Dices size={24} />}
          {isEquipment && eq?.itemType === 'potion' && <FlaskConical size={24} />}
          {isEquipment && eq?.itemType !== 'potion' && <Wand2 size={24} />}
        </div>
        <div>
          <div
            style={{
              fontSize: '1.1rem',
              fontWeight: 'bold',
              color: eq ? getRarityColor(eq.rarity) : '#1f1e1b',
            }}
          >
            {eq ? eq.name : `Die (${die?.type})`}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#59554d', textTransform: 'uppercase', fontWeight: 'bold' }}>
            Type: {getItemTypeLabel()}
          </div>
        </div>
      </div>

      {/* Details Grid & Properties */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', flex: 1 }}>
        {/* Properties table */}
        <div className="paper-inset" style={{ padding: '10px' }}>
          <div className="paper-label" style={{ marginBottom: '8px' }}>[ITEM PROPERTIES]</div>
          <table style={{ width: '100%', fontSize: '0.8rem', borderCollapse: 'collapse' }}>
            <tbody>
              {eq && (
                <tr style={{ borderBottom: '1px solid #d1cfc7' }}>
                  <td style={{ padding: '4px 0', color: '#59554d' }}>Rarity:</td>
                  <td style={{ fontWeight: 'bold', color: getRarityColor(eq.rarity) }}>{eq.rarity}</td>
                </tr>
              )}
              <tr style={{ borderBottom: '1px solid #d1cfc7' }}>
                <td style={{ padding: '4px 0', color: '#59554d' }}>Grid Size:</td>
                <td style={{ fontWeight: 'bold' }}>{gridWidth} × {gridHeight} space</td>
              </tr>
              {die && (
                <>
                  <tr style={{ borderBottom: '1px solid #d1cfc7' }}>
                    <td style={{ padding: '4px 0', color: '#59554d' }}>Die Type:</td>
                    <td style={{ fontWeight: 'bold' }}>{die.type}</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid #d1cfc7' }}>
                    <td style={{ padding: '4px 0', color: '#59554d' }}>Element:</td>
                    <td style={{ fontWeight: 'bold', color: getElementColor(die.element), textTransform: 'capitalize' }}>
                      {die.element}
                    </td>
                  </tr>
                </>
              )}
              {eq && (
                <tr>
                  <td style={{ padding: '4px 0', color: '#59554d' }}>Slot Count:</td>
                  <td style={{ fontWeight: 'bold' }}>{eq.slots.length} slot(s)</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Equipment Slots section if equipment */}
        {eq && eq.slots.length > 0 && (
          <div className="paper-inset" style={{ padding: '10px' }}>
            <div className="paper-label" style={{ marginBottom: '8px' }}>[EQUIPMENT SLOTS]</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {eq.slots.map((s, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '6px 8px',
                    border: '1px solid #8c8375',
                    borderRadius: '2px',
                    background: s.slotted ? '#ffffff' : '#ede8dc',
                    fontSize: '0.8rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span>
                    Slot #{idx + 1}
                  </span>
                  {s.slotted ? (
                    <span style={{ fontWeight: 'bold', color: getElementColor(s.slotted.element), display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                      <Dices size={14} /> {s.slotted.type} ({s.slotted.element})
                    </span>
                  ) : (
                    <span style={{ color: '#7a7365', fontStyle: 'italic' }}>[{s.type === 'Any' ? 'Any' : s.type} slot]</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Description section */}
        <div className="paper-inset" style={{ padding: '10px' }}>
          <div className="paper-label" style={{ marginBottom: '6px' }}>[DESCRIPTION & NOTES]</div>
          <p style={{ fontSize: '0.8rem', lineHeight: '1.4', color: '#1f1e1b', margin: 0 }}>
            {getPlaceholderDescription()}
          </p>
        </div>
      </div>
    </div>
  );
}
