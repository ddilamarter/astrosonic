import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';

const TOOLTIP_WIDTH = 260;
const VIEWPORT_MARGIN = 8;

// The bubble is portaled to <body> with position: fixed so ancestor `overflow: hidden`
// containers (74px faceplates) and sibling stacking contexts can never clip or cover it.
export function Tooltip({ physics, utility, tip, dataSlot, moduleId }) {
  const hintRef = useRef(null);
  const [pos, setPos] = useState(null);

  const show = () => {
    const el = hintRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const left = Math.min(
      Math.max(VIEWPORT_MARGIN, r.left + r.width / 2 - TOOLTIP_WIDTH / 2),
      window.innerWidth - TOOLTIP_WIDTH - VIEWPORT_MARGIN
    );
    const above = r.top > 140;
    setPos({
      left,
      arrowLeft: Math.min(Math.max(12, r.left + r.width / 2 - left), TOOLTIP_WIDTH - 12),
      above,
      ...(above ? { bottom: window.innerHeight - r.top + 8 } : { top: r.bottom + 8 }),
    });
  };
  const hide = () => setPos(null);

  return (
    <span
      className="tooltip-hint"
      data-slot={dataSlot}
      data-module-id={moduleId}
      ref={hintRef}
      tabIndex={0}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      <span className="tooltip-icon">?</span>
      {pos &&
        createPortal(
          <span
            className={`tooltip-floating ${pos.above ? 'above' : 'below'}`}
            style={{ left: pos.left, top: pos.top, bottom: pos.bottom, '--arrow-left': `${pos.arrowLeft}px` }}
          >
            {physics && <><strong>Physics:</strong> {physics}<br /></>}
            {utility && <><strong>Utility:</strong> {utility}</>}
            {tip && <>{tip}</>}
          </span>,
          document.body
        )}
    </span>
  );
}

