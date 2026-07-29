'use client';

import React from 'react';
import { GridItem } from '@/lib/game/types';

interface GridContainerProps {
  gridSize: { w: number; h: number };
  items: GridItem[];
  cellSize?: number;
  onDropItem: (x: number, y: number, dataStr: string) => void;
  onCellClick?: (x: number, y: number) => void;
  renderItem: (item: GridItem) => React.ReactNode;
}

export function GridContainer({
  gridSize,
  items,
  cellSize = 52,
  onDropItem,
  onCellClick,
  renderItem,
}: GridContainerProps) {
  return (
    <div
      className="paper-graph-grid"
      style={{
        position: 'relative',
        width: gridSize.w * cellSize,
        height: gridSize.h * cellSize,
        boxSizing: 'content-box',
        overflow: 'hidden',
      }}
    >
      {/* Background Printed Graph Lines */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${gridSize.w}, ${cellSize}px)`,
          gridTemplateRows: `repeat(${gridSize.h}, ${cellSize}px)`,
          width: '100%',
          height: '100%',
          position: 'absolute',
          top: 0,
          left: 0,
          pointerEvents: 'none',
        }}
      >
        {Array.from({ length: gridSize.w * gridSize.h }).map((_, i) => (
          <div
            key={i}
            style={{
              borderRight: '1px solid rgba(80, 130, 160, 0.25)',
              borderBottom: '1px solid rgba(80, 130, 160, 0.25)',
              boxSizing: 'border-box',
            }}
          />
        ))}
      </div>

      {/* Interactive Drop & Click Cells */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${gridSize.w}, ${cellSize}px)`,
          gridTemplateRows: `repeat(${gridSize.h}, ${cellSize}px)`,
          width: '100%',
          height: '100%',
          position: 'absolute',
          top: 0,
          left: 0,
        }}
      >
        {Array.from({ length: gridSize.h }).map((_, y) =>
          Array.from({ length: gridSize.w }).map((_, x) => (
            <div
              key={`${x}-${y}`}
              onClick={(e) => {
                e.stopPropagation();
                onCellClick?.(x, y);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const data = e.dataTransfer.getData('application/json');
                if (data) {
                  onDropItem(x, y, data);
                }
              }}
              style={{
                width: '100%',
                height: '100%',
                cursor: 'pointer',
              }}
            />
          ))
        )}
      </div>

      {/* Placed Grid Items */}
      {items.map((item) => (
        <div
          key={item.id}
          style={{
            position: 'absolute',
            left: item.x * cellSize,
            top: item.y * cellSize,
            width: (item.rotated ? item.height : item.width) * cellSize,
            height: (item.rotated ? item.width : item.height) * cellSize,
            pointerEvents: 'auto',
            zIndex: 10,
            boxSizing: 'border-box',
            padding: '2px',
          }}
          onClick={(e) => {
            e.stopPropagation();
            onCellClick?.(item.x, item.y);
          }}
        >
          {renderItem(item)}
        </div>
      ))}
    </div>
  );
}
