import { useEffect, useRef } from 'react';
import type Phaser from 'phaser';
import { createGame } from '../game/createGame';

/**
 * Mounts a Phaser game inside a React-managed div and destroys it on unmount.
 * React owns the menus and screens; Phaser owns everything inside this element.
 */
export function PhaserGame() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const game: Phaser.Game = createGame(container);
    return () => {
      game.destroy(true);
    };
  }, []);

  return <div ref={containerRef} className="phaser-container" data-testid="phaser-container" />;
}
