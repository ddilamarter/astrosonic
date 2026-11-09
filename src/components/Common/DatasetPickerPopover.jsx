import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { DATASET_GROUPS } from '../Library/DatasetLibrary.jsx';

/**
 * Shared dataset picker popover component with dark tactile chassis styling.
 * Displays categorized datasets with cyan/teal headers, monospace labels, and hover highlights.
 * 
 * @param {Object} props
 * @param {boolean} props.isOpen - Whether the popover is visible
 * @param {Function} props.onClose - Callback when popover should close
 * @param {Function} props.onSelectDataset - Callback when a dataset is selected (receives dataset id)
 * @param {string} props.title - Title displayed in the popover header (default: "ASSIGN DATASET")
 * @param {string|null} props.selectedId - Currently selected dataset id (shows active dot)
 * @param {Object} props.position - Position object with { top, left } for popover placement
 * @param {Function} [props.onNewDataset] - Callback to open new dataset creation flow
 * @param {Function} [props.onModifyDataset] - Callback to open dataset modification flow
 */
export function DatasetPickerPopover({ 
  isOpen, 
  onClose, 
  onSelectDataset, 
  title = 'ASSIGN DATASET', 
  selectedId = null,
  position = { top: 0, left: 0 },
  onNewDataset = null,
  onModifyDataset = null
}) {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    const handleClickOutside = (e) => {
      const popover = document.querySelector('[data-slot="dataset-picker-popover"]');
      if (popover && !popover.contains(e.target)) {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const popoverWidth = 280;
  const popoverHeight = 360;
  const top = Math.max(
    12,
    Math.min(window.innerHeight - popoverHeight - 12, position.top)
  );
  const left = Math.min(
    window.innerWidth - popoverWidth - 12,
    Math.max(12, position.left)
  );

  return createPortal(
    <div
      data-slot="dataset-picker-popover"
      style={{
        top,
        left,
        color: 'var(--text-main)',
        background: 'var(--lab-surface, #161b26)',
        border: '1px solid var(--border)',
        boxShadow: '0 20px 40px -10px rgba(0,0,0,0.6), 0 0 1px var(--border)',
      }}
      className="fixed z-[9999] w-[280px] max-h-[360px] overflow-y-auto rounded-lg p-2"
    >
      <div
        className="flex items-center justify-between px-2 py-1.5 mb-1 -mx-2 -mt-2 rounded-t-lg border-b border-[var(--border)]"
        style={{ background: 'var(--lab-chrome, #262626)', color: 'var(--text-main)' }}
      >
        <span
          className="text-xs font-mono font-bold tracking-widest uppercase"
          style={{ color: 'var(--accent)' }}
        >
          {title}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="text-[12px] leading-none px-1 transition-colors"
          style={{ color: 'var(--text-muted)' }}
          title="Close"
        >
          ×
        </button>
      </div>

      {(onNewDataset || onModifyDataset) && (
        <div
          className="sticky top-0 z-10 flex gap-1 px-2 py-1.5 -mx-2 border-b border-[var(--border)]"
          style={{ background: 'var(--lab-chrome, #262626)' }}
        >
          {onNewDataset && (
            <button
              type="button"
              data-slot="popover-new-dataset-btn"
              onClick={() => { onNewDataset(); onClose(); }}
              className="flex-1 font-mono text-xs uppercase font-bold tracking-wider px-2 py-1 rounded transition-colors text-[var(--accent)] hover:bg-[rgba(0,229,255,0.08)]"
              style={{ border: '1px solid var(--border)' }}
            >
              [ + New Data Set ]
            </button>
          )}
          {onModifyDataset && (
            <button
              type="button"
              data-slot="popover-modify-dataset-btn"
              onClick={() => { onModifyDataset(); onClose(); }}
              className="flex-1 font-mono text-xs uppercase font-bold tracking-wider px-2 py-1 rounded transition-colors text-[var(--text-main)] hover:bg-white/5"
              style={{ border: '1px solid var(--border)' }}
            >
              [ ⚙ Modify Current Data ]
            </button>
          )}
        </div>
      )}

      {DATASET_GROUPS.map((group, groupIndex) => (
        <div key={groupIndex} className="mb-3 last:mb-0">
          <div
            className="text-[10px] font-mono font-bold tracking-widest uppercase mb-1 px-1"
            style={{ color: 'var(--accent)' }}
          >
            {group.category}
          </div>
          {group.items.map((item) => {
            const isActive = item.id === selectedId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectDataset(item.id);
                  onClose();
                }}
                className="w-full text-left px-2 py-1.5 rounded text-xs font-mono transition-colors flex items-center gap-2 hover:bg-white/5"
                style={{
                  color: isActive ? 'var(--accent)' : 'var(--text-main)',
                  background: isActive ? 'rgba(0, 229, 255, 0.08)' : 'transparent',
                }}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                  style={{
                    background: isActive ? 'var(--accent)' : 'transparent',
                    boxShadow: isActive ? '0 0 4px var(--accent)' : 'none',
                  }}
                />
                <span className="truncate">{item.title}</span>
              </button>
            );
          })}
        </div>
      ))}
    </div>,
    document.body
  );
}

export default DatasetPickerPopover;
