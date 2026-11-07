import type { CSSProperties, ReactNode } from 'react';
import { useNavigate } from 'react-router';
import type { Palette } from '@space-mission/shared';
import { MAX_STARS_PER_LEVEL } from '@space-mission/shared';

/** 0–3 stars. `animate` pops the earned ones in one by one (results screen). */
export function StarRow({
  earned,
  size = 'md',
  animate = false,
}: {
  earned: number;
  size?: 'sm' | 'md' | 'lg';
  animate?: boolean;
}) {
  return (
    <span
      className={`stars stars--${size}${animate ? ' stars--animate' : ''}`}
      role="img"
      aria-label={`${earned} of ${MAX_STARS_PER_LEVEL} stars`}
      data-testid="star-row"
      data-stars={earned}
    >
      {Array.from({ length: MAX_STARS_PER_LEVEL }, (_, i) => (
        <span
          key={i}
          className={i < earned ? 'star star--earned' : 'star'}
          style={{ '--star-index': i } as CSSProperties}
          aria-hidden="true"
        >
          ★
        </span>
      ))}
    </span>
  );
}

/** A placeholder planet: a shaded disc in the planet's palette. */
export function PlanetOrb({
  palette,
  size,
  dimmed = false,
  ringed = false,
}: {
  palette: Palette;
  size: number;
  dimmed?: boolean;
  ringed?: boolean;
}) {
  const style = {
    '--orb-primary': palette.primary,
    '--orb-secondary': palette.secondary,
    width: size,
    height: size,
  } as CSSProperties;
  return (
    <span
      className={`orb${dimmed ? ' orb--dimmed' : ''}${ringed ? ' orb--ringed' : ''}`}
      style={style}
      aria-hidden="true"
    />
  );
}

/** Small padlock icon (inline SVG, inherits the text colour). */
export function LockIcon() {
  return (
    <svg className="lock-icon" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path
        d="M4.5 7V5a3.5 3.5 0 0 1 7 0v2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <rect x="2.5" y="7" width="11" height="8" rx="1.8" fill="currentColor" />
    </svg>
  );
}

/** Screen header: a back button, a title and optional content on the right. */
export function ScreenHeader({
  backTo,
  backLabel,
  title,
  children,
}: {
  backTo: string;
  backLabel: string;
  title: ReactNode;
  children?: ReactNode;
}) {
  const navigate = useNavigate();
  return (
    <header className="screen-header">
      <button
        type="button"
        className="button button--ghost"
        onClick={() => void navigate(backTo)}
        aria-keyshortcuts="Escape"
      >
        ← {backLabel}
      </button>
      <h1 className="screen-title">{title}</h1>
      <div className="screen-header-extra">{children}</div>
    </header>
  );
}

/** "★ 12" badge for the player's total stars. */
export function StarTotal({ stars, label = 'stars' }: { stars: number; label?: string }) {
  return (
    <span className="star-total" data-testid="star-total">
      <span className="star-total-icon" aria-hidden="true">
        ★
      </span>{' '}
      {stars} <span className="star-total-label">{label}</span>
    </span>
  );
}
