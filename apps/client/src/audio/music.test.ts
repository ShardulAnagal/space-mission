import { describe, expect, it } from 'vitest';
import { barEvents, barSeconds, midiToHz, TRACKS } from './music';
import { DEFAULT_AUDIO_SETTINGS, parseAudioSettings, sliderToGain } from './settings';

describe('music', () => {
  it('converts MIDI notes to Hz', () => {
    expect(midiToHz(69)).toBeCloseTo(440);
    expect(midiToHz(57)).toBeCloseTo(220);
  });

  it('generates deterministic events that stay inside the bar (so loops are seamless)', () => {
    for (const track of Object.values(TRACKS)) {
      const length = barSeconds(track);
      for (let bar = 0; bar < 8; bar++) {
        const events = barEvents(track, bar);
        expect(events.length).toBeGreaterThan(0);
        expect(events).toEqual(barEvents(track, bar));
        for (const e of events) {
          expect(e.at).toBeGreaterThanOrEqual(0);
          expect(e.at).toBeLessThan(length);
          expect(e.at + e.duration).toBeLessThanOrEqual(length + 1e-9);
          expect(e.velocity).toBeGreaterThan(0);
          expect(e.velocity).toBeLessThanOrEqual(1);
        }
      }
      // The chord loop repeats exactly.
      expect(barEvents(track, 0)).toEqual(barEvents(track, track.chords.length));
    }
  });
});

describe('audio settings', () => {
  it('falls back to defaults on missing or broken data', () => {
    expect(parseAudioSettings(null)).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect(parseAudioSettings('{nope')).toEqual(DEFAULT_AUDIO_SETTINGS);
  });

  it('clamps volumes and keeps valid values', () => {
    expect(parseAudioSettings('{"musicVolume":3,"sfxVolume":-1,"muted":true}')).toEqual({
      musicVolume: 1,
      sfxVolume: 0,
      muted: true,
    });
    expect(parseAudioSettings('{"musicVolume":0.3,"muted":"yes"}')).toEqual({
      ...DEFAULT_AUDIO_SETTINGS,
      musicVolume: 0.3,
    });
  });

  it('maps sliders to gain with a curve', () => {
    expect(sliderToGain(0.5)).toBeCloseTo(0.25);
    expect(sliderToGain(2)).toBe(1);
  });
});
