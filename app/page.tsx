'use client';

import { useState, useEffect, useRef } from 'react';
import { INITIAL_STATE, GameState, DieType, Staff } from '@/lib/game/types';
import { equipStaff, unequipStaff } from '@/lib/game/stash';
import { enterRaid, attackEnemy, extract, nextRoom, acknowledgeDeath, acknowledgeExtract, takeStaves, slotDie, takeDie, takeAllLoot, moveAllToStash, takeStashItem, takeLootItem, getInventoryWeight, MAX_WEIGHT, DICE_MAX, ITEM_WEIGHTS } from '@/lib/game/engine';

const getRarityColor = (rarity: string) => {
  switch (rarity) {
    case 'Common': return '#aaa';
    case 'Uncommon': return '#4ade80';
    case 'Rare': return '#60a5fa';
    case 'Mythic': return '#c084fc';
    default: return '#aaa';
  }
}

function DieAnimation({ 

  id,
  dieType, 
  result, 
  fading,
  tapped,
  onComplete,
  onTap
}: { 
  id: number,
  dieType: DieType, 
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
       if (!stopped && !tappedRef.current) setDisplay(Math.floor(Math.random() * DICE_MAX[dieType]) + 1);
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
  }, [dieType, id]);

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
         background: tapped ? '#ffeb3b' : '#fff',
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
  type: DieType;
  result: number;
  landed: boolean;
  fading: boolean;
  tapped: boolean;
};

function StaffCard({
  staff,
  source,
  index,
  isEquipped,
  doAction,
  onDoubleClick
}: {
  staff: Staff;
  source: 'equipped' | 'inventory' | 'stash' | 'pending';
  index: number;
  isEquipped: boolean;
  doAction: (actionFn: (s: GameState) => void) => void;
  onDoubleClick?: () => void;
}) {
  return (
    <div
      draggable
      onDragStart={(e) => e.dataTransfer.setData('application/json', JSON.stringify({ type: 'staff', source, index }))}
      onDoubleClick={onDoubleClick}
      style={{ padding: '8px', border: '1px solid #555', borderRadius: '4px', background: 'rgba(255,255,255,0.1)', cursor: 'grab', fontSize: '0.75rem', display: 'inline-block', minWidth: '150px' }}
    >
      <div style={{ color: getRarityColor(staff.rarity), marginBottom: '8px' }}>{staff.name}</div>
      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
        {staff.slots.map((slot, i) => (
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
                   doAction(s => slotDie(s, data.index, i, data.source, source, index, data.staffSource, data.staffIndex));
                 }
               } catch (err) {}
             }}
             style={{ padding: '4px 8px', border: '1px solid #555', borderRadius: '4px', background: 'rgba(255,255,255,0.05)', fontSize: '0.75rem' }}>
             {slot.type === 'Any' ? 'Any' : slot.type}: {slot.slotted ? (
                <span 
                  draggable={true}
                  onDragStart={(e) => {
                    e.stopPropagation();
                    e.dataTransfer.setData('application/json', JSON.stringify({ type: 'die', source: 'staff_slot', index: i, staffSource: source, staffIndex: index }));
                  }}
                  style={{ color: '#ffd700', fontWeight: 'bold', cursor: 'grab' }}
                >
                  {slot.slotted}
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
  const [tapsThisAttack, setTapsThisAttack] = useState(0);

  const processedDiceRef = useRef<number | null>(null);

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
        const attacks = activeDice.map(d => ({die: d.type, damage: d.result}));
        attackEnemy(nextState, attacks);
        return nextState;
      });
    }
  }, [activeDice]);

  const doAction = (actionFn: (s: GameState) => void) => {
    if (activeDice.length > 0 && activeDice.some(d => !d.landed)) return;
    if (activeDice.length > 0 && activeDice.some(d => d.fading)) return;
    
    const processAction = () => {
        const nextState = JSON.parse(JSON.stringify(state));
        actionFn(nextState);
        setState(nextState);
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

  const handleAttack = () => {
    if (activeDice.length > 0 && activeDice.some(d => !d.landed)) return;
    if (activeDice.length > 0 && activeDice.some(d => d.fading)) return;

    const startAttack = () => {
      const staff = state.equippedStaff;
      if (!staff) return;

      const diceToRoll = staff.slots.map(s => s.slotted).filter(d => d !== null) as DieType[];
      if (diceToRoll.length === 0) return;

      const newDice: ActiveDie[] = [];
      for (let i = 0; i < diceToRoll.length; i++) {
        const die = diceToRoll[i];
        const damage = Math.floor(Math.random() * DICE_MAX[die]) + 1 + (die === 'd6+1' ? 1 : 0);
        newDice.push({
          id: Date.now() + i + Math.floor(Math.random() * 1000),
          type: die,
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
  };

  const handleDieTap = (id: number) => {
    if (tapsThisAttack >= 1) return;
    setTapsThisAttack(prev => prev + 1);
    setActiveDice(prev => prev.map(d => {
      if (d.id === id && !d.landed) {
        return { ...d, result: DICE_MAX[d.type] + (d.type === 'd6+1' ? 1 : 0), tapped: true };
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
    
    if (s.phase === 'STASH' || s.phase === 'EXTRACTED') {
      if (s.phase === 'EXTRACTED') {
         opts.push({ key: 'C', label: 'Continue to Stash', action: () => doAction(st => acknowledgeExtract(st)) });
         return opts;
      }
      
      if (s.equippedStaff) {
         opts.push({ key: 'R', label: 'Enter Raid', action: () => doAction(st => enterRaid(st)) });
      }
    } else if (s.phase === 'RAID_BATTLE') {
       if (s.equippedStaff && s.equippedStaff.slots.some(d => d.slotted !== null)) {
         opts.push({ key: 'A', label: 'Attack', action: () => handleAttack() });
       }
       opts.push({ key: 'X', label: 'Extract', action: () => doAction(st => extract(st)) });
    } else if (s.phase === 'RAID_ROOM_END') {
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
    <div style={{ fontFamily: 'monospace', height: '100dvh', width: '100vw', display: 'flex', flexDirection: 'column', overflow: 'hidden', position: 'relative', touchAction: state.phase === 'RAID_BATTLE' ? 'none' : 'auto', color: 'white', background: '#111' }}>
      {activeDice.map(die => (
        <DieAnimation 
          key={die.id}
          id={die.id}
          dieType={die.type} 
          result={die.result} 
          fading={die.fading}
          tapped={die.tapped}
          onComplete={completeDie} 
          onTap={handleDieTap}
        />
      ))}
      
      <div style={{ padding: '8px', textAlign: 'center', borderBottom: '1px solid #444', fontSize: '1rem', flexShrink: 0, fontWeight: 'bold' }}>
         === Phase: {state.phase} === {state.phase === 'RAID_BATTLE' ? `(Room ${state.roomNum})` : ''}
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
            <div style={{ color: '#aaa', marginBottom: '2px', textTransform: 'uppercase', fontSize: '0.75rem' }}>Equipment</div>
            <div 
              style={{ minHeight: '60px', border: '1px dashed #444', padding: '8px', borderRadius: '4px', marginBottom: '16px' }}
              onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
              onDrop={(e) => {
                e.preventDefault();
                const dataStr = e.dataTransfer.getData('application/json');
                if (!dataStr) return;
                try {
                  const data = JSON.parse(dataStr);
                  if (data.type === 'staff' && (state.phase === 'STASH' || state.phase === 'EXTRACTED')) {
                    doAction(s => {
                       const sourceArr = data.source === 'stash' ? s.stashStaves : data.source === 'inventory' ? s.inventoryStaves : data.source === 'pending' ? s.pendingLootStaves : null;
                       if (!sourceArr) return;
                       
                       const st = sourceArr[data.index];
                       const currentWeight = getInventoryWeight(s);
                       const oldStaffWeight = s.equippedStaff ? ITEM_WEIGHTS.staff + s.equippedStaff.slots.filter(sl => sl.slotted !== null).length * ITEM_WEIGHTS.die : 0;
                       const newStaffWeight = ITEM_WEIGHTS.staff + st.slots.filter(sl => sl.slotted !== null).length * ITEM_WEIGHTS.die;
                       
                       if (currentWeight - oldStaffWeight + newStaffWeight > MAX_WEIGHT) {
                         s.logs.push('Cannot equip this staff, it is too heavy!');
                         return;
                       }
                       
                       if (s.equippedStaff) {
                         sourceArr.push(s.equippedStaff);
                       }
                       s.equippedStaff = st;
                       sourceArr.splice(data.index, 1);
                       s.logs.push(`Equipped ${st.name}.`);
                    });
                  }
                } catch(err) {}
              }}
            >
              {state.equippedStaff ? (
                <div style={{ marginBottom: '8px' }}>
                  <StaffCard staff={state.equippedStaff} source="equipped" index={0} isEquipped={true} doAction={doAction} />
                </div>
              ) : (
                <div style={{ color: '#555', textAlign: 'center', marginTop: '16px' }}>No weapon equipped</div>
              )}
            </div>

            <div 
              style={{ marginTop: '16px', border: '1px dashed #444', padding: '8px', borderRadius: '4px', minHeight: '100px' }}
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
                       if (data.source === 'staff_slot') {
                         let sourceStaff = null;
                         if (data.staffSource === 'equipped') sourceStaff = s.equippedStaff;
                         else if (data.staffSource === 'inventory') sourceStaff = s.inventoryStaves[data.staffIndex];
                         else if (data.staffSource === 'stash') sourceStaff = s.stashStaves[data.staffIndex];
                         else if (data.staffSource === 'pending') sourceStaff = s.pendingLootStaves[data.staffIndex];
                         
                         if (!sourceStaff) return;
                         
                         if ((data.staffSource === 'stash' || data.staffSource === 'pending') && getInventoryWeight(s) + ITEM_WEIGHTS.die > MAX_WEIGHT) {
                           s.logs.push('Inventory is too heavy!');
                           return;
                         }

                         const die = sourceStaff.slots[data.index].slotted;
                         sourceStaff.slots[data.index].slotted = null;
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
                    } else if (data.type === 'staff') {
                       if (data.source === 'equipped') {
                         const st = s.equippedStaff!;
                         s.equippedStaff = null;
                         s.inventoryStaves.push(st);
                         return;
                       }
                       
                       let weightIncrease = 0;
                       const sourceArr = data.source === 'pending' ? s.pendingLootStaves : data.source === 'stash' ? s.stashStaves : null;
                       if (!sourceArr) return;
                       const st = sourceArr[data.index];
                       weightIncrease = ITEM_WEIGHTS.staff + st.slots.filter(sl=>sl.slotted).length * ITEM_WEIGHTS.die;
                       
                       if (getInventoryWeight(s) + weightIncrease > MAX_WEIGHT) {
                         s.logs.push('Inventory is too heavy!');
                         return;
                       }
                       s.inventoryStaves.push(sourceArr.splice(data.index, 1)[0]);
                    }
                  });
                } catch(err) {}
              }}
            >
              <div style={{ color: '#aaa', marginBottom: '8px', textTransform: 'uppercase', fontSize: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Inventory</span>
                {state.phase === 'STASH' && (state.inventoryStaves.length > 0 || state.inventoryDice.length > 0) && (
                  <button 
                    onClick={() => doAction(moveAllToStash)}
                    style={{ padding: '2px 8px', fontSize: '0.75rem', background: '#333', border: '1px solid #555', borderRadius: '4px', cursor: 'pointer', color: '#fff' }}
                  >
                    Move all to stash
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                {state.inventoryStaves.map((st, i) => (
                  <StaffCard key={`inv-st-${i}`} staff={st} source="inventory" index={i} isEquipped={false} doAction={doAction} />
                ))}
                {state.inventoryDice.map((die, i) => (
                  <div 
                    key={`inv-die-${i}`} 
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('application/json', JSON.stringify({ type: 'die', source: 'inventory', index: i }))}
                    style={{ padding: '2px 4px', border: '1px solid #555', borderRadius: '4px', background: 'rgba(255,255,255,0.1)', cursor: 'grab', fontSize: '0.75rem', display: 'inline-block' }}
                  >
                    {die}
                  </div>
                ))}
                {(state.inventoryStaves.length === 0 && state.inventoryDice.length === 0) && (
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
                {(!state.lastExtraction?.staves.length) && <div style={{ color: '#555' }}>None</div>}
                
                {state.lastExtraction?.staves.map((st, i) => (
                   <div key={`st-${i}`} style={{ color: getRarityColor(st.rarity), marginBottom: '4px' }}>- {st.name}</div>
                ))}
              </div>
            </>
          ) : (state.phase === 'STASH') ? (
            <div 
              style={{ flex: 1 }}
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
                       if (data.source === 'staff_slot') {
                         let sourceStaff = null;
                         if (data.staffSource === 'equipped') sourceStaff = s.equippedStaff;
                         else if (data.staffSource === 'inventory') sourceStaff = s.inventoryStaves[data.staffIndex];
                         else if (data.staffSource === 'stash') sourceStaff = s.stashStaves[data.staffIndex];
                         else if (data.staffSource === 'pending') sourceStaff = s.pendingLootStaves[data.staffIndex];
                         
                         if (!sourceStaff) return;
                         const die = sourceStaff.slots[data.index].slotted;
                         sourceStaff.slots[data.index].slotted = null;
                         s.stashDice.push(die!);
                         return;
                       }
                       const sourceArr = data.source === 'inventory' ? s.inventoryDice : null; // pending isn't possible in stash
                       if (sourceArr) {
                         s.stashDice.push(sourceArr.splice(data.index, 1)[0]);
                       }
                    } else if (data.type === 'staff') {
                       if (data.source === 'equipped') {
                         const st = s.equippedStaff!;
                         s.equippedStaff = null;
                         s.stashStaves.push(st);
                         return;
                       }
                       const sourceArr = data.source === 'inventory' ? s.inventoryStaves : null;
                       if (sourceArr) {
                         s.stashStaves.push(sourceArr.splice(data.index, 1)[0]);
                       }
                    }
                  });
                } catch(err) {}
              }}
            >
              <div style={{ fontSize: '1.25rem', fontWeight: 'bold', marginBottom: '8px', textAlign: 'center', color: '#ffb' }}>STASH</div>
              <div style={{ fontSize: '0.85rem' }}>
                <div style={{ color: '#aaa', marginBottom: '4px', textTransform: 'uppercase', fontSize: '0.75rem' }}>Stored Items</div>
                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginBottom: '16px' }}>
                  {state.stashStaves.map((s, i) => (
                    <StaffCard key={`stash-staff-${i}`} staff={s} source="stash" index={i} isEquipped={false} doAction={doAction} onDoubleClick={() => doAction(st => takeStashItem(st, i, 'staff'))} />
                  ))}
                  {state.stashDice.map((die, i) => (
                    <div 
                      key={`stash-die-${i}`}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData('application/json', JSON.stringify({ type: 'die', source: 'stash', index: i }))}
                      onDoubleClick={() => doAction(st => takeStashItem(st, i, 'die'))}
                      style={{ padding: '2px 4px', border: '1px solid #555', borderRadius: '4px', background: 'rgba(255,255,255,0.1)', cursor: 'grab', fontSize: '0.75rem', display: 'inline-block' }}
                    >
                      {die}
                    </div>
                  ))}
                  {(state.stashStaves.length === 0 && state.stashDice.length === 0) && (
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
              
              {(state.pendingLootDice.length > 0 || state.pendingLootStaves.length > 0) && (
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
                     {state.pendingLootStaves.map((st, i) => (
                       <StaffCard key={`loot-st-${i}`} staff={st} source="pending" index={i} isEquipped={false} doAction={doAction} onDoubleClick={() => doAction(s => takeLootItem(s, i, 'staff'))} />
                     ))}
                     {state.pendingLootDice.map((die, idx) => (
                       <div 
                         key={`loot-die-${idx}`} 
                         draggable
                         onDragStart={(e) => e.dataTransfer.setData('application/json', JSON.stringify({ type: 'die', source: 'pending', index: idx }))}
                         onDoubleClick={() => doAction(s => takeLootItem(s, idx, 'die'))}
                         style={{ padding: '2px 4px', border: '1px solid #555', borderRadius: '4px', background: 'rgba(255,255,255,0.1)', cursor: 'grab', fontSize: '0.75rem', display: 'inline-block' }}
                       >
                         {die}
                       </div>
                     ))}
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
    </div>
  );
}
