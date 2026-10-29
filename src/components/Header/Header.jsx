import React, { useState } from 'react';
import { useAppStore } from '../../store/useAppStore.js';

export function Header() {
  const [showSettings, setShowSettings] = useState(false);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);

  const themes = [
    { id: 'default', label: '🔵 Deep Space (Cyan)' },
    { id: 'martian', label: '🔴 Martian Rust (Orange)' },
    { id: 'nebula', label: '🟣 Nebula Void (Magenta)' },
    { id: 'orbital', label: '⚪ Orbital Lab (Cerulean)' },
    { id: 'monolith', label: '⚫ Monolith (Minimal)' }
  ];

  return (
    <div className="app-header">
      <div className="logo">
        🪐 ASTROSONIC <span style={{ fontSize: '0.6rem', color: 'var(--text-main)', fontWeight: 'normal' }}>V0.50 (React)</span>
      </div>
      <div className="user-menu relative">
        <div className="ableton-link cursor-pointer" id="abletonLinkBtn">
          🔗 LINK
        </div>
        <div
          className="settings-link cursor-pointer select-none"
          onClick={() => setShowSettings(!showSettings)}
        >
          ⚙️ Settings
        </div>

        {showSettings && (
          <div className="settings-modal" style={{ display: 'block' }}>
            <h3>Interface Theme</h3>
            {themes.map((t) => (
              <button
                key={t.id}
                className={`theme-btn ${theme === t.id ? 'active' : ''}`}
                onClick={() => {
                  setTheme(t.id);
                  setShowSettings(false);
                }}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
        <div className="avatar cursor-pointer" title="Profile">
          DD
        </div>
      </div>
    </div>
  );
}

