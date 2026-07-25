'use client';

import { useState, useEffect, useRef } from 'react';
import { Die } from '@/lib/game/types';
import { DICE_MAX } from '@/lib/game/engine';
import { getElementColor } from '@/lib/game/utils/colors';

export interface DieAnimationProps {
  id: number;
  die: Die;
  result: number;
  fading: boolean;
  tapped: boolean;
  onComplete: (id: number) => void;
  onTap: (id: number) => void;
}

export function DieAnimation({
  id,
  die,
  result,
  fading,
  tapped,
  onComplete,
  onTap,
}: DieAnimationProps) {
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
    let lastTime = performance.now();

    const scrambleInterval = setInterval(() => {
      if (!stopped && !tappedRef.current) {
        setDisplay(Math.floor(Math.random() * DICE_MAX[die.type]) + 1);
      }
    }, 50);

    const update = (timestamp: number) => {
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

      // Calculate time delta normalized to a standard 60 FPS frame (16.67ms)
      const now = timestamp || performance.now();
      const deltaMs = now - lastTime;
      lastTime = now;

      // Cap delta time to prevent physics tunneling on tab switch or lag spikes
      const dt = Math.min(deltaMs / (1000 / 60), 3.0);

      vy += 1 * dt; // gravity
      x += vx * dt;
      y += vy * dt;
      rot += vRot * dt;

      const floor = window.innerHeight - 50;
      if (y > floor) {
        y = floor;
        vy *= -0.5; // bounce
        vx *= Math.pow(0.8, dt); // frame-rate independent friction damping
        vRot *= Math.pow(0.8, dt);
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
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        transform: 'translate(-50%, -50%)',
        padding: '32px',
        zIndex: 100,
        cursor: 'pointer',
        userSelect: 'none',
        touchAction: 'none',
      }}
    >
      <div
        style={{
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
          transition: fading ? 'opacity 0.3s ease-out' : 'none',
        }}
      >
        {display}
      </div>
    </div>
  );
}
