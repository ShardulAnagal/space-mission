import type { LevelDefinition } from '@space-mission/shared';

/**
 * Phase 1 test level (development only, from the dev menu): 4.5 screens wide, 15 coins,
 * 8 asteroids. Not a catalogue level, so results are never saved; gravity is Earth's unless
 * the dev planet selector overrides it.
 *
 * Sections (left → right):
 *   1. Warm-up       (0–1500)    easy coin arc, then one high coin that needs a climb
 *   2. Gates         (1500–2700) coins threaded between static and spinning asteroids
 *   3. Elevators     (2700–4300) two asteroids patrolling up and down across the coin lane
 *   4. Tunnel        (4300–5700) a narrow gap between two big asteroids
 *   5. Final guard   (5700–7200) a sideways patrol guarding a coin, then the finish gate
 */
export const TEST_LEVEL_ID = 'prototype-test';

export const TEST_LEVEL: LevelDefinition = {
  id: TEST_LEVEL_ID,
  width: 7200,
  start: { x: 200, y: 790 },
  coins: [
    // 1. Warm-up
    { id: 'c01', x: 520, y: 660 },
    { id: 'c02', x: 680, y: 590 },
    { id: 'c03', x: 840, y: 540 },
    { id: 'c04', x: 1150, y: 260 },
    // 2. Gates
    { id: 'c05', x: 1750, y: 460 },
    { id: 'c06', x: 2100, y: 765 },
    { id: 'c07', x: 2450, y: 150 },
    // 3. Elevators
    { id: 'c08', x: 3150, y: 450 },
    { id: 'c09', x: 3575, y: 300 },
    { id: 'c10', x: 3950, y: 620 },
    // 4. Tunnel
    { id: 'c11', x: 4700, y: 440 },
    { id: 'c12', x: 5000, y: 455 },
    { id: 'c13', x: 5300, y: 420 },
    // 5. Final guard
    { id: 'c14', x: 6300, y: 260 },
    { id: 'c15', x: 6650, y: 720 },
  ],
  asteroids: [
    // 2. Gates: a static pair forming a gap around c05, and a spinning rock above c06.
    { id: 'a1', x: 1750, y: 220, radius: 75, spinDegPerSec: 18 },
    { id: 'a2', x: 1750, y: 700, radius: 70, spinDegPerSec: -12 },
    { id: 'a3', x: 2100, y: 560, radius: 85, spinDegPerSec: -40 },
    // 3. Elevators: vertical patrols crossing the coin lane.
    {
      id: 'a4',
      x: 3375,
      y: 160,
      radius: 60,
      spinDegPerSec: 30,
      patrol: {
        points: [
          { x: 3375, y: 160 },
          { x: 3375, y: 740 },
        ],
        speed: 230,
      },
    },
    {
      id: 'a5',
      x: 3775,
      y: 740,
      radius: 55,
      spinDegPerSec: -25,
      patrol: {
        points: [
          { x: 3775, y: 740 },
          { x: 3775, y: 160 },
        ],
        speed: 270,
      },
    },
    // 4. Tunnel: two big static rocks leave a gap of roughly y 320–590 at x = 5000.
    { id: 'a6', x: 5000, y: 200, radius: 120, spinDegPerSec: 6 },
    { id: 'a7', x: 5000, y: 700, radius: 110, spinDegPerSec: -8 },
    // 5. Final guard: sideways patrol through c14.
    {
      id: 'a8',
      x: 6100,
      y: 260,
      radius: 50,
      spinDegPerSec: 45,
      patrol: {
        points: [
          { x: 6100, y: 260 },
          { x: 6500, y: 260 },
        ],
        speed: 190,
      },
    },
  ],
  finish: { x: 6950, width: 60 },
  parTimeSeconds: 45,
  minPlausibleTimeSeconds: 10.8,
};
