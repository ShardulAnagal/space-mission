import { useState } from 'react';
import { FEEDBACK_URL, PLAYTEST_BUILD } from '../lib/playtest';
import { browserStorage } from '../progress/LocalStorageProgressRepository';
import { readPlayStats } from '../progress/playStats';
import { playtestSummary } from '../progress/playtestSummary';
import { useProgress } from '../progress/progressContext';

/**
 * Title screen extras for testers: "Send feedback" (any build with a feedback URL) and
 * "Copy my results" (playtest builds only). The summary is copied to the clipboard; where the
 * clipboard is blocked (some iframes), it appears in a box to select and copy by hand.
 */
export function PlaytestTools() {
  const { snapshot } = useProgress();
  const [shown, setShown] = useState<string | undefined>();
  const [copied, setCopied] = useState(false);
  if (!FEEDBACK_URL && !PLAYTEST_BUILD) return null;

  const copy = async () => {
    const text = playtestSummary(
      snapshot.progress,
      readPlayStats(browserStorage()),
      new Date(),
      snapshot.endless,
    );
    setCopied(false);
    try {
      if (!navigator.clipboard) throw new Error('no clipboard');
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setShown(undefined);
    } catch {
      setShown(text);
    }
  };

  return (
    <div className="playtest-tools" data-testid="playtest-tools">
      {FEEDBACK_URL && (
        <a
          className="button button--ghost"
          href={FEEDBACK_URL}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="send-feedback"
        >
          ✉ Send feedback
        </a>
      )}
      {PLAYTEST_BUILD && (
        <button
          type="button"
          className="button button--ghost"
          data-testid="copy-results"
          onClick={() => void copy()}
        >
          📋 Copy my results
        </button>
      )}
      {copied && (
        <span className="playtest-copied" role="status" data-testid="results-copied">
          Copied! Paste it into the feedback form.
        </span>
      )}
      {shown !== undefined && (
        <label className="playtest-results">
          <span>Copy this text into the feedback form:</span>
          <textarea
            readOnly
            rows={8}
            value={shown}
            data-testid="results-text"
            onFocus={(e) => e.currentTarget.select()}
            autoFocus
          />
        </label>
      )}
    </div>
  );
}
