import React, { useState, useRef, useCallback } from 'react';

export function MiniFader({ 
  initialValue = 0,
  onChange = () => {},
  dataSlot = 'L2-FDR-01',
  className = ''
}) {
  const [value, setValue] = useState(initialValue);
  const faderRef = useRef(null);
  const isDraggingRef = useRef(false);

  const handlePointerDown = useCallback((e) => {
    e.preventDefault();
    faderRef.current?.setPointerCapture(e.pointerId);
    isDraggingRef.current = true;
    
    const handlePointerMove = (moveEvent) => {
      if (!isDraggingRef.current || !faderRef.current) return;
      
      const rect = faderRef.current.getBoundingClientRect();
      const posY = moveEvent.clientY;
      const trackTop = rect.top + 16; // Top padding
      const trackBottom = rect.bottom - 16; // Bottom padding
      const position = Math.max(0, Math.min(1, (trackBottom - posY) / (trackBottom - trackTop)));
      const newValue = position * 100;
      
      setValue(newValue);
      onChange(newValue);
    };
    
    const handlePointerUp = () => {
      isDraggingRef.current = false;
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
    
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
  }, [onChange]);

  const capPosition = `${value}%`;

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div className="text-xs font-mono text-gray-500 mb-1">L2-FDR-01</div>
      
      <div 
        ref={faderRef}
        data-slot={dataSlot}
        onPointerDown={handlePointerDown}
        className="relative w-8 h-24 bg-gray-800 rounded border border-gray-600 shadow-inner cursor-pointer select-none touch-none overflow-hidden"
        style={{ 
          boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.5), inset 0 -1px 1px rgba(255,255,255,0.1)'
        }}
      >
        {/* Track */}
        <div className="absolute left-1/2 top-4 bottom-4 w-2 transform -translate-x-1/2 bg-gray-700 rounded">
          <div className="absolute inset-0 bg-gradient-to-r from-gray-600 to-gray-800 rounded" />
        </div>
        
        {/* Fader Cap */}
        <div 
          className="absolute left-1/2 w-6 h-4 bg-gradient-to-b from-gray-300 to-gray-600 rounded-sm shadow-md cursor-grab active:cursor-grabbing"
          style={{ 
            transform: 'translateX(-50%)',
            top: `calc(${100 - value}% - 8px)`,
            boxShadow: '0 2px 4px rgba(0,0,0,0.4), inset 0 1px 1px rgba(255,255,255,0.3)'
          }}
        >
          {/* Grip Lines */}
          <div className="absolute inset-x-1 top-1/2 transform -translate-y-1/2 flex justify-between">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="w-0.5 h-2 bg-gray-800 rounded opacity-60" />
            ))}
          </div>
        </div>
      </div>
      
      {/* Value Readout */}
      <div className="mt-2 text-xs font-mono text-center">
        <div className="text-yellow-400">{value.toFixed(0)}%</div>
      </div>
    </div>
  );
}