import React, { useState, useRef, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';

const TOOLTIP_WIDTH = 260;
const VIEWPORT_MARGIN = 8;
const ANCHOR_GAP = 8;

// The bubble is portaled to <body> with position: fixed so ancestor `overflow: hidden`
// containers (74px faceplates) and sibling stacking contexts can never clip or cover it.
export function Tooltip({ physics, utility, tip, dataSlot, moduleId }) {
  const hintRef = useRef(null);
  const bubbleRef = useRef(null);
  const [pos, setPos] = useState(null);

  const show = () => {
    const el = hintRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const left = Math.min(
      Math.max(VIEWPORT_MARGIN, r.left + r.width / 2 - TOOLTIP_WIDTH / 2),
      window.innerWidth - TOOLTIP_WIDTH - VIEWPORT_MARGIN
    );
    setPos({
      left,
      arrowLeft: Math.min(Math.max(12, r.left + r.width / 2 - left), TOOLTIP_WIDTH - 12),
      anchorTop: r.top,
      anchorBottom: r.bottom,
      placed: false,
    });
  };
  const hide = () => setPos(null);

  // Measure the rendered bubble, then prefer above; flip below when there is no room above.
  // Final top is clamped so the bubble never leaves the viewport (8px margin top and bottom).
  useLayoutEffect(() => {
    if (!pos || pos.placed || !bubbleRef.current) return;
    const h = bubbleRef.current.offsetHeight;
    const aboveTop = pos.anchorTop - h - ANCHOR_GAP;
    const above = aboveTop >= VIEWPORT_MARGIN;
    const rawTop = above ? aboveTop : pos.anchorBottom + ANCHOR_GAP;
    const maxTop = window.innerHeight - h - VIEWPORT_MARGIN;
    const top = Math.max(VIEWPORT_MARGIN, Math.min(rawTop, maxTop));
    setPos((p) => (p ? { ...p, above, top, placed: true } : p));
  }, [pos]);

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
            ref={bubbleRef}
            className={`tooltip-floating ${pos.above ? 'above' : 'below'}`}
            style={{ left: pos.left, top: pos.top, visibility: pos.placed ? 'visible' : 'hidden', '--arrow-left': `${pos.arrowLeft}px` }}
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

