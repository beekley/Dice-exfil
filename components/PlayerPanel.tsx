'use client';

import { GameState } from '@/lib/game/types';
import { getInventoryWeight, MAX_WEIGHT, ITEM_WEIGHTS, moveAllToStash } from '@/lib/game/engine';
import { EquipmentCard, SelectedItem } from './EquipmentCard';
import { getElementColor } from '@/lib/game/utils/colors';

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
  const currentWeight = getInventoryWeight(state);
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
      if (data.type === 'item' && isStashOrExtracted) {
        equipItem(data.source, data.index, targetSlot);
      }
    } catch {}
  };

  const handleEquipClick = (targetSlot: 'hands' | 'belt') => {
    if (
      selectedItem &&
      selectedItem.type === 'item' &&
      isStashOrExtracted &&
      selectedItem.source !== 'hands' &&
      selectedItem.source !== 'belt'
    ) {
      equipItem(selectedItem.source, selectedItem.index, targetSlot);
      setSelectedItem(null);
    }
  };

  const equipItem = (
    source: string,
    index: number,
    targetSlot: 'hands' | 'belt'
  ) => {
    doAction((s) => {
      const sourceArr =
        source === 'stash'
          ? s.stashItems
          : source === 'inventory'
          ? s.inventoryItems
          : source === 'pending'
          ? s.pendingLootItems
          : null;
      if (!sourceArr) return;

      const itemToEquip = sourceArr[index];
      const curW = getInventoryWeight(s);
      const targetItem = targetSlot === 'hands' ? s.equippedHands : s.equippedBelt;
      const oldWeight = targetItem
        ? ITEM_WEIGHTS.item +
          targetItem.slots.filter((sl) => sl.slotted !== null).length *
            ITEM_WEIGHTS.die
        : 0;
      const newWeight =
        ITEM_WEIGHTS.item +
        itemToEquip.slots.filter((sl) => sl.slotted !== null).length *
          ITEM_WEIGHTS.die;

      if (curW - oldWeight + newWeight > MAX_WEIGHT) {
        s.logs.push('Cannot equip this item, it is too heavy!');
        return;
      }

      if (targetSlot === 'hands') {
        if (s.equippedHands) sourceArr.push(s.equippedHands);
        s.equippedHands = itemToEquip;
      } else {
        if (s.equippedBelt) sourceArr.push(s.equippedBelt);
        s.equippedBelt = itemToEquip;
      }
      sourceArr.splice(index, 1);
      s.logs.push(`Equipped ${itemToEquip.name} in ${targetSlot}.`);
    });
  };

  return (
    <div
      className="paper-sheet"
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
        CHARACTER SHEET
      </div>

      {/* HP Bar */}
      <div style={{ marginBottom: '10px' }}>
        <div className="paper-label" style={{ fontSize: '0.8rem', color: '#1f1e1b' }}>
          <span>HEALTH (HP)</span>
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

      {/* Carry Weight */}
      <div style={{ marginBottom: '12px' }}>
        <div className="paper-label">
          <span>CARRY CAPACITY</span>
          <span>
            {currentWeight.toFixed(1)} / {MAX_WEIGHT} kg
          </span>
        </div>
        <div className="paper-progress-container-small">
          <div
            style={{
              width: `${Math.min(
                100,
                Math.max(0, (currentWeight / MAX_WEIGHT) * 100)
              )}%`,
              height: '100%',
              background: currentWeight > MAX_WEIGHT ? 'var(--paper-accent-red)' : 'var(--paper-accent-blue)',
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
              cursor:
                selectedItem &&
                selectedItem.type === 'item' &&
                isStashOrExtracted
                  ? 'pointer'
                  : 'default',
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
              cursor:
                selectedItem &&
                selectedItem.type === 'item' &&
                isStashOrExtracted
                  ? 'pointer'
                  : 'default',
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
        <div
          className="paper-inset"
          style={{
            padding: '6px',
            borderRadius: '2px',
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            minHeight: '90px',
            cursor:
              selectedItem && selectedItem.source !== 'inventory'
                ? 'pointer'
                : 'default',
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onDrop={(e) => {
            e.preventDefault();
            const dataStr = e.dataTransfer.getData('application/json');
            if (!dataStr) return;
            try {
              const data = JSON.parse(dataStr);
              doAction((s) => {
                if (data.source === 'inventory') return;

                if (data.type === 'die') {
                  if (data.source === 'item_slot') {
                    let sourceEquipment = null;
                    if (data.itemSource === 'hands')
                      sourceEquipment = s.equippedHands;
                    else if (data.itemSource === 'belt')
                      sourceEquipment = s.equippedBelt;
                    else if (data.itemSource === 'inventory')
                      sourceEquipment = s.inventoryItems[data.itemIndex];
                    else if (data.itemSource === 'stash')
                      sourceEquipment = s.stashItems[data.itemIndex];
                    else if (data.itemSource === 'pending')
                      sourceEquipment = s.pendingLootItems[data.itemIndex];

                    if (!sourceEquipment) return;

                    if (
                      (data.itemSource === 'stash' ||
                        data.itemSource === 'pending') &&
                      getInventoryWeight(s) + ITEM_WEIGHTS.die > MAX_WEIGHT
                    ) {
                      s.logs.push('Inventory is too heavy!');
                      return;
                    }

                    const die = sourceEquipment.slots[data.index].slotted;
                    sourceEquipment.slots[data.index].slotted = null;
                    if (die) s.inventoryDice.push(die);
                    return;
                  }

                  if (
                    getInventoryWeight(s) + ITEM_WEIGHTS.die > MAX_WEIGHT
                  ) {
                    s.logs.push('Inventory is too heavy!');
                    return;
                  }
                  const sourceArr =
                    data.source === 'pending'
                      ? s.pendingLootDice
                      : data.source === 'stash'
                      ? s.stashDice
                      : null;
                  if (sourceArr) {
                    s.inventoryDice.push(sourceArr.splice(data.index, 1)[0]);
                  }
                } else if (data.type === 'item') {
                  if (data.source === 'hands') {
                    const st = s.equippedHands!;
                    s.equippedHands = null;
                    s.inventoryItems.push(st);
                    return;
                  }
                  if (data.source === 'belt') {
                    const st = s.equippedBelt!;
                    s.equippedBelt = null;
                    s.inventoryItems.push(st);
                    return;
                  }

                  const sourceArr =
                    data.source === 'pending'
                      ? s.pendingLootItems
                      : data.source === 'stash'
                      ? s.stashItems
                      : null;
                  if (!sourceArr) return;
                  const st = sourceArr[data.index];
                  const weightIncrease =
                    ITEM_WEIGHTS.item +
                    st.slots.filter((sl) => sl.slotted).length *
                      ITEM_WEIGHTS.die;

                  if (getInventoryWeight(s) + weightIncrease > MAX_WEIGHT) {
                    s.logs.push('Inventory is too heavy!');
                    return;
                  }
                  s.inventoryItems.push(sourceArr.splice(data.index, 1)[0]);
                }
              });
            } catch {}
          }}
          onClick={() => {
            if (selectedItem && selectedItem.source !== 'inventory') {
              doAction((s) => {
                if (selectedItem.type === 'die') {
                  if (selectedItem.source === 'item_slot') {
                    let sourceEquipment = null;
                    if (selectedItem.itemSource === 'hands')
                      sourceEquipment = s.equippedHands;
                    else if (selectedItem.itemSource === 'belt')
                      sourceEquipment = s.equippedBelt;
                    else if (selectedItem.itemSource === 'inventory')
                      sourceEquipment =
                        s.inventoryItems[selectedItem.itemIndex!];
                    else if (selectedItem.itemSource === 'stash')
                      sourceEquipment = s.stashItems[selectedItem.itemIndex!];
                    else if (selectedItem.itemSource === 'pending')
                      sourceEquipment =
                        s.pendingLootItems[selectedItem.itemIndex!];

                    if (!sourceEquipment) return;

                    if (
                      (selectedItem.itemSource === 'stash' ||
                        selectedItem.itemSource === 'pending') &&
                      getInventoryWeight(s) + ITEM_WEIGHTS.die > MAX_WEIGHT
                    ) {
                      s.logs.push('Inventory is too heavy!');
                      return;
                    }

                    const die = sourceEquipment.slots[selectedItem.index].slotted;
                    sourceEquipment.slots[selectedItem.index].slotted = null;
                    if (die) s.inventoryDice.push(die);
                    return;
                  }

                  if (
                    getInventoryWeight(s) + ITEM_WEIGHTS.die > MAX_WEIGHT
                  ) {
                    s.logs.push('Inventory is too heavy!');
                    return;
                  }
                  const sourceArr =
                    selectedItem.source === 'pending'
                      ? s.pendingLootDice
                      : selectedItem.source === 'stash'
                      ? s.stashDice
                      : null;
                  if (sourceArr) {
                    s.inventoryDice.push(sourceArr.splice(selectedItem.index, 1)[0]);
                  }
                } else if (selectedItem.type === 'item') {
                  if (selectedItem.source === 'hands') {
                    const st = s.equippedHands!;
                    s.equippedHands = null;
                    s.inventoryItems.push(st);
                    return;
                  }
                  if (selectedItem.source === 'belt') {
                    const st = s.equippedBelt!;
                    s.equippedBelt = null;
                    s.inventoryItems.push(st);
                    return;
                  }

                  const sourceArr =
                    selectedItem.source === 'pending'
                      ? s.pendingLootItems
                      : selectedItem.source === 'stash'
                      ? s.stashItems
                      : null;
                  if (!sourceArr) return;
                  const st = sourceArr[selectedItem.index];
                  const weightIncrease =
                    ITEM_WEIGHTS.item +
                    st.slots.filter((sl) => sl.slotted).length *
                      ITEM_WEIGHTS.die;

                  if (getInventoryWeight(s) + weightIncrease > MAX_WEIGHT) {
                    s.logs.push('Inventory is too heavy!');
                    return;
                  }
                  s.inventoryItems.push(sourceArr.splice(selectedItem.index, 1)[0]);
                }
              });
              setSelectedItem(null);
            }
          }}
        >
          <div className="paper-label" style={{ marginBottom: '6px' }}>
            <span>[PACK INVENTORY]</span>
            {state.phase === 'STASH' &&
              (state.inventoryItems.length > 0 ||
                state.inventoryDice.length > 0) && (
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
          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', flex: 1 }}>
            {state.inventoryItems.map((st, i) => (
              <EquipmentCard
                key={`inv-st-${i}`}
                item={st}
                source="inventory"
                index={i}
                isEquipped={false}
                doAction={doAction}
                selectedItem={selectedItem}
                setSelectedItem={setSelectedItem}
              />
            ))}
            {state.inventoryDice.map((die, i) => {
              const isSelected =
                selectedItem?.type === 'die' &&
                selectedItem.source === 'inventory' &&
                selectedItem.index === i;
              return (
                <div
                  key={`inv-die-${i}`}
                  draggable
                  onDragStart={(e) =>
                    e.dataTransfer.setData(
                      'application/json',
                      JSON.stringify({ type: 'die', source: 'inventory', index: i })
                    )
                  }
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedItem(
                      isSelected ? null : { type: 'die', source: 'inventory', index: i }
                    );
                  }}
                  className={`paper-die-chip ${isSelected ? 'paper-die-chip-selected' : ''}`}
                  style={{
                    color:
                      die.element === 'none'
                        ? 'var(--paper-accent-gold)'
                        : getElementColor(die.element),
                  }}
                >
                  {die.type}
                </div>
              );
            })}
            {state.inventoryItems.length === 0 &&
              state.inventoryDice.length === 0 && (
                <div
                  style={{
                    color: '#7a7365',
                    width: '100%',
                    textAlign: 'center',
                    marginTop: '12px',
                    fontSize: '0.75rem',
                  }}
                >
                  Empty Pack
                </div>
              )}
          </div>
        </div>
      </div>
    </div>
  );
}
