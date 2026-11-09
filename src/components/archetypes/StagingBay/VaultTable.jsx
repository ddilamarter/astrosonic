import React from 'react';

const th = { textAlign: 'left', padding: '4px 8px', fontSize: 10, color: '#94a3b8', fontFamily: 'monospace' };
const td = { padding: '4px 8px', fontSize: 12, borderTop: '1px solid var(--border, #374151)' };

export function VaultTable({ rows, editable, selectedId, onAssetSelect }) {
  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <table data-slot={editable ? 'vault-table-custom' : 'vault-table-factory'} style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            <th style={th}>NAME</th>
            <th style={th}>SOURCE</th>
            <th style={th}>LAST MODIFIED</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td style={td} colSpan={3}>
                No assets.
              </td>
            </tr>
          )}
          {rows.map((asset) => {
            const selected = selectedId === asset.id;
            return (
              <tr
                key={asset.id}
                data-slot="vault-row"
                data-asset-id={asset.id}
                aria-selected={selected}
                style={{
                  background: selected ? 'rgba(0, 229, 255, 0.08)' : 'transparent',
                  outline: selected ? '1px solid var(--accent, #22d3ee)' : 'none',
                  outlineOffset: -1,
                  boxShadow: selected ? '0 0 8px rgba(0, 229, 255, 0.35)' : 'none',
                  cursor: 'pointer'
                }}
                onClick={() => onAssetSelect(asset)}
              >
                <td style={td}>{asset.displayName || asset.name}</td>
                <td style={{ ...td, color: '#94a3b8' }}>{asset.source}</td>
                <td style={{ ...td, color: '#94a3b8' }}>{asset.modifiedAt || 'FACTORY ROM'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default VaultTable;
