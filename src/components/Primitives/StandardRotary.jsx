import React, { useState, useRef, useCallback } from 'react';

export function StandardRotary({ 
  initialValue = 0,
  onChange = () => {},
  dataSlot = 'L2-KNB-02',
  className = ''
}) {
  const [value, setValue] = useState(initialValue);
  const knobRef = useRef(null);
  const isDraggingRef = useRef(false);

  const handlePointerDown = useCallback((e) => {
    e.preventDefault();
    knobRef.current?.setPointerCapture(e.pointerId);
    isDraggingRef.current = true;
    
    const startY = e.clientY;
    const startValue = value;
    
    const handlePointerMove = (moveEvent) => {
      if (!isDraggingRef.current) return;
      
      const deltaY = startY - moveEvent.clientY;
      const sensitivity = 0.8;
      const newValue = Math.max(0, Math.min(100, startValue + (deltaY * sensitivity)));
      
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
  }, [value, onChange]);

  const rotation = (value / 100) * 270 - 135; // -135 to 135 degrees

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div 
        ref={knobRef}
        data-slot={dataSlot}
        onPointerDown={handlePointerDown}
        className="relative w-10 h-10 rounded-full bg-gradient-to-b from-gray-200 to-gray-700 shadow-lg cursor-pointer select-none touch-none"
        style={{ 
          boxShadow: 'inset 0 2px 4px rgba(255,255,255,0.4), inset 0 -2px 4px rgba(0,0,0,0.4), 0 4px 8px rgba(0,0,0,0.5)'
        }}
      >
        {/* Outer Ring */}
        <div className="absolute inset-0 rounded-full border-2 border-gray-800 opacity-30" />
        
        {/* Indicator Line */}
        <div 
          className="absolute top-1 left-1/2 w-0.5 h-3 bg-cyan-400 origin-bottom shadow-lg"
          style={{ transform: `translateX(-50%) rotate(${rotation}deg)` }}
        />
        
        {/* Center Knob */}
        <div className="absolute top-1/2 left-1/2 w-3 h-3 bg-gradient-to-b from-gray-100 to-gray-600 rounded-full transform -translate-x-1/2 -translate-y-1/2 shadow-inner" />
      </div>
      
      {/* Value Readout */}
      <div className="mt-2 text-xs font-mono text-center w-full">
        <div className="text-cyan-400">{value.toFixed(0)}</div>
        <div className="text-gray-500 text-[10px]">L2-KNB-02</div>
      </div>
    </div>
  );
}