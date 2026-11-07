import { useSyncExternalStore } from 'react';
import { gameSettings, type GameSettings } from '../settings/gameSettings';

export function useGameSettings(): GameSettings {
  return useSyncExternalStore(gameSettings.subscribe, gameSettings.get);
}
