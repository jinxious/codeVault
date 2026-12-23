import React from 'react';

/**
 * Flat geometric Code Nest bracket mark used consistently across app chrome.
 */
export function BrandMark() {
  return (
    <div className="brand-mark" aria-hidden="true">
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M8 6L3 12l5 6" />
        <path d="M16 6l5 6-5 6" />
        <path d="M10 15h4" />
      </svg>
    </div>
  );
}
