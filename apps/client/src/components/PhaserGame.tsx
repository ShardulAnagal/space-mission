import { useEffect, useRef, type RefObject } from 'react';
import type Phaser from 'phaser';
import { createGame, type GameOptions } from '../game/createGame';

interface PhaserGameProps {
  /** Must be referentially stable: a new object recreates the game. */
  options: GameOptions;
  /** Receives the running game (and null after it is destroyed). */
  gameRef?: RefObject<Phaser.Game | null>;
  className?: string;
}

/**
 * Mounts a Phaser game inside a React-managed div and destroys it on unmount.
 * React owns the menus and screens; Phaser owns everything inside this element.
 */
export function PhaserGame({ options, gameRef, className }: PhaserGameProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const game = createGame(container, options);
    if (gameRef) gameRef.current = game;
    return () => {
      if (gameRef?.current === game) gameRef.current = null;
      game.destroy(true);
    };
  }, [options, gameRef]);

  return (
    <div
      ref={containerRef}
      className={`phaser-container${className ? ` ${className}` : ''}`}
      data-testid="phaser-container"
    />
  );
}
