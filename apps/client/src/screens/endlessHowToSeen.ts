/** Whether the Deep Space Run how-to card was shown on this device (localStorage). */
const SEEN_KEY = 'space-mission:endless-howto-seen';
/** How long the card stays before the run starts by itself, ms. */
export const HOW_TO_MS = 5000;

export function howToSeen(): boolean {
  try {
    return window.localStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markHowToSeen(): void {
  try {
    window.localStorage.setItem(SEEN_KEY, '1');
  } catch {
    // Storage blocked: the card shows again next time, which is harmless.
  }
}
