'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { INITIAL_STATE, GameState, DieType, Equipment, Die, ElementType } from '@/lib/game/types';
import { enterRaid, attackEnemy, extract, nextRoom, acknowledgeDeath, acknowledgeExtract, slotDie, takeAllLoot, moveAllToStash, takeStashItem, takeLootItem, getInventoryWeight, MAX_WEIGHT, DICE_MAX, ITEM_WEIGHTS, drinkPotion } from '@/lib/game/engine';

const getRarityColor = (rarity: string) => {
  switch (rarity) {
    case 'Common': return '#aaa';
    case 'Uncommon': return '#4ade80';
    case 'Rare': return '#60a5fa';
    case 'Mythic': return '#c084fc';
    default: return '#aaa';
  }
}

const getElementColor = (el: string) => {
  switch (el) {
    case 'fire': return '#fca5a5'; // Tailwind red-300
    case 'ice': return '#bfdbfe'; // Tailwind blue-200
    case 'lightning': return '#fef08a'; // Tailwind yellow-200
    default: return '#fff';
  }
}

function DieAnimation({ 

  id,
  die, 
  result, 
  fading,
  tapped,
  onComplete,
  onTap
}: { 
  id: number,
  die: Die, 
  result: number, 
  fading: boolean,
  tapped: boolean,
  onComplete: (id: number) => void,
  onTap: (id: number) => void
}) {
  const [display, setDisplay] = useState(1);
  const [pos, setPos] = useState({ x: -100, y: -100 });
  const [rotation, setRotation] = useState(0);

  const resultRef = useRef(result);
  const onCompleteRef = useRef(onComplete);
  const tappedRef = useRef(tapped);
  const hasBouncedRef = useRef(false);
  
  useEffect(() => {
    resultRef.current = result;
  }, [result]);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    tappedRef.current = tapped;
  }, [tapped]);

  useEffect(() => {
    let x = window.innerWidth / 2 + (Math.random() - 0.5) * 60;
    let y = window.innerHeight - 100;
    let vx = (Math.random() - 0.5) * 30; 
    let vy = -20 - Math.random() * 15; 
    let rot = 0;
    let vRot = (Math.random() - 0.5) * 40;

    let frameId: number;
    let stopped = false;
    
    const scrambleInterval = setInterval(() => {
       if (!stopped && !tappedRef.current) setDisplay(Math.floor(Math.random() * DICE_MAX[die.type]) + 1);
    }, 50);

    const update = () => {
      if (tappedRef.current) {
        if (!stopped) {
          stopped = true;
          clearInterval(scrambleInterval);
          setDisplay(resultRef.current);
          setTimeout(() => {
            onCompleteRef.current(id);
          }, 800);
        }
        return;
      }

      vy += 1; // gravity
      x += vx;
      y += vy;
      rot += vRot;

      const floor = window.innerHeight - 50;
      if (y > floor) {
        y = floor;
        vy *= -0.5; // bounce
        vx *= 0.8; // friction
        vRot *= 0.8;
        if (!hasBouncedRef.current) {
          hasBouncedRef.current = true;
        }
      }
      if (x < 50) {
        x = 50;
        vx *= -0.8;
      }
      if (x > window.innerWidth - 50) {
        x = window.innerWidth - 50;
        vx *= -0.8;
      }

      setPos({ x, y });
      setRotation(rot);

      if (Math.abs(vy) < 1.5 && y >= floor && Math.abs(vx) < 1.5) {
        stopped = true;
        clearInterval(scrambleInterval);
        setDisplay(resultRef.current);
        onCompleteRef.current(id);
      } else {
        frameId = requestAnimationFrame(update);
      }
    };

    frameId = requestAnimationFrame(update);

    return () => {
      cancelAnimationFrame(frameId);
      clearInterval(scrambleInterval);
      stopped = true;
    };
  }, [die, id]);

  return (
    <div 
      onPointerDown={(e) => { 
        e.preventDefault(); 
        if (!hasBouncedRef.current) {
          onTap(id); 
        }
      }}
      style={{
       position: 'fixed',
       left: pos.x + 'px',
       top: pos.y + 'px',
       transform: `translate(-50%, -50%)`,
       padding: '32px',
       zIndex: 100,
       cursor: 'pointer',
       userSelect: 'none',
       touchAction: 'none'
    }}>
      <div style={{
         transform: `rotate(${rotation}deg)`,
         fontSize: '32px',
         fontWeight: 'bold',
         background: tapped ? '#ffeb3b' : getElementColor(die.element),
         color: '#000',
         border: '2px solid #000',
         width: '64px',
         height: '64px',
         display: 'flex',
         alignItems: 'center',
         justifyContent: 'center',
         opacity: fading ? 0 : 1,
         transition: fading ? 'opacity 0.3s ease-out' : 'none'
      }}>
        {display}
      </div>
    </div>
  );
}

type ActiveDie = {
  id: number;
  die: Die;
  result: number;
  landed: boolean;
  fading: boolean;
  tapped: boolean;
};

type SelectedItem = {
  type: 'item' | 'die';
  source: 'hands' | 'belt' | 'inventory' | 'stash' | 'pending' | 'item_slot';
  index: number;
  itemSource?: 'hands' | 'belt' | 'inventory' | 'stash' | 'pending';
  itemIndex?: number;
};

function EquipmentCard({
  item,
  source,
  index,
  isEquipped,
  doAction,
  onDoubleClick,
  selectedItem,
  setSelectedItem
}: {
  item: Equipment;
  source: 'hands' | 'belt' | 'inventory' | 'stash' | 'pending';
  index: number;
  isEquipped: boolean;
  doAction: (actionFn: (s: GameState) => void) => void;
  onDoubleClick?: () => void;
  selectedItem: SelectedItem | null;
  setSelectedItem: (item: SelectedItem | null) => void;
}) {
  const isSelected = selectedItem?.type === 'item' && selectedItem.source === source && selectedItem.index === index;
  return (
    <div
      draggable
      onDragStart={(e) => e.dataTransfer.setData('application/json', JSON.stringify({ type: 'item', source, index }))}
      onDoubleClick={onDoubleClick}
      onClick={(e) => {
        e.stopPropagation();
        if (!selectedItem || selectedItem.type !== 'die') {
          setSelectedItem(isSelected ? null : { type: 'item', source, index });
        }
      }}
      style={{ padding: '8px', border: isSelected ? '2px solid #ffeb3b' : '1px solid #555', borderRadius: '4px', background: isSelected ? 'rgba(255,235,59,0.2)' : 'rgba(255,255,255,0.1)', cursor: 'pointer', fontSize: '0.75rem', display: 'inline-block', minWidth: '150px' }}
    >
      <div style={{ color: getRarityColor(item.rarity), marginBottom: '8px' }}>{item.name}</div>
      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
        {item.slots.map((slot, i) => (
           <div 
             key={i} 
             onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
             onDrop={(e) => {
               e.preventDefault();
               e.stopPropagation();
               const dataStr = e.dataTransfer.getData('application/json');
               if (!dataStr) return;
               try {
                 const data = JSON.parse(dataStr);
                 if (data.type === 'die') {
                   doAction(s => slotDie(s, data.index, i, data.source as any, source, index, data.itemSource as any, data.itemIndex));
                 }
               } catch (err) {}
             }}
             onClick={(e) => {
               e.stopPropagation();
               if (selectedItem && selectedItem.type === 'die') {
                 doAction(s => slotDie(s, selectedItem.index, i, selectedItem.source as any, source, index, selectedItem.itemSource as any, selectedItem.itemIndex));
                 setSelectedItem(null);
               } else if (slot.slotted) {
                 const isDieSelected = selectedItem?.type === 'die' && selectedItem.source === 'item_slot' && selectedItem.index === i && selectedItem.itemSource === source && selectedItem.itemIndex === index;
                 setSelectedItem(isDieSelected ? null : { type: 'die', source: 'item_slot', index: i, itemSource: source, itemIndex: index });
               }
             }}
             style={{ padding: '4px 8px', border: (selectedItem?.type === 'die' && selectedItem.source === 'item_slot' && selectedItem.index === i && selectedItem.itemSource === source && selectedItem.itemIndex === index) ? '2px solid #ffeb3b' : '1px solid #555', borderRadius: '4px', background: 'rgba(255,255,255,0.05)', fontSize: '0.75rem', cursor: 'pointer' }}>
             {slot.type === 'Any' ? 'Any' : slot.type}: {slot.slotted ? (
                <span 
                  draggable={true}
                  onDragStart={(e) => {
                    e.stopPropagation();
                    e.dataTransfer.setData('application/json', JSON.stringify({ type: 'die', source: 'item_slot', index: i, itemSource: source, itemIndex: index }));
                  }}
                  style={{ color: slot.slotted.element === 'none' ? '#ffd700' : getElementColor(slot.slotted.element), fontWeight: 'bold' }}
                >
                  {slot.slotted.type}
                </span>
             ) : <span style={{ color: '#555' }}>Empty</span>}
           </div>
        ))}
      </div>
    </div>
  );
}

export default function GamePage() {
  const [state, setState] = useState<GameState>(INITIAL_STATE);
  const [activeDice, setActiveDice] = useState<ActiveDie[]>([]);
  const [activeDiceAction, setActiveDiceAction] = useState<'attack'|'heal_hands'|'heal_belt'>('attack');
  const [tapsThisAttack, setTapsThisAttack] = useState(0);
  const [selectedItem, setSelectedItem] = useState<SelectedItem | null>(null);

  const processedDiceRef = useRef<number | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);


  useEffect(() => {
    if (state.playerDamageTaken !== null || state.enemyDamageTaken !== null) {
      const timer = setTimeout(() => {
        setState(prev => {
           if (prev.playerDamageTaken === null && prev.enemyDamageTaken === null) return prev;
           return { ...prev, playerDamageTaken: null, enemyDamageTaken: null };
        });
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [state.playerDamageTaken, state.enemyDamageTaken]);

  useEffect(() => {
    if (activeDice.length === 0) return;
    
    // Create a unique id for the batch to ensure we don't process it twice
    const batchId = activeDice[0].id;
    
    if (activeDice.every(d => d.landed) && processedDiceRef.current !== batchId) {
      processedDiceRef.current = batchId;
      setState(prevState => {
        const nextState = JSON.parse(JSON.stringify(prevState));
        if (activeDiceAction === 'attack') {
          const attacks = activeDice.map(d => ({die: d.die, damage: d.result}));
          attackEnemy(nextState, attacks);
        } else if (activeDiceAction === 'heal_hands' || activeDiceAction === 'heal_belt') {
          const healAmount = activeDice.reduce((acc, d) => acc + d.result, 0);
          const source = activeDiceAction === 'heal_hands' ? 'hands' : 'belt';
          drinkPotion(nextState, healAmount, source);
        }
        return nextState;
      });
    }
  }, [activeDice, activeDiceAction]);

  
  const saveGame = () => {
    localStorage.setItem('dice_game_save', JSON.stringify({
      stashItems: state.stashItems,
      stashDice: state.stashDice,
    }));
  };

  const loadGame = () => {
    const saved = localStorage.getItem('dice_game_save');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setState(prev => {
           const draft = JSON.parse(JSON.stringify(INITIAL_STATE));
           draft.stashItems = parsed.stashItems || [];
           draft.stashDice = parsed.stashDice || [];
           return draft;
        });
        setIsMenuOpen(false);
      } catch(e) {}
    }
  };

  const newGame = () => {
    setState(JSON.parse(JSON.stringify(INITIAL_STATE)));
    setIsMenuOpen(false);
  };

  const doAction = (actionFn: (s: GameState) => void) => {
    if (activeDice.length > 0 && activeDice.some(d => !d.landed)) return;
    if (activeDice.length > 0 && activeDice.some(d => d.fading)) return;
    
    const processAction = () => {
        const nextState = JSON.parse(JSON.stringify(state));
        const prevPhase = nextState.phase;
        actionFn(nextState);
        setState(nextState);
        if (nextState.phase === 'STASH' && prevPhase !== 'STASH') {
           setTimeout(() => {
              localStorage.setItem('dice_game_save', JSON.stringify({
                stashItems: nextState.stashItems,
                stashDice: nextState.stashDice,
              }));
           }, 0);
        }
    };

    if (activeDice.length > 0) {
      setActiveDice(prev => prev.map(d => ({ ...d, fading: true })));
      setTimeout(() => {
        setActiveDice([]);
        processAction();
      }, 300);
    } else {
      processAction();
    }
  };

  const handleAttack = useCallback(() => {
    if (activeDice.length > 0 && activeDice.some(d => !d.landed)) return;
    if (activeDice.length > 0 && activeDice.some(d => d.fading)) return;

    const startAttack = () => {
      setActiveDiceAction('attack');
      const item = state.equippedHands;
      if (!item) return;

      const diceToRoll = item.slots.map(s => s.slotted).filter(d => d !== null) as Die[];
      if (diceToRoll.length === 0) return;

      const newDice: ActiveDie[] = [];
      for (let i = 0; i < diceToRoll.length; i++) {
        const die = diceToRoll[i];
        const damage = Math.floor(Math.random() * DICE_MAX[die.type]) + 1 + (die.type === 'd6+1' ? 1 : 0);
        newDice.push({
          id: Date.now() + i + Math.floor(Math.random() * 1000),
          die: die,
          result: damage,
          landed: false,
          fading: false,
          tapped: false
        });
      }
      setTapsThisAttack(0);
      setActiveDice(newDice);
    };

    if (activeDice.length > 0) {
      setActiveDice(prev => prev.map(d => ({ ...d, fading: true })));
      setTimeout(() => {
        startAttack();
      }, 300);
    } else {
      startAttack();
    }
  }, [activeDice, state.equippedHands]);

  const getPotionInfo = (s: GameState, preferredSource?: 'hands' | 'belt') => {
    if (preferredSource === 'hands' && s.equippedHands?.itemType === 'potion' && s.equippedHands.slots.some(sl => sl.slotted)) {
      return { source: 'hands' as const, dice: s.equippedHands.slots.map(sl => sl.slotted).filter(d => d !== null) as Die[] };
    }
    if (preferredSource === 'belt' && s.equippedBelt?.itemType === 'potion' && s.equippedBelt.slots.some(sl => sl.slotted)) {
      return { source: 'belt' as const, dice: s.equippedBelt.slots.map(sl => sl.slotted).filter(d => d !== null) as Die[] };
    }
    // Fallback if no preferred source provided
    if (s.equippedHands?.itemType === 'potion' && s.equippedHands.slots.some(sl => sl.slotted)) {
      return { source: 'hands' as const, dice: s.equippedHands.slots.map(sl => sl.slotted).filter(d => d !== null) as Die[] };
    }
    if (s.equippedBelt?.itemType === 'potion' && s.equippedBelt.slots.some(sl => sl.slotted)) {
      return { source: 'belt' as const, dice: s.equippedBelt.slots.map(sl => sl.slotted).filter(d => d !== null) as Die[] };
    }
    return null;
  };

  const handleDrinkPotion = (source: 'hands' | 'belt') => {
    if (activeDice.length > 0 && activeDice.some(d => !d.landed)) return;
    if (activeDice.length > 0 && activeDice.some(d => d.fading)) return;

    const startDrink = () => {
      const potion = getPotionInfo(state, source);
      if (!potion) return;

      setActiveDiceAction(source === 'hands' ? 'heal_hands' : 'heal_belt');
      const newDice: ActiveDie[] = potion.dice.map((die, i) => ({
        id: Date.now() + Math.floor(Math.random() * 1000) + i,
        die: die,
        result: Math.floor(Math.random() * DICE_MAX[die.type]) + 1 + (die.type === 'd6+1' ? 1 : 0),
        landed: false,
        fading: false,
        tapped: false
      }));

      setTapsThisAttack(0);
      setActiveDice(newDice);
    };

    if (activeDice.length > 0) {
      setActiveDice(prev => prev.map(d => ({ ...d, fading: true })));
      setTimeout(() => {
        startDrink();
      }, 300);
    } else {
      startDrink();
    }
  };

  const handleDieTap = (id: number) => {
    if (tapsThisAttack >= 1) return;
    setTapsThisAttack(prev => prev + 1);
    setActiveDice(prev => prev.map(d => {
      if (d.id === id && !d.landed) {
        return { ...d, result: DICE_MAX[d.die.type] + (d.die.type === 'd6+1' ? 1 : 0), tapped: true };
      }
      return d;
    }));
  };

  const completeDie = (id: number) => {
    setActiveDice(prev => prev.map(d => d.id === id ? { ...d, landed: true } : d));
  };

  const stateRef = useRef(state);
  const activeDiceRef = useRef(activeDice);
  const handleAttackRef = useRef(handleAttack);

  useEffect(() => {
    stateRef.current = state;
    activeDiceRef.current = activeDice;
    handleAttackRef.current = handleAttack;
  }, [state, activeDice, handleAttack]);

  const getOptions = () => {
    if (activeDice.length > 0 && (activeDice.some(d => !d.landed) || activeDice.some(d => d.fading))) return [];
    const s = state;
    const opts: { key: string, label: string, action: () => void }[] = [];
    
    const potion = getPotionInfo(s);

    if (s.phase === 'STASH' || s.phase === 'EXTRACTED') {
      if (s.phase === 'EXTRACTED') {
         opts.push({ key: 'C', label: 'Continue to Stash', action: () => doAction(st => acknowledgeExtract(st)) });
         return opts;
      }
      
      if (potion && s.hp < s.maxHp) {
        opts.push({ key: 'H', label: 'Drink Potion', action: () => handleDrinkPotion(potion.source) });
      }

      if (s.equippedHands || s.equippedBelt) {
         opts.push({ key: 'R', label: 'Enter Raid', action: () => doAction(st => enterRaid(st)) });
      }
    } else if (s.phase === 'RAID_BATTLE') {
       if (s.equippedHands && s.equippedHands.slots.some(d => d.slotted !== null)) {
         opts.push({ key: 'A', label: 'Attack', action: () => handleAttack() });
       }
       if (potion && s.hp < s.maxHp) {
         opts.push({ key: 'H', label: 'Drink Potion', action: () => handleDrinkPotion(potion.source) });
       }
       opts.push({ key: 'X', label: 'Extract', action: () => doAction(st => extract(st)) });
    } else if (s.phase === 'RAID_ROOM_END') {
       if (potion && s.hp < s.maxHp) {
         opts.push({ key: 'H', label: 'Drink Potion', action: () => handleDrinkPotion(potion.source) });
       }
       opts.push({ key: 'N', label: 'Next Room', action: () => doAction(st => nextRoom(st)) });
       opts.push({ key: 'X', label: 'Extract', action: () => doAction(st => extract(st)) });
    } else if (s.phase === 'GAME_OVER') {
       opts.push({ key: 'C', label: 'Continue', action: () => doAction(st => acknowledgeDeath(st)) });
    }
    
    return opts;
  };

  const options = getOptions();

  useEffect(() => {
    if (activeDice.length > 0 && (activeDice.some(d => !d.landed) || activeDice.some(d => d.fading))) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const key = e.key.toUpperCase();
      const matched = options.find(o => o.key.toUpperCase() === key);
      if (matched) {
        matched.action();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [options, activeDice]);

  return (
    <div style={{ fontFamily: 'monospace', height: '100dvh', width: '100vw', display: 'flex', flexDirection: 'column', overflow: 'hidden', position: 'relative', touchAction: state.phase === 'RAID_BATTLE' ? 'none' : 'auto', userSelect: activeDice.length > 0 ? 'none' : 'auto', WebkitUserSelect: activeDice.length > 0 ? 'none' : 'auto', color: 'white', background: '#111' }}>
      {activeDice.map(die => (
        <DieAnimation 
          key={die.id}
          id={die.id}
          die={die.die} 
          result={die.result} 
          fading={die.fading}
          tapped={die.tapped}
          onComplete={completeDie} 
          onTap={handleDieTap}
        />
      ))}
      
      <div style={{ padding: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #444', fontSize: '1rem', flexShrink: 0, fontWeight: 'bold' }}>
         <button onClick={() => setIsMenuOpen(true)} style={{ background: 'transparent', color: 'white', border: '1px solid #555', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer' }}>Menu</button>
         <div>=== Phase: {state.phase} === {state.phase === 'RAID_BATTLE' ? `(Room ${state.roomNum})` : ''}</div>
         <div style={{ width: '50px' }}></div>
      </div>
      
      <div style={{ flex: 1, display: 'flex', flexDirection: 'row', overflow: 'hidden' }}>
        {/* Left Side: PLAYER */}
        <div style={{ flex: 1, borderRight: '1px solid #444', padding: '12px', display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>
          <div style={{ fontSize: '1.25rem', fontWeight: 'bold', marginBottom: '8px', textAlign: 'center' }}>PLAYER</div>
          
          <div style={{ marginBottom: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', fontWeight: 'bold' }}>
              <span>HP</span>
              <span>{state.hp}/{state.maxHp}</span>
            </div>
            <div style={{ height: '32px', background: '#333', border: '2px solid #555', borderRadius: '4px', overflow: 'hidden', position: 'relative' }}>
              <div style={{ width: `${Math.max(0, (state.hp / state.maxHp) * 100)}%`, height: '100%', background: state.hp > state.maxHp * 0.3 ? '#4caf50' : '#f44336', transition: 'width 0.3s' }} />
              {state.playerDamageTaken !== null && state.playerDamageTaken > 0 && (
                <div style={{ position: 'absolute', top: 0, right: '8px', bottom: 0, display: 'flex', alignItems: 'center', color: '#ffaaaa', fontWeight: 'bold', textShadow: '1px 1px 0 #000, -1px -1px 0 #000', fontSize: '1.25rem' }}>
                  -{state.playerDamageTaken}
                </div>
              )}
            </div>
          </div>
          
          <div style={{ marginBottom: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', fontWeight: 'bold', fontSize: '0.85rem', color: '#aaa' }}>
              <span>CARRY WEIGHT</span>
              <span>{getInventoryWeight(state).toFixed(1)} / {MAX_WEIGHT} kg</span>
            </div>
            <div style={{ height: '8px', background: '#333', border: '1px solid #555', borderRadius: '4px', overflow: 'hidden' }}>
              <div style={{ width: `${Math.min(100, Math.max(0, (getInventoryWeight(state) / MAX_WEIGHT) * 100))}%`, height: '100%', background: getInventoryWeight(state) > MAX_WEIGHT ? '#f44336' : '#2196f3', transition: 'width 0.3s' }} />
            </div>
          </div>
          
          <div style={{ fontSize: '0.85rem' }}>
            
            {/* Equipment: Hands */}
            <div style={{ color: '#aaa', marginBottom: '2px', textTransform: 'uppercase', fontSize: '0.75rem' }}>Equipment: Hands</div>
            <div 
              style={{ minHeight: '60px', border: '1px dashed #444', padding: '8px', borderRadius: '4px', marginBottom: '16px', cursor: (selectedItem && selectedItem.type === 'item' && (state.phase === 'STASH' || state.phase === 'EXTRACTED')) ? 'pointer' : 'default' }}
              onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
              onDrop={(e) => {
                e.preventDefault();
                const dataStr = e.dataTransfer.getData('application/json');
                if (!dataStr) return;
                try {
                  const data = JSON.parse(dataStr);
                  if (data.type === 'item' && (state.phase === 'STASH' || state.phase === 'EXTRACTED')) {
                    doAction(s => {
                       const sourceArr = data.source === 'stash' ? s.stashItems : data.source === 'inventory' ? s.inventoryItems : data.source === 'pending' ? s.pendingLootItems : null;
                       if (!sourceArr) return;
                       
                       const st = sourceArr[data.index];
                       const currentWeight = getInventoryWeight(s);
                       const oldEquipmentWeight = s.equippedHands ? ITEM_WEIGHTS.item + s.equippedHands.slots.filter(sl => sl.slotted !== null).length * ITEM_WEIGHTS.die : 0;
                       const newEquipmentWeight = ITEM_WEIGHTS.item + st.slots.filter(sl => sl.slotted !== null).length * ITEM_WEIGHTS.die;
                       
                       if (currentWeight - oldEquipmentWeight + newEquipmentWeight > MAX_WEIGHT) {
                         s.logs.push('Cannot equip this item, it is too heavy!');
                         return;
                       }
                       
                       if (s.equippedHands) {
                         sourceArr.push(s.equippedHands);
                       }
                       s.equippedHands = st;
                       sourceArr.splice(data.index, 1);
                       s.logs.push(`Equipped ${st.name} in hands.`);
                    });
                  }
                } catch(err) {}
              }}
              onClick={() => {
                if (selectedItem && selectedItem.type === 'item' && (state.phase === 'STASH' || state.phase === 'EXTRACTED') && selectedItem.source !== 'hands' && selectedItem.source !== 'belt') {
                  doAction(s => {
                     const sourceArr = selectedItem.source === 'stash' ? s.stashItems : selectedItem.source === 'inventory' ? s.inventoryItems : selectedItem.source === 'pending' ? s.pendingLootItems : null;
                     if (!sourceArr) return;
                     
                     const st = sourceArr[selectedItem.index];
                     const currentWeight = getInventoryWeight(s);
                     const oldEquipmentWeight = s.equippedHands ? ITEM_WEIGHTS.item + s.equippedHands.slots.filter(sl => sl.slotted !== null).length * ITEM_WEIGHTS.die : 0;
                     const newEquipmentWeight = ITEM_WEIGHTS.item + st.slots.filter(sl => sl.slotted !== null).length * ITEM_WEIGHTS.die;
                     
                     if (currentWeight - oldEquipmentWeight + newEquipmentWeight > MAX_WEIGHT) {
                       s.logs.push('Cannot equip this item, it is too heavy!');
                       return;
                     }
                     
                     if (s.equippedHands) {
                       sourceArr.push(s.equippedHands);
                     }
                     s.equippedHands = st;
                     sourceArr.splice(selectedItem.index, 1);
                     s.logs.push(`Equipped ${st.name} in hands.`);
                  });
                  setSelectedItem(null);
                }
              }}
            >
              {state.equippedHands ? (
                <div style={{ marginBottom: '8px' }}>
                  <EquipmentCard item={state.equippedHands} source="hands" index={0} isEquipped={true} doAction={doAction} selectedItem={selectedItem} setSelectedItem={setSelectedItem} />
                </div>
              ) : (
                <div style={{ color: '#555', textAlign: 'center', marginTop: '16px' }}>Nothing equipped</div>
              )}
            </div>

            {/* Equipment: Belt */}
            <div style={{ color: '#aaa', marginBottom: '2px', textTransform: 'uppercase', fontSize: '0.75rem' }}>Equipment: Belt</div>
            <div 
              style={{ minHeight: '60px', border: '1px dashed #444', padding: '8px', borderRadius: '4px', marginBottom: '16px', cursor: (selectedItem && selectedItem.type === 'item' && (state.phase === 'STASH' || state.phase === 'EXTRACTED')) ? 'pointer' : 'default' }}
              onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
              onDrop={(e) => {
                e.preventDefault();
                const dataStr = e.dataTransfer.getData('application/json');
                if (!dataStr) return;
                try {
                  const data = JSON.parse(dataStr);
                  if (data.type === 'item' && (state.phase === 'STASH' || state.phase === 'EXTRACTED')) {
                    doAction(s => {
                       const sourceArr = data.source === 'stash' ? s.stashItems : data.source === 'inventory' ? s.inventoryItems : data.source === 'pending' ? s.pendingLootItems : null;
                       if (!sourceArr) return;
                       
                       const st = sourceArr[data.index];
                       const currentWeight = getInventoryWeight(s);
                       const oldEquipmentWeight = s.equippedBelt ? ITEM_WEIGHTS.item + s.equippedBelt.slots.filter(sl => sl.slotted !== null).length * ITEM_WEIGHTS.die : 0;
                       const newEquipmentWeight = ITEM_WEIGHTS.item + st.slots.filter(sl => sl.slotted !== null).length * ITEM_WEIGHTS.die;
                       
                       if (currentWeight - oldEquipmentWeight + newEquipmentWeight > MAX_WEIGHT) {
                         s.logs.push('Cannot equip this item, it is too heavy!');
                         return;
                       }
                       
                       if (s.equippedBelt) {
                         sourceArr.push(s.equippedBelt);
                       }
                       s.equippedBelt = st;
                       sourceArr.splice(data.index, 1);
                       s.logs.push(`Equipped ${st.name} in belt.`);
                    });
                  }
                } catch(err) {}
              }}
              onClick={() => {
                if (selectedItem && selectedItem.type === 'item' && (state.phase === 'STASH' || state.phase === 'EXTRACTED') && selectedItem.source !== 'hands' && selectedItem.source !== 'belt') {
                  doAction(s => {
                     const sourceArr = selectedItem.source === 'stash' ? s.stashItems : selectedItem.source === 'inventory' ? s.inventoryItems : selectedItem.source === 'pending' ? s.pendingLootItems : null;
                     if (!sourceArr) return;
                     
                     const st = sourceArr[selectedItem.index];
                     const currentWeight = getInventoryWeight(s);
                     const oldEquipmentWeight = s.equippedBelt ? ITEM_WEIGHTS.item + s.equippedBelt.slots.filter(sl => sl.slotted !== null).length * ITEM_WEIGHTS.die : 0;
                     const newEquipmentWeight = ITEM_WEIGHTS.item + st.slots.filter(sl => sl.slotted !== null).length * ITEM_WEIGHTS.die;
                     
                     if (currentWeight - oldEquipmentWeight + newEquipmentWeight > MAX_WEIGHT) {
                       s.logs.push('Cannot equip this item, it is too heavy!');
                       return;
                     }
                     
                     if (s.equippedBelt) {
                       sourceArr.push(s.equippedBelt);
                     }
                     s.equippedBelt = st;
                     sourceArr.splice(selectedItem.index, 1);
                     s.logs.push(`Equipped ${st.name} in belt.`);
                  });
                  setSelectedItem(null);
                }
              }}
            >
              {state.equippedBelt ? (
                <div style={{ marginBottom: '8px' }}>
                  <EquipmentCard item={state.equippedBelt} source="belt" index={0} isEquipped={true} doAction={doAction} selectedItem={selectedItem} setSelectedItem={setSelectedItem} />
                </div>
              ) : (
                <div style={{ color: '#555', textAlign: 'center', marginTop: '16px' }}>Nothing equipped</div>
              )}
            </div>

            <div 
              style={{ marginTop: '16px', border: '1px dashed #444', padding: '8px', borderRadius: '4px', minHeight: '100px', cursor: (selectedItem && selectedItem.source !== 'inventory') ? 'pointer' : 'default' }}
              onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
              onDrop={(e) => {
                e.preventDefault();
                const dataStr = e.dataTransfer.getData('application/json');
                if (!dataStr) return;
                try {
                  const data = JSON.parse(dataStr);
                  doAction(s => {
                    if (data.source === 'inventory') return; 
                    
                     if (data.type === 'die') {
                       
                       if (data.source === 'item_slot') {
                         let sourceEquipment = null;
                         if (data.itemSource === 'hands') sourceEquipment = s.equippedHands;
                         else if (data.itemSource === 'belt') sourceEquipment = s.equippedBelt;
                         else if (data.itemSource === 'inventory') sourceEquipment = s.inventoryItems[data.itemIndex];
                         else if (data.itemSource === 'stash') sourceEquipment = s.stashItems[data.itemIndex];
                         else if (data.itemSource === 'pending') sourceEquipment = s.pendingLootItems[data.itemIndex];
                         
                         if (!sourceEquipment) return;
                         
                         if ((data.itemSource === 'stash' || data.itemSource === 'pending') && getInventoryWeight(s) + ITEM_WEIGHTS.die > MAX_WEIGHT) {
                           s.logs.push('Inventory is too heavy!');
                           return;
                         }

                         const die = sourceEquipment.slots[data.index].slotted;
                         sourceEquipment.slots[data.index].slotted = null;
                         s.inventoryDice.push(die!);
                         return;
                       }
                       
                       if (getInventoryWeight(s) + ITEM_WEIGHTS.die > MAX_WEIGHT) {
                         s.logs.push('Inventory is too heavy!');
                         return;
                       }
                       const sourceArr = data.source === 'pending' ? s.pendingLootDice : data.source === 'stash' ? s.stashDice : null;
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
                       
                       let weightIncrease = 0;
                       const sourceArr = data.source === 'pending' ? s.pendingLootItems : data.source === 'stash' ? s.stashItems : null;
                       if (!sourceArr) return;
                       const st = sourceArr[data.index];
                       weightIncrease = ITEM_WEIGHTS.item + st.slots.filter(sl=>sl.slotted).length * ITEM_WEIGHTS.die;
                       
                       if (getInventoryWeight(s) + weightIncrease > MAX_WEIGHT) {
                         s.logs.push('Inventory is too heavy!');
                         return;
                       }
                       s.inventoryItems.push(sourceArr.splice(data.index, 1)[0]);
                    }
                  });
                } catch(err) {}
              }}
              onClick={() => {
                if (selectedItem && selectedItem.source !== 'inventory') {
                  doAction(s => {
                    if (selectedItem.type === 'die') {
                       
                       if (selectedItem.source === 'item_slot') {
                         let sourceEquipment = null;
                         if (selectedItem.itemSource === 'hands') sourceEquipment = s.equippedHands;
                         else if (selectedItem.itemSource === 'belt') sourceEquipment = s.equippedBelt;
                         else if (selectedItem.itemSource === 'inventory') sourceEquipment = s.inventoryItems[selectedItem.itemIndex!];
                         else if (selectedItem.itemSource === 'stash') sourceEquipment = s.stashItems[selectedItem.itemIndex!];
                         else if (selectedItem.itemSource === 'pending') sourceEquipment = s.pendingLootItems[selectedItem.itemIndex!];
                         
                         if (!sourceEquipment) return;
                         
                         if ((selectedItem.itemSource === 'stash' || selectedItem.itemSource === 'pending') && getInventoryWeight(s) + ITEM_WEIGHTS.die > MAX_WEIGHT) {
                           s.logs.push('Inventory is too heavy!');
                           return;
                         }

                         const die = sourceEquipment.slots[selectedItem.index].slotted;
                         sourceEquipment.slots[selectedItem.index].slotted = null;
                         s.inventoryDice.push(die!);
                         return;
                       }
                       
                       if (getInventoryWeight(s) + ITEM_WEIGHTS.die > MAX_WEIGHT) {
                         s.logs.push('Inventory is too heavy!');
                         return;
                       }
                       const sourceArr = selectedItem.source === 'pending' ? s.pendingLootDice : selectedItem.source === 'stash' ? s.stashDice : null;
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
                       
                       let weightIncrease = 0;
                       const sourceArr = selectedItem.source === 'pending' ? s.pendingLootItems : selectedItem.source === 'stash' ? s.stashItems : null;
                       if (!sourceArr) return;
                       const st = sourceArr[selectedItem.index];
                       weightIncrease = ITEM_WEIGHTS.item + st.slots.filter(sl=>sl.slotted).length * ITEM_WEIGHTS.die;
                       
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
              <div style={{ color: '#aaa', marginBottom: '8px', textTransform: 'uppercase', fontSize: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Inventory</span>
                {state.phase === 'STASH' && (state.inventoryItems.length > 0 || state.inventoryDice.length > 0) && (
                  <button 
                    onClick={(e) => { e.stopPropagation(); doAction(moveAllToStash); }}
                    style={{ padding: '2px 8px', fontSize: '0.75rem', background: '#333', border: '1px solid #555', borderRadius: '4px', cursor: 'pointer', color: '#fff' }}
                  >
                    Move all to stash
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                {state.inventoryItems.map((st, i) => (
                  <EquipmentCard key={`inv-st-${i}`} item={st} source="inventory" index={i} isEquipped={false} doAction={doAction} selectedItem={selectedItem} setSelectedItem={setSelectedItem} />
                ))}
                {state.inventoryDice.map((die, i) => {
                  const isSelected = selectedItem?.type === 'die' && selectedItem.source === 'inventory' && selectedItem.index === i;
                  return (
                    <div 
                      key={`inv-die-${i}`} 
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData('application/json', JSON.stringify({ type: 'die', source: 'inventory', index: i }))}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedItem(isSelected ? null : { type: 'die', source: 'inventory', index: i });
                      }}
                      style={{ padding: '2px 4px', border: isSelected ? '2px solid #ffeb3b' : '1px solid #555', borderRadius: '4px', background: isSelected ? 'rgba(255,235,59,0.2)' : 'rgba(255,255,255,0.1)', color: die.element === 'none' ? '#fff' : getElementColor(die.element), cursor: 'pointer', fontSize: '0.75rem', display: 'inline-block' }}
                    >
                      {die.type}
                    </div>
                  );
                })}
                {(state.inventoryItems.length === 0 && state.inventoryDice.length === 0) && (
                  <div style={{ color: '#555', width: '100%', textAlign: 'center', marginTop: '16px' }}>Empty</div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: ENEMY / STASH / EXTRACT */}
        <div style={{ flex: 1, padding: '12px', display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>
          {state.phase === 'EXTRACTED' ? (
            <>
              <div style={{ fontSize: '1.25rem', fontWeight: 'bold', marginBottom: '16px', textAlign: 'center', color: '#4caf50' }}>RAID SUCCESSFUL</div>
              
              <div style={{ fontSize: '0.85rem' }}>
                <div style={{ color: '#aaa', marginBottom: '8px', textTransform: 'uppercase', fontSize: '0.75rem', borderBottom: '1px solid #444', paddingBottom: '4px' }}>Enemies Defeated</div>
                {(!state.lastExtraction?.enemies || state.lastExtraction.enemies.length === 0) && <div style={{ color: '#555', marginBottom: '12px' }}>None</div>}
                {state.lastExtraction?.enemies.map((e, i) => (
                  <div key={i} style={{ marginBottom: '4px' }}>- {e}</div>
                ))}

                <div style={{ color: '#ffd700', marginTop: '16px', marginBottom: '8px', textTransform: 'uppercase', fontSize: '0.75rem', borderBottom: '1px solid rgba(255, 215, 0, 0.3)', paddingBottom: '4px' }}>Loot Picked Up</div>
                {(!state.lastExtraction?.items.length) && <div style={{ color: '#555' }}>None</div>}
                
                {state.lastExtraction?.items.map((st, i) => (
                   <div key={`st-${i}`} style={{ color: getRarityColor(st.rarity), marginBottom: '4px' }}>- {st.name}</div>
                ))}
              </div>
            </>
          ) : (state.phase === 'STASH') ? (
            <div 
              style={{ flex: 1, cursor: (selectedItem && selectedItem.source !== 'stash') ? 'pointer' : 'default' }}
              onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
              onDrop={(e) => {
                e.preventDefault();
                const dataStr = e.dataTransfer.getData('application/json');
                if (!dataStr) return;
                try {
                  const data = JSON.parse(dataStr);
                  doAction(s => {
                    if (data.source === 'stash') return;
                    
                    if (data.type === 'die') {
                       
                       if (data.source === 'item_slot') {
                         let sourceEquipment = null;
                         if (data.itemSource === 'hands') sourceEquipment = s.equippedHands;
                         else if (data.itemSource === 'belt') sourceEquipment = s.equippedBelt;
                         else if (data.itemSource === 'inventory') sourceEquipment = s.inventoryItems[data.itemIndex];
                         else if (data.itemSource === 'stash') sourceEquipment = s.stashItems[data.itemIndex];
                         else if (data.itemSource === 'pending') sourceEquipment = s.pendingLootItems[data.itemIndex];
                         
                         if (!sourceEquipment) return;
                         const die = sourceEquipment.slots[data.index].slotted;
                         sourceEquipment.slots[data.index].slotted = null;
                         s.stashDice.push(die!);
                         return;
                       }
                       const sourceArr = data.source === 'inventory' ? s.inventoryDice : null; // pending isn't possible in stash
                       if (sourceArr) {
                         s.stashDice.push(sourceArr.splice(data.index, 1)[0]);
                       }
                    } else if (data.type === 'item') {
                       if (data.source === 'hands') {
                         const st = s.equippedHands!;
                         s.equippedHands = null;
                         s.stashItems.push(st);
                         return;
                       }
                       if (data.source === 'belt') {
                         const st = s.equippedBelt!;
                         s.equippedBelt = null;
                         s.stashItems.push(st);
                         return;
                       }
                       const sourceArr = data.source === 'inventory' ? s.inventoryItems : null;
                       if (sourceArr) {
                         s.stashItems.push(sourceArr.splice(data.index, 1)[0]);
                       }
                    }
                  });
                } catch(err) {}
              }}
              onClick={() => {
                if (selectedItem && selectedItem.source !== 'stash') {
                  doAction(s => {
                    if (selectedItem.type === 'die') {
                       
                       if (selectedItem.source === 'item_slot') {
                         let sourceEquipment = null;
                         if (selectedItem.itemSource === 'hands') sourceEquipment = s.equippedHands;
                         else if (selectedItem.itemSource === 'belt') sourceEquipment = s.equippedBelt;
                         else if (selectedItem.itemSource === 'inventory') sourceEquipment = s.inventoryItems[selectedItem.itemIndex!];
                         else if (selectedItem.itemSource === 'stash') sourceEquipment = s.stashItems[selectedItem.itemIndex!];
                         else if (selectedItem.itemSource === 'pending') sourceEquipment = s.pendingLootItems[selectedItem.itemIndex!];
                         
                         if (!sourceEquipment) return;
                         const die = sourceEquipment.slots[selectedItem.index].slotted;
                         sourceEquipment.slots[selectedItem.index].slotted = null;
                         s.stashDice.push(die!);
                         return;
                       }
                       const sourceArr = selectedItem.source === 'inventory' ? s.inventoryDice : null;
                       if (sourceArr) {
                         s.stashDice.push(sourceArr.splice(selectedItem.index, 1)[0]);
                       }
                    } else if (selectedItem.type === 'item') {
                       if (selectedItem.source === 'hands') {
                         const st = s.equippedHands!;
                         s.equippedHands = null;
                         s.stashItems.push(st);
                         return;
                       }
                       if (selectedItem.source === 'belt') {
                         const st = s.equippedBelt!;
                         s.equippedBelt = null;
                         s.stashItems.push(st);
                         return;
                       }
                       const sourceArr = selectedItem.source === 'inventory' ? s.inventoryItems : null;
                       if (sourceArr) {
                         s.stashItems.push(sourceArr.splice(selectedItem.index, 1)[0]);
                       }
                    }
                  });
                  setSelectedItem(null);
                }
              }}
            >
              <div style={{ fontSize: '1.25rem', fontWeight: 'bold', marginBottom: '8px', textAlign: 'center', color: '#ffb' }}>STASH</div>
              <div style={{ fontSize: '0.85rem' }}>
                <div style={{ color: '#aaa', marginBottom: '4px', textTransform: 'uppercase', fontSize: '0.75rem' }}>Stored Items</div>
                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginBottom: '16px' }}>
                  {state.stashItems.map((s, i) => (
                    <EquipmentCard key={`stash-item-${i}`} item={s} source="stash" index={i} isEquipped={false} doAction={doAction} onDoubleClick={() => doAction(st => takeStashItem(st, i, 'item'))} selectedItem={selectedItem} setSelectedItem={setSelectedItem} />
                  ))}
                  {state.stashDice.map((die, i) => {
                    const isSelected = selectedItem?.type === 'die' && selectedItem.source === 'stash' && selectedItem.index === i;
                    return (
                      <div 
                        key={`stash-die-${i}`}
                        draggable
                        onDragStart={(e) => e.dataTransfer.setData('application/json', JSON.stringify({ type: 'die', source: 'stash', index: i }))}
                        onDoubleClick={() => doAction(st => takeStashItem(st, i, 'die'))}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedItem(isSelected ? null : { type: 'die', source: 'stash', index: i });
                        }}
                        style={{ padding: '2px 4px', border: isSelected ? '2px solid #ffeb3b' : '1px solid #555', borderRadius: '4px', background: isSelected ? 'rgba(255,235,59,0.2)' : 'rgba(255,255,255,0.1)', cursor: 'pointer', fontSize: '0.75rem', color: die.element === 'none' ? '#fff' : getElementColor(die.element), display: 'inline-block' }}
                      >
                        {die.type}
                      </div>
                    );
                  })}
                  {(state.stashItems.length === 0 && state.stashDice.length === 0) && (
                    <div style={{ color: '#555', width: '100%' }}>Empty</div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <>
              <div style={{ fontSize: '1.25rem', fontWeight: 'bold', marginBottom: '8px', textAlign: 'center', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#f44336' }}>
                {state.enemy ? state.enemy.name : 'ENEMY'}
              </div>
              
              {state.enemy ? (
                <div style={{ marginBottom: '16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', fontWeight: 'bold' }}>
                    <span>HP</span>
                    <span>{state.enemy.hp}/{state.enemy.maxHp}</span>
                  </div>
                  <div style={{ height: '32px', background: '#333', border: '2px solid #555', borderRadius: '4px', overflow: 'hidden', position: 'relative' }}>
                    <div style={{ width: `${Math.max(0, (state.enemy.hp / state.enemy.maxHp) * 100)}%`, height: '100%', background: '#f44336', transition: 'width 0.3s' }} />
                    {state.enemyDamageTaken !== null && state.enemyDamageTaken > 0 && (
                      <div style={{ position: 'absolute', top: 0, left: '8px', bottom: 0, display: 'flex', alignItems: 'center', color: '#white', fontWeight: 'bold', textShadow: '1px 1px 0 #000, -1px -1px 0 #000', fontSize: '1.25rem' }}>
                        -{state.enemyDamageTaken}
                      </div>
                    )}
                  </div>
                  
                  <div style={{ fontSize: '0.85rem', marginTop: '8px' }}>
                    <div style={{ color: '#aaa', fontSize: '0.75rem', textTransform: 'uppercase' }}>Atk Dmg: {state.enemy.minDamage} - {state.enemy.maxDamage}</div>
                  </div>
                </div>
              ) : (
                <div style={{ textAlign: 'center', marginTop: '16px', color: '#aaa', fontSize: '0.85rem' }}>
                  Enemy Defeated
                </div>
              )}
              
              {(state.pendingLootDice.length > 0 || state.pendingLootItems.length > 0) && (
                <div style={{ marginTop: '16px', fontSize: '0.85rem', background: 'rgba(255, 255, 255, 0.05)', padding: '8px', borderRadius: '4px', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
                   <div style={{ fontWeight: 'bold', color: '#fff', marginBottom: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                     <span>LOOT</span>
                     <button 
                       onClick={() => doAction(takeAllLoot)}
                       style={{ padding: '2px 8px', fontSize: '0.75rem', background: '#333', border: '1px solid #555', borderRadius: '4px', cursor: 'pointer', color: '#fff' }}
                     >
                       Take All
                     </button>
                   </div>
                   <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                     {state.pendingLootItems.map((st, i) => (
                       <EquipmentCard key={`loot-st-${i}`} item={st} source="pending" index={i} isEquipped={false} doAction={doAction} onDoubleClick={() => doAction(s => takeLootItem(s, i, 'item'))} selectedItem={selectedItem} setSelectedItem={setSelectedItem} />
                     ))}
                     {state.pendingLootDice.map((die, idx) => {
                       const isSelected = selectedItem?.type === 'die' && selectedItem.source === 'pending' && selectedItem.index === idx;
                       return (
                         <div 
                           key={`loot-die-${idx}`} 
                           draggable
                           onDragStart={(e) => e.dataTransfer.setData('application/json', JSON.stringify({ type: 'die', source: 'pending', index: idx }))}
                           onDoubleClick={() => doAction(s => takeLootItem(s, idx, 'die'))}
                           onClick={(e) => {
                             e.stopPropagation();
                             setSelectedItem(isSelected ? null : { type: 'die', source: 'pending', index: idx });
                           }}
                           style={{ padding: '2px 4px', border: isSelected ? '2px solid #ffeb3b' : '1px solid #555', borderRadius: '4px', background: isSelected ? 'rgba(255,235,59,0.2)' : 'rgba(255,255,255,0.1)', cursor: 'pointer', fontSize: '0.75rem', color: die.element === 'none' ? '#fff' : getElementColor(die.element), display: 'inline-block' }}
                         >
                           {die.type}
                         </div>
                       );
                     })}
                   </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
      
      {(options.length > 0) && (
        <div style={{ 
          padding: '12px', 
          display: 'flex', 
          justifyContent: 'center', 
          gap: '12px',
          flexWrap: 'wrap',
          zIndex: 200,
          position: 'relative',
          background: 'transparent',
          borderTop: '1px solid #444',
          userSelect: 'none',
          flexShrink: 0
        }}>
          {options.map(opt => (
            <button 
              key={opt.key} 
              onClick={opt.action}
              style={{ 
                padding: '8px 16px', 
                fontSize: '0.85rem', 
                cursor: 'pointer', 
                border: '1px solid white', 
                borderRadius: '4px',
                background: 'rgba(0, 0, 0, 0.5)',
                color: 'white',
                fontWeight: 'bold',
                fontFamily: 'inherit'
              }}
            >
              [{opt.key}] {opt.label}
            </button>
          ))}
        </div>
      )}

      {isMenuOpen && (
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.8)', zIndex: 1000, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <div style={{ background: '#222', padding: '24px', borderRadius: '8px', border: '1px solid #444', display: 'flex', flexDirection: 'column', gap: '16px', minWidth: '200px' }}>
             <h2 style={{ margin: 0, textAlign: 'center' }}>Menu</h2>
             <button onClick={loadGame} style={{ padding: '8px', background: '#333', color: 'white', border: '1px solid #555', cursor: 'pointer' }}>Load Game</button>
             <button onClick={() => { saveGame(); setIsMenuOpen(false); }} style={{ padding: '8px', background: '#333', color: 'white', border: '1px solid #555', cursor: 'pointer' }}>Save Game</button>
             <button onClick={newGame} style={{ padding: '8px', background: '#333', color: 'white', border: '1px solid #555', cursor: 'pointer' }}>New Game</button>
             <button onClick={() => setIsMenuOpen(false)} style={{ padding: '8px', background: 'transparent', color: '#aaa', border: '1px solid #444', cursor: 'pointer' }}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
