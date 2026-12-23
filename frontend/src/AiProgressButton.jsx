import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';

/**
 * Primary action button that morphs in-place into a progress bar with an
 * estimated countdown, then switches to an honest elapsed timer if the API
 * takes longer than expected.
 */
export default function AiProgressButton({
  label,
  loading,
  stages = ['Processing'],
  estimatedSeconds = 12,
  disabled = false,
  onStart,
  onCancel,
}) {
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (!loading) {
      return undefined;
    }

    const startTime = Date.now();
    const timer = setInterval(() => {
      setElapsedMs(Date.now() - startTime);
    }, 200);

    return () => {
      clearInterval(timer);
      setElapsedMs(0);
    };
  }, [loading]);

  if (!loading) {
    return (
      <button
        type="button"
        className="btn btn-primary"
        style={{ minWidth: '210px', height: '40px' }}
        onClick={onStart}
        disabled={disabled}
      >
        {label}
      </button>
    );
  }

  const totalMs = estimatedSeconds * 1000;
  const elapsedSec = Math.floor(elapsedMs / 1000);
  const ratio = Math.min(1, elapsedMs / totalMs);

  let pct;
  let etaText;
  let stageText;

  if (elapsedMs < totalMs) {
    // Smoothly fill 0% -> 85% across the estimated window
    pct = Math.round((1 - Math.pow(1 - ratio, 1.5)) * 85);
    const secLeft = Math.max(1, Math.ceil((totalMs - elapsedMs) / 1000));
    etaText = `~${secLeft}s left`;
    const stageIdx = Math.min(stages.length - 1, Math.floor(ratio * stages.length));
    stageText = stages[stageIdx];
  } else {
    // Beyond estimate: creep gently from 85% -> 95% and show real elapsed time
    const extraSec = (elapsedMs - totalMs) / 1000;
    pct = Math.min(95, Math.round(85 + 10 * (1 - Math.exp(-extraSec / 18))));
    stageText = 'Waiting for AI';
    etaText = `${elapsedSec}s elapsed`;
  }

  return (
    <div className="progress-action-slot">
      <div
        className="progress-bar-btn"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div className="progress-bar-fill" style={{ width: `${pct}%` }} />
        <span className="progress-bar-stage">
          <Loader2 size={14} strokeWidth={2} className="spin-icon" />
          <span className="progress-bar-stage-text">{stageText}</span>
        </span>
        <span className="progress-bar-eta">{etaText}</span>
      </div>
      {onCancel && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
          Cancel
        </button>
      )}
    </div>
  );
}
