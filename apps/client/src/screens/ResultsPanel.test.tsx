import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { RunOutcome } from '@space-mission/shared';
import type { RunReport } from '../game/launch';
import { ResultsPanel } from './ResultsPanel';

const report: RunReport = {
  levelId: 'sol-earth',
  completed: true,
  coinsCollected: 15,
  collectedCoinIds: [],
  coinsTotal: 15,
  timeMs: 20_000,
  gravityOverridden: false,
  devGodMode: false,
  destroyedEnemyIds: [],
  hitsTaken: 0,
  crashes: 1,
  draft: false,
};

const outcome: RunOutcome = {
  progress: { levels: {} },
  stars: 2,
  score: 1500,
  coinsBanked: 15,
  completed: true,
  firstClear: true,
  newBest: { stars: true, time: true, coins: true, score: true },
  unlockedLevelIds: ['sol-mars'],
  unlockedSystemIds: ['hr8799'],
};

function render(overrides: Partial<Parameters<typeof ResultsPanel>[0]> = {}) {
  return renderToStaticMarkup(
    <ResultsPanel
      report={report}
      outcome={outcome}
      isTraining={false}
      parTimeSeconds={24}
      next={{ name: 'Mars', playable: true, reason: undefined }}
      unsavedNote={undefined}
      persistent
      pendingRuns={0}
      levelId="sol-earth"
      combat={false}
      locksEnabled
      onRetry={() => undefined}
      onNext={() => undefined}
      onMap={() => undefined}
      {...overrides}
    />,
  );
}

describe('ResultsPanel', () => {
  it('shows the crash count and says what is missing for 3 stars', () => {
    const html = render();
    expect(html).toContain('data-testid="results-crashes"');
    expect(html).toContain('Crashes');
    expect(html).toContain('Finish without crashing for ★★★.');
  });

  it('shows unlock messages with progression locks on', () => {
    const html = render();
    expect(html).toContain('New star system unlocked');
    expect(html).toContain('Mars unlocked!');
  });

  it('hides unlock messages in review mode (locks off)', () => {
    const html = render({ locksEnabled: false });
    expect(html).not.toContain('New star system unlocked');
    expect(html).not.toContain('unlocked!');
  });

  it('marks a clean run and hides the crash row on training levels', () => {
    expect(render({ report: { ...report, crashes: 0 } })).toContain('none ✓');
    expect(render({ isTraining: true })).not.toContain('results-crashes');
  });
});
