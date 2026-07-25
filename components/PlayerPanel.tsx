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
      style={{
        flex: 1,
        borderRight: '1px solid #444',
        padding: '12px',
        display: 'flex',
        flexDirection: 'column',
        overflowY: 'auto',
      }}
    >
      <div
        style={{
          fontSize: '1.25rem',
          fontWeight: 'bold',
          marginBottom: '8px',
          textAlign: 'center',
        }}
      >
        PLAYER
      </div>

      {/* HP Bar */}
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
            {state.hp}/{state.maxHp}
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
              width: `${Math.max(0, (state.hp / state.maxHp) * 100)}%`,
              height: '100%',
              background: state.hp > state.maxHp * 0.3 ? '#4caf50' : '#f44336',
              transition: 'width 0.3s',
            }}
          />
          {state.playerDamageTaken !== null && state.playerDamageTaken > 0 && (
            <div
              style={{
                position: 'absolute',
                top: 0,
                right: '8px',
                bottom: 0,
                display: 'flex',
                alignItems: 'center',
                color: '#ffaaaa',
                fontWeight: 'bold',
                textShadow: '1px 1px 0 #000, -1px -1px 0 #000',
                fontSize: '1.25rem',
              }}
            >
              -{state.playerDamageTaken}
            </div>
          )}
        </div>
      </div>

      {/* Carry Weight */}
      <div style={{ marginBottom: '16px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            marginBottom: '4px',
            fontWeight: 'bold',
            fontSize: '0.85rem',
            color: '#aaa',
          }}
        >
          <span>CARRY WEIGHT</span>
          <span>
            {currentWeight.toFixed(1)} / {MAX_WEIGHT} kg
          </span>
        </div>
        <div
          style={{
            height: '8px',
            background: '#333',
            border: '1px solid #555',
            borderRadius: '4px',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${Math.min(
                100,
                Math.max(0, (currentWeight / MAX_WEIGHT) * 100)
              )}%`,
              height: '100%',
              background: currentWeight > MAX_WEIGHT ? '#f44336' : '#2196f3',
              transition: 'width 0.3s',
            }}
          />
        </div>
      </div>

      <div style={{ fontSize: '0.85rem' }}>
        {/* Equipment: Hands */}
        <div
          style={{
            color: '#aaa',
            marginBottom: '2px',
            textTransform: 'uppercase',
            fontSize: '0.75rem',
          }}
        >
          Equipment: Hands
        </div>
        <div
          style={{
            minHeight: '60px',
            border: '1px dashed #444',
            padding: '8px',
            borderRadius: '4px',
            marginBottom: '16px',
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
            <div style={{ marginBottom: '8px' }}>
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
            <div style={{ color: '#555', textAlign: 'center', marginTop: '16px' }}>
              Nothing equipped
            </div>
          )}
        </div>

        {/* Equipment: Belt */}
        <div
          style={{
            color: '#aaa',
            marginBottom: '2px',
            textTransform: 'uppercase',
            fontSize: '0.75rem',
          }}
        >
          Equipment: Belt
        </div>
        <div
          style={{
            minHeight: '60px',
            border: '1px dashed #444',
            padding: '8px',
            borderRadius: '4px',
            marginBottom: '16px',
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
            <div style={{ marginBottom: '8px' }}>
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
            <div style={{ color: '#555', textAlign: 'center', marginTop: '16px' }}>
              Nothing equipped
            </div>
          )}
        </div>

        {/* Inventory Section */}
        <div
          style={{
            marginTop: '16px',
            border: '1px dashed #444',
            padding: '8px',
            borderRadius: '4px',
            minHeight: '100px',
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
          <div
            style={{
              color: '#aaa',
              marginBottom: '8px',
              textTransform: 'uppercase',
              fontSize: '0.75rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <span>Inventory</span>
            {state.phase === 'STASH' &&
              (state.inventoryItems.length > 0 ||
                state.inventoryDice.length > 0) && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    doAction(moveAllToStash);
                  }}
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
                  Move all to stash
                </button>
              )}
          </div>
          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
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
                  style={{
                    padding: '2px 4px',
                    border: isSelected ? '2px solid #ffeb3b' : '1px solid #555',
                    borderRadius: '4px',
                    background: isSelected
                      ? 'rgba(255,235,59,0.2)'
                      : 'rgba(255,255,255,0.1)',
                    color:
                      die.element === 'none'
                        ? '#fff'
                        : getElementColor(die.element),
                    cursor: 'pointer',
                    fontSize: '0.75rem',
                    display: 'inline-block',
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
                    color: '#555',
                    width: '100%',
                    textAlign: 'center',
                    marginTop: '16px',
                  }}
                >
                  Empty
                </div>
              )}
          </div>
        </div>
      </div>
    </div>
  );
}
