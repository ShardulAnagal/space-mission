/**
 * Procedural music, defined as data and turned into note events bar by bar. Each track is a
 * 4-bar chord loop, so playback is seamless and endless (no loop points to click).
 * Pure: `barEvents` is deterministic and unit-tested; the AudioManager plays the events.
 */

export type Voice = 'pad' | 'bass' | 'arp' | 'pluck' | 'kick' | 'hat' | 'snare';

export interface NoteEvent {
  /** Seconds from the start of the bar. */
  at: number;
  /** Seconds. */
  duration: number;
  voice: Voice;
  /** Hz (ignored for drums). */
  frequency: number;
  /** 0–1 */
  velocity: number;
}

export interface Track {
  bpm: number;
  /** Chords as MIDI note numbers (root first), one per bar. */
  chords: readonly (readonly number[])[];
  /** Which parts play. */
  parts: readonly (
    'pad' | 'bass8' | 'bassHalf' | 'arp8' | 'arp16' | 'pluck' | 'drums' | 'drumsHeavy'
  )[];
}

export type TrackName = 'menu' | 'gameplay' | 'combat' | 'boss';

export const TRACKS: Readonly<Record<TrackName, Track>> = {
  // Calm: A minor 9 → F maj 7 → C maj 7 → G 6, slow pads and soft plucks.
  menu: {
    bpm: 72,
    chords: [
      [57, 60, 64, 67, 71],
      [53, 57, 60, 64, 67],
      [48, 52, 55, 59, 64],
      [55, 59, 62, 64, 67],
    ],
    parts: ['pad', 'bassHalf', 'pluck'],
  },
  // Driving but light: D minor → B♭ → F → C, eighth-note bass, sixteenth arpeggio, soft drums.
  gameplay: {
    bpm: 112,
    chords: [
      [50, 53, 57, 62],
      [46, 50, 53, 58],
      [53, 57, 60, 65],
      [48, 52, 55, 60],
    ],
    parts: ['pad', 'bass8', 'arp16', 'drums'],
  },
  // Combat levels: more intense. E minor → C → G → D, driving bass and a kick on every beat.
  combat: {
    bpm: 126,
    chords: [
      [52, 55, 59, 64],
      [48, 52, 55, 60],
      [55, 59, 62, 67],
      [50, 54, 57, 62],
    ],
    parts: ['pad', 'bass8', 'arp16', 'drumsHeavy'],
  },
  // Boss fight: darker and faster. C minor → A♭ → E♭ → G (major, for tension).
  boss: {
    bpm: 140,
    chords: [
      [48, 51, 55, 60],
      [44, 48, 51, 56],
      [51, 55, 58, 63],
      [43, 47, 50, 55],
    ],
    parts: ['pad', 'bass8', 'arp16', 'drumsHeavy'],
  },
};

export function midiToHz(note: number): number {
  return 440 * 2 ** ((note - 69) / 12);
}

export function barSeconds(track: Track): number {
  return (60 / track.bpm) * 4;
}

/** Note events for bar number `bar` (any integer; the chord loop repeats). */
export function barEvents(track: Track, bar: number): NoteEvent[] {
  // Every variation depends only on the position within the chord loop, so the loop repeats exactly.
  const loopBar = ((bar % track.chords.length) + track.chords.length) % track.chords.length;
  const chord = track.chords[loopBar] ?? [];
  const beat = 60 / track.bpm;
  const bar4 = beat * 4;
  const root = chord[0] ?? 48;
  const events: NoteEvent[] = [];
  const add = (at: number, duration: number, voice: Voice, note: number, velocity: number) =>
    events.push({
      at,
      duration: Math.min(duration, bar4 - at),
      voice,
      frequency: midiToHz(note),
      velocity,
    });

  for (const part of track.parts) {
    switch (part) {
      case 'pad':
        for (const note of chord.slice(1)) add(0, bar4, 'pad', note, 0.22);
        break;
      case 'bassHalf':
        add(0, beat * 2, 'bass', root - 12, 0.5);
        add(beat * 2, beat * 2, 'bass', root - 12 + (loopBar % 2 === 0 ? 7 : 0), 0.4);
        break;
      case 'bass8':
        for (let i = 0; i < 8; i++)
          add(
            (i * beat) / 2,
            beat * 0.42,
            'bass',
            root - 12 + (i === 6 ? 7 : 0),
            i % 2 === 0 ? 0.55 : 0.38,
          );
        break;
      case 'arp8':
      case 'arp16': {
        const steps = part === 'arp8' ? 8 : 16;
        const tones = [...chord.slice(1), (chord[1] ?? root) + 12];
        for (let i = 0; i < steps; i++) {
          const note = tones[(i + loopBar) % tones.length] ?? root;
          add(
            (i * bar4) / steps,
            (bar4 / steps) * 0.8,
            'arp',
            note + 12,
            0.16 + (i % 4 === 0 ? 0.06 : 0),
          );
        }
        break;
      }
      case 'pluck': {
        // Sparse melody: chord tones on beats 1, 2.5 and 3.5, varying per bar.
        const tones = chord.slice(1);
        const pattern = [0, 1.5, 2.5, 3.25];
        pattern.forEach((b, i) => {
          if ((loopBar + i) % 3 === 2 && i > 0) return; // leave space
          add(
            b * beat,
            beat * 1.4,
            'pluck',
            (tones[(loopBar + i * 2) % tones.length] ?? root) + 12,
            0.28,
          );
        });
        break;
      }
      case 'drums':
        for (let i = 0; i < 4; i++) {
          if (i % 2 === 0) add(i * beat, 0.2, 'kick', 36, 0.55);
          add(i * beat + beat / 2, 0.05, 'hat', 0, 0.18);
        }
        break;
      case 'drumsHeavy':
        for (let i = 0; i < 4; i++) {
          add(i * beat, 0.2, 'kick', 36, 0.6);
          if (i % 2 === 1) add(i * beat, 0.15, 'snare', 0, 0.4);
          add(i * beat + beat / 2, 0.05, 'hat', 0, 0.2);
          add(i * beat + beat * 0.75, 0.04, 'hat', 0, 0.1);
        }
        break;
    }
  }
  return events.sort((a, b) => a.at - b.at);
}
