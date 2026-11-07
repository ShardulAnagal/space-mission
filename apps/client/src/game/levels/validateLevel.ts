import { COIN_RADIUS, type PrototypeLevel } from './levelTypes';

/** Minimum level width: one full screen. */
const MIN_WIDTH = 1600;

/**
 * Checks a prototype level for authoring mistakes. Returns a list of human-readable problems
 * (empty = valid). Pure, so it runs in unit tests and at load time in development.
 */
export function validateLevel(level: PrototypeLevel): string[] {
  const errors: string[] = [];
  const inside = (x: number, y: number, margin = 0) =>
    x >= margin && x <= level.width - margin && y >= margin && y <= level.groundY - margin;

  if (level.width < MIN_WIDTH) errors.push(`width ${level.width} is less than ${MIN_WIDTH}`);
  if (level.groundY <= 0 || level.groundY > level.height) {
    errors.push(`groundY ${level.groundY} must be within (0, ${level.height}]`);
  }
  if (!inside(level.start.x, level.start.y)) errors.push('start position is outside the level');

  const ids = new Set<string>();
  const checkId = (id: string) => {
    if (ids.has(id)) errors.push(`duplicate id "${id}"`);
    ids.add(id);
  };

  if (level.coins.length === 0) errors.push('level has no coins');
  for (const coin of level.coins) {
    checkId(coin.id);
    if (!inside(coin.x, coin.y, COIN_RADIUS)) errors.push(`coin ${coin.id} is outside the level`);
  }

  for (const asteroid of level.asteroids) {
    checkId(asteroid.id);
    if (asteroid.radius <= 0) errors.push(`asteroid ${asteroid.id} has a non-positive radius`);
    const points = asteroid.patrol?.points ?? [{ x: asteroid.x, y: asteroid.y }];
    if (asteroid.patrol) {
      if (asteroid.patrol.points.length < 2) {
        errors.push(`asteroid ${asteroid.id} patrol needs at least 2 points`);
      }
      if (!(asteroid.patrol.speed > 0)) {
        errors.push(`asteroid ${asteroid.id} patrol speed must be positive`);
      }
    }
    for (const p of points) {
      if (!inside(p.x, p.y)) errors.push(`asteroid ${asteroid.id} goes outside the level`);
    }
    if (
      Math.hypot(asteroid.x - level.start.x, asteroid.y - level.start.y) <
      asteroid.radius + 150
    ) {
      errors.push(`asteroid ${asteroid.id} is too close to the start`);
    }
    // Coins must never sit inside a static asteroid (moving ones may sweep through coins).
    if (!asteroid.patrol) {
      for (const coin of level.coins) {
        const gap = Math.hypot(coin.x - asteroid.x, coin.y - asteroid.y);
        if (gap < asteroid.radius + COIN_RADIUS) {
          errors.push(`coin ${coin.id} overlaps static asteroid ${asteroid.id}`);
        }
      }
    }
  }

  const { finish } = level;
  if (finish.width <= 0) errors.push('finish gate width must be positive');
  if (finish.x <= level.start.x) errors.push('finish gate must be to the right of the start');
  if (finish.x + finish.width > level.width) errors.push('finish gate extends past the level');
  if (finish.x < level.width - MIN_WIDTH / 2) {
    errors.push('finish gate should be near the right end of the level');
  }
  for (const coin of level.coins) {
    if (coin.x >= finish.x) errors.push(`coin ${coin.id} is beyond the finish gate`);
  }

  return errors;
}
