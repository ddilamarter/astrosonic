import React, { useState, useEffect } from 'react';

export function VUMeter({ 
  dataSlot = 'L2-MTR-01',
  className = ''
}) {
  const [level, setLevel] = useState(0);
  const [peaks, setPeaks] = useState({ left: 0, right: 0 });

  // Simulate audio levels for demo
  useEffect(() => {
    const interval = setInterval(() => {
      const newLevel = Math.random() * 100;
      const newLeftPeak = Math.random() * 100;
      const newRightPeak = Math.random() * 100;
      
      setLevel(newLevel);
      setPeaks({ left: newLeftPeak, right: newRightPeak });
    }, 100);
    
    return () => clearInterval(interval);
  }, []);

  const renderSegments = (currentLevel) => {
    const segments = [];
    const segmentCount = 20;
    
    for (let i = 0; i < segmentCount; i++) {
      const segmentLevel = ((i + 1) / segmentCount) * 100;
      const isActive = currentLevel >= segmentLevel;
      
      let segmentClass = 'w-full h-1 rounded-sm mb-0.5 ';
      
      if (!isActive) {
        segmentClass += 'bg-gray-800';
      } else if (segmentLevel < 60) {
        segmentClass += 'bg-green-500 shadow-[0_0_2px_rgba(34,197,94,0.8)]';
      } else if (segmentLevel < 90) {
        segmentClass += 'bg-yellow-500 shadow-[0_0_2px_rgba(234,179,8,0.8)]';
      } else {
        segmentClass += 'bg-red-500 shadow-[0_0_2px_rgba(239,68,68,0.8)]';
      }
      
      segments.push(<div key={i} className={segmentClass} />);
    }
    
    return segments;
  };

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div className="text-xs font-mono text-gray-500 mb-1">L2-MTR-01</div>
      
      <div 
        data-slot={dataSlot}
        className="relative w-32 h-20 bg-gray-900 rounded border border-gray-700 shadow-inner p-2 select-none"
        style={{ 
          boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.6), 0 2px 4px rgba(0,0,0,0.3)'
        }}
      >
        {/* Meter Labels */}
        <div className="absolute top-1 left-2 text-[8px] text-gray-500 font-mono">L</div>
        <div className="absolute top-1 right-2 text-[8px] text-gray-500 font-mono">R</div>
        
        {/* Left Channel */}
        <div className="absolute left-2 top-3 w-2 h-12 flex flex-col">
          {renderSegments(level)}
        </div>
        
        {/* Right Channel */}
        <div className="absolute right-2 top-3 w-2 h-12 flex flex-col">
          {renderSegments(peaks.right)}
        </div>
        
        {/* Center Scale */}
        <div className="absolute left-6 right-6 top-3 h-12 flex flex-col justify-between">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="w-full h-px bg-gray-700">
              <div className="text-[6px] text-gray-600 font-mono -mt-1">
                {i === 0 && '-∞'}
                {i === 1 && '-20'}
                {i === 2 && '-10'}
                {i === 3 && '-5'}
                {i === 4 && '0'}
              </div>
            </div>
          ))}
        </div>
      </div>
      
      {/* Peak Readout */}
      <div className="mt-2 text-xs font-mono flex gap-4">
        <div className="text-green-400">L:{level.toFixed(0)}</div>
        <div className="text-yellow-400">R:{peaks.right.toFixed(0)}</div>
      </div>
    </div>
  );
}