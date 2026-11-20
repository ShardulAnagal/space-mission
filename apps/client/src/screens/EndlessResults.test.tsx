import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ENDLESS_GENERATOR_VERSION } from '@space-mission/shared';
import type { EndlessReport } from '../game/endless/endlessLaunch';
import type { EndlessOutcome } from '../progress/ProgressRepository';
import { EndlessResults } from './EndlessResults';

const report: EndlessReport = {
  submission: {
    seed: 1,
    generatorVersion: ENDLESS_GENERATOR_VERSION,
    durationMs: 240_000,
    distancePx: 51_234,
    coinsByZone: [10, 8, 6, 4, 2, 1],
    score: 12_345,
  },
  coins: 31,
  distanceM: 5123,
  furthestZone: 5,
  devUsed: false,
};
const stats = { bestScore: 12_345, bestDistanceM: 5123, furthestZone: 5, runs: 3 };
const outcome: EndlessOutcome = {
  score: 12_345,
  distanceM: 5123,
  furthestZone: 5,
  coins: 31,
  coinsBanked: 31,
  newBest: { score: true, distance: true, zone: false },
  stats,
  queued: false,
};

function render(overrides: Partial<Parameters<typeof EndlessResults>[0]> = {}) {
  return renderToStaticMarkup(
    <EndlessResults
      report={report}
      outcome={outcome}
      best={stats}
      unsavedNote={undefined}
      persistent
      onRetry={() => undefined}
      onTitle={() => undefined}
      {...overrides}
    />,
  );
}
// Collapse ordinary whitespace only: the numbers use a thin space (U+2009) between thousands.
const strip = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/[ \n\t]+/g, ' ');

describe('EndlessResults', () => {
  it('shows score, distance, furthest zone, coins and the best to repeat', () => {
    const text = strip(render());
    expect(text).toContain('New best!');
    expect(text).toContain('12 345 points');
    expect(text).toContain('5 123 m');
    expect(text).toContain('Furthest Saturn');
    expect(text).toContain('Coins 31');
    expect(text).toContain('+31 coins banked');
    expect(text).toContain('My best: Saturn');
    expect(text).toContain('Run again');
    expect(text).toContain('Title');
  });

  it('says so when the day’s coin limit is reached, or the run waits to be sent', () => {
    expect(strip(render({ outcome: { ...outcome, coinsBanked: 5 } }))).toContain(
      'coin limit is reached',
    );
    const queued = strip(render({ outcome: { ...outcome, coinsBanked: 0, queued: true } }));
    expect(queued).toContain('sent when you are back online');
    expect(queued).not.toContain('coin limit');
  });

  it('does not celebrate a first run or an unsaved one', () => {
    const first = strip(
      render({
        best: { ...stats, runs: 1 },
        outcome: { ...outcome, stats: { ...stats, runs: 1 } },
      }),
    );
    expect(first).toContain('Run over');
    expect(first).not.toContain('New best!');
    const unsaved = strip(render({ outcome: null, unsavedNote: 'Not saved.' }));
    expect(unsaved).toContain('Run over');
    expect(unsaved).toContain('Not saved.');
    expect(unsaved).not.toContain('banked');
  });
});
