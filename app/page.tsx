'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { INITIAL_STATE, GameState, Die, Equipment } from '@/lib/game/types';
import {
  enterRaid,
  attackEnemy,
  extract,
  nextRoom,
  acknowledgeDeath,
  acknowledgeExtract,
  DICE_MAX,
  drinkPotion,
  moveGridItem,
} from '@/lib/game/engine';
import { DieAnimation } from '@/components/DieAnimation';
import { SelectedItem } from '@/components/EquipmentCard';
import { PlayerPanel } from '@/components/PlayerPanel';
import { EnemyPanel } from '@/components/EnemyPanel';
import { StashPanel } from '@/components/StashPanel';
import { ExtractedPanel } from '@/components/ExtractedPanel';
import { GameMenuModal } from '@/components/GameMenuModal';
import { GuidePanel } from '@/components/GuidePanel';
import { ItemPanel } from '@/components/ItemPanel';
import { FlaskConical, Wand2, Dices } from 'lucide-react';

type ActiveDie = {
  id: number;
  die: Die;
  result: number;
  landed: boolean;
  fading: boolean;
  tapped: boolean;
};

export default function GamePage() {
  const [state, setState] = useState<GameState>(INITIAL_STATE);
  const [activeDice, setActiveDice] = useState<ActiveDie[]>([]);
  const [activeDiceAction, setActiveDiceAction] = useState<
    'attack' | 'heal_hands' | 'heal_belt'
  >('attack');
  const [tapsThisAttack, setTapsThisAttack] = useState(0);
  const [selectedItem, setSelectedItem] = useState<SelectedItem | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<'character' | 'stash' | 'encounter' | 'guide' | 'item'>('guide');

  useEffect(() => {
    if (!selectedItem && activeTab === 'item') {
      setTimeout(() => setActiveTab('character'), 0);
    }
  }, [selectedItem, activeTab]);

  const processedDiceRef = useRef<number | null>(null);

  const getSelectedItemIcon = () => {
    if (!selectedItem) return null;
    if (selectedItem.type === 'die') {
      return <Dices size={14} />;
    }
    let eq: Equipment | null = null;
    if (selectedItem.source === 'hands') eq = state.equippedHands;
    else if (selectedItem.source === 'belt') eq = state.equippedBelt;
    else if (selectedItem.source === 'inventory') {
      const g = state.inventoryGrid[selectedItem.index];
      if (g && g.itemType === 'equipment') eq = g.item as Equipment;
    } else if (selectedItem.source === 'stash') {
      const g = state.stashGrid[selectedItem.index];
      if (g && g.itemType === 'equipment') eq = g.item as Equipment;
    } else if (selectedItem.source === 'pending') {
      eq = state.pendingLootItems[selectedItem.index];
    }

    if (eq?.itemType === 'potion') {
      return <FlaskConical size={14} />;
    }
    return <Wand2 size={14} />;
  };





  // Execute dice results when landing animations complete
  useEffect(() => {
    if (activeDice.length === 0) return;

    const batchId = activeDice[0].id;

    if (activeDice.every((d) => d.landed) && processedDiceRef.current !== batchId) {
      processedDiceRef.current = batchId;
      setState((prevState) => {
        const nextState = JSON.parse(JSON.stringify(prevState));
        nextState.playerDamageTaken = null;
        nextState.enemyDamageTaken = null;
        nextState.playerHealAmount = null;
        if (activeDiceAction === 'attack') {
          const attacks = activeDice.map((d) => ({ die: d.die, damage: d.result }));
          attackEnemy(nextState, attacks);
        } else if (
          activeDiceAction === 'heal_hands' ||
          activeDiceAction === 'heal_belt'
        ) {
          const healAmount = activeDice.reduce((acc, d) => acc + d.result, 0);
          const source = activeDiceAction === 'heal_hands' ? 'hands' : 'belt';
          drinkPotion(nextState, healAmount, source);
        }
        return nextState;
      });
    }
  }, [activeDice, activeDiceAction]);

  const saveGame = () => {
    localStorage.setItem(
      'dice_game_save_v2',
      JSON.stringify({
        stashGrid: state.stashGrid,
      })
    );
  };

  const loadGame = () => {
    const saved = localStorage.getItem('dice_game_save_v2');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setState((prev) => {
          const draft = JSON.parse(JSON.stringify(INITIAL_STATE));
          draft.stashGrid = parsed.stashGrid || [];
          return draft;
        });
        setIsMenuOpen(false);
      } catch {}
    }
  };

  const newGame = () => {
    setState(JSON.parse(JSON.stringify(INITIAL_STATE)));
    setIsMenuOpen(false);
  };

  const doAction = (actionFn: (s: GameState) => void) => {
    if (activeDice.length > 0 && activeDice.some((d) => !d.landed)) return;
    if (activeDice.length > 0 && activeDice.some((d) => d.fading)) return;

    const processAction = () => {
      const nextState = JSON.parse(JSON.stringify(state));
      nextState.playerDamageTaken = null;
      nextState.enemyDamageTaken = null;
      nextState.playerHealAmount = null;
      const prevPhase = nextState.phase;
      actionFn(nextState);
      setState(nextState);
      if (nextState.phase === 'STASH' && prevPhase !== 'STASH') {
        setTimeout(() => {
          localStorage.setItem(
            'dice_game_save_v2',
            JSON.stringify({
              stashGrid: nextState.stashGrid,
            })
          );
        }, 0);
      }
    };

    if (activeDice.length > 0) {
      setActiveDice((prev) => prev.map((d) => ({ ...d, fading: true })));
      setTimeout(() => {
        setActiveDice([]);
        processAction();
      }, 300);
    } else {
      processAction();
    }
  };

  const handleAttack = useCallback(() => {
    if (activeDice.length > 0 && activeDice.some((d) => !d.landed)) return;
    if (activeDice.length > 0 && activeDice.some((d) => d.fading)) return;

    const startAttack = () => {
      setState((prev) => ({
        ...prev,
        playerDamageTaken: null,
        enemyDamageTaken: null,
        playerHealAmount: null,
      }));
      setActiveDiceAction('attack');
      const item = state.equippedHands;
      if (!item) return;

      const diceToRoll = item.slots
        .map((s) => s.slotted)
        .filter((d) => d !== null) as Die[];
      if (diceToRoll.length === 0) return;

      const newDice: ActiveDie[] = [];
      for (let i = 0; i < diceToRoll.length; i++) {
        const die = diceToRoll[i];
        const damage =
          Math.floor(Math.random() * DICE_MAX[die.type]) +
          1 +
          (die.type === 'd6+1' ? 1 : 0);
        newDice.push({
          id: Date.now() + i + Math.floor(Math.random() * 1000),
          die: die,
          result: damage,
          landed: false,
          fading: false,
          tapped: false,
        });
      }
      setTapsThisAttack(0);
      setActiveDice(newDice);
    };

    if (activeDice.length > 0) {
      setActiveDice((prev) => prev.map((d) => ({ ...d, fading: true })));
      setTimeout(() => {
        startAttack();
      }, 300);
    } else {
      startAttack();
    }
  }, [activeDice, state.equippedHands]);

  const getPotionInfo = (
    s: GameState,
    preferredSource?: 'hands' | 'belt'
  ) => {
    if (
      preferredSource === 'hands' &&
      s.equippedHands?.itemType === 'potion' &&
      s.equippedHands.slots.some((sl) => sl.slotted)
    ) {
      return {
        source: 'hands' as const,
        dice: s.equippedHands.slots
          .map((sl) => sl.slotted)
          .filter((d) => d !== null) as Die[],
      };
    }
    if (
      preferredSource === 'belt' &&
      s.equippedBelt?.itemType === 'potion' &&
      s.equippedBelt.slots.some((sl) => sl.slotted)
    ) {
      return {
        source: 'belt' as const,
        dice: s.equippedBelt.slots
          .map((sl) => sl.slotted)
          .filter((d) => d !== null) as Die[],
      };
    }
    if (
      s.equippedHands?.itemType === 'potion' &&
      s.equippedHands.slots.some((sl) => sl.slotted)
    ) {
      return {
        source: 'hands' as const,
        dice: s.equippedHands.slots
          .map((sl) => sl.slotted)
          .filter((d) => d !== null) as Die[],
      };
    }
    if (
      s.equippedBelt?.itemType === 'potion' &&
      s.equippedBelt.slots.some((sl) => sl.slotted)
    ) {
      return {
        source: 'belt' as const,
        dice: s.equippedBelt.slots
          .map((sl) => sl.slotted)
          .filter((d) => d !== null) as Die[],
      };
    }
    return null;
  };

  const handleDrinkPotion = (source: 'hands' | 'belt') => {
    if (activeDice.length > 0 && activeDice.some((d) => !d.landed)) return;
    if (activeDice.length > 0 && activeDice.some((d) => d.fading)) return;

    const startDrink = () => {
      setState((prev) => ({
        ...prev,
        playerDamageTaken: null,
        enemyDamageTaken: null,
        playerHealAmount: null,
      }));
      const potion = getPotionInfo(state, source);
      if (!potion) return;

      setActiveDiceAction(source === 'hands' ? 'heal_hands' : 'heal_belt');
      const newDice: ActiveDie[] = potion.dice.map((die, i) => ({
        id: Date.now() + Math.floor(Math.random() * 1000) + i,
        die: die,
        result:
          Math.floor(Math.random() * DICE_MAX[die.type]) +
          1 +
          (die.type === 'd6+1' ? 1 : 0),
        landed: false,
        fading: false,
        tapped: false,
      }));

      setTapsThisAttack(0);
      setActiveDice(newDice);
    };

    if (activeDice.length > 0) {
      setActiveDice((prev) => prev.map((d) => ({ ...d, fading: true })));
      setTimeout(() => {
        startDrink();
      }, 300);
    } else {
      startDrink();
    }
  };

  const handleDieTap = (id: number) => {
    if (tapsThisAttack >= 1) return;
    setTapsThisAttack((prev) => prev + 1);
    setActiveDice((prev) =>
      prev.map((d) => {
        if (d.id === id && !d.landed) {
          return {
            ...d,
            result: DICE_MAX[d.die.type] + (d.die.type === 'd6+1' ? 1 : 0),
            tapped: true,
          };
        }
        return d;
      })
    );
  };

  const completeDie = (id: number) => {
    setActiveDice((prev) =>
      prev.map((d) => (d.id === id ? { ...d, landed: true } : d))
    );
  };

  const getOptions = () => {
    if (
      activeDice.length > 0 &&
      (activeDice.some((d) => !d.landed) || activeDice.some((d) => d.fading))
    ) {
      return [];
    }
    const s = state;
    const opts: { key: string; label: string; action: () => void }[] = [];
    const potion = getPotionInfo(s);

    if (s.phase === 'STASH' || s.phase === 'EXTRACTED') {
      if (s.phase === 'EXTRACTED') {
        opts.push({
          key: 'C',
          label: 'Continue to Stash',
          action: () => doAction((st) => acknowledgeExtract(st)),
        });
        return opts;
      }

      if (potion && s.hp < s.maxHp) {
        opts.push({
          key: 'H',
          label: 'Drink Potion',
          action: () => handleDrinkPotion(potion.source),
        });
      }

      if (s.equippedHands || s.equippedBelt) {
        opts.push({
          key: 'R',
          label: 'Enter Raid',
          action: () => doAction((st) => enterRaid(st)),
        });
      }
    } else if (s.phase === 'RAID_BATTLE') {
      if (
        s.equippedHands &&
        s.equippedHands.slots.some((d) => d.slotted !== null)
      ) {
        opts.push({ key: 'A', label: 'Attack', action: () => handleAttack() });
      }
      if (potion && s.hp < s.maxHp) {
        opts.push({
          key: 'H',
          label: 'Drink Potion',
          action: () => handleDrinkPotion(potion.source),
        });
      }
      opts.push({
        key: 'X',
        label: 'Extract',
        action: () => doAction((st) => extract(st)),
      });
    } else if (s.phase === 'RAID_ROOM_END') {
      if (potion && s.hp < s.maxHp) {
        opts.push({
          key: 'H',
          label: 'Drink Potion',
          action: () => handleDrinkPotion(potion.source),
        });
      }
      opts.push({
        key: 'N',
        label: 'Next Room',
        action: () => doAction((st) => nextRoom(st)),
      });
      opts.push({
        key: 'X',
        label: 'Extract',
        action: () => doAction((st) => extract(st)),
      });
    } else if (s.phase === 'GAME_OVER') {
      opts.push({
        key: 'C',
        label: 'Continue',
        action: () => doAction((st) => acknowledgeDeath(st)),
      });
    }

    return opts;
  };

  const options = getOptions();

  // Keyboard controls
  useEffect(() => {
    if (
      activeDice.length > 0 &&
      (activeDice.some((d) => !d.landed) || activeDice.some((d) => d.fading))
    ) {
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const key = e.key.toUpperCase();
      
      if (key === 'R' && selectedItem && (selectedItem.source === 'stash' || selectedItem.source === 'inventory')) {
        let newIndex = -1;
        doAction((s) => {
           const grid = selectedItem.source === 'stash' ? s.stashGrid : s.inventoryGrid;
           const iToMove = grid[selectedItem.index];
           if (iToMove) {
              moveGridItem(s, selectedItem.source as 'stash' | 'inventory', selectedItem.index, selectedItem.source as 'stash' | 'inventory', iToMove.x, iToMove.y, !iToMove.rotated);
              newIndex = grid.length - 1;
           }
        });
        if (newIndex !== -1) {
          setSelectedItem({
            ...selectedItem,
            index: newIndex,
          });
        }
        return;
      }

      const matched = options.find((o) => o.key.toUpperCase() === key);
      if (matched) {
        matched.action();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options, activeDice]);

  return (
    <div
      style={{
        fontFamily: "'Courier Prime', 'IBM Plex Mono', Courier, monospace",
        height: '100dvh',
        width: '100vw',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        position: 'relative',
        touchAction: state.phase === 'RAID_BATTLE' ? 'none' : 'auto',
        userSelect: activeDice.length > 0 ? 'none' : 'auto',
        WebkitUserSelect: activeDice.length > 0 ? 'none' : 'auto',
        color: '#1f1e1b',
        background: '#18181b',
      }}
    >
      {activeDice.map((die) => (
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

      {/* Paper Folder Tabs Bar (including MENU button) */}
      <div className="paper-tab-bar">
        <button
          onClick={() => setIsMenuOpen(true)}
          className="paper-tab paper-tab-menu"
        >
          MENU
        </button>

        <button
          onClick={() => setActiveTab('guide')}
          className={`paper-tab tab-guide ${activeTab === 'guide' ? 'paper-tab-active' : 'paper-tab-inactive'}`}
        >
          GUIDE
        </button>

        <button
          onClick={() => setActiveTab('character')}
          className={`paper-tab tab-character ${activeTab === 'character' ? 'paper-tab-active' : 'paper-tab-inactive'}`}
        >
          CHARACTER
          {state.playerDamageTaken !== null && state.playerDamageTaken > 0 && (
            <span style={{ color: 'var(--paper-accent-red)', marginLeft: '4px' }}>
              (-{state.playerDamageTaken})
            </span>
          )}
          {state.playerHealAmount !== null && state.playerHealAmount > 0 && (
            <span style={{ color: 'var(--paper-accent-green)', marginLeft: '4px' }}>
              (+{state.playerHealAmount})
            </span>
          )}
        </button>

        <button
          onClick={() => {
            if (state.phase !== 'RAID_BATTLE' && state.phase !== 'RAID_ROOM_END' && state.phase !== 'EXTRACTED') {
              setActiveTab('stash');
            }
          }}
          disabled={state.phase === 'RAID_BATTLE' || state.phase === 'RAID_ROOM_END' || state.phase === 'EXTRACTED'}
          className={`paper-tab tab-stash ${activeTab === 'stash' ? 'paper-tab-active' : 'paper-tab-inactive'}`}
          style={{
            cursor: (state.phase === 'RAID_BATTLE' || state.phase === 'RAID_ROOM_END' || state.phase === 'EXTRACTED') ? 'not-allowed' : 'pointer',
            filter: (state.phase === 'RAID_BATTLE' || state.phase === 'RAID_ROOM_END' || state.phase === 'EXTRACTED') ? 'saturate(0.2) opacity(0.8)' : 'none',
          }}
        >
          STASH
        </button>

        <button
          onClick={() => setActiveTab('encounter')}
          className={`paper-tab tab-encounter ${activeTab === 'encounter' ? 'paper-tab-active' : 'paper-tab-inactive'}`}
        >
          ENCOUNTER
        </button>

        {selectedItem && (
          <button
            onClick={() => setActiveTab('item')}
            className={`paper-tab tab-item ${activeTab === 'item' ? 'paper-tab-active' : 'paper-tab-inactive'}`}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
          >
            {getSelectedItemIcon()}
            <span>ITEM</span>
          </button>
        )}
      </div>

      {/* Main Viewport Container (Renders exactly ONE active sheet seamless with tabs) */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          padding: 0,
          boxSizing: 'border-box',
          minHeight: 0,
          position: 'relative',
          zIndex: 5,
        }}
      >
        {activeTab === 'guide' && (
          <GuidePanel />
        )}

        {activeTab === 'item' && (
          <ItemPanel state={state} selectedItem={selectedItem} />
        )}

        {activeTab === 'character' && (
          <PlayerPanel
            state={state}
            selectedItem={selectedItem}
            setSelectedItem={setSelectedItem}
            doAction={doAction}
          />
        )}

        {activeTab === 'stash' && (
          <StashPanel
            state={state}
            selectedItem={selectedItem}
            setSelectedItem={setSelectedItem}
            doAction={doAction}
          />
        )}

        {activeTab === 'encounter' && (
          state.phase === 'EXTRACTED' ? (
            <ExtractedPanel state={state} />
          ) : (
            <EnemyPanel
              state={state}
              selectedItem={selectedItem}
              setSelectedItem={setSelectedItem}
              doAction={doAction}
            />
          )
        )}
      </div>

      {/* Action Bar (Printed Slips Style) */}
      {activeTab === 'encounter' && options.length > 0 && (
        <div
          style={{
            padding: '8px',
            display: 'flex',
            justifyContent: 'center',
            gap: '8px',
            flexWrap: 'wrap',
            zIndex: 200,
            position: 'relative',
            background: '#0d0d0f',
            borderTop: '2px solid #2c2825',
            userSelect: 'none',
            flexShrink: 0,
          }}
        >
          {options.map((opt) => (
            <button
              key={opt.key}
              onClick={opt.action}
              className="paper-button"
            >
              [{opt.key}] {opt.label}
            </button>
          ))}
        </div>
      )}

      {/* Menu Overlay */}
      <GameMenuModal
        isOpen={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        onSave={saveGame}
        onLoad={loadGame}
        onNewGame={newGame}
      />
    </div>
  );
}
