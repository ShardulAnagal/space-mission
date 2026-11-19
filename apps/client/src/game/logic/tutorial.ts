/**
 * Step-by-step tutorial prompts (pure). A prompt with `completeOn` stays up until the player
 * performs that action, and blocks later prompts until then, so the steps appear one at a time
 * at the right moment. Flying past a blocking prompt's range releases the block, so the
 * tutorial can never get stuck.
 */
import type { TutorialAction, TutorialPrompt } from '@space-mission/shared';

/** The prompt to show at ship position x, or null. */
export function activePrompt(
  prompts: readonly TutorialPrompt[] | undefined,
  x: number,
  completed: ReadonlySet<string>,
): TutorialPrompt | null {
  for (const prompt of prompts ?? []) {
    if (completed.has(prompt.id)) continue;
    const inRange = x >= prompt.fromX && x < prompt.toX;
    if (inRange) return prompt;
    // An unfinished action step still ahead of the ship blocks later steps.
    if (prompt.completeOn && x < prompt.toX) return null;
  }
  return null;
}

/** How long an action must be held while its prompt is showing, s (events are instant). */
export const ACTION_HOLD_SECONDS: Readonly<Record<TutorialAction, number>> = {
  thrust: 0.45,
  steer: 0.35,
  coin: 0,
  fire: 0,
  destroy: 0,
  overheat: 0,
  split: 0,
};

/** What the player did this frame (missing = false). */
export type TutorialActions = Partial<Record<TutorialAction, boolean>>;

/** Accumulates how long the active prompt's action has been performed; true once it's done. */
export class TutorialProgress {
  readonly completed = new Set<string>();
  private heldFor = 0;
  private trackedId: string | undefined;

  /**
   * Retires one-time hints (`once`) the ship has flown past, so they never show again in this
   * attempt, not even after a respawn behind them. Call every frame with the ship's furthest x.
   */
  retirePassedHints(prompts: readonly TutorialPrompt[] | undefined, furthestX: number): void {
    for (const prompt of prompts ?? []) {
      if (prompt.once && furthestX >= prompt.toX) this.completed.add(prompt.id);
    }
  }

  /**
   * Call every frame with the active prompt and what the player did this frame.
   * Returns the prompt that was just completed (for "Nice!" feedback), if any.
   */
  update(
    prompt: TutorialPrompt | null,
    actions: TutorialActions,
    dt: number,
  ): TutorialPrompt | null {
    if (!prompt?.completeOn) {
      this.trackedId = undefined;
      this.heldFor = 0;
      return null;
    }
    if (prompt.id !== this.trackedId) {
      this.trackedId = prompt.id;
      this.heldFor = 0;
    }
    const did = actions[prompt.completeOn] === true;
    const hold = ACTION_HOLD_SECONDS[prompt.completeOn];
    if (did) this.heldFor += hold === 0 ? Infinity : dt;
    if (did && this.heldFor >= hold) {
      this.completed.add(prompt.id);
      this.trackedId = undefined;
      this.heldFor = 0;
      return prompt;
    }
    return null;
  }
}
