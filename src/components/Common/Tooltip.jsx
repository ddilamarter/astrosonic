import React from 'react';

export function Tooltip({ physics, utility, tip }) {
  return (
    <span className="tooltip-hint">
      <span className="tooltip-icon">?</span>
      <span className="tooltip-text">
        {physics && <><strong>Physics:</strong> {physics}<br /></>}
        {utility && <><strong>Utility:</strong> {utility}</>}
        {tip && <>{tip}</>}
      </span>
    </span>
  );
}

