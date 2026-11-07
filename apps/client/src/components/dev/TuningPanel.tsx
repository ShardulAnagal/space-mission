import { useState } from 'react';
import {
  DEFAULT_TUNING,
  resetTuning,
  setTuningValue,
  tuning,
  type Tuning,
} from '../../game/tuning';

interface Slider {
  key: keyof Tuning;
  label: string;
  min: number;
  max: number;
  step: number;
}

const SLIDERS: Slider[] = [
  { key: 'thrustAcceleration', label: 'Thrust (px/s²)', min: 800, max: 4000, step: 50 },
  { key: 'baseGravity', label: 'Base gravity (px/s²)', min: 200, max: 1500, step: 10 },
  { key: 'gravityExponent', label: 'Gravity exponent', min: 0.3, max: 1.2, step: 0.05 },
  { key: 'verticalDamping', label: 'Vertical damping (/s)', min: 0, max: 4, step: 0.05 },
  { key: 'maxRiseSpeed', label: 'Max rise speed (px/s)', min: 200, max: 1000, step: 10 },
  { key: 'maxFallSpeed', label: 'Max fall speed (px/s)', min: 300, max: 1500, step: 10 },
  {
    key: 'horizontalAcceleration',
    label: 'Horizontal accel (px/s²)',
    min: 300,
    max: 4000,
    step: 50,
  },
  { key: 'maxHorizontalSpeed', label: 'Max horizontal speed', min: 200, max: 1200, step: 10 },
  { key: 'horizontalDrag', label: 'Horizontal drag (/s)', min: 0, max: 8, step: 0.1 },
  {
    key: 'reverseAccelerationMultiplier',
    label: 'Reverse boost (×)',
    min: 1,
    max: 4,
    step: 0.1,
  },
  { key: 'cameraSharpness', label: 'Camera sharpness (/s)', min: 1, max: 15, step: 0.5 },
];

/**
 * Development-only live tuning panel. Edits the shared `tuning` object, which the flight scene
 * reads every frame, so changes apply instantly without reloading. Never bundled in production
 * (it is lazy-loaded behind `import.meta.env.DEV`).
 */
export default function TuningPanel() {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Tuning>({ ...tuning });
  const [copied, setCopied] = useState(false);

  const update = (key: keyof Tuning, value: number) => {
    setTuningValue(key, value);
    setValues({ ...tuning });
  };

  const reset = () => {
    resetTuning();
    setValues({ ...tuning });
  };

  const copy = async () => {
    const changed = Object.fromEntries(
      (Object.keys(tuning) as (keyof Tuning)[])
        .filter((key) => tuning[key] !== DEFAULT_TUNING[key])
        .map((key) => [key, tuning[key]]),
    );
    await navigator.clipboard.writeText(JSON.stringify(changed, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <aside className={`tuning-panel ${open ? 'tuning-panel--open' : ''}`} aria-label="Dev tuning">
      <button type="button" className="tuning-toggle" onClick={() => setOpen(!open)}>
        {open ? 'Close tuning ▸' : '◂ Tuning (dev)'}
      </button>
      {open && (
        <div className="tuning-body">
          <p className="tuning-note">
            Changes apply instantly. Values marked • differ from defaults.
          </p>
          {SLIDERS.map(({ key, label, min, max, step }) => (
            <label key={key} className="tuning-row">
              <span>
                {label}
                {values[key] !== DEFAULT_TUNING[key] ? ' •' : ''}
              </span>
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={values[key]}
                onChange={(e) => update(key, Number(e.target.value))}
                // Return keyboard focus to the game after dragging.
                onPointerUp={(e) => e.currentTarget.blur()}
              />
              <output>{values[key]}</output>
            </label>
          ))}
          <div className="tuning-actions">
            <button type="button" onClick={reset}>
              Reset defaults
            </button>
            <button type="button" onClick={() => void copy()}>
              {copied ? 'Copied!' : 'Copy changed values'}
            </button>
          </div>
          <p className="tuning-note">
            Hitbox sizes and other values are in <code>src/game/tuning.ts</code>.
          </p>
        </div>
      )}
    </aside>
  );
}
