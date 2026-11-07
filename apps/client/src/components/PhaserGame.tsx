import { useEffect, useRef } from 'react';
import type Phaser from 'phaser';
import { createGame, type GameMode } from '../game/createGame';

interface PhaserGameProps {
  mode: GameMode;
}

/**
 * Mounts a Phaser game inside a React-managed div and destroys it on unmount.
 * React owns the menus and screens; Phaser owns everything inside this element.
 */
export function PhaserGame({ mode }: PhaserGameProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const game: Phaser.Game = createGame(container, mode);
    return () => {
      game.destroy(true);
    };
  }, [mode]);

  return <div ref={containerRef} className="phaser-container" data-testid="phaser-container" />;
}
