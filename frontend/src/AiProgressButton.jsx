import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';

/**
 * Primary action button that morphs in-place into an estimated countdown
 * progress bar while an AI request is running.
 */
export default function AiProgressButton({
  label,
  loading,
  stages = ['Processing'],
  estimatedSeconds = 8,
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
  const ratio = Math.min(1, elapsedMs / totalMs);
  const pct = ratio < 1 ? Math.min(96, Math.round((1 - Math.pow(1 - ratio, 1.6)) * 96)) : 96;
  const secLeft = Math.max(0, Math.ceil((totalMs - elapsedMs) / 1000));
  const stageIdx = Math.min(stages.length - 1, Math.floor(ratio * stages.length));
  const etaText = secLeft > 0 ? `~${secLeft}s left` : 'Finishing up';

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
          <span>{stages[stageIdx]}</span>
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
