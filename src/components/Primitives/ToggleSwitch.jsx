import React, { useState } from 'react';

export function ToggleSwitch({ 
  initialState = false,
  onChange = () => {},
  dataSlot = 'L2-SW-01',
  className = ''
}) {
  const [isActive, setIsActive] = useState(initialState);

  const handleClick = () => {
    const newState = !isActive;
    setIsActive(newState);
    onChange(newState);
  };

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div className="text-xs font-mono text-gray-500 mb-1">L2-SW-01</div>
      
      <div 
        data-slot={dataSlot}
        onClick={handleClick}
        className="relative w-12 h-6 bg-gray-800 rounded-full border border-gray-600 shadow-inner cursor-pointer select-none"
        style={{ 
          boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.5), inset 0 -1px 1px rgba(255,255,255,0.1)'
        }}
      >
        {/* Track */}
        <div className="absolute inset-1 rounded-full bg-gray-700">
          <div className="absolute inset-0 bg-gradient-to-r from-gray-600 to-gray-800 rounded-full" />
        </div>
        
        {/* Bat Indicator */}
        <div className="absolute top-1/2 left-2 transform -translate-y-1/2 w-4 h-0.5 bg-gray-400 rounded" />
        
        {/* Switch Thumb */}
        <div 
          className={`absolute top-1 w-4 h-4 rounded-full transition-all duration-200 ease-in-out ${
            isActive 
              ? 'bg-green-400 shadow-[0_0_8px_rgba(74,222,128,0.6)] translate-x-7' 
              : 'bg-gray-500 shadow translate-x-1'
          }`}
          style={{ 
            boxShadow: isActive 
              ? '0 2px 4px rgba(0,0,0,0.4), 0 0 8px rgba(74,222,128,0.6)' 
              : '0 2px 4px rgba(0,0,0,0.4), inset 0 1px 1px rgba(255,255,255,0.3)'
          }}
        />
      </div>
      
      {/* State Readout */}
      <div className="mt-2 text-xs font-mono text-center">
        <div className={isActive ? "text-green-400" : "text-gray-500"}>
          {isActive ? 'ACTIVE' : 'BYPASS'}
        </div>
      </div>
    </div>
  );
}