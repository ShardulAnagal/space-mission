import { useEffect } from 'react';
import { getAllPlanets, getStarSystems, getSystemById } from '@space-mission/shared';
import { audio } from '../audio/audioManager';
import { LockIcon } from '../components/ui';
import { useHotkeys } from '../hooks/useHotkeys';

interface MilkyWayCompleteProps {
  totalStars: number;
  starsAvailable: number;
  onContinue: () => void;
}

/**
 * The once-per-save celebration after the first clear of Kepler-90 h (see completesMilkyWay):
 * total stars, a line about the journey, and the Andromeda teaser. Pure React with a synthesised
 * chime, so it works for guests, offline and in the playtest build. Continue shows the results.
 */
export function MilkyWayComplete({
  totalStars,
  starsAvailable,
  onContinue,
}: MilkyWayCompleteProps) {
  useHotkeys({ Enter: onContinue, Escape: onContinue });
  useEffect(() => {
    const timers = [0, 450, 900].map((ms, i) => setTimeout(() => audio.playStar(i), 300 + ms));
    timers.push(setTimeout(() => audio.play('unlock'), 1500));
    return () => timers.forEach(clearTimeout);
  }, []);
  const systems = getStarSystems().length;
  const worlds = getAllPlanets().length;
  const kepler = getSystemById('kepler90');
  return (
    <div className="results-backdrop" data-testid="milky-way-complete">
      <section
        className="results milky-way-complete"
        role="dialog"
        aria-modal="true"
        aria-labelledby="milky-way-complete-title"
      >
        <p className="milky-way-kicker">Galaxy complete</p>
        <h2 id="milky-way-complete-title" className="results-title">
          Milky Way complete!
        </h2>
        <p className="milky-way-stars" data-testid="milky-way-stars">
          ★ {totalStars} / {starsAvailable} stars
        </p>
        <p className="milky-way-journey">
          From Earth&apos;s satellites to the giants of Kepler-90
          {kepler
            ? `, about ${kepler.distanceLightYears.toLocaleString('en')} light-years away`
            : ''}
          : {worlds} worlds across {systems} star systems, flown.
        </p>
        <p className="milky-way-teaser" data-testid="milky-way-teaser">
          <LockIcon /> <strong>Andromeda:</strong> Weapons unlock in the next galaxy. Coming soon.
        </p>
        <div className="results-actions">
          <button
            type="button"
            className="button"
            data-testid="milky-way-continue"
            autoFocus
            onClick={onContinue}
          >
            Continue <kbd>Enter</kbd>
          </button>
        </div>
      </section>
    </div>
  );
}
